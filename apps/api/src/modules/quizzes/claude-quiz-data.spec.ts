import {
  CLAUDE_QUIZ_SESSIONS,
  CLAUDE_QUIZ_QUESTIONS,
} from './scripts/claude-quiz-data';

describe('Authoritative Claude Masterclass Quiz Dataset Validation', () => {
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

  it('contains exactly 10 sessions', () => {
    expect(CLAUDE_QUIZ_SESSIONS).toHaveLength(10);
    for (let i = 1; i <= 10; i++) {
      expect(CLAUDE_QUIZ_SESSIONS[i - 1].sessionNumber).toBe(i);
    }
  });

  it('contains exactly 82 questions', () => {
    expect(CLAUDE_QUIZ_QUESTIONS).toHaveLength(82);
  });

  it('validates session distribution matches requirements exactly', () => {
    const distribution: Record<number, number> = {};
    for (const q of CLAUDE_QUIZ_QUESTIONS) {
      distribution[q.sessionNumber] = (distribution[q.sessionNumber] || 0) + 1;
    }

    for (let session = 1; session <= 10; session++) {
      expect(distribution[session]).toBe(EXPECTED_SESSION_COUNTS[session]);
    }
  });

  it('validates each question has 4 options, 1 point, explanation, reference time', () => {
    for (const q of CLAUDE_QUIZ_QUESTIONS) {
      expect(q.questionText.trim().length).toBeGreaterThan(5);
      expect(q.optionA.trim().length).toBeGreaterThan(0);
      expect(q.optionB.trim().length).toBeGreaterThan(0);
      expect(q.optionC.trim().length).toBeGreaterThan(0);
      expect(q.optionD.trim().length).toBeGreaterThan(0);
      expect(['A', 'B', 'C', 'D']).toContain(q.correctOption);
      expect(q.points).toBe(1);
      expect(q.explanation.trim().length).toBeGreaterThan(5);
      expect(q.referenceTime.trim().length).toBeGreaterThan(0);
    }
  });

  it('validates 100% agreement with the authoritative answer key (0 mismatches)', () => {
    for (const q of CLAUDE_QUIZ_QUESTIONS) {
      const expected = EXPECTED_ANSWER_KEY[q.questionNumber];
      expect(q.correctOption).toBe(expected);
    }
  });
});
