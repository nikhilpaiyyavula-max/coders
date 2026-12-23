import React, { useState } from 'react';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import { SUBJECT_OPTIONS } from '../data/catalog';
import type { UserAccount } from '../types/studyai';
import { Button, InlineError, StudyAILogo, inputClass, labelClass } from './ui/Primitives';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthViewProps {
  initialMode: AuthMode;
  onBack: () => void;
}

export function AuthView({ initialMode, onBack }: AuthViewProps) {
  const { setUser, setRoute, notify, theme, toggleTheme } = useApp();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [educationLevel, setEducationLevel] = useState('Undergraduate');
  const [degree, setDegree] = useState('B.Tech');
  const [branch, setBranch] = useState('Computer Science & Engineering');
  const [semester, setSemester] = useState('Semester 6');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([
    'Artificial Intelligence',
    'Data Structures & Algorithms',
    'Operating Systems',
  ]);
  const [learningGoals, setLearningGoals] = useState('');
  const [dailyGoalHours, setDailyGoalHours] = useState(2.5);

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await apiFetch<{ user: UserAccount }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setUser(res.user);
        setRoute('dashboard');
        notify(`Welcome back, ${res.user.profile.name}.`, 'success');
      } else if (mode === 'register') {
        const res = await apiFetch<{ user: UserAccount }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            educationLevel,
            degree,
            branch,
            semester,
            subjects: selectedSubjects,
            learningGoals,
            dailyGoalHours: Number(dailyGoalHours) || 2,
          }),
        });
        setUser(res.user);
        setRoute('dashboard');
        notify('Your StudyAI account is ready.', 'success');
      } else {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMessage(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#070B14] flex flex-col">
      <header className="border-b border-slate-200/80 dark:border-slate-800/80 px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to home
        </button>
        <StudyAILogo />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div
          className={`w-full ${mode === 'register' ? 'max-w-2xl' : 'max-w-md'} rounded-2xl bg-white dark:bg-[#0D1426] border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-8 shadow-xl`}
        >
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {mode === 'login' && 'Sign in to StudyAI'}
            {mode === 'register' && 'Create your student profile'}
            {mode === 'forgot' && 'Password recovery'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'login' && 'Access your saved notes, RAG documents, study plans, and assessments.'}
            {mode === 'register' && 'Your academic details tailor the AI Tutor, study planner, and recommendations.'}
            {mode === 'forgot' && 'Enter your account email to check recovery availability.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && <InlineError message={error} />}
            {infoMessage && (
              <div className="p-3.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900 text-sm text-cyan-900 dark:text-cyan-200">
                {infoMessage}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-name" className={labelClass}>
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-level" className={labelClass}>
                      Education level
                    </label>
                    <select
                      id="auth-level"
                      value={educationLevel}
                      onChange={(e) => setEducationLevel(e.target.value)}
                      className={inputClass}
                    >
                      <option>Undergraduate</option>
                      <option>Postgraduate</option>
                      <option>Diploma</option>
                      <option>High School</option>
                      <option>Self-Learner</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="auth-degree" className={labelClass}>
                      Degree
                    </label>
                    <input
                      id="auth-degree"
                      value={degree}
                      onChange={(e) => setDegree(e.target.value)}
                      placeholder="B.Tech"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-branch" className={labelClass}>
                      Branch / Major
                    </label>
                    <input
                      id="auth-branch"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="Computer Science"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-semester" className={labelClass}>
                      Semester
                    </label>
                    <input
                      id="auth-semester"
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      placeholder="Semester 6"
                      className={inputClass}
                    />
                  </div>
                </div>
              </>
            )}

            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-4'}>
              <div>
                <label htmlFor="auth-email" className={labelClass}>
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className={inputClass}
                />
              </div>
              {mode !== 'forgot' && (
                <div>
                  <label htmlFor="auth-password" className={labelClass}>
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                    className={inputClass}
                  />
                </div>
              )}
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <span className={labelClass}>Current subjects (select any)</span>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {SUBJECT_OPTIONS.slice(0, 9).map((subj) => {
                      const active = selectedSubjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => toggleSubject(subj)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-violet-600/15 border-violet-500 text-violet-700 dark:text-violet-300'
                              : 'bg-slate-50 dark:bg-[#090F1E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                          }`}
                        >
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="auth-goals" className={labelClass}>
                      Learning goals
                    </label>
                    <input
                      id="auth-goals"
                      value={learningGoals}
                      onChange={(e) => setLearningGoals(e.target.value)}
                      placeholder="e.g. Ace semester exams & build an AI capstone"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-daily-hours" className={labelClass}>
                      Daily study goal (hrs)
                    </label>
                    <input
                      id="auth-daily-hours"
                      type="number"
                      min={0.5}
                      max={16}
                      step={0.5}
                      value={dailyGoalHours}
                      onChange={(e) => setDailyGoalHours(Number(e.target.value))}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                </div>
              </>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
              {mode === 'login' && 'Sign In'}
              {mode === 'register' && 'Create Account'}
              {mode === 'forgot' && 'Check Recovery Options'}
            </Button>
          </form>

          {/* Transparent notice about Google sign-in */}
          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Running with secure local server authentication (salted scrypt password hashing). Google sign-in and cloud email reset are disabled because Firebase setup was skipped.
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            {mode === 'login' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setMode('register');
                  }}
                  className="text-violet-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setMode('forgot');
                  }}
                  className="text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </>
            )}
            {mode !== 'login' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setMode('login');
                }}
                className="text-violet-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
              >
                Already have an account? Sign in
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
