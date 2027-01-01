import { ForbiddenException } from '@nestjs/common';
import { EnrollmentStatus } from '@prisma/client';
import {
  DEVICE_LOCKED_CODE,
  EnrollmentAccessService,
} from './enrollment-access.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RequestContextService } from '../context/request-context';

/**
 * The completed-course device rule.
 *
 * The risk this guards against in the other direction is locking out students
 * who already paid, so the permissive cases matter as much as the restrictive
 * one and are tested just as carefully.
 */
describe('EnrollmentAccessService — completed-course device lock', () => {
  const CUSTOMER = 'customer-1';
  const COURSE = 'course-1';
  const ORIGINAL_DEVICE = 'device-original';
  const NEW_DEVICE = 'device-new';

  let service: EnrollmentAccessService;
  let prisma: { enrollment: { findFirst: jest.Mock; updateMany: jest.Mock } };
  let currentDevice: string | undefined;

  const givenEnrollment = (
    status: EnrollmentStatus,
    completionDeviceId: string | null,
  ) => {
    prisma.enrollment.findFirst.mockResolvedValue({
      id: 'enrollment-1',
      status,
      completionDeviceId,
    });
  };

  beforeEach(() => {
    currentDevice = ORIGINAL_DEVICE;
    prisma = {
      enrollment: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    service = new EnrollmentAccessService(
      prisma as unknown as PrismaService,
      { deviceId: () => currentDevice } as unknown as RequestContextService,
    );
  });

  it('refuses a course the student is not enrolled in', async () => {
    prisma.enrollment.findFirst.mockResolvedValue(null);

    await expect(service.assertEnrolled(CUSTOMER, COURSE)).rejects.toThrow(ForbiddenException);
  });

  describe('while the course is still in progress', () => {
    it('allows any device', async () => {
      givenEnrollment(EnrollmentStatus.ACTIVE, null);
      currentDevice = NEW_DEVICE;

      await expect(service.assertEnrolled(CUSTOMER, COURSE)).resolves.toMatchObject({
        id: 'enrollment-1',
      });
    });

    it('does not bind a device before completion', async () => {
      givenEnrollment(EnrollmentStatus.ACTIVE, null);

      await service.assertEnrolled(CUSTOMER, COURSE);

      expect(prisma.enrollment.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('after completion', () => {
    it('allows the device the course was completed on', async () => {
      givenEnrollment(EnrollmentStatus.COMPLETED, ORIGINAL_DEVICE);

      await expect(service.assertEnrolled(CUSTOMER, COURSE)).resolves.toBeDefined();
    });

    it('blocks a different device with an actionable code', async () => {
      givenEnrollment(EnrollmentStatus.COMPLETED, ORIGINAL_DEVICE);
      currentDevice = NEW_DEVICE;

      const error = await service
        .assertEnrolled(CUSTOMER, COURSE)
        .catch((caught: ForbiddenException) => caught);

      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: DEVICE_LOCKED_CODE,
        enrollmentId: 'enrollment-1',
      });
    });
  });

  describe('students who finished before this rule existed', () => {
    it('is not locked out when no device was ever recorded', async () => {
      // They paid for lifetime access; an unrecorded device must not read as
      // "wrong device".
      givenEnrollment(EnrollmentStatus.COMPLETED, null);
      currentDevice = NEW_DEVICE;

      await expect(service.assertEnrolled(CUSTOMER, COURSE)).resolves.toBeDefined();
    });

    it('binds to the first device they use afterwards', async () => {
      givenEnrollment(EnrollmentStatus.COMPLETED, null);
      currentDevice = NEW_DEVICE;

      await service.assertEnrolled(CUSTOMER, COURSE);

      expect(prisma.enrollment.updateMany).toHaveBeenCalledWith({
        where: { id: 'enrollment-1', completionDeviceId: null },
        data: { completionDeviceId: NEW_DEVICE },
      });
    });
  });

  describe('requests with no device context', () => {
    it('is allowed through rather than treated as a different device', async () => {
      // Queue workers, scheduled jobs and internal calls have no cookie.
      givenEnrollment(EnrollmentStatus.COMPLETED, ORIGINAL_DEVICE);
      currentDevice = undefined;

      await expect(service.assertEnrolled(CUSTOMER, COURSE)).resolves.toBeDefined();
      expect(prisma.enrollment.updateMany).not.toHaveBeenCalled();
    });
  });
});
