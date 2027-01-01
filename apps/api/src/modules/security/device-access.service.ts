import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  AuthSessionRevocationReason,
  DeviceAccessRequestStatus,
  EnrollmentStatus,
  Role,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DeviceService } from '../../common/services/device.service';
import { RequestContextService } from '../../common/context/request-context';

export interface AdminActor {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/**
 * Handles a student asking for a completed course to be released to a new
 * device, and an admin deciding on it.
 *
 * Approving rebinds the course and nothing else: completion, progress, the
 * certificate and its id and name are never touched, because the student earned
 * those and a device transfer is not a reason to alter them.
 */
@Injectable()
export class DeviceAccessService {
  private readonly logger = new Logger(DeviceAccessService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly auditLogService: AuditLogService,
    private readonly deviceService: DeviceService,
    private readonly requestContextService: RequestContextService,
  ) {}

  /** Raised by a student from the "locked to another device" screen. */
  async requestAccess(customerId: string, enrollmentId: string) {
    const context = this.requestContextService.get();

    if (!context?.deviceId) {
      throw new BadRequestException('Could not identify this device');
    }

    const enrollment = await this.prismaService.enrollment.findFirst({
      where: { id: enrollmentId, customerId },
      select: {
        id: true,
        status: true,
        completionDeviceId: true,
        course: { select: { title: true } },
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    if (enrollment.status !== EnrollmentStatus.COMPLETED) {
      throw new BadRequestException(
        'This course is not locked to a device — you can open it from anywhere',
      );
    }

    if (enrollment.completionDeviceId === context.deviceId) {
      throw new BadRequestException('This is already your registered device');
    }

    const existing = await this.prismaService.deviceAccessRequest.findFirst({
      where: {
        enrollmentId,
        requestedDevice: context.deviceId,
        status: DeviceAccessRequestStatus.PENDING,
      },
    });

    // Tapping the button again must not queue a second ticket for support.
    if (existing) {
      return existing;
    }

    const created = await this.prismaService.deviceAccessRequest.create({
      data: {
        customerId,
        enrollmentId,
        requestedDevice: context.deviceId,
        requestedAgent: context.userAgent ?? null,
        currentDevice: enrollment.completionDeviceId,
      },
    });

    this.logger.log(`Device access requested for enrollment ${enrollmentId}`);

    void this.auditLogService.record({
      actorId: customerId,
      actorRole: Role.CUSTOMER,
      action: 'DEVICE_ACCESS_REQUESTED',
      resourceType: 'device-access-request',
      resourceId: created.id,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { enrollmentId, courseTitle: enrollment.course.title },
    });

    return created;
  }

  /** What the student sees about their own request. */
  async myRequests(customerId: string) {
    const data = await this.prismaService.deviceAccessRequest.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        enrollmentId: true,
        status: true,
        createdAt: true,
        decidedAt: true,
        enrollment: { select: { course: { select: { title: true } } } },
      },
    });

    return { data, meta: { total: data.length } };
  }

  async findAll(query: { status?: DeviceAccessRequestStatus; page?: number; pageSize?: number } = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 25, 100);
    const where = query.status ? { status: query.status } : {};

    const [rows, total] = await Promise.all([
      this.prismaService.deviceAccessRequest.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          enrollment: {
            select: {
              id: true,
              completedAt: true,
              course: { select: { id: true, title: true } },
            },
          },
        },
      }),
      this.prismaService.deviceAccessRequest.count({ where }),
    ]);

    return {
      data: rows.map((row) => ({
        ...row,
        // Raw device ids mean nothing to a human reviewer; show what the
        // browser reported instead.
        requestedDeviceLabel: this.deviceService.describe(row.requestedAgent),
      })),
      meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
    };
  }

  async approve(id: string, actor: AdminActor, note?: string) {
    const request = await this.load(id);

    await this.prismaService.$transaction(async (tx) => {
      // The new device becomes the authorised one. Completion, progress and the
      // certificate are untouched by design.
      await tx.enrollment.update({
        where: { id: request.enrollmentId },
        data: { completionDeviceId: request.requestedDevice },
      });

      await tx.deviceAccessRequest.update({
        where: { id },
        data: {
          status: DeviceAccessRequestStatus.APPROVED,
          decidedByEmail: actor.email,
          decidedAt: new Date(),
          decisionNote: note ?? null,
        },
      });
    });

    // The brief allows the old device to be signed out. Sessions are already
    // one-per-user, so this simply forces a fresh sign-in on whatever device
    // holds the current session.
    await this.prismaService.authSession.updateMany({
      where: { userId: request.customerId, role: Role.CUSTOMER, revokedAt: null },
      data: {
        revokedAt: new Date(),
        revocationReason: AuthSessionRevocationReason.ADMIN_ACTION,
      },
    });

    this.record(actor, 'DEVICE_ACCESS_APPROVED', request, note);
    this.logger.log(`Device access approved for enrollment ${request.enrollmentId}`);

    return { message: 'Device access approved' };
  }

  async reject(id: string, actor: AdminActor, note?: string) {
    const request = await this.load(id);

    await this.prismaService.deviceAccessRequest.update({
      where: { id },
      data: {
        status: DeviceAccessRequestStatus.REJECTED,
        decidedByEmail: actor.email,
        decidedAt: new Date(),
        decisionNote: note ?? null,
      },
    });

    this.record(actor, 'DEVICE_ACCESS_REJECTED', request, note);

    return { message: 'Device access request rejected' };
  }

  private async load(id: string) {
    const request = await this.prismaService.deviceAccessRequest.findUnique({
      where: { id },
    });

    if (!request) {
      throw new NotFoundException('Device access request not found');
    }

    if (request.status !== DeviceAccessRequestStatus.PENDING) {
      throw new ForbiddenException('This request has already been decided');
    }

    return request;
  }

  private record(
    actor: AdminActor,
    action: string,
    request: { id: string; enrollmentId: string; customerId: string; requestedDevice: string },
    note?: string,
  ) {
    void this.auditLogService.record({
      actorId: actor.id,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      action,
      resourceType: 'device-access-request',
      resourceId: request.id,
      success: true,
      metadata: {
        enrollmentId: request.enrollmentId,
        customerId: request.customerId,
        approvedDevice: request.requestedDevice,
        note: note ?? null,
      },
    });
  }
}
