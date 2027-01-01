import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { QuestionStatus, Prisma } from '@prisma/client';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateAnswerDto } from './dto/create-answer.dto';

interface QueryCourseQuestionsParams {
  search?: string;
  status?: QuestionStatus;
  videoId?: string;
  page?: number;
  pageSize?: number;
}

interface QueryAdminQuestionsParams {
  courseId?: string;
  search?: string;
  status?: QuestionStatus;
  isFeatured?: boolean;
  page?: number;
  pageSize?: number;
}

@Injectable()
export class QuestionsService {
  private readonly logger = new Logger(QuestionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollmentAccessService: EnrollmentAccessService,
  ) {}

  async findByCourse(
    courseId: string,
    customerId: string,
    params: QueryCourseQuestionsParams,
  ) {
    await this.enrollmentAccessService.assertEnrolled(customerId, courseId);

    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.max(1, Math.min(params.pageSize ?? 20, 100));
    const skip = (page - 1) * pageSize;

    // Q&A is a private thread between one student and the admin team — never a
    // shared course forum. The owner filter is applied unconditionally from the
    // JWT-derived customer id, so it cannot be widened by a query parameter, a
    // crafted request, or a future caller forgetting to pass a flag.
    const where: Prisma.CourseQuestionWhereInput = {
      courseId,
      customerId,
    };

    if (params.status) {
      where.status = params.status;
    }

    if (params.videoId) {
      where.videoId = params.videoId;
    }

    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { body: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.courseQuestion.count({ where }),
      this.prisma.courseQuestion.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        include: {
          customer: {
            select: { id: true, name: true, email: true },
          },
          video: {
            select: { id: true, title: true, moduleName: true },
          },
          answers: {
            orderBy: [{ isBestAnswer: 'desc' }, { createdAt: 'asc' }],
            include: {
              customer: {
                select: { id: true, name: true, email: true },
              },
              admin: {
                select: { id: true, name: true, email: true, role: true },
              },
            },
          },
          _count: {
            select: { answers: true },
          },
        },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async createQuestion(
    courseId: string,
    customerId: string,
    dto: CreateQuestionDto,
  ) {
    await this.enrollmentAccessService.assertEnrolled(customerId, courseId);

    if (dto.videoId) {
      const video = await this.prisma.recordedVideo.findFirst({
        where: { id: dto.videoId, courseId },
      });
      if (!video) {
        throw new BadRequestException('Selected video does not belong to this course');
      }
    }

    const question = await this.prisma.courseQuestion.create({
      data: {
        courseId,
        customerId,
        videoId: dto.videoId ?? null,
        title: dto.title.trim(),
        body: dto.body.trim(),
        status: QuestionStatus.OPEN,
      },
      include: {
        customer: {
          select: { id: true, name: true, email: true },
        },
        video: {
          select: { id: true, title: true, moduleName: true },
        },
        answers: true,
        _count: {
          select: { answers: true },
        },
      },
    });

    this.logger.log(`Question created: id=${question.id} course=${courseId} customer=${customerId}`);
    return question;
  }

  async createStudentAnswer(
    questionId: string,
    customerId: string,
    dto: CreateAnswerDto,
  ) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // A student may only continue their OWN thread. Without this a student
    // could post into another student's conversation with the admin simply by
    // supplying a question id they were never shown.
    if (question.customerId !== customerId) {
      throw new ForbiddenException('You do not have access to this question');
    }

    if (question.status === QuestionStatus.CLOSED) {
      throw new BadRequestException('This question is closed for new answers');
    }

    this.validateAnswerAuthor(customerId, null);

    await this.enrollmentAccessService.assertEnrolled(customerId, question.courseId);

    const answer = await this.prisma.courseAnswer.create({
      data: {
        questionId,
        customerId,
        adminId: null,
        body: dto.body.trim(),
      },
      include: {
        customer: {
          select: { id: true, name: true, email: true },
        },
        admin: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    this.logger.log(`Student answered question: id=${questionId} customer=${customerId}`);
    return answer;
  }

  async findAllAdmin(params: QueryAdminQuestionsParams) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.max(1, Math.min(params.pageSize ?? 20, 100));
    const skip = (page - 1) * pageSize;

    const where: Prisma.CourseQuestionWhereInput = {};

    if (params.courseId) {
      where.courseId = params.courseId;
    }

    if (params.status) {
      where.status = params.status;
    }

    if (params.isFeatured !== undefined) {
      where.isFeatured = params.isFeatured;
    }

    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { body: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.courseQuestion.count({ where }),
      this.prisma.courseQuestion.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        include: {
          course: {
            select: { id: true, title: true, slug: true },
          },
          customer: {
            select: { id: true, name: true, email: true },
          },
          video: {
            select: { id: true, title: true, moduleName: true },
          },
          answers: {
            orderBy: [{ isBestAnswer: 'desc' }, { createdAt: 'asc' }],
            include: {
              customer: {
                select: { id: true, name: true, email: true },
              },
              admin: {
                select: { id: true, name: true, email: true, role: true },
              },
            },
          },
          _count: {
            select: { answers: true },
          },
        },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async createAdminAnswer(
    questionId: string,
    adminId: string,
    dto: CreateAnswerDto,
  ) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    this.validateAnswerAuthor(null, adminId);

    const answer = await this.prisma.$transaction(async (tx) => {
      const created = await tx.courseAnswer.create({
        data: {
          questionId,
          adminId,
          customerId: null,
          body: dto.body.trim(),
        },
        include: {
          customer: {
            select: { id: true, name: true, email: true },
          },
          admin: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });

      // If status was OPEN, update to ANSWERED
      if (question.status === QuestionStatus.OPEN) {
        await tx.courseQuestion.update({
          where: { id: questionId },
          data: { status: QuestionStatus.ANSWERED },
        });
      }

      return created;
    });

    this.logger.log(`Admin answered question: id=${questionId} admin=${adminId}`);
    return answer;
  }

  async markBestAnswer(questionId: string, answerId: string) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
      include: { answers: true },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    const targetAnswer = question.answers.find((a) => a.id === answerId);
    if (!targetAnswer) {
      throw new NotFoundException('Answer not found for this question');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Unmark any previous best answer for this question
        await tx.courseAnswer.updateMany({
          where: { questionId, isBestAnswer: true },
          data: { isBestAnswer: false },
        });

        // Mark the selected answer as best answer
        const updated = await tx.courseAnswer.update({
          where: { id: answerId },
          data: { isBestAnswer: true },
          include: {
            customer: {
              select: { id: true, name: true, email: true },
            },
            admin: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        });

        // Ensure question status is ANSWERED
        if (question.status === QuestionStatus.OPEN) {
          await tx.courseQuestion.update({
            where: { id: questionId },
            data: { status: QuestionStatus.ANSWERED },
          });
        }

        return updated;
      });
    } catch (error) {
      const failure = error as { code?: string; message?: string };
      if (
        failure?.code === 'P2002' ||
        failure?.message?.includes('CourseAnswer_one_best_per_question_idx')
      ) {
        throw new ConflictException(
          'Another answer was designated as the best answer concurrently. Please refresh and try again.',
        );
      }
      throw error;
    }
  }

  validateAnswerAuthor(customerId?: string | null, adminId?: string | null) {
    const hasCustomer = Boolean(customerId && customerId.trim().length > 0);
    const hasAdmin = Boolean(adminId && adminId.trim().length > 0);

    if ((hasCustomer && hasAdmin) || (!hasCustomer && !hasAdmin)) {
      throw new BadRequestException(
        'Answer must have exactly one author: either a student or an admin.',
      );
    }
  }

  async toggleFeatured(questionId: string) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    return this.prisma.courseQuestion.update({
      where: { id: questionId },
      data: { isFeatured: !question.isFeatured },
    });
  }

  async updateStatus(questionId: string, status: QuestionStatus) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    return this.prisma.courseQuestion.update({
      where: { id: questionId },
      data: { status },
    });
  }

  async deleteQuestion(questionId: string) {
    const question = await this.prisma.courseQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) {
      throw new NotFoundException('Question not found');
    }

    await this.prisma.courseQuestion.delete({
      where: { id: questionId },
    });

    this.logger.log(`Question deleted: id=${questionId}`);
    return { success: true, message: 'Question deleted successfully' };
  }
}
