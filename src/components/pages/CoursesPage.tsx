import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SAMPLE_COURSES, SUBJECT_OPTIONS } from '../../data/catalog';
import type { CourseItem, DifficultyLevel, LessonRecord } from '../../types/studyai';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineError,
  MarkdownContent,
  MediaCardImage,
  PageHeader,
  Surface,
  inputClass,
  labelClass,
} from '../ui/Primitives';

export function CoursesPage() {
  const { notify, bumpDashboard } = useApp();
  const [tab, setTab] = useState<'catalog' | 'library'>('catalog');
  const [search, setSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [activeCourse, setActiveCourse] = useState<CourseItem | null>(null);

  // Lesson generator state
  const [genSubject, setGenSubject] = useState(SUBJECT_OPTIONS[0]);
  const [genTopic, setGenTopic] = useState('');
  const [genDifficulty, setGenDifficulty] = useState<DifficultyLevel>('intermediate');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [activeLesson, setActiveLesson] = useState<LessonRecord | null>(null);

  // Saved library
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [loadingLib, setLoadingLib] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<LessonRecord | null>(null);

  const loadLibrary = useCallback(async () => {
    try {
      const res = await apiFetch<{ lessons: LessonRecord[] }>('/api/lessons');
      setLessons(res.lessons);
    } catch {
      // handled softly
    } finally {
      setLoadingLib(false);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const subjects = ['All', ...Array.from(new Set(SAMPLE_COURSES.map((c) => c.subject)))];
  const filteredCourses = SAMPLE_COURSES.filter((c) => {
    const matchSubject = selectedSubject === 'All' || c.subject === selectedSubject;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.overview.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q);
    return matchSubject && matchQuery;
  });

  const handleGenerateLesson = async (subject: string, topic: string, difficulty: DifficultyLevel, courseId?: string) => {
    if (!topic.trim()) return;
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch<{ lesson: LessonRecord }>('/api/lessons/generate', {
        method: 'POST',
        body: JSON.stringify({ subject, topic: topic.trim(), difficulty, courseId, saveToLibrary: true }),
      });
      setLessons((prev) => [res.lesson, ...prev]);
      setActiveLesson(res.lesson);
      setGenTopic('');
      notify(`Generated and saved "${res.lesson.title}" to your library.`, 'success');
      bumpDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate lesson.');
    } finally {
      setGenerating(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await apiFetch(`/api/lessons/${target.id}`, { method: 'DELETE' });
      setLessons((prev) => prev.filter((l) => l.id !== target.id));
      if (activeLesson?.id === target.id) setActiveLesson(null);
      notify('Removed lesson from library.', 'info');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  if (activeLesson) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={() => setActiveLesson(null)}>
            Back to Courses
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setPendingDelete(activeLesson)}>
            <Trash2 className="w-4 h-4" />
            Delete Lesson
          </Button>
        </div>

        <article className="max-w-4xl space-y-6">
          <div>
            <p className="text-xs font-medium text-violet-600 dark:text-cyan-400">
              {activeLesson.subject} · {activeLesson.difficulty} · Saved {activeLesson.createdAt.slice(0, 10)}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {activeLesson.title}
            </h1>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeLesson.summary}
            </p>
          </div>

          <Surface className="p-6">
            <MarkdownContent content={activeLesson.structuredContent} />
          </Surface>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Surface className="p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Key definitions
              </h2>
              <dl className="space-y-3 text-sm">
                {activeLesson.definitions.map((d, i) => (
                  <div key={i}>
                    <dt className="font-semibold text-slate-900 dark:text-slate-100">{d.term}</dt>
                    <dd className="text-slate-600 dark:text-slate-400 mt-0.5">{d.definition}</dd>
                  </div>
                ))}
              </dl>
            </Surface>

            <Surface className="p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                High-yield key points
              </h2>
              <ul className="list-disc ml-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeLesson.keyPoints.map((kp, i) => (
                  <li key={i}>{kp}</li>
                ))}
              </ul>
            </Surface>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Surface className="p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Worked examples
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {activeLesson.examples.map((ex, i) => (
                  <li key={i} className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                    {ex}
                  </li>
                ))}
              </ul>
            </Surface>

            <Surface className="p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Important exam questions
              </h2>
              <ol className="list-decimal ml-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeLesson.importantQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </Surface>
          </div>

          <Surface className="p-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-2">
              Exam-oriented revision notes
            </h2>
            <MarkdownContent content={activeLesson.examNotes} />
          </Surface>
        </article>

        <ConfirmDialog
          open={Boolean(pendingDelete)}
          title="Delete saved lesson?"
          description={`Remove "${pendingDelete?.title}" from your personal library?`}
          confirmLabel="Delete"
          danger
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Courses & Lessons"
        description="Browse curated sample courses or generate structured, exam-oriented lessons on any topic and save them to your personal library."
      />

      {/* Custom Lesson Generator */}
      <Surface className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
          Generate a custom lesson with Gemini
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerateLesson(genSubject, genTopic, genDifficulty);
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label htmlFor="lesson-subject" className={labelClass}>Subject</label>
            <select
              id="lesson-subject"
              value={genSubject}
              onChange={(e) => setGenSubject(e.target.value)}
              className={inputClass}
            >
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-5">
            <label htmlFor="lesson-topic" className={labelClass}>Topic</label>
            <input
              id="lesson-topic"
              required
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="e.g. Transformer self-attention mechanism"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="lesson-diff" className={labelClass}>Difficulty</label>
            <select
              id="lesson-diff"
              value={genDifficulty}
              onChange={(e) => setGenDifficulty(e.target.value as DifficultyLevel)}
              className={inputClass}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <Button type="submit" loading={generating} className="w-full">
              Generate
            </Button>
          </div>
        </form>
      </Surface>

      {error && <InlineError message={error} />}

      {/* Switch Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1426] w-fit">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              tab === 'catalog'
                ? 'bg-white dark:bg-[#1A2540] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Course Catalog (Sample)
          </button>
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              tab === 'library'
                ? 'bg-white dark:bg-[#1A2540] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            My Library ({lessons.length})
          </button>
        </div>

        {tab === 'catalog' && (
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses..."
                aria-label="Search courses"
                className={`${inputClass} pl-9 w-56`}
              />
            </div>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              aria-label="Filter courses by subject"
              className="rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#0D1426] border border-slate-300 dark:border-slate-700"
            >
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'catalog' ? (
        activeCourse ? (
          <Surface className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-violet-600 dark:text-cyan-400 font-medium">
                  {activeCourse.subject} · {activeCourse.level} · {activeCourse.durationWeeks} weeks
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                  {activeCourse.title}
                </h2>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setActiveCourse(null)}>
                All Courses
              </Button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              {activeCourse.overview}
            </p>
            <div className="space-y-4">
              {activeCourse.modules.map((mod) => (
                <div key={mod.title} className="pt-4 border-t border-slate-200/70 dark:border-slate-800/70">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    {mod.title}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mod.topics.map((topic) => (
                      <div
                        key={topic}
                        className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#090F1E] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="text-sm text-slate-800 dark:text-slate-200">{topic}</span>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={generating}
                          onClick={() =>
                            void handleGenerateLesson(
                              activeCourse.subject,
                              topic,
                              activeCourse.level,
                              activeCourse.id
                            )
                          }
                        >
                          Learn
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="rounded-xl overflow-hidden bg-white dark:bg-[#0D1426] border border-slate-200/90 dark:border-slate-800/90 flex flex-col"
              >
                <MediaCardImage
                  src={course.imageUrl}
                  alt={course.title}
                  fallbackTitle={course.title}
                  className="w-full h-40 object-cover"
                />
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {course.subject} · <span className="capitalize">{course.level}</span> · {course.durationWeeks} weeks
                  </p>
                  <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-white">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 flex-1 leading-relaxed">
                    {course.overview}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveCourse(course)}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Explore {course.modules.length} modules
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : loadingLib ? null : lessons.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="Your lesson library is empty"
          description="Generate a lesson above or click Learn inside any course module to save structured notes here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lessons.map((lesson) => (
            <Surface key={lesson.id} className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lesson.subject} · <span className="capitalize">{lesson.difficulty}</span> · {lesson.createdAt.slice(0, 10)}
                </p>
                <h3 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-white">
                  {lesson.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                  {lesson.summary}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <Button size="sm" variant="secondary" onClick={() => setActiveLesson(lesson)}>
                  Open Lesson
                </Button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(lesson)}
                  aria-label={`Delete ${lesson.title}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Surface>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete saved lesson?"
        description={`Remove "${pendingDelete?.title}" from your personal library?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
