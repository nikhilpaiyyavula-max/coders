import React, { useCallback, useEffect, useState } from 'react';
import { NotebookPen, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import type { NoteRecord } from '../../types/studyai';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  InlineError,
  LoadingState,
  MarkdownContent,
  PageHeader,
  Surface,
  inputClass,
  labelClass,
} from '../ui/Primitives';

type NoteAiAction = 'summary' | 'definitions' | 'key_points' | 'quiz';

export function NotesPage() {
  const { user, notify, bumpDashboard } = useApp();
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // Editor form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  // AI tools
  const [aiBusy, setAiBusy] = useState<NoteAiAction | null>(null);
  const [aiViewTab, setAiViewTab] = useState<'summary' | 'definitions' | 'keyPoints' | 'quizQuestions'>('summary');
  const [pendingDelete, setPendingDelete] = useState<NoteRecord | null>(null);

  const loadNotes = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch<{ notes: NoteRecord[] }>('/api/notes');
      setNotes(res.notes);
      if (res.notes.length > 0 && !selectedId) {
        setSelectedId(res.notes[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notes.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const startCreate = () => {
    setSelectedId(null);
    setTitle('');
    setSubject(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
    setDescription('');
    setContent('');
    setEditing(true);
  };

  const startEdit = (note: NoteRecord) => {
    setSelectedId(note.id);
    setTitle(note.title);
    setSubject(note.subject);
    setDescription(note.description);
    setContent(note.content);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: title.trim(),
        subject,
        description: description.trim(),
        content: content.trim(),
      };
      if (selectedId) {
        const res = await apiFetch<{ note: NoteRecord }>(`/api/notes/${selectedId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotes((prev) => prev.map((n) => (n.id === selectedId ? res.note : n)));
        notify('Note updated.', 'success');
      } else {
        const res = await apiFetch<{ note: NoteRecord }>('/api/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotes((prev) => [res.note, ...prev]);
        setSelectedId(res.note.id);
        notify('Note saved.', 'success');
      }
      setEditing(false);
      bumpDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    try {
      await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);
      setSelectedId(remaining[0]?.id ?? null);
      setEditing(false);
      notify('Note deleted.', 'info');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete note.', 'error');
    }
  };

  const runAiAction = async (note: NoteRecord, action: NoteAiAction) => {
    setError('');
    setAiBusy(action);
    try {
      const res = await apiFetch<{ note: NoteRecord }>(`/api/notes/${note.id}/ai`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setNotes((prev) => prev.map((n) => (n.id === note.id ? res.note : n)));
      const map = {
        summary: 'summary',
        definitions: 'definitions',
        key_points: 'keyPoints',
        quiz: 'quizQuestions',
      } as const;
      setAiViewTab(map[action]);
      notify('AI study output generated and saved to note.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI note action failed.');
    } finally {
      setAiBusy(null);
    }
  };

  const subjects = ['All', ...Array.from(new Set(notes.map((n) => n.subject)))];
  const filtered = notes.filter((n) => {
    const matchS = subjectFilter === 'All' || n.subject === subjectFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.description.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q);
    return matchS && matchQ;
  });

  const selectedNote = notes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notes Management"
        description="Write, organize, and search subject notes. Use Gemini to summarize lectures, extract definitions, list key points, or create quiz questions."
        actions={
          <Button onClick={startCreate}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Note
          </Button>
        }
      />

      {error && <InlineError message={error} />}

      {loading ? (
        <LoadingState label="Loading your notes..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Notes List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes..."
                  aria-label="Search notes"
                  className={`${inputClass} pl-9`}
                />
              </div>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter notes by subject"
                className="rounded-lg px-2.5 py-2 text-xs bg-white dark:bg-[#0D1426] border border-slate-300 dark:border-slate-700"
              >
                {subjects.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            {filtered.length === 0 ? (
              <Surface className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No notes match your filter.
              </Surface>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {filtered.map((n) => {
                  const active = selectedId === n.id && !editing;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(n.id);
                        setEditing(false);
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-600/10 border-violet-500/60 dark:bg-violet-500/15'
                          : 'bg-white dark:bg-[#0D1426] border-slate-200 dark:border-slate-800 hover:border-slate-400'
                      }`}
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {n.subject} · {n.updatedAt.slice(0, 10)}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {n.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {n.description || n.content}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Detail / Editor */}
          <div className="lg:col-span-8">
            {editing ? (
              <Surface className="p-6">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  {selectedId ? 'Edit note' : 'Create new note'}
                </h2>
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="note-title" className={labelClass}>Title</label>
                      <input
                        id="note-title"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. ACID Properties & Transactions"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="note-subject" className={labelClass}>Subject</label>
                      <select
                        id="note-subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className={inputClass}
                      >
                        {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS, 'General'])).map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="note-desc" className={labelClass}>Short description</label>
                    <input
                      id="note-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief overview for quick scanning"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="note-content" className={labelClass}>Content</label>
                    <textarea
                      id="note-content"
                      required
                      rows={10}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write your lecture notes, formulas, or definitions..."
                      className={inputClass}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={saving}>
                      Save Note
                    </Button>
                  </div>
                </form>
              </Surface>
            ) : selectedNote ? (
              <div className="space-y-5">
                <Surface className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs text-violet-600 dark:text-cyan-400 font-medium">
                        {selectedNote.subject} · Updated {selectedNote.updatedAt.slice(0, 10)}
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                        {selectedNote.title}
                      </h2>
                      {selectedNote.description && (
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {selectedNote.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => startEdit(selectedNote)}>
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPendingDelete(selectedNote)}
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </Button>
                    </div>
                  </div>

                  <p className="mt-5 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedNote.content}
                  </p>

                  {/* AI Note Actions */}
                  <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800/80">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                      AI study actions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'summary', label: 'Summarize' },
                          { id: 'definitions', label: 'Extract Definitions' },
                          { id: 'key_points', label: 'Key Points' },
                          { id: 'quiz', label: 'Generate Quiz' },
                        ] as const
                      ).map((act) => (
                        <Button
                          key={act.id}
                          variant="secondary"
                          size="sm"
                          loading={aiBusy === act.id}
                          disabled={aiBusy !== null}
                          onClick={() => void runAiAction(selectedNote, act.id)}
                        >
                          {act.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                </Surface>

                {selectedNote.aiOutputs && Object.values(selectedNote.aiOutputs).some(Boolean) && (
                  <Surface className="p-6">
                    <div className="flex flex-wrap items-center gap-2 mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
                      {(
                        [
                          { key: 'summary', label: 'Summary' },
                          { key: 'definitions', label: 'Definitions' },
                          { key: 'keyPoints', label: 'Key Points' },
                          { key: 'quizQuestions', label: 'Quiz Questions' },
                        ] as const
                      )
                        .filter((t) => selectedNote.aiOutputs?.[t.key])
                        .map((t) => (
                          <button
                            key={t.key}
                            type="button"
                            onClick={() => setAiViewTab(t.key)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                              aiViewTab === t.key
                                ? 'bg-violet-600/15 text-violet-700 dark:text-cyan-300'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                    </div>
                    <MarkdownContent
                      content={
                        selectedNote.aiOutputs[aiViewTab] ||
                        Object.values(selectedNote.aiOutputs).find(Boolean) ||
                        ''
                      }
                    />
                  </Surface>
                )}
              </div>
            ) : (
              <EmptyState
                icon={<NotebookPen className="w-5 h-5" />}
                title="Create your first note"
                description="Store lecture notes here and turn them into summaries, definitions, and practice quizzes with one click."
                action={<Button onClick={startCreate}>New Note</Button>}
              />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete note?"
        description={`Permanently delete "${pendingDelete?.title}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
