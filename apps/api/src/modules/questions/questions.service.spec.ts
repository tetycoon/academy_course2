import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { QuestionsService } from './questions.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { QuestionStatus } from '@prisma/client';

const mockPrismaService = {
  courseQuestion: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  courseAnswer: {
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  recordedVideo: {
    findFirst: jest.fn(),
  },
  $transaction: jest.fn(),
};

// Assigned after the object exists so the callback can hand the same mock back
// as the transaction client without a self-referential type annotation.
mockPrismaService.$transaction.mockImplementation(
  (callback: (tx: typeof mockPrismaService) => unknown) => callback(mockPrismaService),
);

const mockEnrollmentAccessService = {
  assertEnrolled: jest.fn(),
};

describe('QuestionsService', () => {
  let service: QuestionsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuestionsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: EnrollmentAccessService, useValue: mockEnrollmentAccessService },
      ],
    }).compile();

    service = module.get<QuestionsService>(QuestionsService);
  });

  describe('findByCourse', () => {
    it('should return paginated questions for enrolled customer', async () => {
      mockEnrollmentAccessService.assertEnrolled.mockResolvedValueOnce({ id: 'enr-1' });
      mockPrismaService.courseQuestion.count.mockResolvedValueOnce(1);
      mockPrismaService.courseQuestion.findMany.mockResolvedValueOnce([
        {
          id: 'q-1',
          title: 'How to use Claude?',
          body: 'Question details',
          status: QuestionStatus.OPEN,
          isFeatured: false,
          customer: { id: 'cust-1', name: 'Alice', email: 'alice@example.com' },
          video: null,
          answers: [],
          _count: { answers: 0 },
        },
      ]);

      const result = await service.findByCourse('course-1', 'cust-1', {
        page: 1,
        pageSize: 10,
      });

      expect(mockEnrollmentAccessService.assertEnrolled).toHaveBeenCalledWith('cust-1', 'course-1');
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.pageCount).toBe(1);
    });

    it('should throw ForbiddenException if customer is not enrolled', async () => {
      mockEnrollmentAccessService.assertEnrolled.mockRejectedValueOnce(
        new ForbiddenException('You are not enrolled in this course'),
      );

      await expect(
        service.findByCourse('course-1', 'cust-2', {}),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createQuestion', () => {
    it('should create question for enrolled customer', async () => {
      mockEnrollmentAccessService.assertEnrolled.mockResolvedValueOnce({ id: 'enr-1' });
      mockPrismaService.courseQuestion.create.mockResolvedValueOnce({
        id: 'q-1',
        title: 'New Question',
        body: 'Details here',
        status: QuestionStatus.OPEN,
      });

      const result = await service.createQuestion('course-1', 'cust-1', {
        title: 'New Question',
        body: 'Details here',
      });

      expect(mockEnrollmentAccessService.assertEnrolled).toHaveBeenCalledWith('cust-1', 'course-1');
      expect(result.id).toBe('q-1');
    });

    it('should validate video belongs to course if videoId is provided', async () => {
      mockEnrollmentAccessService.assertEnrolled.mockResolvedValueOnce({ id: 'enr-1' });
      mockPrismaService.recordedVideo.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createQuestion('course-1', 'cust-1', {
          title: 'Video Question',
          body: 'Question details',
          videoId: 'invalid-vid',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if customer is not enrolled', async () => {
      mockEnrollmentAccessService.assertEnrolled.mockRejectedValueOnce(
        new ForbiddenException('You are not enrolled in this course'),
      );

      await expect(
        service.createQuestion('course-1', 'cust-unenrolled', {
          title: 'Unauthorized Question',
          body: 'Question details',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createStudentAnswer', () => {
    it('should allow the thread owner to answer their own open question', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        courseId: 'course-1',
        // Q&A threads are private: only the student who opened the thread may
        // post in it, so the fixture has to name that student.
        customerId: 'cust-1',
        status: QuestionStatus.OPEN,
      });
      mockEnrollmentAccessService.assertEnrolled.mockResolvedValueOnce({ id: 'enr-1' });
      mockPrismaService.courseAnswer.create.mockResolvedValueOnce({
        id: 'ans-1',
        body: 'Student answer',
        customerId: 'cust-1',
      });

      const result = await service.createStudentAnswer('q-1', 'cust-1', {
        body: 'Student answer',
      });

      expect(mockEnrollmentAccessService.assertEnrolled).toHaveBeenCalledWith('cust-1', 'course-1');
      expect(result.id).toBe('ans-1');
    });

    it('should throw ForbiddenException if student is not enrolled', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        courseId: 'course-1',
        // Owned by the caller, so the ownership guard passes and the *enrolment*
        // guard is genuinely what rejects this request.
        customerId: 'cust-unenrolled',
        status: QuestionStatus.OPEN,
      });
      mockEnrollmentAccessService.assertEnrolled.mockRejectedValueOnce(
        new ForbiddenException('You are not enrolled in this course'),
      );

      await expect(
        service.createStudentAnswer('q-1', 'cust-unenrolled', { body: 'Reply' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject if question is closed', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        courseId: 'course-1',
        customerId: 'cust-1',
        status: QuestionStatus.CLOSED,
      });

      await expect(
        service.createStudentAnswer('q-1', 'cust-1', { body: 'Reply' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if question does not exist', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.createStudentAnswer('q-unknown', 'cust-1', { body: 'Reply' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createAdminAnswer', () => {
    it('should create admin answer and set status to ANSWERED if open', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        status: QuestionStatus.OPEN,
      });
      mockPrismaService.courseAnswer.create.mockResolvedValueOnce({
        id: 'ans-admin-1',
        adminId: 'admin-1',
        body: 'Official solution',
      });
      mockPrismaService.courseQuestion.update.mockResolvedValueOnce({
        id: 'q-1',
        status: QuestionStatus.ANSWERED,
      });

      const result = await service.createAdminAnswer('q-1', 'admin-1', {
        body: 'Official solution',
      });

      expect(mockPrismaService.courseAnswer.create).toHaveBeenCalled();
      expect(mockPrismaService.courseQuestion.update).toHaveBeenCalledWith({
        where: { id: 'q-1' },
        data: { status: QuestionStatus.ANSWERED },
      });
      expect(result.id).toBe('ans-admin-1');
    });
  });

  describe('markBestAnswer', () => {
    it('should unmark previous best answer and mark the target answer as best', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        status: QuestionStatus.OPEN,
        answers: [{ id: 'ans-1' }, { id: 'ans-2' }],
      });
      mockPrismaService.courseAnswer.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrismaService.courseAnswer.update.mockResolvedValueOnce({
        id: 'ans-2',
        isBestAnswer: true,
      });
      mockPrismaService.courseQuestion.update.mockResolvedValueOnce({
        id: 'q-1',
        status: QuestionStatus.ANSWERED,
      });

      const result = await service.markBestAnswer('q-1', 'ans-2');

      expect(mockPrismaService.courseAnswer.updateMany).toHaveBeenCalledWith({
        where: { questionId: 'q-1', isBestAnswer: true },
        data: { isBestAnswer: false },
      });
      expect(mockPrismaService.courseAnswer.update).toHaveBeenCalledWith({
        where: { id: 'ans-2' },
        data: { isBestAnswer: true },
        include: expect.any(Object),
      });
      expect(result.isBestAnswer).toBe(true);
    });

    it('should throw NotFoundException if answer is not in question', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        answers: [{ id: 'ans-1' }],
      });

      await expect(
        service.markBestAnswer('q-1', 'ans-foreign'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should handle concurrent unique constraint collision by throwing ConflictException', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        answers: [{ id: 'ans-1' }],
      });
      mockPrismaService.$transaction.mockRejectedValueOnce({
        code: 'P2002',
        message: 'Unique constraint failed on CourseAnswer_one_best_per_question_idx',
      });

      await expect(
        service.markBestAnswer('q-1', 'ans-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('validateAnswerAuthor', () => {
    it('should accept student author with customerId only', () => {
      expect(() => service.validateAnswerAuthor('cust-1', null)).not.toThrow();
    });

    it('should accept admin author with adminId only', () => {
      expect(() => service.validateAnswerAuthor(null, 'admin-1')).not.toThrow();
    });

    it('should reject when both customerId and adminId are missing', () => {
      expect(() => service.validateAnswerAuthor(null, null)).toThrow(BadRequestException);
    });

    it('should reject when both customerId and adminId are present', () => {
      expect(() => service.validateAnswerAuthor('cust-1', 'admin-1')).toThrow(BadRequestException);
    });
  });

  describe('toggleFeatured', () => {
    it('should toggle isFeatured flag', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        isFeatured: false,
      });
      mockPrismaService.courseQuestion.update.mockResolvedValueOnce({
        id: 'q-1',
        isFeatured: true,
      });

      const result = await service.toggleFeatured('q-1');
      expect(mockPrismaService.courseQuestion.update).toHaveBeenCalledWith({
        where: { id: 'q-1' },
        data: { isFeatured: true },
      });
      expect(result.isFeatured).toBe(true);
    });
  });

  describe('updateStatus', () => {
    it('should update question status', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({ id: 'q-1' });
      mockPrismaService.courseQuestion.update.mockResolvedValueOnce({
        id: 'q-1',
        status: QuestionStatus.CLOSED,
      });

      const result = await service.updateStatus('q-1', QuestionStatus.CLOSED);
      expect(result.status).toBe(QuestionStatus.CLOSED);
    });
  });

  describe('deleteQuestion', () => {
    it('should delete existing question', async () => {
      mockPrismaService.courseQuestion.findUnique.mockResolvedValueOnce({ id: 'q-1' });
      mockPrismaService.courseQuestion.delete.mockResolvedValueOnce({ id: 'q-1' });

      const result = await service.deleteQuestion('q-1');
      expect(result.success).toBe(true);
      expect(mockPrismaService.courseQuestion.delete).toHaveBeenCalledWith({
        where: { id: 'q-1' },
      });
    });
  });
});
