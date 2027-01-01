import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { QuestionsService } from './questions.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { CreateAnswerDto } from './dto/create-answer.dto';
import { UpdateQuestionStatusDto } from './dto/update-question-status.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role, QuestionStatus } from '@prisma/client';

@ApiTags('Questions')
@Controller()
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  // ---------------------------------------------------------------------------
  // Student Endpoints
  // ---------------------------------------------------------------------------

  @Roles(Role.CUSTOMER)
  @Get('courses/:courseId/questions')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Student] List course questions' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: QuestionStatus })
  @ApiQuery({ name: 'videoId', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  findByCourse(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
    @Query('search') search?: string,
    @Query('status') status?: QuestionStatus,
    @Query('videoId') videoId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    // `customerId` comes from the verified JWT, never from the request body or
    // query string. The old `myQuestions` toggle is deliberately gone: results
    // are always scoped to the authenticated student.
    return this.questionsService.findByCourse(courseId, customerId, {
      search,
      status,
      videoId,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });
  }

  @Roles(Role.CUSTOMER)
  @Post('courses/:courseId/questions')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Student] Ask a question in a course' })
  createQuestion(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.questionsService.createQuestion(courseId, customerId, dto);
  }

  @Roles(Role.CUSTOMER)
  @Post('questions/:questionId/answers')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Student] Reply to a question' })
  createStudentAnswer(
    @Param('questionId') questionId: string,
    @CurrentUser('id') customerId: string,
    @Body() dto: CreateAnswerDto,
  ) {
    return this.questionsService.createStudentAnswer(questionId, customerId, dto);
  }

  // ---------------------------------------------------------------------------
  // Admin Endpoints
  // ---------------------------------------------------------------------------

  @Roles(Role.ADMIN)
  @Get('admin/questions')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] List questions across courses' })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: QuestionStatus })
  @ApiQuery({ name: 'isFeatured', required: false, type: Boolean })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  findAllAdmin(
    @Query('courseId') courseId?: string,
    @Query('search') search?: string,
    @Query('status') status?: QuestionStatus,
    @Query('isFeatured') isFeatured?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.questionsService.findAllAdmin({
      courseId,
      search,
      status,
      isFeatured: isFeatured !== undefined ? isFeatured === 'true' || isFeatured === '1' : undefined,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });
  }

  @Roles(Role.ADMIN)
  @Post('admin/questions/:questionId/answers')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Answer a question' })
  createAdminAnswer(
    @Param('questionId') questionId: string,
    @CurrentUser('id') adminId: string,
    @Body() dto: CreateAnswerDto,
  ) {
    return this.questionsService.createAdminAnswer(questionId, adminId, dto);
  }

  @Roles(Role.ADMIN)
  @Post('admin/questions/:questionId/answers/:answerId/best')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Mark answer as best answer' })
  markBestAnswer(
    @Param('questionId') questionId: string,
    @Param('answerId') answerId: string,
  ) {
    return this.questionsService.markBestAnswer(questionId, answerId);
  }

  @Roles(Role.ADMIN)
  @Patch('admin/questions/:questionId/feature')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Toggle featured state of a question' })
  toggleFeatured(@Param('questionId') questionId: string) {
    return this.questionsService.toggleFeatured(questionId);
  }

  @Roles(Role.ADMIN)
  @Patch('admin/questions/:questionId/status')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Update question status (OPEN, ANSWERED, CLOSED)' })
  updateStatus(
    @Param('questionId') questionId: string,
    @Body() dto: UpdateQuestionStatusDto,
  ) {
    return this.questionsService.updateStatus(questionId, dto.status);
  }

  @Roles(Role.ADMIN)
  @Delete('admin/questions/:questionId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Admin] Delete a question' })
  deleteQuestion(@Param('questionId') questionId: string) {
    return this.questionsService.deleteQuestion(questionId);
  }
}
