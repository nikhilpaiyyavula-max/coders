import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as LineChartIcon, Wand2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import type { AnalyticsData, AssessmentResult } from '../../types/studyai';
import {
  Button,
  EmptyState,
  InlineError,
  LoadingState,
  MarkdownContent,
  PageHeader,
  Surface,
} from '../ui/Primitives';

interface DashboardPayload {
  analytics: AnalyticsData;
  recentAssessments: AssessmentResult[];
}

export function AnalyticsPage() {
  const { theme, dashboardRevision, setRoute } = useApp();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [recLoading, setRecLoading] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch<DashboardPayload>('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, dashboardRevision]);

  const handleGenerateRecommendations = async () => {
    setError('');
    setRecLoading(true);
    try {
      const res = await apiFetch<{ recommendations: string }>('/api/analytics/recommendations', {
        method: 'POST',
      });
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recommendations.');
    } finally {
      setRecLoading(false);
    }
  };

  if (loading) return <LoadingState label="Computing your learning analytics..." />;
  if (!data) return <InlineError message={error || 'Analytics unavailable.'} onRetry={() => void load()} />;

  const { analytics, recentAssessments } = data;
  const hasAnyData =
    analytics.totalStudyHours > 0 ||
    analytics.completedTasks > 0 ||
    analytics.completedLessons > 0 ||
    analytics.averageScore !== null;

  const axisColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.14)' : 'rgba(71,85,105,0.14)';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Analytics"
        description="Dynamic performance metrics computed directly from your logged study sessions, completed tasks, lessons, and assessments."
        actions={
          <Button onClick={() => void handleGenerateRecommendations()} loading={recLoading} disabled={!hasAnyData}>
            <Wand2 className="w-4 h-4" aria-hidden="true" />
            AI Recommendations
          </Button>
        }
      />

      {error && <InlineError message={error} />}

      {recommendations && (
        <Surface className="p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
            Personalized study recommendations
          </h2>
          <MarkdownContent content={recommendations} />
        </Surface>
      )}

      {!hasAnyData ? (
        <EmptyState
          icon={<LineChartIcon className="w-5 h-5" />}
          title="No analytics recorded yet"
          description="We never fabricate student statistics. Log a study session, finish a task, or complete a practice assessment to unlock real charts and AI advice."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setRoute('dashboard')}>Log Study Session</Button>
              <Button variant="secondary" onClick={() => setRoute('assessments')}>
                Take Assessment
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Surface className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Overall study time</p>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {analytics.totalStudyHours}h
              </p>
            </Surface>
            <Surface className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Assessment accuracy</p>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {analytics.accuracyPercent === null ? '—' : `${analytics.accuracyPercent}%`}
              </p>
            </Surface>
            <Surface className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Task completion</p>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {analytics.totalTasks > 0
                  ? `${Math.round((analytics.completedTasks / analytics.totalTasks) * 100)}%`
                  : '—'}
              </p>
            </Surface>
            <Surface className="p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Consistency (30 days)</p>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {analytics.consistencyDays} / 30d
              </p>
            </Surface>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface className="p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Monthly activity (4-week rolling)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.monthlyActivity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="week" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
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
                    <Area type="monotone" dataKey="hours" name="Study hours" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.2} />
                    <Area type="monotone" dataKey="tasksCompleted" name="Tasks done" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Surface>

            <Surface className="p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Subject-wise performance
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.subjectPerformance} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="subject" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                        borderColor: theme === 'dark' ? '#334155' : '#E2E8F0',
                        borderRadius: 10,
                      }}
                    />
                    <Bar dataKey="avgScore" name="Avg score %" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="studyHours" name="Hours" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Surface>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface className="p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Topic strengths (≥ 70% accuracy)
              </h2>
              {analytics.topicStrengths.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Complete practice assessments to identify strong topics.
                </p>
              ) : (
                <ul className="space-y-2.5 text-sm">
                  {analytics.topicStrengths.map((t) => (
                    <li key={`${t.subject}-${t.topic}`} className="flex justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="text-slate-800 dark:text-slate-200">{t.topic} · <span className="text-xs text-slate-500">{t.subject}</span></span>
                      <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                        {t.accuracy}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Surface>

            <Surface className="p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Topics requiring improvement (&lt; 70%)
              </h2>
              {analytics.topicWeaknesses.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No weak topics flagged yet based on recorded assessment items.
                </p>
              ) : (
                <ul className="space-y-2.5 text-sm">
                  {analytics.topicWeaknesses.map((t) => (
                    <li key={`${t.subject}-${t.topic}`} className="flex justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="text-slate-800 dark:text-slate-200">{t.topic} · <span className="text-xs text-slate-500">{t.subject}</span></span>
                      <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                        {t.accuracy}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Surface>
          </div>

          {recentAssessments.length > 0 && (
            <Surface className="p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Assessment history
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Topic</th>
                      <th className="py-2 px-3 font-medium">Subject</th>
                      <th className="py-2 px-3 font-medium text-right">Score</th>
                      <th className="py-2 pl-3 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {recentAssessments.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{a.topic}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{a.subject}</td>
                        <td className="py-2.5 px-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-violet-600 dark:text-cyan-400">
                          {a.percentage}%
                        </td>
                        <td className="py-2.5 pl-3 text-right text-xs text-slate-500 tabular-nums">
                          {a.completedAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>
          )}
        </>
      )}
    </div>
  );
}
