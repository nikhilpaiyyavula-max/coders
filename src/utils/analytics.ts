import type {
  AnalyticsData,
  AssessmentResult,
  DashboardActivity,
  DocumentRecord,
  LessonRecord,
  NoteRecord,
  ProjectEnrollment,
  StudySession,
  StudyTask,
} from '../types/studyai';

export interface AnalyticsInput {
  dailyGoalHours: number;
  preferredSubjects: string[];
  sessions: StudySession[];
  tasks: StudyTask[];
  lessons: LessonRecord[];
  notes: NoteRecord[];
  assessments: AssessmentResult[];
  documents: DocumentRecord[];
  enrollments: ProjectEnrollment[];
  referenceDate?: Date;
}

export function toDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateStreak(activeDates: string[], referenceDate = new Date()): number {
  const uniqueDates = new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (uniqueDates.size === 0) return 0;

  const cursor = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate())
  );

  // Allow streak to stay alive if user studied today OR yesterday
  const todayKey = toDateKey(cursor);
  if (!uniqueDates.has(todayKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!uniqueDates.has(toDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (uniqueDates.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function computeAnalytics(input: AnalyticsInput): AnalyticsData {
  const now = input.referenceDate ?? new Date();
  const todayKey = toDateKey(now);

  const totalMinutes = input.sessions.reduce((sum, s) => sum + Math.max(0, s.minutes), 0);
  const totalStudyHours = Number((totalMinutes / 60).toFixed(1));
  const todayStudyMinutes = input.sessions
    .filter((s) => s.date === todayKey)
    .reduce((sum, s) => sum + Math.max(0, s.minutes), 0);

  const completedTasks = input.tasks.filter((t) => t.completed).length;
  const totalTasks = input.tasks.length;
  const completedLessons = input.lessons.length;

  const averageScore =
    input.assessments.length > 0
      ? Number(
          (
            input.assessments.reduce((sum, a) => sum + a.percentage, 0) /
            input.assessments.length
          ).toFixed(1)
        )
      : null;

  let totalQuestions = 0;
  let totalEarned = 0;
  for (const result of input.assessments) {
    totalQuestions += result.totalQuestions;
    totalEarned += result.earnedPoints;
  }
  const accuracyPercent =
    totalQuestions > 0 ? Number(((totalEarned / totalQuestions) * 100).toFixed(1)) : null;

  // Gather active calendar dates from real user records
  const activeDates: string[] = [
    ...input.sessions.map((s) => s.date),
    ...input.tasks.filter((t) => t.completed && t.completedAt).map((t) => (t.completedAt as string).slice(0, 10)),
    ...input.assessments.map((a) => a.completedAt.slice(0, 10)),
    ...input.lessons.map((l) => l.createdAt.slice(0, 10)),
    ...input.notes.map((n) => n.createdAt.slice(0, 10)),
  ];

  const learningStreakDays = calculateStreak(activeDates, now);

  // Rolling 30-day consistency count
  const thirtyDaysAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const consistencyDays = new Set(
    activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= toDateKey(thirtyDaysAgo) && d <= todayKey)
  ).size;

  // Weekly study hours (last 7 days ending today)
  const weeklyHours: AnalyticsData['weeklyHours'] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset)
    );
    const key = toDateKey(dayDate);
    const minutes = input.sessions
      .filter((s) => s.date === key)
      .reduce((sum, s) => sum + Math.max(0, s.minutes), 0);
    weeklyHours.push({
      day: DAY_LABELS[dayDate.getUTCDay()],
      date: key,
      hours: Number((minutes / 60).toFixed(2)),
    });
  }

  // 4-week rolling monthly activity
  const monthlyActivity: AnalyticsData['monthlyActivity'] = [];
  for (let weekIdx = 3; weekIdx >= 0; weekIdx -= 1) {
    const endOffset = weekIdx * 7;
    const startOffset = endOffset + 6;
    const startDate = toDateKey(
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - startOffset))
    );
    const endDate = toDateKey(
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - endOffset))
    );
    const mins = input.sessions
      .filter((s) => s.date >= startDate && s.date <= endDate)
      .reduce((sum, s) => sum + Math.max(0, s.minutes), 0);
    const tasksDone = input.tasks.filter((t) => {
      if (!t.completed || !t.completedAt) return false;
      const d = t.completedAt.slice(0, 10);
      return d >= startDate && d <= endDate;
    }).length;
    const assessCount = input.assessments.filter((a) => {
      const d = a.completedAt.slice(0, 10);
      return d >= startDate && d <= endDate;
    }).length;

    monthlyActivity.push({
      week: weekIdx === 0 ? 'This week' : `${weekIdx}w ago`,
      hours: Number((mins / 60).toFixed(1)),
      tasksCompleted: tasksDone,
      assessments: assessCount,
    });
  }

  // Subject-wise performance aggregation (only subjects with real records)
  const subjectMap = new Map<
    string,
    { scores: number[]; minutes: number; taskTotal: number; taskDone: number }
  >();
  const ensureSubject = (name: string) => {
    const key = name.trim() || 'General';
    if (!subjectMap.has(key)) {
      subjectMap.set(key, { scores: [], minutes: 0, taskTotal: 0, taskDone: 0 });
    }
    return subjectMap.get(key)!;
  };

  for (const s of input.sessions) {
    ensureSubject(s.subject).minutes += Math.max(0, s.minutes);
  }
  for (const a of input.assessments) {
    ensureSubject(a.subject).scores.push(a.percentage);
  }
  for (const t of input.tasks) {
    const bucket = ensureSubject(t.subject);
    bucket.taskTotal += 1;
    if (t.completed) bucket.taskDone += 1;
  }

  const subjectPerformance: AnalyticsData['subjectPerformance'] = Array.from(subjectMap.entries())
    .map(([subject, stats]) => ({
      subject,
      avgScore:
        stats.scores.length > 0
          ? Number((stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length).toFixed(1))
          : 0,
      studyHours: Number((stats.minutes / 60).toFixed(1)),
      assessments: stats.scores.length,
      taskRate: stats.taskTotal > 0 ? Math.round((stats.taskDone / stats.taskTotal) * 100) : 0,
    }))
    .sort((a, b) => b.studyHours + b.assessments * 2 - (a.studyHours + a.assessments * 2));

  // Topic strengths & weaknesses from actual assessment breakdowns
  const topicMap = new Map<string, { subject: string; topic: string; earned: number; attempts: number }>();
  for (const result of input.assessments) {
    for (const item of result.breakdown) {
      const topicName = item.topic?.trim() || result.topic;
      const key = `${result.subject}::${topicName}`;
      if (!topicMap.has(key)) {
        topicMap.set(key, { subject: result.subject, topic: topicName, earned: 0, attempts: 0 });
      }
      const entry = topicMap.get(key)!;
      entry.earned += item.scoreEarned;
      entry.attempts += 1;
    }
  }

  const topicStats = Array.from(topicMap.values()).map((entry) => ({
    topic: entry.topic,
    subject: entry.subject,
    accuracy: Number(((entry.earned / entry.attempts) * 100).toFixed(1)),
    attempts: entry.attempts,
  }));

  const topicStrengths = topicStats
    .filter((t) => t.accuracy >= 70)
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 5);

  const topicWeaknesses = topicStats
    .filter((t) => t.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  // Recommended topics: prioritize weak topics, then incomplete task topics, then student preferred subjects
  const recommendedSet = new Set<string>();
  for (const w of topicWeaknesses) recommendedSet.add(`${w.subject}: ${w.topic}`);
  for (const t of input.tasks.filter((task) => !task.completed).slice(0, 4)) {
    recommendedSet.add(`${t.subject}: ${t.topic || t.title}`);
  }
  if (recommendedSet.size === 0) {
    for (const subj of input.preferredSubjects.slice(0, 3)) {
      recommendedSet.add(`${subj}: Core fundamentals & practice`);
    }
  }

  // Recent activities combined chronologically
  const activities: DashboardActivity[] = [
    ...input.sessions.map((s) => ({
      id: `session-${s.id}`,
      type: 'session' as const,
      title: `Logged ${s.minutes} min study session`,
      subtitle: `${s.subject}${s.topic ? ` · ${s.topic}` : ''}`,
      timestamp: s.createdAt,
    })),
    ...input.tasks.map((t) => ({
      id: `task-${t.id}`,
      type: 'task' as const,
      title: t.completed ? `Completed: ${t.title}` : `Scheduled: ${t.title}`,
      subtitle: `${t.subject} · Due ${t.dueDate}`,
      timestamp: t.completedAt ?? t.createdAt,
    })),
    ...input.notes.map((n) => ({
      id: `note-${n.id}`,
      type: 'note' as const,
      title: `Note saved: ${n.title}`,
      subtitle: n.subject,
      timestamp: n.updatedAt,
    })),
    ...input.lessons.map((l) => ({
      id: `lesson-${l.id}`,
      type: 'lesson' as const,
      title: `Lesson generated: ${l.title}`,
      subtitle: `${l.subject} · ${l.difficulty}`,
      timestamp: l.createdAt,
    })),
    ...input.assessments.map((a) => ({
      id: `assess-${a.id}`,
      type: 'assessment' as const,
      title: `Assessment completed: ${a.topic}`,
      subtitle: `${a.subject} · ${a.percentage}%`,
      timestamp: a.completedAt,
    })),
    ...input.documents.map((d) => ({
      id: `doc-${d.id}`,
      type: 'document' as const,
      title: `Document indexed: ${d.name}`,
      subtitle: `${d.subject} · ${d.chunkCount} chunk${d.chunkCount === 1 ? '' : 's'}`,
      timestamp: d.uploadedAt,
    })),
    ...input.enrollments.map((e) => ({
      id: `proj-${e.id}`,
      type: 'project' as const,
      title: `Enrolled in project`,
      subtitle: e.projectId,
      timestamp: e.enrolledAt,
    })),
  ]
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
    .slice(0, 8);

  return {
    totalStudyHours,
    dailyGoalHours: input.dailyGoalHours || 2,
    todayStudyMinutes,
    completedLessons,
    completedTasks,
    totalTasks,
    averageScore,
    accuracyPercent,
    learningStreakDays,
    weeklyHours,
    monthlyActivity,
    subjectPerformance,
    topicStrengths,
    topicWeaknesses,
    consistencyDays,
    recommendedTopics: Array.from(recommendedSet).slice(0, 5),
    recentActivities: activities,
  };
}
