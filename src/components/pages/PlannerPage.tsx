import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import type { DifficultyLevel, StudyPlan, StudyTask } from '../../types/studyai';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineError,
  LoadingState,
  PageHeader,
  Surface,
  inputClass,
  labelClass,
} from '../ui/Primitives';

export function PlannerPage() {
  const { user, notify, bumpDashboard } = useApp();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'tasks' | 'timetable' | 'generate'>('tasks');

  // Plan generator form
  const defaultExamDate = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    user?.profile.subjects.slice(0, 3) || ['Data Structures & Algorithms', 'Operating Systems']
  );
  const [topics, setTopics] = useState('');
  const [examDate, setExamDate] = useState(defaultExamDate);
  const [dailyHours, setDailyHours] = useState(user?.profile.dailyGoalHours || 3);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [goals, setGoals] = useState(user?.profile.learningGoals || '');
  const [addTasks, setAddTasks] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Task modal (Add/Edit)
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [taskTopic, setTaskTopic] = useState('');
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));
  const [taskDuration, setTaskDuration] = useState(45);
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [taskKind, setTaskKind] = useState<'study' | 'revision' | 'practice' | 'break'>('study');
  const [savingTask, setSavingTask] = useState(false);

  const [pendingDeletePlan, setPendingDeletePlan] = useState<StudyPlan | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [plansRes, tasksRes] = await Promise.all([
        apiFetch<{ plans: StudyPlan[] }>('/api/plans'),
        apiFetch<{ tasks: StudyTask[] }>('/api/tasks'),
      ]);
      setPlans(plansRes.plans);
      setTasks(tasksRes.tasks);
      if (plansRes.plans.length > 0 && !selectedPlanId) {
        setSelectedPlanId(plansRes.plans[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load planner.');
    } finally {
      setLoading(false);
    }
  }, [selectedPlanId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleSubject = (s: string) => {
    setSelectedSubjects((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSubjects.length === 0) {
      setError('Select at least one subject to build a study plan.');
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch<{ plan: StudyPlan; tasksAdded: number }>('/api/plans/generate', {
        method: 'POST',
        body: JSON.stringify({
          subjects: selectedSubjects,
          topics,
          examDate,
          dailyHours: Number(dailyHours),
          difficulty,
          goals,
          addTasks,
        }),
      });
      setPlans((prev) => [res.plan, ...prev]);
      setSelectedPlanId(res.plan.id);
      if (res.tasksAdded > 0) {
        const refreshedTasks = await apiFetch<{ tasks: StudyTask[] }>('/api/tasks');
        setTasks(refreshedTasks.tasks);
      }
      setActiveTab('timetable');
      notify(`Generated 7-day plan${res.tasksAdded ? ` and added ${res.tasksAdded} tasks` : ''}.`, 'success');
      bumpDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const openNewTask = () => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskSubject(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
    setTaskTopic('');
    setTaskDue(new Date().toISOString().slice(0, 10));
    setTaskDuration(45);
    setTaskPriority('medium');
    setTaskKind('study');
    setTaskModalOpen(true);
  };

  const openEditTask = (task: StudyTask) => {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskSubject(task.subject);
    setTaskTopic(task.topic);
    setTaskDue(task.dueDate);
    setTaskDuration(task.durationMinutes);
    setTaskPriority(task.priority);
    setTaskKind(task.kind);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      const payload = {
        title: taskTitle.trim(),
        subject: taskSubject,
        topic: taskTopic.trim(),
        dueDate: taskDue,
        durationMinutes: Number(taskDuration),
        priority: taskPriority,
        kind: taskKind,
      };
      if (editingTask) {
        const res = await apiFetch<{ task: StudyTask }>(`/api/tasks/${editingTask.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? res.task : t)));
        notify('Task updated.', 'success');
      } else {
        const res = await apiFetch<{ task: StudyTask }>('/api/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setTasks((prev) => [res.task, ...prev]);
        notify('Task added to planner.', 'success');
      }
      setTaskModalOpen(false);
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save task.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    try {
      const res = await apiFetch<{ task: StudyTask }>(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ completed: !task.completed }),
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.task : t)));
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  const handleDeleteTask = async (task: StudyTask) => {
    try {
      await apiFetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      notify('Task deleted.', 'info');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete task.', 'error');
    }
  };

  const handleDeletePlan = async () => {
    if (!pendingDeletePlan) return;
    const id = pendingDeletePlan.id;
    setPendingDeletePlan(null);
    try {
      await apiFetch(`/api/plans/${id}`, { method: 'DELETE' });
      const remaining = plans.filter((p) => p.id !== id);
      setPlans(remaining);
      setSelectedPlanId(remaining[0]?.id ?? '');
      notify('Study plan deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete plan.', 'error');
    }
  };

  const activePlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;
  const pendingCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Study Planner"
        description="Manage daily study tasks or let Gemini generate a balanced weekly timetable with subject time allocation, priorities, revision sessions, and breaks."
        actions={
          <>
            <Button variant="secondary" onClick={openNewTask}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Task
            </Button>
            <Button onClick={() => setActiveTab('generate')}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Generate AI Plan
            </Button>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1426] w-fit">
        {[
          { id: 'tasks', label: `Tasks (${pendingCount} open)` },
          { id: 'timetable', label: `Saved Plans (${plans.length})` },
          { id: 'generate', label: 'AI Plan Generator' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white dark:bg-[#1A2540] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <InlineError message={error} />}

      {loading ? (
        <LoadingState label="Loading your study planner..." />
      ) : activeTab === 'tasks' ? (
        <Surface className="p-6">
          {tasks.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="No study tasks yet"
              description="Add a manual task or generate a 7-day AI study plan tailored to your upcoming exam dates."
              action={
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={openNewTask}>Add Task</Button>
                  <Button onClick={() => setActiveTab('generate')}>Generate Plan</Button>
                </div>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {tasks.map((task) => (
                <li key={task.id} className="py-3.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleTask(task)}
                    aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
                    className="text-slate-400 hover:text-emerald-500 transition-colors cursor-pointer shrink-0"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {task.subject}
                      {task.topic ? ` · ${task.topic}` : ''} · Due {task.dueDate} ·{' '}
                      <span className="font-[family-name:var(--font-mono)] tabular-nums">
                        {task.durationMinutes}m
                      </span>{' '}
                      · <span className="capitalize">{task.priority} priority</span> ·{' '}
                      <span className="capitalize">{task.kind}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTask(task)}
                      aria-label={`Delete ${task.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      ) : activeTab === 'generate' ? (
        <Surface className="p-6 max-w-3xl">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Generate a personalized 7-day study plan
          </h2>
          <form onSubmit={handleGeneratePlan} className="mt-5 space-y-5">
            <div>
              <span className={labelClass}>Subjects to include</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS])).map((s) => {
                  const active = selectedSubjects.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSubject(s)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-600/15 border-violet-500 text-violet-700 dark:text-violet-300'
                          : 'bg-slate-50 dark:bg-[#090F1E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="plan-topics" className={labelClass}>
                Specific topics / syllabus focus
              </label>
              <textarea
                id="plan-topics"
                rows={2}
                value={topics}
                onChange={(e) => setTopics(e.target.value)}
                placeholder="e.g. Graph algorithms, paging & deadlocks, SQL normalization"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="plan-exam" className={labelClass}>Target exam date</label>
                <input
                  id="plan-exam"
                  type="date"
                  required
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="plan-hours" className={labelClass}>Daily study hours</label>
                <input
                  id="plan-hours"
                  type="number"
                  min={0.5}
                  max={12}
                  step={0.5}
                  required
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="plan-diff" className={labelClass}>Difficulty level</label>
                <select
                  id="plan-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className={inputClass}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="plan-goals" className={labelClass}>Learning goals</label>
              <input
                id="plan-goals"
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="e.g. Complete syllabus revision and two mock tests before exam week"
                className={inputClass}
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={addTasks}
                onChange={(e) => setAddTasks(e.target.checked)}
                className="rounded border-slate-400 text-violet-600 focus:ring-violet-500"
              />
              <span>Automatically add key study blocks to my task checklist</span>
            </label>

            <Button type="submit" size="lg" loading={generating}>
              Generate Study Plan
            </Button>
          </form>
        </Surface>
      ) : (
        <div className="space-y-6">
          {!activePlan ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="No saved study plans yet"
              description="Use the AI Plan Generator to create a structured weekly timetable aligned with your exam date."
              action={<Button onClick={() => setActiveTab('generate')}>Create First Plan</Button>}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <label htmlFor="plan-select" className="text-xs font-medium text-slate-500">
                    Active plan
                  </label>
                  <select
                    id="plan-select"
                    value={activePlan.id}
                    onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-[#0D1426] border border-slate-300 dark:border-slate-700"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} (Exam {p.examDate})
                      </option>
                    ))}
                  </select>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setPendingDeletePlan(activePlan)}>
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Delete Plan
                </Button>
              </div>

              {/* Allocation & Priorities */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Surface className="p-6">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                    Subject-wise time allocation
                  </h3>
                  <div className="space-y-3">
                    {activePlan.timeAllocation.map((item) => (
                      <div key={item.subject}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-slate-800 dark:text-slate-200">{item.subject}</span>
                          <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-500">
                            {item.hoursPerWeek}h/wk · {item.percentage}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, item.percentage)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Surface>

                <Surface className="p-6">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                    Topic priorities & breaks
                  </h3>
                  <ul className="space-y-2.5 text-sm">
                    {activePlan.priorities.slice(0, 5).map((pr, idx) => (
                      <li key={idx} className="pb-2 border-b border-slate-100 dark:border-slate-800/80 last:border-0">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{pr.topic}</span>{' '}
                        <span className="text-xs text-slate-500">
                          · {pr.subject} · <span className="capitalize">{pr.priority}</span>
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{pr.reason}</p>
                      </li>
                    ))}
                  </ul>
                  {activePlan.breakRecommendations.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400 mb-1">Break guidance</p>
                      <ul className="list-disc ml-4 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                        {activePlan.breakRecommendations.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Surface>
              </div>

              {/* Daily Timetable */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activePlan.dailyTimetable.map((day, idx) => (
                  <Surface key={`${day.date}-${idx}`} className="p-5">
                    <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{day.day}</h3>
                      <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500 tabular-nums">
                        {day.date}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-violet-600 dark:text-cyan-400 font-medium">{day.focus}</p>
                    <ul className="mt-3 space-y-2.5 text-sm">
                      {day.blocks.map((blk, bi) => (
                        <li key={bi} className="text-slate-700 dark:text-slate-300">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {blk.subject}: {blk.topic}
                            </span>
                            <span className="font-[family-name:var(--font-mono)] text-xs text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                              {blk.durationMinutes}m
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {blk.time} · <span className="capitalize">{blk.kind}</span> · {blk.notes}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </Surface>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Task Add/Edit Modal */}
      {taskModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 glass-surface"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 id="task-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingTask ? 'Edit study task' : 'Add study task'}
              </h2>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="space-y-4">
              <div>
                <label htmlFor="task-title" className={labelClass}>Task title</label>
                <input
                  id="task-title"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Solve 5 Dijkstra problems"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-subject" className={labelClass}>Subject</label>
                  <select id="task-subject" value={taskSubject} onChange={(e) => setTaskSubject(e.target.value)} className={inputClass}>
                    {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS])).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="task-due" className={labelClass}>Due date</label>
                  <input id="task-due" type="date" required value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div>
                <label htmlFor="task-topic" className={labelClass}>Topic (optional)</label>
                <input id="task-topic" value={taskTopic} onChange={(e) => setTaskTopic(e.target.value)} placeholder="Shortest paths" className={inputClass} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="task-dur" className={labelClass}>Minutes</label>
                  <input id="task-dur" type="number" min={5} max={480} value={taskDuration} onChange={(e) => setTaskDuration(Number(e.target.value))} className={`${inputClass} tabular-nums`} />
                </div>
                <div>
                  <label htmlFor="task-prio" className={labelClass}>Priority</label>
                  <select id="task-prio" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value as 'high' | 'medium' | 'low')} className={inputClass}>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-kind" className={labelClass}>Type</label>
                  <select id="task-kind" value={taskKind} onChange={(e) => setTaskKind(e.target.value as typeof taskKind)} className={inputClass}>
                    <option value="study">Study</option>
                    <option value="revision">Revision</option>
                    <option value="practice">Practice</option>
                    <option value="break">Break</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setTaskModalOpen(false)}>Cancel</Button>
                <Button type="submit" loading={savingTask}>{editingTask ? 'Update' : 'Add Task'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeletePlan)}
        title="Delete study plan?"
        description={`Delete "${pendingDeletePlan?.title}"? Existing tasks will remain in your task list.`}
        confirmLabel="Delete Plan"
        danger
        onConfirm={() => void handleDeletePlan()}
        onCancel={() => setPendingDeletePlan(null)}
      />
    </div>
  );
}
