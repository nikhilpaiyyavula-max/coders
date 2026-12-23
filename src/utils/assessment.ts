import type { AssessmentQuestion, GradedQuestionResult } from '../types/studyai';

export function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function gradeObjectiveQuestion(
  question: AssessmentQuestion,
  userAnswer: string
): GradedQuestionResult {
  const cleanedUser = normalizeAnswer(userAnswer);
  const cleanedCorrect = normalizeAnswer(question.correctAnswer);

  let isCorrect = false;
  if (question.type === 'true_false') {
    const mapBool = (v: string) => {
      if (v === 'true' || v === 't' || v === 'yes') return 'true';
      if (v === 'false' || v === 'f' || v === 'no') return 'false';
      return v;
    };
    isCorrect = mapBool(cleanedUser) === mapBool(cleanedCorrect);
  } else {
    isCorrect = cleanedUser.length > 0 && cleanedUser === cleanedCorrect;
  }

  return {
    questionId: question.id,
    prompt: question.prompt,
    type: question.type,
    topic: question.topic,
    userAnswer: userAnswer.trim(),
    correctAnswer: question.correctAnswer,
    isCorrect,
    scoreEarned: isCorrect ? 1 : 0,
    feedback: isCorrect
      ? 'Correct answer.'
      : cleanedUser.length === 0
      ? 'No answer submitted.'
      : `Incorrect. Expected: ${question.correctAnswer}.`,
    explanation: question.explanation,
    evaluationMethod: 'deterministic',
  };
}

export function calculateAssessmentSummary(breakdown: GradedQuestionResult[]): {
  totalQuestions: number;
  earnedPoints: number;
  percentage: number;
  aiAssistedCount: number;
} {
  const totalQuestions = breakdown.length;
  const earnedPoints = Number(
    breakdown.reduce((sum, item) => sum + Math.max(0, Math.min(1, item.scoreEarned)), 0).toFixed(2)
  );
  const percentage =
    totalQuestions > 0 ? Number(((earnedPoints / totalQuestions) * 100).toFixed(1)) : 0;
  const aiAssistedCount = breakdown.filter((item) => item.evaluationMethod === 'ai_assisted').length;

  return { totalQuestions, earnedPoints, percentage, aiAssistedCount };
}

export function isValidQuestion(q: Partial<AssessmentQuestion>): q is AssessmentQuestion {
  if (!q.id || !q.prompt || !q.correctAnswer || !q.type) return false;
  if (q.type === 'mcq' && (!Array.isArray(q.options) || q.options.length < 2)) return false;
  return true;
}
