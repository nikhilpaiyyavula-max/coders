import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import { formatTimer } from '../../utils/assessment';
import type {
  AssessmentDraft,
  AssessmentResult,
  DifficultyLevel,
  QuestionType,
} from '../../types/studyai';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineError,
  PageHeader,
  Surface,
  inputClass,
  labelClass,
} from '../ui/Primitives';

export function AssessmentsPage() {
  const { user, notify, bumpDashboard } = useApp();
  const [view, setView] = useState<'setup' | 'taking' | 'result' | 'history'>('setup');
  const [results, setResults] = useState<AssessmentResult[]>([]);
  const [error, setError] = useState('');

  // Setup config
  const [subject, setSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [questionCount, setQuestionCount] = useState(5);
  const [questionTypes, setQuestionTypes] = useState<QuestionType[]>([
    'mcq',
    'true_false',
    'short_answer',
  ]);
  const [generating, setGenerating] = useState(false);

  // Active test state
  const [draft, setDraft] = useState<AssessmentDraft | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [activeResult, setActiveResult] = useState<AssessmentResult | null>(null);

  const timerRef = useRef<number | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiFetch<{ results: AssessmentResult[] }>('/api/assessments/results');
      setResults(res.results);
    } catch {
      // handled softly
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const submitAssessment = useCallback(
    async (forceDraft?: AssessmentDraft) => {
      const target = forceDraft ?? draft;
      if (!target || submitting) return;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setConfirmSubmit(false);
      setSubmitting(true);
      setError('');

      try {
        const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const res = await apiFetch<{ result: AssessmentResult }>('/api/assessments/submit', {
          method: 'POST',
          body: JSON.stringify({
            assessmentId: target.id,
            subject: target.subject,
            topic: target.topic,
            difficulty: target.difficulty,
            durationSeconds,
            questions: target.questions,
            answers,
          }),
        });
        setActiveResult(res.result);
        setResults((prev) => [res.result, ...prev]);
        setDraft(null);
        setView('result');
        notify(`Assessment scored: ${res.result.percentage}%`, 'success');
        bumpDashboard();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to grade assessment.');
      } finally {
        setSubmitting(false);
      }
    },
    [draft, submitting, startedAt, answers, notify, bumpDashboard]
  );

  // Countdown timer
  useEffect(() => {
    if (view !== 'taking' || !draft) return;
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          void submitAssessment(draft);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [view, draft, submitAssessment]);

  const toggleType = (t: QuestionType) => {
    setQuestionTypes((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((x) => x !== t) : prev;
      }
      return [...prev, t];
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch<{ assessment: AssessmentDraft }>('/api/assessments/generate', {
        method: 'POST',
        body: JSON.stringify({
          subject,
          topic: topic.trim(),
          difficulty,
          questionCount: Number(questionCount),
          questionTypes,
        }),
      });
      setDraft(res.assessment);
      setCurrentIdx(0);
      setAnswers({});
      setSecondsLeft(res.assessment.durationMinutes * 60);
      setStartedAt(Date.now());
      setView('taking');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate assessment.');
    } finally {
      setGenerating(false);
    }
  };

  const currentQuestion = draft?.questions[currentIdx];
  const answeredCount = draft
    ? draft.questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Tests & Assessments"
        description="Generate timed assessments with MCQ, True/False, and short-answer questions. Objective questions are scored deterministically; short answers are clearly marked as AI-assisted."
        actions={
          view !== 'taking' && (
            <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1426]">
              <button
                type="button"
                onClick={() => setView('setup')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  view === 'setup'
                    ? 'bg-white dark:bg-[#1A2540] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                New Test
              </button>
              <button
                type="button"
                onClick={() => setView('history')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  view === 'history'
                    ? 'bg-white dark:bg-[#1A2540] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                History ({results.length})
              </button>
            </div>
          )
        }
      />

      {error && <InlineError message={error} />}

      {view === 'setup' && (
        <Surface className="p-6 max-w-2xl">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Configure practice test
          </h2>
          <form onSubmit={handleGenerate} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="asm-subject" className={labelClass}>Subject</label>
                <select
                  id="asm-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className={inputClass}
                >
                  {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS])).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asm-topic" className={labelClass}>Topic</label>
                <input
                  id="asm-topic"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Virtual memory & paging"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="asm-diff" className={labelClass}>Difficulty</label>
                <select
                  id="asm-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className={inputClass}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label htmlFor="asm-count" className={labelClass}>Number of questions</label>
                <input
                  id="asm-count"
                  type="number"
                  min={3}
                  max={15}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <span className={labelClass}>Question types (select at least one)</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {(
                  [
                    { id: 'mcq', label: 'Multiple choice' },
                    { id: 'true_false', label: 'True or false' },
                    { id: 'short_answer', label: 'Short answer' },
                  ] as const
                ).map((t) => {
                  const active = questionTypes.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleType(t.id)}
                      aria-pressed={active}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                        active
                          ? 'bg-violet-600/15 border-violet-500 text-violet-700 dark:text-violet-300'
                          : 'bg-slate-50 dark:bg-[#090F1E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button type="submit" size="lg" loading={generating}>
              Start Practice Test
            </Button>
          </form>
        </Surface>
      )}

      {view === 'taking' && draft && currentQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Surface className="lg:col-span-8 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {draft.subject} · {draft.topic} · Question {currentIdx + 1} of {draft.questions.length}
                </p>
                <p className="text-xs text-violet-600 dark:text-cyan-400 mt-0.5 capitalize">
                  {currentQuestion.type.replace('_', ' ')} · {currentQuestion.topic}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                <Clock className="w-4 h-4 text-cyan-500" aria-hidden="true" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            </div>

            <h2 className="text-lg font-medium text-slate-900 dark:text-white leading-relaxed">
              {currentQuestion.prompt}
            </h2>

            {currentQuestion.type === 'short_answer' ? (
              <div>
                <label htmlFor="short-ans-input" className={labelClass}>
                  Your answer (evaluated with AI assistance upon submission)
                </label>
                <textarea
                  id="short-ans-input"
                  rows={5}
                  value={answers[currentQuestion.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                  }
                  placeholder="Write a clear, concise explanation..."
                  className={inputClass}
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                {(currentQuestion.options ?? ['True', 'False']).map((option) => {
                  const selected = answers[currentQuestion.id] === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }))
                      }
                      aria-pressed={selected}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-violet-600/12 border-violet-500 text-slate-900 dark:text-white font-medium'
                          : 'bg-slate-50 dark:bg-[#090F1E] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="secondary"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                Previous
              </Button>
              {currentIdx < draft.questions.length - 1 ? (
                <Button onClick={() => setCurrentIdx((i) => Math.min(draft.questions.length - 1, i + 1))}>
                  Next Question
                </Button>
              ) : (
                <Button onClick={() => setConfirmSubmit(true)} loading={submitting}>
                  Submit Test
                </Button>
              )}
            </div>
          </Surface>

          <Surface className="lg:col-span-4 p-5 space-y-4 h-fit">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Question navigator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {answeredCount} / {draft.questions.length} answered
              </p>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {draft.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = (answers[q.id] ?? '').trim().length > 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-10 rounded-lg text-xs font-[family-name:var(--font-mono)] tabular-nums border cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-violet-600 text-white border-violet-600 font-semibold'
                        : isAnswered
                        ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300'
                        : 'bg-slate-50 dark:bg-[#090F1E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <Button
              variant="secondary"
              className="w-full"
              loading={submitting}
              onClick={() => setConfirmSubmit(true)}
            >
              Finish & Submit
            </Button>
          </Surface>
        </div>
      )}

      {view === 'result' && activeResult && (
        <div className="space-y-6">
          <Surface className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeResult.subject} · {activeResult.topic} · <span className="capitalize">{activeResult.difficulty}</span>
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                  Final score:{' '}
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-violet-600 dark:text-cyan-400">
                    {activeResult.percentage}%
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {activeResult.earnedPoints} / {activeResult.totalQuestions} points · Completed in {formatTimer(activeResult.durationSeconds)}
                  {activeResult.aiAssistedCount > 0 &&
                    ` · ${activeResult.aiAssistedCount} short-answer item(s) AI-assisted`}
                </p>
              </div>
              <Button onClick={() => setView('setup')}>Take Another Test</Button>
            </div>
            <p className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
              {activeResult.performanceFeedback}
            </p>
          </Surface>

          <div className="space-y-3">
            {activeResult.breakdown.map((item, idx) => (
              <Surface key={item.questionId} className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {item.prompt}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                      item.isCorrect
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {item.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Correct ({item.scoreEarned})
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" /> Review ({item.scoreEarned})
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Topic: {item.topic} · Evaluation:{' '}
                  {item.evaluationMethod === 'ai_assisted' ? 'AI-assisted' : 'Deterministic'}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  <span className="font-medium">Your answer:</span> {item.userAnswer || '(blank)'}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  <span className="font-medium">Expected answer:</span> {item.correctAnswer}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                  {item.feedback} {item.explanation}
                </p>
              </Surface>
            ))}
          </div>
        </div>
      )}

      {view === 'history' && (
        <Surface className="p-6">
          {results.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-5 h-5" />}
              title="No completed assessments yet"
              description="Complete a practice test to save your scores, explanations, and topic accuracy here."
              action={<Button onClick={() => setView('setup')}>Create Practice Test</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Topic</th>
                    <th className="py-2.5 px-3 font-medium">Subject</th>
                    <th className="py-2.5 px-3 font-medium">Difficulty</th>
                    <th className="py-2.5 px-3 font-medium text-right">Score</th>
                    <th className="py-2.5 px-3 font-medium text-right">Date</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">{r.topic}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{r.subject}</td>
                      <td className="py-3 px-3 text-slate-500 capitalize">{r.difficulty}</td>
                      <td className="py-3 px-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-violet-600 dark:text-cyan-400 font-semibold">
                        {r.percentage}%
                      </td>
                      <td className="py-3 px-3 text-right text-xs text-slate-500 tabular-nums">
                        {r.completedAt.slice(0, 10)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setActiveResult(r);
                            setView('result');
                          }}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      )}

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit assessment?"
        description={`You have answered ${answeredCount} of ${draft?.questions.length ?? 0} questions. Once submitted, your answers will be scored and saved.`}
        confirmLabel="Submit Test"
        onConfirm={() => void submitAssessment()}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}
