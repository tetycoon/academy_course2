import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { QuizzesService } from './quizzes.service';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';

@ApiTags('Quizzes')
@Roles(Role.ADMIN)
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  // ===========================================================================
  // ADMIN ENDPOINTS
  // ===========================================================================

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a session quiz' })
  @ApiResponse({ status: 201, description: 'Quiz created' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 409, description: 'Quiz already exists for this session' })
  create(@Body() dto: CreateQuizDto) {
    return this.quizzesService.create(dto);
  }

  @Get('course/:courseId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List quizzes for a course' })
  @ApiResponse({ status: 200, description: 'Quizzes found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findAllByCourse(@Param('courseId') courseId: string) {
    return this.quizzesService.findAllByCourse(courseId);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get a quiz by ID' })
  @ApiResponse({ status: 200, description: 'Quiz found' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  findOne(@Param('id') id: string) {
    return this.quizzesService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a quiz' })
  @ApiResponse({ status: 200, description: 'Quiz updated' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  update(@Param('id') id: string, @Body() dto: UpdateQuizDto) {
    return this.quizzesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a quiz' })
  @ApiResponse({ status: 200, description: 'Quiz deleted' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  remove(@Param('id') id: string) {
    return this.quizzesService.remove(id);
  }

  // ===========================================================================
  // ADMIN QUESTION ENDPOINTS
  // ===========================================================================

  @Post(':quizId/questions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Add a question to a quiz' })
  @ApiResponse({ status: 201, description: 'Question created' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  createQuestion(
    @Param('quizId') quizId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.quizzesService.createQuestion(quizId, dto);
  }

  @Get(':quizId/questions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List all questions for a quiz' })
  @ApiResponse({ status: 200, description: 'Questions found' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  findQuestionsByQuiz(@Param('quizId') quizId: string) {
    return this.quizzesService.findQuestionsByQuiz(quizId);
  }

  @Patch('questions/:questionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a question' })
  @ApiResponse({ status: 200, description: 'Question updated' })
  @ApiResponse({ status: 404, description: 'Question not found' })
  updateQuestion(
    @Param('questionId') questionId: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.quizzesService.updateQuestion(questionId, dto);
  }

  @Delete('questions/:questionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a question' })
  @ApiResponse({ status: 200, description: 'Question deleted' })
  @ApiResponse({ status: 404, description: 'Question not found' })
  removeQuestion(@Param('questionId') questionId: string) {
    return this.quizzesService.removeQuestion(questionId);
  }

  // ===========================================================================
  // PORTAL / STUDENT ENDPOINTS
  // ===========================================================================

  @Roles(Role.CUSTOMER)
  @Get('portal/course/:courseId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] List session quizzes for an enrolled course' })
  @ApiResponse({ status: 200, description: 'Session quizzes returned with student status' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  getPortalQuizzesForCourse(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.quizzesService.getPortalQuizzesForCourse(courseId, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('portal/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: '[Customer] Load quiz questions to take (answers stripped for security)',
  })
  @ApiResponse({ status: 200, description: 'Quiz details and questions returned' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  getPortalQuizToTake(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.quizzesService.getPortalQuizToTake(id, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Post('portal/:id/attempt')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Submit quiz attempt for server-side grading' })
  @ApiResponse({ status: 200, description: 'Attempt scored and review returned' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  submitAttempt(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.quizzesService.submitAttempt(id, customerId, dto);
  }

  @Roles(Role.CUSTOMER)
  @Get('portal/:id/attempts')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get own attempt history for a quiz' })
  @ApiResponse({ status: 200, description: 'Attempt history returned' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  getPortalQuizAttempts(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.quizzesService.getPortalQuizAttempts(id, customerId);
  }
}
