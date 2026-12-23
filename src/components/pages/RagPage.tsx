import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileText,
  NotebookPen,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import type {
  AssessmentDraft,
  AssessmentResult,
  DocumentRecord,
  NoteRecord,
} from '../../types/studyai';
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

interface SearchResult {
  documentId: string;
  documentName: string;
  chunkIndex: number;
  snippet: string;
  score: number;
  method: 'vector' | 'lexical' | 'hybrid';
}

export function RagPage() {
  const { user, notify, bumpDashboard, setRoute } = useApp();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [embeddingModel, setEmbeddingModel] = useState('gemini-embedding-2');
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Upload state
  const [subject, setSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Search state
  const [queryText, setQueryText] = useState('');
  const [searching, setSearching] = useState(false);
  const [retrievalMode, setRetrievalMode] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);

  const [pendingDelete, setPendingDelete] = useState<DocumentRecord | null>(null);

  // AI Notes generation state
  const [generatingNotesId, setGeneratingNotesId] = useState<string | null>(null);
  const [generatedNote, setGeneratedNote] = useState<NoteRecord | null>(null);

  // AI Question generation & interactive quiz modal state
  const [generatingQuizId, setGeneratingQuizId] = useState<string | null>(null);
  const [quizDraft, setQuizDraft] = useState<AssessmentDraft | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<AssessmentResult | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const loadDocs = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch<{
        documents: DocumentRecord[];
        aiConfigured: boolean;
        embeddingModel: string;
      }>('/api/documents');
      setDocuments(res.documents);
      setAiConfigured(res.aiConfigured);
      setEmbeddingModel(res.embeddingModel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (generatedNote) setGeneratedNote(null);
        else if (quizDraft) {
          setQuizDraft(null);
          setQuizResult(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [generatedNote, quizDraft]);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('subject', subject);
      const res = await apiFetch<{ document: DocumentRecord }>('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      setDocuments((prev) => [res.document, ...prev]);
      notify(
        `Indexed "${res.document.name}" (${res.document.chunkCount} chunk${res.document.chunkCount === 1 ? '' : 's'}).`,
        'success'
      );
      bumpDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    setError('');
    setSearching(true);
    try {
      const res = await apiFetch<{ retrievalMode: string; results: SearchResult[] }>(
        '/api/documents/search',
        {
          method: 'POST',
          body: JSON.stringify({ query: queryText.trim(), topK: 6 }),
        }
      );
      setResults(res.results);
      setRetrievalMode(res.retrievalMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retrieval search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleGenerateNotes = async (doc: DocumentRecord) => {
    setError('');
    setGeneratingNotesId(doc.id);
    try {
      const res = await apiFetch<{ note: NoteRecord }>(`/api/documents/${doc.id}/generate-notes`, {
        method: 'POST',
      });
      setGeneratedNote(res.note);
      notify(`Saved AI notes for "${doc.name}" to your Notes library.`, 'success');
      bumpDashboard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate AI notes.';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setGeneratingNotesId(null);
    }
  };

  const handleGenerateQuiz = async (doc: DocumentRecord) => {
    setError('');
    setGeneratingQuizId(doc.id);
    try {
      const res = await apiFetch<{ assessment: AssessmentDraft }>(
        `/api/documents/${doc.id}/generate-questions`,
        {
          method: 'POST',
          body: JSON.stringify({ questionCount: 5, difficulty: 'intermediate' }),
        }
      );
      setQuizDraft(res.assessment);
      setQuizAnswers({});
      setQuizResult(null);
      setShowAnswerKey(false);
      notify(`Generated ${res.assessment.questions.length} questions from "${doc.name}".`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate quiz questions.';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setGeneratingQuizId(null);
    }
  };

  const handleSubmitDocQuiz = async () => {
    if (!quizDraft) return;
    setSubmittingQuiz(true);
    try {
      const res = await apiFetch<{ result: AssessmentResult }>('/api/assessments/submit', {
        method: 'POST',
        body: JSON.stringify({
          assessmentId: quizDraft.id,
          subject: quizDraft.subject,
          topic: quizDraft.topic,
          difficulty: quizDraft.difficulty,
          durationSeconds: 0,
          questions: quizDraft.questions,
          answers: quizAnswers,
        }),
      });
      setQuizResult(res.result);
      setShowAnswerKey(true);
      notify(`Scored ${res.result.percentage}% on "${quizDraft.topic}".`, 'success');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to grade quiz.', 'error');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copied to clipboard.`, 'success');
    } catch {
      notify('Unable to copy to clipboard.', 'error');
    }
  };

  const formatQuizMarkdown = (draft: AssessmentDraft) => {
    const lines = [`# Practice Quiz: ${draft.topic}`, `Subject: ${draft.subject}`, ''];
    draft.questions.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${q.prompt}`);
      if (q.options && q.options.length > 0) {
        q.options.forEach((opt) => lines.push(`- ${opt}`));
      }
      lines.push(`**Answer:** ${q.correctAnswer}`);
      lines.push(`**Explanation:** ${q.explanation}`);
      lines.push('');
    });
    return lines.join('\n');
  };

  const confirmDeleteDoc = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await apiFetch(`/api/documents/${target.id}`, { method: 'DELETE' });
      setDocuments((prev) => prev.filter((d) => d.id !== target.id));
      notify(`Removed "${target.name}" and its vector chunks.`, 'info');
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="RAG Knowledge Base"
        description={`Upload PDFs, Markdown, CSV, JSON, or text notes. Generate AI study notes and practice quizzes directly from your documents, or query chunks with ${embeddingModel}.`}
      />

      {!aiConfigured && (
        <div className="p-4 rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/25 text-sm text-amber-900 dark:text-amber-200">
          AI features require a server-side Gemini configuration. Uploaded documents are still extracted, chunked, and searchable using lexical retrieval.
        </div>
      )}

      {error && <InlineError message={error} />}

      {/* Upload & Retrieval Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Upload study document
          </h2>
          <div>
            <label htmlFor="rag-subject" className={labelClass}>
              Subject category
            </label>
            <select
              id="rag-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputClass}
            >
              {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS, 'General'])).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleUpload(e.dataTransfer.files?.[0]);
            }}
            className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#090F1E] p-6 text-center transition-colors hover:border-violet-400/70 dark:hover:border-cyan-500/60"
          >
            <UploadCloud className="w-8 h-8 mx-auto text-violet-600 dark:text-cyan-400 mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Drop a file here or choose from device
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              PDF, TXT, Markdown (.md), CSV, JSON · Max 10 MB
            </p>
            <input
              ref={fileRef}
              id="rag-file-input"
              type="file"
              accept=".pdf,.txt,.md,.csv,.json"
              onChange={(e) => void handleUpload(e.target.files?.[0])}
              className="sr-only"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={uploading}
              onClick={() => fileRef.current?.click()}
              className="mt-4"
            >
              Select File
            </Button>
          </div>
        </Surface>

        <Surface className="lg:col-span-7 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Test semantic retrieval
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Query your indexed chunks directly to inspect similarity scores and the exact passages sent to the AI Tutor.
          </p>
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="rag-search-input" className="sr-only">
              Search query for indexed documents
            </label>
            <input
              id="rag-search-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. What are the Coffman conditions for deadlock?"
              className={`${inputClass} flex-1`}
            />
            <Button type="submit" loading={searching} disabled={!queryText.trim()}>
              <Search className="w-4 h-4" aria-hidden="true" />
              Retrieve
            </Button>
          </form>

          {results !== null && (
            <div className="pt-2 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Found {results.length} matching chunk(s)
                {retrievalMode && retrievalMode !== 'none' ? ` · Mode: ${retrievalMode.replace(/_/g, ' ')}` : ''}
              </p>
              {results.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                  No chunks matched that query above the relevance threshold.
                </p>
              ) : (
                results.map((r, i) => (
                  <div
                    key={`${r.documentId}-${r.chunkIndex}-${i}`}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090F1E] border border-slate-200 dark:border-slate-800 animate-panel-in"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {r.documentName} · chunk {r.chunkIndex + 1}
                      </span>
                      <span className="font-[family-name:var(--font-mono)] tabular-nums text-cyan-700 dark:text-cyan-400">
                        {r.method} · score {r.score.toFixed(3)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {r.snippet}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </Surface>
      </div>

      {/* Document Library Table */}
      <Surface className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Document library
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Turn any uploaded PDF or note into structured study notes or an instant graded quiz.
            </p>
          </div>
          <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {documents.length} file{documents.length === 1 ? '' : 's'}
          </span>
        </div>

        {(generatingNotesId || generatingQuizId) && (
          <div
            role="status"
            className="mb-4 flex items-center gap-3 rounded-xl border border-violet-300/60 dark:border-violet-700/50 bg-violet-50/80 dark:bg-violet-950/25 px-4 py-3 text-sm text-violet-800 dark:text-violet-200 animate-ai-shimmer"
          >
            <Sparkles className="w-4 h-4 shrink-0 animate-pulse" aria-hidden="true" />
            <span>
              {generatingNotesId
                ? 'Synthesizing structured study notes from your document...'
                : 'Crafting document-grounded practice questions...'}
            </span>
          </div>
        )}

        {loading ? (
          <LoadingState label="Loading document library..." />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={<Database className="w-5 h-5" />}
            title="No documents indexed yet"
            description="Upload lecture notes, syllabus PDFs, or textbook summaries above to enable citation-backed tutoring, AI notes, and auto-generated quizzes."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Document</th>
                  <th className="py-2.5 px-3 font-medium">Subject</th>
                  <th className="py-2.5 px-3 font-medium text-right">Chunks</th>
                  <th className="py-2.5 px-3 font-medium text-right">Size</th>
                  <th className="py-2.5 px-3 font-medium">Indexing</th>
                  <th className="py-2.5 pl-3 font-medium text-right">AI Tools &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {documents.map((doc) => {
                  const busyNotes = generatingNotesId === doc.id;
                  const busyQuiz = generatingQuizId === doc.id;
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#0F172A]/60 transition-colors"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-violet-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
                              {doc.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {doc.uploadedAt.slice(0, 10)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{doc.subject}</td>
                      <td className="py-3 px-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-slate-700 dark:text-slate-300">
                        {doc.chunkCount}
                      </td>
                      <td className="py-3 px-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-slate-500 dark:text-slate-400">
                        {formatSize(doc.sizeBytes)}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <span
                          title={doc.statusNote}
                          className={
                            doc.status === 'indexed'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-700 dark:text-amber-400 font-medium'
                          }
                        >
                          {doc.status === 'indexed' ? `Vector (${doc.embeddingModel})` : 'Keyword fallback'}
                        </span>
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            loading={busyNotes}
                            disabled={Boolean(generatingNotesId || generatingQuizId)}
                            onClick={() => void handleGenerateNotes(doc)}
                          >
                            <NotebookPen className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>AI Notes</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            loading={busyQuiz}
                            disabled={Boolean(generatingNotesId || generatingQuizId)}
                            onClick={() => void handleGenerateQuiz(doc)}
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Quiz</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(doc)}
                            aria-label={`Delete ${doc.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      {/* Generated AI Notes Modal */}
      {generatedNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-notes-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 glass-surface"
        >
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200 dark:border-slate-700 shadow-2xl animate-panel-in">
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h2 id="doc-notes-title" className="text-lg font-semibold text-slate-900 dark:text-white truncate">
                  {generatedNote.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {generatedNote.subject} · Saved automatically to your Notes library
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedNote(null)}
                aria-label="Close generated notes preview"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 study-prose text-sm text-slate-700 dark:text-slate-200">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{generatedNote.content}</ReactMarkdown>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void copyText(generatedNote.content, 'Study notes')}
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Markdown
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setGeneratedNote(null);
                  setRoute('notes');
                }}
              >
                Open Notes Library
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Document Practice Quiz Modal */}
      {quizDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-quiz-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 glass-surface"
        >
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200 dark:border-slate-700 shadow-2xl animate-panel-in">
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h2 id="doc-quiz-title" className="text-lg font-semibold text-slate-900 dark:text-white truncate">
                  Document Quiz: {quizDraft.topic}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {quizDraft.subject} · {quizDraft.questions.length} grounded questions · {quizDraft.difficulty}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuizDraft(null);
                  setQuizResult(null);
                }}
                aria-label="Close document quiz"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {quizResult && (
                <div className="rounded-xl border border-emerald-300/70 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-semibold text-emerald-900 dark:text-emerald-200">
                      Score: {quizResult.percentage}% ({quizResult.earnedPoints} / {quizResult.totalQuestions})
                    </p>
                    <span className="text-xs text-emerald-700 dark:text-emerald-300">
                      Recorded in Progress Analytics
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-emerald-800 dark:text-emerald-200/90">
                    {quizResult.performanceFeedback}
                  </p>
                </div>
              )}

              {quizDraft.questions.map((q, idx) => {
                const graded = quizResult?.breakdown.find((b) => b.questionId === q.id);
                const selected = quizAnswers[q.id] ?? '';
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090F1E] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                        {idx + 1}. {q.prompt}
                      </p>
                      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 capitalize">
                        {q.type.replace('_', ' ')}
                      </span>
                    </div>

                    {q.type === 'short_answer' ? (
                      <textarea
                        rows={2}
                        disabled={Boolean(quizResult)}
                        value={selected}
                        onChange={(e) =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Write your concise answer..."
                        className={inputClass}
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.options ?? []).map((opt) => {
                          const isChosen = selected === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={Boolean(quizResult)}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className={`text-left px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                                isChosen
                                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-900 dark:text-violet-100'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1426] text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {(showAnswerKey || graded) && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs space-y-1">
                        {graded && (
                          <div className="flex items-center gap-1.5 font-medium">
                            {graded.isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  Correct {graded.feedback ? `— ${graded.feedback}` : ''}
                                </span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                                <span className="text-rose-700 dark:text-rose-400">
                                  {graded.feedback || 'Needs review'}
                                </span>
                              </>
                            )}
                          </div>
                        )}
                        <p className="text-slate-700 dark:text-slate-200">
                          <span className="font-semibold">Answer:</span> {q.correctAnswer}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAnswerKey((v) => !v)}
                >
                  {showAnswerKey ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {showAnswerKey ? 'Hide Answers' : 'Show Answers'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void copyText(formatQuizMarkdown(quizDraft), 'Quiz')}
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Quiz
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {quizResult ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setQuizDraft(null);
                      setQuizResult(null);
                      setRoute('analytics');
                    }}
                  >
                    View Analytics
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    loading={submittingQuiz}
                    onClick={() => void handleSubmitDocQuiz()}
                  >
                    Submit &amp; Grade
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete indexed document?"
        description={`Remove "${pendingDelete?.name}" and all ${pendingDelete?.chunkCount ?? 0} associated retrieval chunks?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void confirmDeleteDoc()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
