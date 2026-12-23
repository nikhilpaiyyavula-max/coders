import React, { useState } from 'react';
import { Download, Film, LogOut, Moon, Play, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SUBJECT_OPTIONS } from '../../data/catalog';
import { Button, InlineError, PageHeader, Surface, inputClass, labelClass } from '../ui/Primitives';

interface ProfilePageProps {
  onWatchIntro?: () => void;
  onOpenVideoOptions?: () => void;
}

export function ProfilePage({ onWatchIntro, onOpenVideoOptions }: ProfilePageProps = {}) {
  const { user, updateProfile, theme, setTheme, logout, notify } = useApp();
  const profile = user?.profile;

  const [name, setName] = useState(profile?.name ?? '');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel ?? 'Undergraduate');
  const [degree, setDegree] = useState(profile?.degree ?? 'B.Tech');
  const [branch, setBranch] = useState(profile?.branch ?? '');
  const [semester, setSemester] = useState(profile?.semester ?? '');
  const [dailyGoalHours, setDailyGoalHours] = useState(profile?.dailyGoalHours ?? 2);
  const [learningGoals, setLearningGoals] = useState(profile?.learningGoals ?? '');
  const [subjects, setSubjects] = useState<string[]>(profile?.subjects ?? []);
  const [notifications, setNotifications] = useState(
    profile?.notifications ?? {
      dailyReminder: true,
      assessmentAlerts: true,
      studyStreakNudges: true,
    }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleSubject = (s: string) => {
    setSubjects((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateProfile({
        name: name.trim(),
        educationLevel,
        degree: degree.trim(),
        branch: branch.trim(),
        semester: semester.trim(),
        dailyGoalHours: Number(dailyGoalHours) || 2,
        learningGoals: learningGoals.trim(),
        subjects,
        notifications,
        theme,
      });
      notify('Profile and preferences saved.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/account/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studyai-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Account data exported as JSON.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profile & Settings"
        description="Manage your academic profile, preferred subjects, daily study target, appearance, and notification preferences."
      />

      {error && <InlineError message={error} />}

      <form onSubmit={handleSave} className="space-y-6">
        <Surface className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Student profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className={labelClass}>Full name</label>
              <input id="prof-name" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="prof-email" className={labelClass}>Email address</label>
              <input id="prof-email" disabled value={profile?.email ?? ''} className={`${inputClass} opacity-70 cursor-not-allowed`} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prof-level" className={labelClass}>Education level</label>
              <select id="prof-level" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} className={inputClass}>
                <option>Undergraduate</option>
                <option>Postgraduate</option>
                <option>Diploma</option>
                <option>High School</option>
                <option>Self-Learner</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-degree" className={labelClass}>Degree</label>
              <input id="prof-degree" value={degree} onChange={(e) => setDegree(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="prof-sem" className={labelClass}>Semester</label>
              <input id="prof-sem" value={semester} onChange={(e) => setSemester(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prof-branch" className={labelClass}>Branch / Major</label>
              <input id="prof-branch" value={branch} onChange={(e) => setBranch(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="prof-goal-hrs" className={labelClass}>Daily goal (hours)</label>
              <input
                id="prof-goal-hrs"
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

          <div>
            <label htmlFor="prof-goals" className={labelClass}>Learning goals</label>
            <textarea
              id="prof-goals"
              rows={2}
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <span className={labelClass}>Preferred subjects</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {SUBJECT_OPTIONS.map((s) => {
                const active = subjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSubject(s)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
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
        </Surface>

        <Surface className="p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Preferences
          </h2>
          <div>
            <span className={labelClass}>Appearance theme</span>
            <div className="flex gap-2 mt-1">
              <Button
                type="button"
                variant={theme === 'dark' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTheme('dark')}
              >
                <Moon className="w-4 h-4" /> Dark mode
              </Button>
              <Button
                type="button"
                variant={theme === 'light' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTheme('light')}
              >
                <Sun className="w-4 h-4" /> Light mode
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className={labelClass}>Notification preferences</span>
            {(
              [
                { key: 'dailyReminder', label: 'Daily study goal reminders' },
                { key: 'assessmentAlerts', label: 'Practice assessment review prompts' },
                { key: 'studyStreakNudges', label: 'Learning streak nudges' },
              ] as const
            ).map((pref) => (
              <label key={pref.key} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications[pref.key]}
                  onChange={(e) =>
                    setNotifications((prev) => ({ ...prev, [pref.key]: e.target.checked }))
                  }
                  className="rounded border-slate-400 text-violet-600 focus:ring-violet-500"
                />
                <span>{pref.label}</span>
              </label>
            ))}
          </div>

          <div className="pt-2">
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </Surface>
      </form>

      {(onWatchIntro || onOpenVideoOptions) && (
        <Surface className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Intro video
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Replay the StudyAI intro experience or choose a custom MP4/WebM intro video for this browser.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onWatchIntro && (
              <Button variant="secondary" size="sm" onClick={onWatchIntro}>
                <Play className="w-4 h-4 fill-current" />
                Play Intro
              </Button>
            )}
            {onOpenVideoOptions && (
              <Button variant="secondary" size="sm" onClick={onOpenVideoOptions}>
                <Film className="w-4 h-4" />
                Video Options
              </Button>
            )}
          </div>
        </Surface>
      )}

      <Surface className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Account actions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Export a JSON backup of your notes, tasks, plans, lessons, assessments, and document metadata.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => void handleExport()}>
            <Download className="w-4 h-4" />
            Export Data
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void logout()}>
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </Surface>
    </div>
  );
}
