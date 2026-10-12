import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';

import { NotificationsService } from '../notifications/notifications.service';

export type SessionQuizStatus = 'NOT_STARTED' | 'FAILED' | 'PASSED';

@Injectable()
export class QuizzesService {
  private readonly logger = new Logger(QuizzesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollmentAccessService: EnrollmentAccessService,
    @Inject(forwardRef(() => EnrollmentsService))
    private readonly enrollmentsService: EnrollmentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ===========================================================================
  // ADMIN QUIZ CRUD
  // ===========================================================================

  async create(dto: CreateQuizDto) {
    const course = await this.prisma.course.findFirst({
      where: { id: dto.courseId, deletedAt: null },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const existing = await this.prisma.quiz.findUnique({
      where: {
        courseId_sessionNumber: {
          courseId: dto.courseId,
          sessionNumber: dto.sessionNumber,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `A quiz already exists for session ${dto.sessionNumber} in this course`,
      );
    }

    const quiz = await this.prisma.quiz.create({
      data: {
        courseId: dto.courseId,
        sessionNumber: dto.sessionNumber,
        sessionTitle: dto.sessionTitle,
        title: dto.title,
        description: dto.description,
        passingScore: dto.passingScore ?? 75.0,
        timeLimitMinutes: dto.timeLimitMinutes,
        isRequiredForCompletion: dto.isRequiredForCompletion ?? true,
        order: dto.order ?? dto.sessionNumber,
      },
      include: {
        _count: { select: { questions: true, attempts: true } },
      },
    });

    // Asynchronously dispatch content notification to enrolled students
    this.notificationsService
      .sendCourseContentAdded({
        courseId: quiz.courseId,
        contentType: 'QUIZ',
        contentId: quiz.id,
        contentTitle: quiz.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch quiz content notification: ${(err as Error).message}`,
        );
      });

    return quiz;
  }

  async findAllByCourse(courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const quizzes = await this.prisma.quiz.findMany({
      where: { courseId },
      include: {
        _count: { select: { questions: true, attempts: true } },
        questions: { select: { points: true } },
      },
      orderBy: [{ sessionNumber: 'asc' }, { order: 'asc' }],
    });

    return quizzes.map((q) => {
      const totalPoints = q.questions.reduce((sum, item) => sum + item.points, 0);
      return {
        id: q.id,
        courseId: q.courseId,
        sessionNumber: q.sessionNumber,
        sessionTitle: q.sessionTitle,
        title: q.title,
        description: q.description,
        passingScore: q.passingScore,
        timeLimitMinutes: q.timeLimitMinutes,
        isRequiredForCompletion: q.isRequiredForCompletion,
        order: q.order,
        createdAt: q.createdAt,
        updatedAt: q.updatedAt,
        questionCount: q._count.questions,
        attemptCount: q._count.attempts,
        totalPoints,
      };
    });
  }

  async findOne(id: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        _count: { select: { questions: true, attempts: true } },
        questions: {
          select: {
            id: true,
            questionNumber: true,
            sessionNumber: true,
            moduleNumber: true,
            points: true,
          },
        },
      },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    return quiz;
  }

  async update(id: string, dto: UpdateQuizDto) {
    await this.ensureQuizExists(id);

    if (dto.sessionNumber) {
      const current = await this.prisma.quiz.findUnique({ where: { id } });
      if (current && dto.sessionNumber !== current.sessionNumber) {
        const conflict = await this.prisma.quiz.findUnique({
          where: {
            courseId_sessionNumber: {
              courseId: current.courseId,
              sessionNumber: dto.sessionNumber,
            },
          },
        });
        if (conflict) {
          throw new ConflictException(
            `A quiz already exists for session ${dto.sessionNumber} in this course`,
          );
        }
      }
    }

    return this.prisma.quiz.update({
      where: { id },
      data: dto,
      include: {
        _count: { select: { questions: true, attempts: true } },
      },
    });
  }

  async remove(id: string) {
    await this.ensureQuizExists(id);
    return this.prisma.quiz.delete({ where: { id } });
  }

  // ===========================================================================
  // ADMIN QUESTION CRUD
  // ===========================================================================

  async createQuestion(quizId: string, dto: CreateQuestionDto) {
    const quiz = await this.ensureQuizExists(quizId);

    return this.prisma.quizQuestion.create({
      data: {
        quizId,
        sessionNumber: dto.sessionNumber ?? quiz.sessionNumber,
        sessionTitle: dto.sessionTitle ?? quiz.sessionTitle,
        moduleNumber: dto.moduleNumber,
        moduleTitle: dto.moduleTitle,
        questionNumber: dto.questionNumber,
        questionText: dto.questionText,
        optionA: dto.optionA,
        optionB: dto.optionB,
        optionC: dto.optionC,
        optionD: dto.optionD,
        correctOption: dto.correctOption.toUpperCase(),
        points: dto.points ?? 1,
        explanation: dto.explanation,
        referenceTime: dto.referenceTime,
        order: dto.order ?? dto.questionNumber,
      },
    });
  }

  async findQuestionsByQuiz(quizId: string) {
    await this.ensureQuizExists(quizId);
    return this.prisma.quizQuestion.findMany({
      where: { quizId },
      orderBy: [{ order: 'asc' }, { questionNumber: 'asc' }],
    });
  }

  async updateQuestion(questionId: string, dto: UpdateQuestionDto) {
    const question = await this.prisma.quizQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    return this.prisma.quizQuestion.update({
      where: { id: questionId },
      data: {
        ...dto,
        correctOption: dto.correctOption ? dto.correctOption.toUpperCase() : undefined,
      },
    });
  }

  async removeQuestion(questionId: string) {
    const question = await this.prisma.quizQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }
    return this.prisma.quizQuestion.delete({ where: { id: questionId } });
  }

  // ===========================================================================
  // STUDENT / PORTAL EXPERIENCE
  // ===========================================================================

  /**
   * Returns all session quizzes for a course with the student's status,
   * attempt count, and best score.
   */
  async getPortalQuizzesForCourse(courseId: string, customerId: string) {
    await this.enrollmentAccessService.assertEnrolled(customerId, courseId);

    const quizzes = await this.prisma.quiz.findMany({
      where: { courseId },
      include: {
        questions: {
          select: { id: true, points: true, moduleNumber: true, moduleTitle: true },
        },
        attempts: {
          where: { customerId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            attemptNumber: true,
            score: true,
            totalPoints: true,
            percentage: true,
            passed: true,
            submittedAt: true,
          },
        },
      },
      orderBy: [{ sessionNumber: 'asc' }, { order: 'asc' }],
    });

    return quizzes.map((q) => {
      const questionCount = q.questions.length;
      const totalPoints = q.questions.reduce((sum, item) => sum + item.points, 0);
      const attempts = q.attempts;
      const attemptCount = attempts.length;

      const hasPassed = attempts.some((a) => a.passed);
      const status: SessionQuizStatus = hasPassed
        ? 'PASSED'
        : attemptCount > 0
          ? 'FAILED'
          : 'NOT_STARTED';

      const bestAttempt =
        attempts.length > 0
          ? [...attempts].sort((a, b) => b.score - a.score || b.percentage - a.percentage)[0]
          : null;

      const latestAttempt = attempts[0] ?? null;

      return {
        id: q.id,
        courseId: q.courseId,
        sessionNumber: q.sessionNumber,
        sessionTitle: q.sessionTitle,
        title: q.title,
        description: q.description,
        passingScore: q.passingScore,
        timeLimitMinutes: q.timeLimitMinutes,
        isRequiredForCompletion: q.isRequiredForCompletion,
        order: q.order,
        questionCount,
        totalPoints,
        status,
        attemptCount,
        bestScore: bestAttempt?.score ?? null,
        bestPercentage: bestAttempt?.percentage ?? null,
        latestAttemptDate: latestAttempt?.submittedAt ?? null,
      };
    });
  }

  /**
   * Loads a quiz for taking.
   * SECURITY: Strips correctOption, explanation, and referenceTime.
   */
  async getPortalQuizToTake(quizId: string, customerId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: [{ order: 'asc' }, { questionNumber: 'asc' }],
          select: {
            id: true,
            sessionNumber: true,
            sessionTitle: true,
            moduleNumber: true,
            moduleTitle: true,
            questionNumber: true,
            questionText: true,
            optionA: true,
            optionB: true,
            optionC: true,
            optionD: true,
            points: true,
            order: true,
            // correctOption: EXCLUDED
            // explanation: EXCLUDED
            // referenceTime: EXCLUDED
          },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    await this.enrollmentAccessService.assertEnrolled(customerId, quiz.courseId);

    const totalPoints = quiz.questions.reduce((sum, q) => sum + q.points, 0);

    const attemptsCount = await this.prisma.quizAttempt.count({
      where: { quizId, customerId },
    });

    return {
      id: quiz.id,
      courseId: quiz.courseId,
      sessionNumber: quiz.sessionNumber,
      sessionTitle: quiz.sessionTitle,
      title: quiz.title,
      description: quiz.description,
      passingScore: quiz.passingScore,
      timeLimitMinutes: quiz.timeLimitMinutes,
      isRequiredForCompletion: quiz.isRequiredForCompletion,
      questionCount: quiz.questions.length,
      totalPoints,
      previousAttemptsCount: attemptsCount,
      questions: quiz.questions,
    };
  }

  /**
   * Submits an attempt for scoring.
   * Strictly evaluates percentage > 75.0 (75.0% fails).
   * Stores attempt and answers. Returns full review feedback.
   * Auto-completes course if all session quizzes and videos are completed.
   */
  async submitAttempt(quizId: string, customerId: string, dto: SubmitAttemptDto) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: [{ order: 'asc' }, { questionNumber: 'asc' }],
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    await this.enrollmentAccessService.assertEnrolled(customerId, quiz.courseId);

    if (quiz.questions.length === 0) {
      throw new BadRequestException('This quiz has no questions yet');
    }

    // Map submitted answers by questionId
    const submittedMap = new Map<string, string | null>();
    for (const ans of dto.answers || []) {
      submittedMap.set(ans.questionId, ans.selectedOption ? ans.selectedOption.toUpperCase() : null);
    }

    let score = 0;
    let totalPoints = 0;
    const answerRecords: Array<{
      questionId: string;
      selectedOption: string | null;
      isCorrect: boolean;
      pointsEarned: number;
      question: typeof quiz.questions[0];
    }> = [];

    for (const question of quiz.questions) {
      totalPoints += question.points;
      const selectedOption = submittedMap.get(question.id) ?? null;
      const isCorrect = selectedOption !== null && selectedOption === question.correctOption.toUpperCase();
      const pointsEarned = isCorrect ? question.points : 0;
      score += pointsEarned;

      answerRecords.push({
        questionId: question.id,
        selectedOption,
        isCorrect,
        pointsEarned,
        question,
      });
    }

    const percentage = totalPoints > 0 ? Number(((score / totalPoints) * 100).toFixed(2)) : 0;

    // STRICT PASS REQUIREMENT: strictly greater than passingScore (default 75.0)
    // 75% itself is NOT a pass.
    const passed = percentage > quiz.passingScore;

    const previousAttemptsCount = await this.prisma.quizAttempt.count({
      where: { quizId, customerId },
    });
    const attemptNumber = previousAttemptsCount + 1;

    // Persist attempt and answers in a transaction
    const attempt = await this.prisma.$transaction(async (tx) => {
      const createdAttempt = await tx.quizAttempt.create({
        data: {
          quizId,
          customerId,
          attemptNumber,
          score,
          totalPoints,
          percentage,
          passed,
          startedAt: new Date(),
          submittedAt: new Date(),
        },
      });

      await tx.quizAttemptAnswer.createMany({
        data: answerRecords.map((rec) => ({
          attemptId: createdAttempt.id,
          questionId: rec.questionId,
          selectedOption: rec.selectedOption,
          isCorrect: rec.isCorrect,
          pointsEarned: rec.pointsEarned,
        })),
      });

      return createdAttempt;
    });

    this.logger.log(
      `Quiz attempt submitted: customer=${customerId} quiz=${quizId} score=${score}/${totalPoints} (${percentage}%) passed=${passed}`,
    );

    // If this attempt passed, check if all course requirements are satisfied
    if (passed) {
      this.safeCheckCourseCompletion(customerId, quiz.courseId);
    }

    // Build review response
    return {
      attemptId: attempt.id,
      attemptNumber: attempt.attemptNumber,
      score: attempt.score,
      totalPoints: attempt.totalPoints,
      percentage: attempt.percentage,
      passed: attempt.passed,
      passingScore: quiz.passingScore,
      submittedAt: attempt.submittedAt,
      feedback: passed
        ? 'Session quiz completed successfully.'
        : 'Your score is not above 75%. Please retake this session quiz.',
      results: answerRecords.map((rec) => ({
        questionId: rec.questionId,
        questionNumber: rec.question.questionNumber,
        questionText: rec.question.questionText,
        selectedOption: rec.selectedOption,
        correctOption: rec.question.correctOption,
        isCorrect: rec.isCorrect,
        pointsEarned: rec.pointsEarned,
        explanation: rec.question.explanation,
        referenceTime: rec.question.referenceTime,
      })),
    };
  }

  /**
   * Retrieves previous attempts for a quiz by the current student.
   */
  async getPortalQuizAttempts(quizId: string, customerId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: { courseId: true },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    await this.enrollmentAccessService.assertEnrolled(customerId, quiz.courseId);

    return this.prisma.quizAttempt.findMany({
      where: { quizId, customerId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        attemptNumber: true,
        score: true,
        totalPoints: true,
        percentage: true,
        passed: true,
        startedAt: true,
        submittedAt: true,
        createdAt: true,
      },
    });
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  private async ensureQuizExists(id: string) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id } });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    return quiz;
  }

  /**
   * Checks whether all required session quizzes are passed AND all videos watched.
   * If yes, completes the enrollment automatically.
   */
  private async safeCheckCourseCompletion(customerId: string, courseId: string) {
    try {
      const enrollment = await this.prisma.enrollment.findFirst({
        where: { customerId, courseId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!enrollment) return;

      // 1. Check all videos completed
      const videos = await this.prisma.recordedVideo.findMany({
        where: { courseId },
        select: { id: true },
      });
      if (videos.length > 0) {
        const completedVideos = await this.prisma.watchProgress.count({
          where: {
            customerId,
            videoId: { in: videos.map((v) => v.id) },
            completed: true,
          },
        });
        if (completedVideos < videos.length) {
          return; // Still has uncompleted videos
        }
      }

      // 2. Check all required quizzes passed
      const quizzes = await this.prisma.quiz.findMany({
        where: { courseId, isRequiredForCompletion: true },
        select: { id: true },
      });
      if (quizzes.length > 0) {
        const passedQuizzes = await this.prisma.quizAttempt.findMany({
          where: {
            customerId,
            quizId: { in: quizzes.map((q) => q.id) },
            passed: true,
          },
          select: { quizId: true },
          distinct: ['quizId'],
        });
        if (passedQuizzes.length < quizzes.length) {
          return; // Still has unpassed required quizzes
        }
      }

      // All requirements met!
      this.logger.log(
        `All videos and quizzes completed! Triggering enrollment completion for customer=${customerId} course=${courseId}`,
      );
      await this.enrollmentsService.complete(enrollment.id);
    } catch (error) {
      this.logger.warn(
        `Failed in auto course completion check: ${(error as Error).message}`,
      );
    }
  }
}
