import { PrismaClient } from '@prisma/client';
import {
  CLAUDE_QUIZ_SESSIONS,
  CLAUDE_QUIZ_QUESTIONS,
} from './claude-quiz-data';

const prisma = new PrismaClient();

const EXPECTED_ANSWER_KEY: Record<number, string> = {
  1: 'B', 2: 'D', 3: 'C', 4: 'D', 5: 'C', 6: 'B', 7: 'D', 8: 'D', 9: 'B', 10: 'B',
  11: 'C', 12: 'D', 13: 'D', 14: 'D', 15: 'D', 16: 'A',
  17: 'A', 18: 'D',
  19: 'B', 20: 'A', 21: 'C', 22: 'B', 23: 'A', 24: 'C', 25: 'B', 26: 'B', 27: 'D', 28: 'A', 29: 'C', 30: 'B', 31: 'C', 32: 'C',
  33: 'D', 34: 'D', 35: 'D', 36: 'B', 37: 'B', 38: 'A', 39: 'A', 40: 'B', 41: 'D', 42: 'B', 43: 'C', 44: 'C',
  45: 'C', 46: 'A', 47: 'C', 48: 'B',
  49: 'A', 50: 'D', 51: 'A', 52: 'C', 53: 'B', 54: 'C', 55: 'C', 56: 'D', 57: 'D', 58: 'A',
  59: 'C', 60: 'D', 61: 'C', 62: 'D', 63: 'D', 64: 'B', 65: 'C', 66: 'C', 67: 'A', 68: 'D',
  69: 'C', 70: 'C', 71: 'B', 72: 'C', 73: 'C', 74: 'C', 75: 'C', 76: 'D',
  77: 'A', 78: 'B', 79: 'B', 80: 'C', 81: 'D', 82: 'C',
};

const EXPECTED_SESSION_COUNTS: Record<number, number> = {
  1: 10,
  2: 6,
  3: 2,
  4: 14,
  5: 12,
  6: 4,
  7: 10,
  8: 10,
  9: 8,
  10: 6,
};

