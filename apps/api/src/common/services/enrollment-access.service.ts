import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class EnrollmentAccessService {
  private readonly logger = new Logger(EnrollmentAccessService.name);

  constructor(private prismaService: PrismaService) {}

  async assertEnrolled(customerId: string, courseId: string) {
    const enrollment = await this.prismaService.enrollment.findFirst({
      where: {
        customerId,
        courseId,
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
      },
      select: { id: true },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    return enrollment;
  }
}
