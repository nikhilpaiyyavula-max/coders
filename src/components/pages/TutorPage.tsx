import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Database, Loader2, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import type { ChatMessage, ExplanationStyle } from '../../types/studyai';
import {
  Button,
  ConfirmDialog,
  InlineError,
  MarkdownContent,
  PageHeader,
  Surface,
  inputClass,
} from '../ui/Primitives';

const STYLES: Array<{ id: ExplanationStyle; label: string; hint: string }> = [
  { id: 'simple', label: 'Simple', hint: 'Beginner-friendly intuition' },
  { id: 'detailed', label: 'Detailed', hint: 'Deep university theory' },
  { id: 'exam', label: 'Exam-Oriented', hint: 'Scoring points & definitions' },
  { id: 'step-by-step', label: 'Step-by-Step', hint: 'Numbered worked reasoning' },
];

const SUGGESTIONS = [
  'Explain deadlock and the four Coffman conditions with an example.',
  'Walk through backpropagation step by step using a simple neural network.',
  'Summarize B+ trees vs hashing for DBMS exam preparation.',
  'Explain Python async/await code execution for beginners.',
];

export function TutorPage() {
  const { user, notify, setRoute } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [input, setInput] = useState('');
  const [style, setStyle] = useState<ExplanationStyle>('simple');
  const [subject, setSubject] = useState(user?.profile.subjects[0] || SUBJECT_OPTIONS[0]);
  const [useRag, setUseRag] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiFetch<{ messages: ChatMessage[] }>('/api/tutor/history');
      setMessages(res.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation history.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, sending]);

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;
    setError('');
    setSending(true);
    setInput('');

    try {
      const res = await apiFetch<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>(
        '/api/tutor/ask',
        {
          method: 'POST',
          body: JSON.stringify({ message: trimmed, style, subject, useRag }),
        }
      );
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
    } catch (err) {
      setInput(trimmed);
      setError(err instanceof Error ? err.message : 'Tutor request failed.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    setConfirmClear(false);
    try {
      await apiFetch('/api/tutor/history', { method: 'DELETE' });
      setMessages([]);
      notify('Conversation history cleared.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to clear history.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Tutor"
        description="Ask academic questions, explore code, summarize concepts, or generate quick notes grounded in your uploaded documents."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setRoute('rag')}>
              <Database className="w-4 h-4" aria-hidden="true" />
              Knowledge Base
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={messages.length === 0}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Clear chat
            </Button>
          </>
        }
      />

      {/* Style & Context Controls */}
      <Surface className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-[#090F1E] overflow-x-auto">
          {STYLES.map((s) => {
            const active = style === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStyle(s.id)}
                title={s.hint}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#17223B] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="tutor-subject" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Subject
            </label>
            <select
              id="tutor-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-lg px-2.5 py-1.5 text-xs bg-white dark:bg-[#090F1E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              {Array.from(new Set([...(user?.profile.subjects ?? []), ...SUBJECT_OPTIONS, 'General'])).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useRag}
              onChange={(e) => setUseRag(e.target.checked)}
              className="rounded border-slate-400 text-violet-600 focus:ring-violet-500"
            />
            <span>Use RAG documents</span>
          </label>
        </div>
      </Surface>

      {error && <InlineError message={error} />}

      {/* Conversation Area */}
      <Surface className="flex flex-col min-h-[440px] max-h-[600px]">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-5">
          {loadingHistory ? (
            <div className="flex items-center justify-center py-20 gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 max-w-2xl mx-auto text-center">
              <div className="w-11 h-11 rounded-xl bg-violet-500/12 text-violet-600 dark:text-cyan-400 flex items-center justify-center mx-auto mb-3">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Start a study conversation
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose an explanation style above and ask any academic question, or pick a prompt below.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {SUGGESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090F1E] hover:border-violet-500/60 text-sm text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{msg.role === 'user' ? 'You' : 'StudyAI Tutor'}</span>
                  {msg.style && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{msg.style}</span>
                    </>
                  )}
                  {msg.usedRag && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-cyan-600 dark:text-cyan-400">Grounded with RAG</span>
                    </>
                  )}
                </div>
                <div
                  className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white text-sm'
                      : 'bg-slate-100 dark:bg-[#11192D] text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 max-w-[92%] sm:max-w-[82%] space-y-1.5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Sources referenced
                    </p>
                    {msg.sources.map((src, idx) => (
                      <div
                        key={`${src.documentId}-${src.chunkIndex}-${idx}`}
                        className="p-2.5 rounded-lg bg-cyan-50/60 dark:bg-cyan-950/20 border border-cyan-200/70 dark:border-cyan-900/50 text-xs text-slate-700 dark:text-slate-300"
                      >
                        <p className="font-medium text-cyan-800 dark:text-cyan-300">
                          [Source {idx + 1}] {src.documentName} · chunk {src.chunkIndex + 1} · score{' '}
                          <span className="font-[family-name:var(--font-mono)] tabular-nums">
                            {src.score.toFixed(2)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">{src.snippet}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
              <span>Thinking and retrieving relevant context...</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 flex items-stretch gap-3"
        >
          <div className="flex-1">
            <label htmlFor="tutor-input" className="sr-only">
              Ask the AI Tutor
            </label>
            <textarea
              id="tutor-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask a question, paste code to explain, or request short exam notes..."
              className={`${inputClass} resize-none h-full`}
            />
          </div>
          <Button type="submit" loading={sending} disabled={!input.trim()} className="px-6 self-end min-h-[44px]">
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </Button>
        </form>
      </Surface>

      <ConfirmDialog
        open={confirmClear}
        title="Clear conversation history?"
        description="This permanently removes your saved AI Tutor chat messages for this account."
        confirmLabel="Clear history"
        danger
        onConfirm={() => void handleClear()}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