export async function importClaudeQuiz(targetCourseId?: string) {
  console.log('=== CLAUDE MASTERCLASS QUIZ IMPORT ===');

  let course: { id: string; title: string } | null = null;

  if (targetCourseId) {
    course = await prisma.course.findUnique({
      where: { id: targetCourseId },
      select: { id: true, title: true },
    });
  }

  if (!course) {
    course = await prisma.course.findFirst({
      where: {
        OR: [
          { slug: 'claude-ai-masterclass' },
          { slug: 'claude-masterclass' },
          { title: { contains: 'Claude', mode: 'insensitive' } },
        ],
        deletedAt: null,
      },
      select: { id: true, title: true },
    });
  }

  if (!course) {
    console.log('Course not found by slug/title. Creating "Claude AI Masterclass" course...');
    course = await prisma.course.create({
      data: {
        title: 'Claude AI Masterclass',
        slug: 'claude-ai-masterclass',
        description: 'Comprehensive masterclass on Claude AI and agentic workflows.',
        duration: '10 sessions',
        status: 'PUBLISHED',
      },
      select: { id: true, title: true },
    });
  }

  console.log(`Target course: "${course.title}" (${course.id})`);

  // 1. Upsert the 10 Session Quizzes
  console.log('\nImporting 10 session quizzes...');
  const quizMap = new Map<number, string>();

  for (const session of CLAUDE_QUIZ_SESSIONS) {
    const quiz = await prisma.quiz.upsert({
      where: {
        courseId_sessionNumber: {
          courseId: course.id,
          sessionNumber: session.sessionNumber,
        },
      },
      update: {
        sessionTitle: session.title,
        title: `Session ${session.sessionNumber} Quiz`,
        description: session.description,
        passingScore: 75.0, // Strictly > 75%
        isRequiredForCompletion: true,
        order: session.sessionNumber,
      },
      create: {
        courseId: course.id,
        sessionNumber: session.sessionNumber,
        sessionTitle: session.title,
        title: `Session ${session.sessionNumber} Quiz`,
        description: session.description,
        passingScore: 75.0,
        isRequiredForCompletion: true,
        order: session.sessionNumber,
      },
    });

    quizMap.set(session.sessionNumber, quiz.id);
    console.log(`✓ Session ${session.sessionNumber} Quiz: "${session.title}" (ID: ${quiz.id})`);
  }

  // 2. Upsert the 82 questions
  console.log(`\nImporting ${CLAUDE_QUIZ_QUESTIONS.length} questions...`);

  for (const q of CLAUDE_QUIZ_QUESTIONS) {
    const quizId = quizMap.get(q.sessionNumber);
    if (!quizId) {
      throw new Error(`No quiz found for session ${q.sessionNumber}`);
    }

    // Check if question already exists by quizId and questionNumber
    const existing = await prisma.quizQuestion.findFirst({
      where: { quizId, questionNumber: q.questionNumber },
    });

    if (existing) {
      await prisma.quizQuestion.update({
        where: { id: existing.id },
        data: {
          sessionNumber: q.sessionNumber,
          sessionTitle: q.sessionTitle,
          moduleNumber: q.moduleNumber,
          moduleTitle: q.moduleTitle,
          questionNumber: q.questionNumber,
          questionText: q.questionText,
          optionA: q.optionA,
          optionB: q.optionB,
          optionC: q.optionC,
          optionD: q.optionD,
          correctOption: q.correctOption,
          points: 1,
          explanation: q.explanation,
          referenceTime: q.referenceTime,
          order: q.questionNumber,
        },
      });
    } else {
      await prisma.quizQuestion.create({
        data: {
          quizId,
          sessionNumber: q.sessionNumber,
          sessionTitle: q.sessionTitle,
          moduleNumber: q.moduleNumber,
          moduleTitle: q.moduleTitle,
          questionNumber: q.questionNumber,
          questionText: q.questionText,
          optionA: q.optionA,
          optionB: q.optionB,
          optionC: q.optionC,
          optionD: q.optionD,
          correctOption: q.correctOption,
          points: 1,
          explanation: q.explanation,
          referenceTime: q.referenceTime,
          order: q.questionNumber,
        },
      });
    }
  }

  console.log('✓ All 82 questions successfully upserted.');

  // 3. Validation
  console.log('\n=== RUNNING AUTOMATED VALIDATION ===');
  const allQuizzes = await prisma.quiz.findMany({
    where: { courseId: course.id },
    include: { questions: { orderBy: { questionNumber: 'asc' } } },
    orderBy: { sessionNumber: 'asc' },
  });

  const totalImportedQuestions = allQuizzes.reduce((sum, q) => sum + q.questions.length, 0);
  console.log(`Total questions in database: ${totalImportedQuestions} (Expected: 82)`);
  if (totalImportedQuestions !== 82) {
    throw new Error(`Validation failed: Expected 82 questions, found ${totalImportedQuestions}`);
  }

  // Session counts check
  for (const q of allQuizzes) {
    const expectedCount = EXPECTED_SESSION_COUNTS[q.sessionNumber];
    const actualCount = q.questions.length;
    console.log(`Session ${q.sessionNumber}: ${actualCount}/${expectedCount} questions`);
    if (actualCount !== expectedCount) {
      throw new Error(`Validation failed for Session ${q.sessionNumber}: Expected ${expectedCount}, found ${actualCount}`);
    }
  }

  // Answer key verification
  let keyErrors = 0;
  for (const q of allQuizzes) {
    for (const question of q.questions) {
      const expectedAnswer = EXPECTED_ANSWER_KEY[question.questionNumber];
      if (question.correctOption !== expectedAnswer) {
        console.error(`Answer mismatch at Question ${question.questionNumber}: DB has '${question.correctOption}', expected '${expectedAnswer}'`);
        keyErrors++;
      }
    }
  }

  if (keyErrors > 0) {
    throw new Error(`Answer key validation failed with ${keyErrors} errors!`);
  }

  console.log('✓ Answer key validation: 100% MATCH (0 errors across all 82 questions).');
  console.log('\n=== IMPORT & VALIDATION COMPLETED SUCCESSFULLY ===\n');

  return {
    courseId: course.id,
    courseTitle: course.title,
    quizzesCount: allQuizzes.length,
    questionsCount: totalImportedQuestions,
  };
}

if (require.main === module) {
  importClaudeQuiz()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Import failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
