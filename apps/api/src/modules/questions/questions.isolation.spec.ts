import { ForbiddenException } from '@nestjs/common';
import { QuestionStatus } from '@prisma/client';
import { QuestionsService } from './questions.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

/**
 * Q&A is a private conversation between one student and the admin team. These
 * tests pin that boundary at the service layer, where it has to hold regardless
 * of what the client sends.
 */
describe('QuestionsService — student data isolation', () => {
  const STUDENT_A = 'customer-a';
  const STUDENT_B = 'customer-b';
  const COURSE = 'course-1';

  let service: QuestionsService;
  let prisma: {
    courseQuestion: { count: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock };
    courseAnswer: { create: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      courseQuestion: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
      },
      courseAnswer: { create: jest.fn() },
    };

    const enrollmentAccess = {
      assertEnrolled: jest.fn().mockResolvedValue({ id: 'enrollment-1' }),
    };

    service = new QuestionsService(
      prisma as unknown as PrismaService,
      enrollmentAccess as unknown as EnrollmentAccessService,
    );
  });

  const whereFromLastQuery = () => prisma.courseQuestion.findMany.mock.calls[0][0].where;

  it('scopes every listing to the authenticated student', async () => {
    await service.findByCourse(COURSE, STUDENT_A, {});

    expect(whereFromLastQuery()).toMatchObject({ courseId: COURSE, customerId: STUDENT_A });
    expect(prisma.courseQuestion.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ customerId: STUDENT_A }),
    });
  });

  it('keeps the owner filter even when other filters are supplied', async () => {
    await service.findByCourse(COURSE, STUDENT_A, {
      status: QuestionStatus.OPEN,
      videoId: 'video-1',
      search: 'networking',
      page: 2,
      pageSize: 50,
    });

    expect(whereFromLastQuery()).toMatchObject({ customerId: STUDENT_A });
  });

  it('cannot be widened by anything the client sends', async () => {
    // The old `myQuestions` toggle meant a client that simply omitted it saw the
    // whole course. Unknown query keys must no longer influence the owner filter.
    await service.findByCourse(COURSE, STUDENT_A, {
      myQuestions: false,
      customerId: STUDENT_B,
    } as never);

    const where = whereFromLastQuery();
    expect(where.customerId).toBe(STUDENT_A);
    expect(where.customerId).not.toBe(STUDENT_B);
  });

  it('never lets one student reply inside another student\'s thread', async () => {
    prisma.courseQuestion.findUnique.mockResolvedValue({
      id: 'question-1',
      courseId: COURSE,
      customerId: STUDENT_A,
      status: QuestionStatus.OPEN,
    });

    await expect(
      service.createStudentAnswer('question-1', STUDENT_B, { body: 'let me in' }),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.courseAnswer.create).not.toHaveBeenCalled();
  });

  it('allows a student to continue their own thread', async () => {
    prisma.courseQuestion.findUnique.mockResolvedValue({
      id: 'question-1',
      courseId: COURSE,
      customerId: STUDENT_A,
      status: QuestionStatus.OPEN,
    });
    prisma.courseAnswer.create.mockResolvedValue({ id: 'answer-1' });

    await expect(
      service.createStudentAnswer('question-1', STUDENT_A, { body: 'following up' }),
    ).resolves.toMatchObject({ id: 'answer-1' });
  });
});
