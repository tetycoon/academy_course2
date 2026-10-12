import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { QuizzesService } from './quizzes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { NotificationsService } from '../notifications/notifications.service';

type MockPrisma = {
  course: { findFirst: jest.Mock };
  quiz: {
    create: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  quizQuestion: {
    create: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  quizAttempt: {
    create: jest.Mock;
    findMany: jest.Mock;
    findFirst: jest.Mock;
    count: jest.Mock;
  };
  quizAttemptAnswer: {
    createMany: jest.Mock;
  };
  enrollment: {
    findFirst: jest.Mock;
  };
  recordedVideo: {
    findMany: jest.Mock;
  };
  watchProgress: {
    count: jest.Mock;
  };
  $transaction: jest.Mock;
};

type MockEnrollmentAccess = {
  assertEnrolled: jest.Mock;
};

type MockEnrollmentsService = {
  complete: jest.Mock;
};

describe('QuizzesService', () => {
  let service: QuizzesService;
  let prisma: MockPrisma;
  let enrollmentAccess: MockEnrollmentAccess;
  let enrollmentsService: MockEnrollmentsService;

  beforeEach(async () => {
    prisma = {
      course: { findFirst: jest.fn() },
      quiz: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      quizQuestion: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      quizAttempt: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
      },
      quizAttemptAnswer: {
        createMany: jest.fn(),
      },
      enrollment: { findFirst: jest.fn() },
      recordedVideo: { findMany: jest.fn() },
      watchProgress: { count: jest.fn() },
      $transaction: jest.fn((cb) => cb(prisma)),
    };

    enrollmentAccess = {
      assertEnrolled: jest.fn().mockResolvedValue(undefined),
    };

    enrollmentsService = {
      complete: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuizzesService,
        { provide: PrismaService, useValue: prisma },
        { provide: EnrollmentAccessService, useValue: enrollmentAccess },
        { provide: EnrollmentsService, useValue: enrollmentsService },
        {
          provide: NotificationsService,
          useValue: { sendCourseContentAdded: jest.fn(() => Promise.resolve({ count: 1 })) },
        },
      ],
    }).compile();

    service = module.get<QuizzesService>(QuizzesService);
  });

  describe('Admin Quiz CRUD', () => {
    it('creates a quiz successfully', async () => {
      prisma.course.findFirst.mockResolvedValueOnce({ id: 'course-1' });
      prisma.quiz.findUnique.mockResolvedValueOnce(null);
      prisma.quiz.create.mockResolvedValueOnce({
        id: 'quiz-1',
        courseId: 'course-1',
        sessionNumber: 1,
        title: 'Session 1 Quiz',
      });

      const result = await service.create({
        courseId: 'course-1',
        sessionNumber: 1,
        sessionTitle: 'Intro',
        title: 'Session 1 Quiz',
      });

      expect(result.id).toBe('quiz-1');
      expect(prisma.quiz.create).toHaveBeenCalled();
    });

    it('throws ConflictException on duplicate session quiz', async () => {
      prisma.course.findFirst.mockResolvedValueOnce({ id: 'course-1' });
      prisma.quiz.findUnique.mockResolvedValueOnce({ id: 'existing-quiz' });

      await expect(
        service.create({
          courseId: 'course-1',
          sessionNumber: 1,
          sessionTitle: 'Intro',
          title: 'Session 1 Quiz',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException when course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.create({
          courseId: 'invalid-course',
          sessionNumber: 1,
          sessionTitle: 'Intro',
          title: 'Session 1 Quiz',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates a quiz', async () => {
      prisma.quiz.findUnique.mockResolvedValue({ id: 'quiz-1', courseId: 'c-1', sessionNumber: 1 });
      prisma.quiz.update.mockResolvedValueOnce({ id: 'quiz-1', title: 'Updated Title' });

      const res = await service.update('quiz-1', { title: 'Updated Title' });
      expect(res.title).toBe('Updated Title');
    });

    it('removes a quiz', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce({ id: 'quiz-1' });
      prisma.quiz.delete.mockResolvedValueOnce({ id: 'quiz-1' });

      const res = await service.remove('quiz-1');
      expect(res.id).toBe('quiz-1');
    });
  });

  describe('Admin Question CRUD', () => {
    it('creates a question under a quiz', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce({ id: 'quiz-1', sessionNumber: 1, sessionTitle: 'Intro' });
      prisma.quizQuestion.create.mockResolvedValueOnce({ id: 'q-1', questionNumber: 1 });

      const res = await service.createQuestion('quiz-1', {
        sessionNumber: 1,
        questionNumber: 1,
        questionText: 'What is Claude?',
        optionA: 'A',
        optionB: 'B',
        optionC: 'C',
        optionD: 'D',
        correctOption: 'B',
      });

      expect(res.id).toBe('q-1');
      expect(prisma.quizQuestion.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ correctOption: 'B', points: 1 }),
        }),
      );
    });

    it('updates a question', async () => {
      prisma.quizQuestion.findUnique.mockResolvedValueOnce({ id: 'q-1' });
      prisma.quizQuestion.update.mockResolvedValueOnce({ id: 'q-1', correctOption: 'C' });

      const res = await service.updateQuestion('q-1', { correctOption: 'c' });
      expect(res.correctOption).toBe('C');
      expect(prisma.quizQuestion.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ correctOption: 'C' }),
        }),
      );
    });

    it('deletes a question', async () => {
      prisma.quizQuestion.findUnique.mockResolvedValueOnce({ id: 'q-1' });
      prisma.quizQuestion.delete.mockResolvedValueOnce({ id: 'q-1' });

      const res = await service.removeQuestion('q-1');
      expect(res.id).toBe('q-1');
    });
  });

  describe('Portal Security & Taking Quiz', () => {
    it('strips correctOption, explanation, and referenceTime from student quiz questions', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce({
        id: 'quiz-1',
        courseId: 'course-1',
        sessionNumber: 1,
        title: 'Session 1 Quiz',
        passingScore: 75.0,
        questions: [
          {
            id: 'q-1',
            sessionNumber: 1,
            questionNumber: 1,
            questionText: 'Sample question?',
            optionA: 'Option A',
            optionB: 'Option B',
            optionC: 'Option C',
            optionD: 'Option D',
            points: 1,
            order: 1,
          },
        ],
      });
      prisma.quizAttempt.count.mockResolvedValueOnce(0);

      const quizData = await service.getPortalQuizToTake('quiz-1', 'customer-1');

      expect(quizData.questions).toHaveLength(1);
      const q = quizData.questions[0] as unknown as Record<string, unknown>;
      expect(q.correctOption).toBeUndefined();
      expect(q.explanation).toBeUndefined();
      expect(q.referenceTime).toBeUndefined();
      expect(q.questionText).toBe('Sample question?');
      expect(enrollmentAccess.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
    });

    it('throws ForbiddenException if student is not enrolled', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce({
        id: 'quiz-1',
        courseId: 'course-1',
        questions: [],
      });
      enrollmentAccess.assertEnrolled.mockRejectedValueOnce(
        new ForbiddenException('You are not enrolled in this course'),
      );

      await expect(service.getPortalQuizToTake('quiz-1', 'unauth-customer')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Strict Pass Requirement & Boundary Scoring', () => {
    function mockQuizWithQuestions(questionCount: number) {
      const questions = [];
      for (let i = 1; i <= questionCount; i++) {
        questions.push({
          id: `q-${i}`,
          quizId: 'quiz-1',
          questionNumber: i,
          questionText: `Question ${i}`,
          correctOption: 'B',
          points: 1,
          explanation: `Explanation ${i}`,
          referenceTime: '01:00',
        });
      }
      return {
        id: 'quiz-1',
        courseId: 'course-1',
        sessionNumber: 1,
        passingScore: 75.0,
        questions,
      };
    }

    async function testScore(questionCount: number, correctCount: number) {
      const quiz = mockQuizWithQuestions(questionCount);
      prisma.quiz.findUnique.mockResolvedValueOnce(quiz);
      prisma.quizAttempt.count.mockResolvedValueOnce(0);
      prisma.quizAttempt.create.mockImplementationOnce(({ data }: { data: Record<string, unknown> }) => ({
        id: 'att-1',
        ...data,
      }));
      prisma.quizAttemptAnswer.createMany.mockResolvedValueOnce({ count: questionCount });
      prisma.enrollment.findFirst.mockResolvedValue(null);

      const answers = [];
      for (let i = 1; i <= questionCount; i++) {
        answers.push({
          questionId: `q-${i}`,
          selectedOption: i <= correctCount ? 'B' : 'A',
        });
      }

      return service.submitAttempt('quiz-1', 'cust-1', { answers });
    }

    it('10 questions: 7/10 = 70% FAILS', async () => {
      const res = await testScore(10, 7);
      expect(res.score).toBe(7);
      expect(res.totalPoints).toBe(10);
      expect(res.percentage).toBe(70);
      expect(res.passed).toBe(false);
      expect(res.feedback).toContain('not above 75%');
    });

    it('10 questions: 8/10 = 80% PASSES', async () => {
      const res = await testScore(10, 8);
      expect(res.score).toBe(8);
      expect(res.totalPoints).toBe(10);
      expect(res.percentage).toBe(80);
      expect(res.passed).toBe(true);
      expect(res.feedback).toContain('completed successfully');
    });

    it('6 questions: 4/6 = 66.67% FAILS', async () => {
      const res = await testScore(6, 4);
      expect(res.percentage).toBe(66.67);
      expect(res.passed).toBe(false);
    });

    it('6 questions: 5/6 = 83.33% PASSES', async () => {
      const res = await testScore(6, 5);
      expect(res.percentage).toBe(83.33);
      expect(res.passed).toBe(true);
    });

    it('2 questions: 1/2 = 50% FAILS', async () => {
      const res = await testScore(2, 1);
      expect(res.percentage).toBe(50);
      expect(res.passed).toBe(false);
    });

    it('2 questions: 2/2 = 100% PASSES', async () => {
      const res = await testScore(2, 2);
      expect(res.percentage).toBe(100);
      expect(res.passed).toBe(true);
    });

    it('14 questions: 10/14 = 71.43% FAILS', async () => {
      const res = await testScore(14, 10);
      expect(res.percentage).toBe(71.43);
      expect(res.passed).toBe(false);
    });

    it('14 questions: 11/14 = 78.57% PASSES', async () => {
      const res = await testScore(14, 11);
      expect(res.percentage).toBe(78.57);
      expect(res.passed).toBe(true);
    });

    it('12 questions: 9/12 = 75.0% FAILS (STRICT > 75% RULE)', async () => {
      const res = await testScore(12, 9);
      expect(res.percentage).toBe(75);
      expect(res.passed).toBe(false);
    });

    it('12 questions: 10/12 = 83.33% PASSES', async () => {
      const res = await testScore(12, 10);
      expect(res.percentage).toBe(83.33);
      expect(res.passed).toBe(true);
    });

    it('4 questions: 3/4 = 75.0% FAILS (STRICT > 75% RULE)', async () => {
      const res = await testScore(4, 3);
      expect(res.percentage).toBe(75);
      expect(res.passed).toBe(false);
    });

    it('4 questions: 4/4 = 100% PASSES', async () => {
      const res = await testScore(4, 4);
      expect(res.percentage).toBe(100);
      expect(res.passed).toBe(true);
    });

    it('8 questions: 6/8 = 75.0% FAILS (STRICT > 75% RULE)', async () => {
      const res = await testScore(8, 6);
      expect(res.percentage).toBe(75);
      expect(res.passed).toBe(false);
    });

    it('8 questions: 7/8 = 87.5% PASSES', async () => {
      const res = await testScore(8, 7);
      expect(res.percentage).toBe(87.5);
      expect(res.passed).toBe(true);
    });
  });

  describe('Course Completion Integration', () => {
    it('triggers course auto-complete when all session quizzes and videos are completed', async () => {
      const quiz = {
        id: 'quiz-10',
        courseId: 'course-1',
        sessionNumber: 10,
        passingScore: 75.0,
        questions: [
          {
            id: 'q-1',
            correctOption: 'B',
            points: 1,
            questionNumber: 1,
            questionText: 'Test',
          },
        ],
      };

      prisma.quiz.findUnique.mockResolvedValueOnce(quiz);
      prisma.quizAttempt.count.mockResolvedValueOnce(0);
      prisma.quizAttempt.create.mockResolvedValueOnce({
        id: 'att-10',
        score: 1,
        totalPoints: 1,
        percentage: 100,
        passed: true,
      });
      prisma.quizAttemptAnswer.createMany.mockResolvedValueOnce({ count: 1 });

      // In safeCheckCourseCompletion:
      prisma.enrollment.findFirst.mockResolvedValueOnce({ id: 'enr-1' });
      prisma.recordedVideo.findMany.mockResolvedValueOnce([{ id: 'v-1' }, { id: 'v-2' }]);
      prisma.watchProgress.count.mockResolvedValueOnce(2); // all 2 videos completed
      prisma.quiz.findMany.mockResolvedValueOnce([{ id: 'quiz-1' }, { id: 'quiz-10' }]);
      prisma.quizAttempt.findMany.mockResolvedValueOnce([{ quizId: 'quiz-1' }, { quizId: 'quiz-10' }]);

      await service.submitAttempt('quiz-10', 'cust-1', {
        answers: [{ questionId: 'q-1', selectedOption: 'B' }],
      });

      // Wait a tick for async completion check
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(enrollmentsService.complete).toHaveBeenCalledWith('enr-1');
    });

    it('does NOT trigger course auto-complete if some session quizzes remain unpassed', async () => {
      const quiz = {
        id: 'quiz-1',
        courseId: 'course-1',
        sessionNumber: 1,
        passingScore: 75.0,
        questions: [
          {
            id: 'q-1',
            correctOption: 'B',
            points: 1,
            questionNumber: 1,
            questionText: 'Test',
          },
        ],
      };

      prisma.quiz.findUnique.mockResolvedValueOnce(quiz);
      prisma.quizAttempt.count.mockResolvedValueOnce(0);
      prisma.quizAttempt.create.mockResolvedValueOnce({
        id: 'att-1',
        score: 1,
        totalPoints: 1,
        percentage: 100,
        passed: true,
      });
      prisma.quizAttemptAnswer.createMany.mockResolvedValueOnce({ count: 1 });

      prisma.enrollment.findFirst.mockResolvedValueOnce({ id: 'enr-1' });
      prisma.recordedVideo.findMany.mockResolvedValueOnce([{ id: 'v-1' }]);
      prisma.watchProgress.count.mockResolvedValueOnce(1);
      prisma.quiz.findMany.mockResolvedValueOnce([{ id: 'quiz-1' }, { id: 'quiz-2' }]);
      prisma.quizAttempt.findMany.mockResolvedValueOnce([{ quizId: 'quiz-1' }]); // quiz-2 not passed yet

      await service.submitAttempt('quiz-1', 'cust-1', {
        answers: [{ questionId: 'q-1', selectedOption: 'B' }],
      });

      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(enrollmentsService.complete).not.toHaveBeenCalled();
    });

    it('triggers course auto-complete when all REQUIRED quizzes are passed even if optional quizzes exist', async () => {
      const quiz = {
        id: 'quiz-1',
        courseId: 'course-1',
        sessionNumber: 1,
        passingScore: 75.0,
        questions: [
          {
            id: 'q-1',
            correctOption: 'B',
            points: 1,
            questionNumber: 1,
            questionText: 'Test',
          },
        ],
      };

      prisma.quiz.findUnique.mockResolvedValueOnce(quiz);
      prisma.quizAttempt.count.mockResolvedValueOnce(0);
      prisma.quizAttempt.create.mockResolvedValueOnce({
        id: 'att-1',
        score: 1,
        totalPoints: 1,
        percentage: 100,
        passed: true,
      });
      prisma.quizAttemptAnswer.createMany.mockResolvedValueOnce({ count: 1 });

      prisma.enrollment.findFirst.mockResolvedValueOnce({ id: 'enr-1' });
      prisma.recordedVideo.findMany.mockResolvedValueOnce([{ id: 'v-1' }]);
      prisma.watchProgress.count.mockResolvedValueOnce(1);
      // safeCheckCourseCompletion filters by isRequiredForCompletion: true, so only required quizzes are returned
      prisma.quiz.findMany.mockResolvedValueOnce([{ id: 'quiz-1' }]);
      prisma.quizAttempt.findMany.mockResolvedValueOnce([{ quizId: 'quiz-1' }]);

      await service.submitAttempt('quiz-1', 'cust-1', {
        answers: [{ questionId: 'q-1', selectedOption: 'B' }],
      });

      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(prisma.quiz.findMany).toHaveBeenCalledWith({
        where: { courseId: 'course-1', isRequiredForCompletion: true },
        select: { id: true },
      });
      expect(enrollmentsService.complete).toHaveBeenCalledWith('enr-1');
    });
  });

  describe('Attempt History & Retakes', () => {
    it('returns all attempts for a student ordered by createdAt desc', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce({ id: 'quiz-1', courseId: 'course-1' });
      prisma.quizAttempt.findMany.mockResolvedValueOnce([
        { id: 'att-2', attemptNumber: 2, score: 8, totalPoints: 10, percentage: 80, passed: true },
        { id: 'att-1', attemptNumber: 1, score: 6, totalPoints: 10, percentage: 60, passed: false },
      ]);

      const attempts = await service.getPortalQuizAttempts('quiz-1', 'cust-1');

      expect(attempts).toHaveLength(2);
      expect(attempts[0].attemptNumber).toBe(2);
      expect(attempts[1].attemptNumber).toBe(1);
      expect(enrollmentAccess.assertEnrolled).toHaveBeenCalledWith('cust-1', 'course-1');
    });
  });
});
