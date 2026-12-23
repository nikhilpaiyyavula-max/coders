import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Brain,
  Calendar,
  ClipboardCheck,
  Database,
  FolderGit2,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useApp, type AppRoute } from '../context/AppContext';
import { StudyAILogo } from './ui/Primitives';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ElementType;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'tutor', label: 'AI Tutor', icon: Brain },
      { id: 'rag', label: 'Knowledge Base', icon: Database },
      { id: 'planner', label: 'Study Planner', icon: Calendar },
    ],
  },
  {
    title: 'Learning',
    items: [
      { id: 'courses', label: 'AI Courses', icon: BookOpen },
      { id: 'projects', label: 'Projects', icon: FolderGit2 },
      { id: 'notes', label: 'Notes', icon: NotebookPen },
      { id: 'assessments', label: 'Assessments', icon: ClipboardCheck },
    ],
  },
  {
    title: 'Insights',
    items: [
      { id: 'analytics', label: 'Progress Analytics', icon: LineChart },
      { id: 'profile', label: 'Profile & Settings', icon: Settings },
    ],
  },
];

const ROUTE_LABELS: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  tutor: 'AI Tutor',
  rag: 'RAG Knowledge Base',
  planner: 'AI Study Planner',
  courses: 'AI Courses & Lessons',
  projects: 'Projects & Practical Learning',
  notes: 'Notes Management',
  assessments: 'Practice Assessments',
  analytics: 'Progress Analytics',
  profile: 'Profile & Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, route, setRoute, theme, toggleTheme, logout, aiConfigured } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  const handleNav = (id: AppRoute) => {
    setRoute(id);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="cursor-pointer"
          aria-label="Go to dashboard"
        >
          <StudyAILogo />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-violet-600/12 dark:bg-violet-500/18 text-violet-700 dark:text-violet-200'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-violet-600 dark:text-cyan-400' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-lg bg-slate-100/80 dark:bg-[#090F1E]">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
            {user?.profile.name}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {user?.profile.degree} · {user?.profile.semester}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer whitespace-nowrap"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FC] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#0A1020] border-r border-slate-200/80 dark:border-slate-800/80 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-[#0A1020] border-r border-slate-200 dark:border-slate-800 z-10 h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F6F8FC]/85 dark:bg-[#070B14]/85 glass-surface flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm text-slate-500 dark:text-slate-400 truncate">
              StudyAI <span aria-hidden="true">/</span>{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {ROUTE_LABELS[route]}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!aiConfigured && (
              <span className="hidden sm:inline text-xs text-amber-700 dark:text-amber-300">
                AI key pending setup
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-7xl w-full mx-auto min-w-0 animate-panel-in" key={route}>
          {children}
        </main>
      </div>
    </div>
  );
}
