import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCertificateDto } from './dto/create-certificate.dto';
import * as crypto from 'crypto';

@Injectable()
export class CertificatesService {
  private readonly logger = new Logger(CertificatesService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateCertificateDto, userId: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id: dto.enrollmentId },
      include: {
        course: true,
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    if (enrollment.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new ForbiddenException('Enrollment is not active');
    }

    if (!enrollment.completedAt || enrollment.progress < 100) {
      throw new ForbiddenException('Course not completed yet');
    }

    const existing = await this.prismaService.certificate.findFirst({
      where: {
        userId,
        courseId: enrollment.courseId,
      },
    });

    if (existing) {
      throw new ConflictException('Certificate already generated');
    }

    const certificateNumber = this.generateCertificateNumber(
      userId,
      enrollment.courseId,
    );

    const certificate = await this.prismaService.certificate.create({
      data: {
        userId,
        courseId: enrollment.courseId,
        enrollmentId: dto.enrollmentId,
        certificateNumber,
        issuedAt: new Date(),
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        course: {
          select: { id: true, title: true },
        },
      },
    });

    this.logger.log(`Certificate generated for user ${userId}, course ${enrollment.courseId}`);
    return certificate;
  }

  async findByUser(userId: string, skip = 0, take = 10) {
    const [certificates, total] = await Promise.all([
      this.prismaService.certificate.findMany({
        where: { userId },
        skip,
        take,
        include: {
          course: {
            select: { id: true, title: true, thumbnail: true },
          },
        },
        orderBy: { issuedAt: 'desc' },
      }),
      this.prismaService.certificate.count({ where: { userId } }),
    ]);

    return {
      data: certificates,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async findOne(id: string) {
    const certificate = await this.prismaService.certificate.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        course: {
          select: { id: true, title: true, description: true },
        },
      },
    });

    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return certificate;
  }

  async verify(certificateNumber: string) {
    const certificate = await this.prismaService.certificate.findUnique({
      where: { certificateNumber },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
        course: {
          select: { id: true, title: true },
        },
      },
    });

    if (!certificate) {
      throw new NotFoundException('Invalid certificate number');
    }

    return {
      valid: true,
      certificate,
    };
  }

  private generateCertificateNumber(userId: string, courseId: string): string {
    const hash = crypto
      .createHash('sha256')
      .update(`${userId}-${courseId}-${Date.now()}`)
      .digest('hex')
      .substring(0, 16)
      .toUpperCase();

    const timestamp = Date.now().toString(36).toUpperCase();

    return `CERT-${timestamp}-${hash}`;
  }
}
