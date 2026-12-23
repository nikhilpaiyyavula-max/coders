import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStreak, computeAnalytics } from './analytics';

test('calculateStreak returns 0 for empty history', () => {
  assert.equal(calculateStreak([], new Date('2026-12-22T10:00:00Z')), 0);
});

test('calculateStreak counts consecutive days ending today or yesterday', () => {
  const ref = new Date('2026-12-22T10:00:00Z');
  assert.equal(calculateStreak(['2026-12-22', '2026-12-21', '2026-12-20'], ref), 3);
  assert.equal(calculateStreak(['2026-12-21', '2026-12-20'], ref), 2);
  assert.equal(calculateStreak(['2026-12-19', '2026-12-18'], ref), 0);
});

test('computeAnalytics returns truthful empty metrics for a new student', () => {
  const data = computeAnalytics({
    dailyGoalHours: 3,
    preferredSubjects: ['Algorithms', 'DBMS'],
    sessions: [],
    tasks: [],
    lessons: [],
    notes: [],
    assessments: [],
    documents: [],
    enrollments: [],
    referenceDate: new Date('2026-12-22T10:00:00Z'),
  });

  assert.equal(data.totalStudyHours, 0);
  assert.equal(data.completedLessons, 0);
  assert.equal(data.averageScore, null);
  assert.equal(data.accuracyPercent, null);
  assert.equal(data.learningStreakDays, 0);
  assert.equal(data.subjectPerformance.length, 0);
  assert.equal(data.recentActivities.length, 0);
  assert.equal(data.weeklyHours.length, 7);
});

test('computeAnalytics aggregates study hours, accuracy, strengths and weaknesses', () => {
  const ref = new Date('2026-12-22T10:00:00Z');
  const data = computeAnalytics({
    dailyGoalHours: 2,
    preferredSubjects: ['OS'],
    sessions: [
      { id: 's1', userId: 'u1', subject: 'OS', topic: 'Scheduling', minutes: 90, date: '2026-12-22', createdAt: '2026-12-22T09:00:00Z' },
      { id: 's2', userId: 'u1', subject: 'OS', topic: 'Memory', minutes: 30, date: '2026-12-21', createdAt: '2026-12-21T09:00:00Z' },
    ],
    tasks: [
      { id: 't1', userId: 'u1', title: 'Read paging chapter', subject: 'OS', topic: 'Paging', dueDate: '2026-12-22', durationMinutes: 45, priority: 'high', kind: 'study', completed: true, completedAt: '2026-12-22T08:00:00Z', createdAt: '2026-12-20T08:00:00Z' },
    ],
    lessons: [],
    notes: [],
    assessments: [
      {
        id: 'a1',
        userId: 'u1',
        assessmentId: 'ad1',
        subject: 'OS',
        topic: 'Core OS',
        difficulty: 'intermediate',
        totalQuestions: 2,
        earnedPoints: 1,
        percentage: 50,
        durationSeconds: 180,
        aiAssistedCount: 0,
        performanceFeedback: 'Review paging',
        completedAt: '2026-12-22T09:30:00Z',
        breakdown: [
          { questionId: 'q1', prompt: 'Q1', type: 'mcq', topic: 'Scheduling', userAnswer: 'A', correctAnswer: 'A', isCorrect: true, scoreEarned: 1, feedback: 'ok', explanation: 'e', evaluationMethod: 'deterministic' },
          { questionId: 'q2', prompt: 'Q2', type: 'mcq', topic: 'Deadlocks', userAnswer: 'B', correctAnswer: 'C', isCorrect: false, scoreEarned: 0, feedback: 'no', explanation: 'e', evaluationMethod: 'deterministic' },
        ],
      },
    ],
    documents: [],
    enrollments: [],
    referenceDate: ref,
  });

  assert.equal(data.totalStudyHours, 2);
  assert.equal(data.learningStreakDays, 2);
  assert.equal(data.averageScore, 50);
  assert.equal(data.accuracyPercent, 50);
  assert.equal(data.topicStrengths[0].topic, 'Scheduling');
  assert.equal(data.topicWeaknesses[0].topic, 'Deadlocks');
});
