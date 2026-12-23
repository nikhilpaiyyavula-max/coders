import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAssessmentSummary,
  formatTimer,
  gradeObjectiveQuestion,
} from './assessment';

test('formatTimer formats mm:ss cleanly and clamps negative values', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(125), '02:05');
  assert.equal(formatTimer(-12), '00:00');
});

test('gradeObjectiveQuestion grades MCQ and True/False deterministically', () => {
  const mcq = gradeObjectiveQuestion(
    {
      id: 'q1',
      type: 'mcq',
      prompt: 'Time complexity of binary search?',
      options: ['O(n)', 'O(log n)', 'O(n^2)', 'O(1)'],
      correctAnswer: 'O(log n)',
      explanation: 'Each step halves the search range.',
      topic: 'Searching',
    },
    '  o(log n) '
  );
  assert.equal(mcq.isCorrect, true);
  assert.equal(mcq.scoreEarned, 1);
  assert.equal(mcq.evaluationMethod, 'deterministic');

  const tf = gradeObjectiveQuestion(
    {
      id: 'q2',
      type: 'true_false',
      prompt: 'TCP is connectionless.',
      options: ['True', 'False'],
      correctAnswer: 'False',
      explanation: 'TCP uses a three-way handshake.',
      topic: 'Networking',
    },
    'true'
  );
  assert.equal(tf.isCorrect, false);
  assert.equal(tf.scoreEarned, 0);
});

test('calculateAssessmentSummary computes percentage and AI-assisted counts', () => {
  const summary = calculateAssessmentSummary([
    {
      questionId: 'q1', prompt: 'p1', type: 'mcq', topic: 'T1',
      userAnswer: 'A', correctAnswer: 'A', isCorrect: true, scoreEarned: 1,
      feedback: 'ok', explanation: 'e', evaluationMethod: 'deterministic',
    },
    {
      questionId: 'q2', prompt: 'p2', type: 'short_answer', topic: 'T2',
      userAnswer: 'partial', correctAnswer: 'full', isCorrect: false, scoreEarned: 0.5,
      feedback: 'partial', explanation: 'e', evaluationMethod: 'ai_assisted',
    },
  ]);

  assert.equal(summary.totalQuestions, 2);
  assert.equal(summary.earnedPoints, 1.5);
  assert.equal(summary.percentage, 75);
  assert.equal(summary.aiAssistedCount, 1);
});
