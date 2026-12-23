import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Database,
  FolderGit2,
  NotebookPen,
  Plus,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import type { AnalyticsData, AssessmentResult, StudyTask } from '../../types/studyai';
import {
  Button,
  EmptyState,
  InlineError,
  LoadingState,
  PageHeader,
  Surface,
  inputClass,
  labelClass,
} from '../ui/Primitives';

interface DashboardResponse {
  analytics: AnalyticsData;
  todayTasks?: StudyTask[];
  upcomingTasks: StudyTask[];
  courseProgress?: {
    savedLessons: number;
    enrolledProjects: number;
    indexedDocuments: number;
    notesCount: number;
  };
  recentAssessments?: AssessmentResult[];
}

export function DashboardPage() {
  const { user, setRoute, notify, dashboardRevision, bumpDashboard, theme } = useApp();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showLogModal, setShowLogModal] = useState(false);

  // Quick study session log
  const [logSubject, setLogSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [logTopic, setLogTopic] = useState('');
  const [logMinutes, setLogMinutes] = useState(45);
  const [savingLog, setSavingLog] = useState(false);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch<DashboardResponse>('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, dashboardRevision]);

  const handleToggleTask = async (task: StudyTask) => {
    try {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: !task.completed }),
      });
      notify(`Marked "${task.title}" as complete.`, 'success');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update task.', 'error');
    }
  };

  const handleLogSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLog(true);
    try {
      await apiFetch('/api/study-sessions', {
        method: 'POST',
        body: JSON.stringify({
          subject: logSubject,
          topic: logTopic,
          minutes: Number(logMinutes),
        }),
      });
      setShowLogModal(false);
      setLogTopic('');
      setLogMinutes(45);
      notify('Study session logged.', 'success');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log session.', 'error');
    } finally {
      setSavingLog(false);
    }
  };

  if (loading) return <LoadingState label="Loading your dashboard..." />;
  if (error || !data) {
    return <InlineError message={error || 'Dashboard unavailable.'} onRetry={() => void loadDashboard()} />;
  }

  const { analytics, upcomingTasks } = data;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTasks =
    data.todayTasks ?? upcomingTasks.filter((t) => !t.completed && t.dueDate <= todayStr);
  const courseProgress = data.courseProgress ?? {
    savedLessons: analytics.completedLessons,
    enrolledProjects: 0,
    indexedDocuments: 0,
    notesCount: 0,
  };
  const recentAssessments = data.recentAssessments ?? [];

  const dailyGoalMins = Math.max(30, Math.round(analytics.dailyGoalHours * 60));
  const dailyPct = Math.min(100, Math.round((analytics.todayStudyMinutes / dailyGoalMins) * 100));
  const axisColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.14)' : 'rgba(71,85,105,0.14)';
  const firstName = user?.profile.name.split(' ')[0] || 'Student';

  const progressTiles = [
    {
      label: 'AI Lessons',
      value: courseProgress.savedLessons,
      hint: 'Saved in Courses',
      icon: BookOpen,
      route: 'courses' as const,
      accent: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Projects',
      value: courseProgress.enrolledProjects,
      hint: 'Active enrollments',
      icon: FolderGit2,
      route: 'projects' as const,
      accent: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      label: 'Knowledge Docs',
      value: courseProgress.indexedDocuments,
      hint: 'Indexed for RAG',
      icon: Database,
      route: 'rag' as const,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Study Notes',
      value: courseProgress.notesCount,
      hint: 'Manual & AI notes',
      icon: NotebookPen,
      route: 'notes' as const,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description={`${user?.profile.degree || 'Student'} · ${user?.profile.branch || 'General'} · ${user?.profile.semester || 'Active term'}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowLogModal(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Log Study Session
            </Button>
            <Button onClick={() => setRoute('tutor')}>
              Open AI Tutor
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </>
        }
      />

      {/* Daily Study Goal Bar */}
      <Surface className="p-5 transition-transform duration-200 hover:-translate-y-0.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily learning goal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {analytics.todayStudyMinutes === 0
                ? 'No study sessions logged today yet.'
                : `${analytics.todayStudyMinutes} min completed toward your ${analytics.dailyGoalHours} hr daily target.`}
            </p>
          </div>
          <span className="font-[family-name:var(--font-mono)] text-sm font-semibold tabular-nums text-violet-600 dark:text-cyan-400">
            {dailyPct}%
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all duration-500 ease-out"
            style={{ width: `${dailyPct}%` }}
          />
        </div>
      </Surface>

      {/* Primary KPI Grid (Real data only) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface className="p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300/70 dark:hover:border-violet-700/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total study hours</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {analytics.totalStudyHours}h
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.totalStudyHours === 0 ? 'Log your first session' : `${analytics.todayStudyMinutes}m today`}
          </p>
        </Surface>

        <Surface className="p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300/70 dark:hover:border-cyan-700/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed lessons</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {analytics.completedLessons}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.completedTasks} / {analytics.totalTasks} tasks done
          </p>
        </Surface>

        <Surface className="p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300/70 dark:hover:border-violet-700/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average assessment</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {analytics.averageScore === null ? '—' : `${analytics.averageScore}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.averageScore === null ? 'No quizzes taken yet' : `${analytics.accuracyPercent}% accuracy`}
          </p>
        </Surface>

        <Surface className="p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300/70 dark:hover:border-cyan-700/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Learning streak</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {analytics.learningStreakDays}d
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.consistencyDays} active day{analytics.consistencyDays === 1 ? '' : 's'} (30d)
          </p>
        </Surface>
      </div>

      {/* Course Progress & Assessments Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-6 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Course &amp; workspace progress
            </h2>
            <button
              type="button"
              onClick={() => setRoute('courses')}
              className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Browse courses
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            {progressTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={() => setRoute(tile.route)}
                  className="text-left p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090F1E] hover:border-violet-400/60 dark:hover:border-cyan-500/50 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`w-4 h-4 ${tile.accent}`} aria-hidden="true" />
                    <span className="font-[family-name:var(--font-mono)] text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {tile.value}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {tile.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tile.hint}</p>
                </button>
              );
            })}
          </div>
        </Surface>

        <Surface className="lg:col-span-6 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Assessments
            </h2>
            <button
              type="button"
              onClick={() => setRoute('assessments')}
              className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Start quiz
            </button>
          </div>
          {recentAssessments.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-5 h-5" />}
              title="Ready for your next practice test"
              description="Generate a timed AI assessment on any topic—or launch a quiz straight from an uploaded PDF."
              action={
                <Button size="sm" onClick={() => setRoute('assessments')}>
                  Take Practice Assessment
                </Button>
              }
            />
          ) : (
            <ul className="space-y-3.5">
              {recentAssessments.slice(0, 4).map((res) => (
                <li
                  key={res.id}
                  className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090F1E]"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {res.topic}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-xs font-semibold tabular-nums text-violet-600 dark:text-cyan-400 shrink-0">
                      {res.percentage}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {res.subject} · {res.earnedPoints}/{res.totalQuestions} · {res.completedAt.slice(0, 10)}
                  </p>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        res.percentage >= 75
                          ? 'bg-emerald-500'
                          : res.percentage >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(4, res.percentage)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Weekly performance
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Study hours · Last 7 days</span>
          </div>
          {analytics.totalStudyHours === 0 ? (
            <EmptyState
              icon={<Clock className="w-5 h-5" />}
              title="No weekly hours yet"
              description="Log a study session to see your real daily study distribution populate here."
              action={
                <Button size="sm" variant="secondary" onClick={() => setShowLogModal(true)}>
                  Log First Session
                </Button>
              }
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.weeklyHours} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: theme === 'dark' ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.05)' }}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                      borderRadius: 10,
                      color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
                    }}
                  />
                  <Bar dataKey="hours" name="Hours" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Subject mastery
            </h2>
            <button
              type="button"
              onClick={() => setRoute('analytics')}
              className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Full analytics
            </button>
          </div>
          {analytics.subjectPerformance.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-5 h-5" />}
              title="No subject data yet"
              description="Complete tasks, log study time, or take practice tests to compare performance across subjects."
              action={
                <Button size="sm" variant="secondary" onClick={() => setRoute('assessments')}>
                  Take Assessment
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {analytics.subjectPerformance.slice(0, 5).map((item) => (
                <div key={item.subject}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-2">
                      {item.subject}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {item.assessments > 0 ? `${item.avgScore}%` : `${item.studyHours}h`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-500 transition-all duration-500"
                      style={{
                        width: `${Math.max(
                          6,
                          item.assessments > 0 ? item.avgScore : Math.min(100, item.taskRate || item.studyHours * 20)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>

      {/* Today's Tasks & Upcoming, Recent Activity, Recommended Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {todayTasks.length > 0 ? "Today's tasks" : 'Upcoming tasks'}
            </h2>
            <button
              type="button"
              onClick={() => setRoute('planner')}
              className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Manage planner
            </button>
          </div>
          {upcomingTasks.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="No tasks scheduled yet"
              description="Generate a personalized weekly plan or add tasks manually in the Study Planner."
              action={
                <Button size="sm" onClick={() => setRoute('planner')}>
                  Open Planner
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {(todayTasks.length > 0 ? todayTasks : upcomingTasks).map((task) => {
                const isDueNow = task.dueDate <= todayStr;
                return (
                  <li key={task.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleTask(task)}
                      aria-label={`Mark ${task.title} complete`}
                      className="mt-0.5 text-slate-400 hover:text-emerald-500 transition-colors cursor-pointer shrink-0"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {task.subject} ·{' '}
                        <span className={isDueNow ? 'text-amber-600 dark:text-amber-400 font-medium' : ''}>
                          {task.dueDate === todayStr ? 'Due today' : `Due ${task.dueDate}`}
                        </span>{' '}
                        · {task.durationMinutes} min
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>

        <Surface className="lg:col-span-4 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Recent activity
          </h2>
          {analytics.recentActivities.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Actions such as saving notes, uploading RAG documents, finishing quizzes, or logging study sessions will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {analytics.recentActivities.slice(0, 6).map((act) => (
                <li key={act.id} className="py-2.5">
                  <p className="text-sm text-slate-800 dark:text-slate-200 font-medium truncate">
                    {act.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {act.subtitle} · {act.timestamp.slice(0, 10)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        <Surface className="lg:col-span-3 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Recommended topics
          </h2>
          {analytics.recommendedTopics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Add subjects in your profile to receive tailored study recommendations.
            </p>
          ) : (
            <ul className="space-y-3">
              {analytics.recommendedTopics.map((topic) => (
                <li
                  key={topic}
                  className="text-sm text-slate-700 dark:text-slate-300 pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-0 last:pb-0"
                >
                  <p>{topic}</p>
                  <button
                    type="button"
                    onClick={() => setRoute('courses')}
                    className="mt-1 text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Generate lesson
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Log Study Session Modal */}
      {showLogModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 glass-surface"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200 dark:border-slate-700 p-6 shadow-2xl animate-panel-in">
            <div className="flex items-center justify-between mb-4">
              <h2 id="log-session-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                Log study session
              </h2>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLogSession} className="space-y-4">
              <div>
                <label htmlFor="log-subject" className={labelClass}>Subject</label>
                <select
                  id="log-subject"
                  value={logSubject}
                  onChange={(e) => setLogSubject(e.target.value)}
                  className={inputClass}
                >
                  {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS])).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="log-topic" className={labelClass}>Topic studied (optional)</label>
                <input
                  id="log-topic"
                  value={logTopic}
                  onChange={(e) => setLogTopic(e.target.value)}
                  placeholder="e.g. Dynamic Programming"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="log-minutes" className={labelClass}>Duration (minutes)</label>
                <input
                  id="log-minutes"
                  type="number"
                  min={5}
                  max={600}
                  required
                  value={logMinutes}
                  onChange={(e) => setLogMinutes(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowLogModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={savingLog}>
                  Save Session
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
