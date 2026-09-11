import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RequestContextService } from '../context/request-context';

/**
 * Machine-readable reason returned when a finished course is opened from a
 * device it was not completed on, so the portal can show the "request access"
 * flow instead of a generic error.
 */
export const DEVICE_LOCKED_CODE = 'COURSE_DEVICE_LOCKED';

@Injectable()
export class EnrollmentAccessService {
  private readonly logger = new Logger(EnrollmentAccessService.name);

  constructor(
    private prismaService: PrismaService,
    private requestContextService: RequestContextService,
  ) {}

  /**
   * Confirms the student may open this course, and — once the course is
   * finished — that they are on the device it was completed on.
   *
   * This is the one gate every piece of course content passes through (videos,
   * materials, Q&A), which is why the device rule lives here rather than being
   * repeated in each of them.
   */
  async assertEnrolled(customerId: string, courseId: string) {
    const enrollment = await this.prismaService.enrollment.findFirst({
      where: {
        customerId,
        courseId,
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
      },
      select: { id: true, status: true, completionDeviceId: true },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    await this.assertDeviceAllowed(enrollment);

    return enrollment;
  }

  /**
   * The completed-course device rule.
   *
   * Applies only after completion — while a student is still learning they can
   * use whatever device they like. Two cases are deliberately permissive:
   *
   *  - No device recorded on the enrollment. Every course completed before this
   *    feature existed is in this state, and those students paid for lifetime
   *    access. They are bound to the device they next use instead of being
   *    locked out of something they already earned.
   *  - No device on the request (a queue worker, a scheduled job, a test).
   *    Absence of context is not evidence of a different device.
   */
  private async assertDeviceAllowed(enrollment: {
    id: string;
    status: EnrollmentStatus;
    completionDeviceId: string | null;
  }) {
    if (enrollment.status !== EnrollmentStatus.COMPLETED) {
      return;
    }

    const currentDevice = this.requestContextService.deviceId();
    if (!currentDevice) {
      return;
    }

    if (!enrollment.completionDeviceId) {
      await this.prismaService.enrollment.updateMany({
        where: { id: enrollment.id, completionDeviceId: null },
        data: { completionDeviceId: currentDevice },
      });
      this.logger.log(
        `Completed enrollment ${enrollment.id} bound to first device seen after completion`,
      );
      return;
    }

    if (enrollment.completionDeviceId !== currentDevice) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: DEVICE_LOCKED_CODE,
        enrollmentId: enrollment.id,
        message:
          'This course is locked to your registered device. To access it from another device, please request access from our support team.',
      });
    }
  }
}
