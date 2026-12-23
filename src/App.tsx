import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { AppShell } from './components/AppShell';
import { IntroAnimation } from './components/IntroAnimation';
import { IntroVideoOptionsModal } from './components/IntroVideoOptionsModal';
import { DashboardPage } from './components/pages/DashboardPage';
import { TutorPage } from './components/pages/TutorPage';
import { RagPage } from './components/pages/RagPage';
import { PlannerPage } from './components/pages/PlannerPage';
import { CoursesPage } from './components/pages/CoursesPage';
import { ProjectsPage } from './components/pages/ProjectsPage';
import { NotesPage } from './components/pages/NotesPage';
import { AssessmentsPage } from './components/pages/AssessmentsPage';
import { AnalyticsPage } from './components/pages/AnalyticsPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { LoadingState, ToastStack } from './components/ui/Primitives';
import { markIntroSeen, shouldPlayIntro } from './utils/introConfig';
import {
  clearCustomIntroVideo,
  loadCustomIntroVideo,
  loadIntroPreferences,
  saveCustomIntroVideo,
  saveIntroPreferences,
  type IntroVideoMode,
  type IntroVideoPreferences,
} from './utils/introPreferences';

class IntroErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onFallback();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function StudyAIRouter() {
  const { user, authLoading, route, toasts, dismissToast, notify } = useApp();
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  const [introPrefs, setIntroPrefs] = useState<IntroVideoPreferences>(() => loadIntroPreferences());
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    const prefs = loadIntroPreferences();
    const forceReplay =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('replayIntro') === '1';
    if (forceReplay) return true;
    return prefs.autoPlayOnLaunch && shouldPlayIntro();
  });
  const [isReplay, setIsReplay] = useState(false);
  const [videoOptionsOpen, setVideoOptionsOpen] = useState(false);

  const replaceObjectUrl = useCallback((nextUrl: string | null) => {
    if (videoUrlRef.current && videoUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(videoUrlRef.current);
    }
    videoUrlRef.current = nextUrl;
    setCustomVideoUrl(nextUrl);
  }, []);

  // Load any saved custom video from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    void loadCustomIntroVideo().then((blob) => {
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      replaceObjectUrl(url);
    });
    return () => {
      cancelled = true;
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
    };
  }, [replaceObjectUrl]);

  const updatePrefs = useCallback((updater: (prev: IntroVideoPreferences) => IntroVideoPreferences) => {
    setIntroPrefs((prev) => {
      const next = updater(prev);
      saveIntroPreferences(next);
      return next;
    });
  }, []);

  const handleIntroComplete = useCallback(() => {
    markIntroSeen();
    setShowIntro(false);
    setIsReplay(false);
  }, []);

  const handleWatchIntro = useCallback(() => {
    setIsReplay(true);
    setShowIntro(true);
  }, []);

  const handleOpenVideoOptions = useCallback(() => {
    setVideoOptionsOpen(true);
  }, []);

  const handleChangeMode = useCallback(
    (mode: IntroVideoMode) => {
      updatePrefs((prev) => ({ ...prev, mode }));
    },
    [updatePrefs],
  );

  const handleToggleAutoPlay = useCallback(
    (autoPlayOnLaunch: boolean) => {
      updatePrefs((prev) => ({ ...prev, autoPlayOnLaunch }));
    },
    [updatePrefs],
  );

  const handleUploadVideo = useCallback(
    async (file: File) => {
      const nextUrl = URL.createObjectURL(file);
      replaceObjectUrl(nextUrl);
      const saved = await saveCustomIntroVideo(file);
      updatePrefs((prev) => ({
        ...prev,
        mode: 'video',
        customVideoName: file.name,
        customVideoMime: file.type || 'video/mp4',
      }));
      notify(
        saved
          ? `Saved "${file.name}" as your intro video.`
          : `Loaded "${file.name}" for this session.`,
        'success',
      );
    },
    [notify, replaceObjectUrl, updatePrefs],
  );

  const handleRemoveVideo = useCallback(async () => {
    await clearCustomIntroVideo();
    replaceObjectUrl(null);
    updatePrefs((prev) => ({
      ...prev,
      mode: 'animated',
      customVideoName: null,
      customVideoMime: null,
    }));
    notify('Removed custom intro video. Switched back to cinematic animation.', 'info');
  }, [notify, replaceObjectUrl, updatePrefs]);

  const renderIntro = () => (
    <>
      {showIntro && (
        <IntroErrorBoundary onFallback={handleIntroComplete}>
          <IntroAnimation
            mode={introPrefs.mode}
            customVideoUrl={customVideoUrl}
            customVideoName={introPrefs.customVideoName}
            isReplay={isReplay}
            onComplete={handleIntroComplete}
            onOpenVideoOptions={handleOpenVideoOptions}
          />
        </IntroErrorBoundary>
      )}
      <IntroVideoOptionsModal
        open={videoOptionsOpen}
        prefs={introPrefs}
        customVideoUrl={customVideoUrl}
        onClose={() => setVideoOptionsOpen(false)}
        onChangeMode={handleChangeMode}
        onToggleAutoPlay={handleToggleAutoPlay}
        onUploadVideo={handleUploadVideo}
        onRemoveVideo={handleRemoveVideo}
        onPlayNow={handleWatchIntro}
      />
    </>
  );

  if (authLoading) {
    return (
      <>
        <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#070B14] flex items-center justify-center">
          <LoadingState label="Starting StudyAI..." />
        </div>
        {renderIntro()}
      </>
    );
  }

  if (!user) {
    return (
      <>
        {authModalMode ? (
          <AuthView initialMode={authModalMode} onBack={() => setAuthModalMode(null)} />
        ) : (
          <LandingPage
            onGetStarted={() => setAuthModalMode('register')}
            onSignIn={() => setAuthModalMode('login')}
            onWatchIntro={handleWatchIntro}
            onOpenVideoOptions={handleOpenVideoOptions}
          />
        )}
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        {renderIntro()}
      </>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage />;
      case 'tutor':
        return <TutorPage />;
      case 'rag':
        return <RagPage />;
      case 'planner':
        return <PlannerPage />;
      case 'courses':
        return <CoursesPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'notes':
        return <NotesPage />;
      case 'assessments':
        return <AssessmentsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'profile':
        return (
          <ProfilePage
            onWatchIntro={handleWatchIntro}
            onOpenVideoOptions={handleOpenVideoOptions}
          />
        );
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <AppShell>{renderPage()}</AppShell>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      {renderIntro()}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StudyAIRouter />
    </AppProvider>
  );
}
