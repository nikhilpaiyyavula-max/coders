import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Brain,
  Calendar,
  ClipboardCheck,
  FileSearch,
  Film,
  LineChart,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  INTRO_TIMELINE,
  getActiveFeatureIndex,
  getAdaptiveParticleCount,
  getIntroProgress,
  getIntroScene,
  type IntroScene,
} from '../utils/introConfig';
import { IntroAudioEngine } from '../utils/introAudio';
import type { IntroVideoMode } from '../utils/introPreferences';
import { IntroNeuralSphere } from './IntroNeuralSphere';

interface IntroAnimationProps {
  mode?: IntroVideoMode;
  customVideoUrl?: string | null;
  customVideoName?: string | null;
  isReplay?: boolean;
  onComplete: () => void;
  onOpenVideoOptions?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number;
  radius: number;
  color: string;
  alpha: number;
}

interface IntroFeature {
  icon: React.ElementType;
  title: string;
  detail: string;
  accent: string;
  glow: string;
}

const INTRO_FEATURES: IntroFeature[] = [
  {
    icon: Brain,
    title: 'AI Tutor',
    detail: 'Simple, detailed, exam & step-by-step modes',
    accent: 'text-sky-300',
    glow: 'border-sky-400/70 bg-sky-500/15 shadow-[0_0_28px_rgba(56,189,248,0.28)]',
  },
  {
    icon: FileSearch,
    title: 'Citation RAG',
    detail: 'PDF & MD notes indexed with Gemini embeddings',
    accent: 'text-cyan-300',
    glow: 'border-cyan-400/70 bg-cyan-500/15 shadow-[0_0_28px_rgba(34,211,238,0.28)]',
  },
  {
    icon: Calendar,
    title: 'Study Planner',
    detail: 'Adaptive weekly schedules & revision blocks',
    accent: 'text-indigo-300',
    glow: 'border-indigo-400/70 bg-indigo-500/18 shadow-[0_0_28px_rgba(99,102,241,0.28)]',
  },
  {
    icon: BookOpen,
    title: 'AI Courses',
    detail: 'Structured lessons, examples & exam summaries',
    accent: 'text-blue-300',
    glow: 'border-blue-400/70 bg-blue-500/15 shadow-[0_0_28px_rgba(59,130,246,0.28)]',
  },
  {
    icon: ClipboardCheck,
    title: 'Assessments',
    detail: 'Timed MCQ, True/False & short-answer grading',
    accent: 'text-violet-300',
    glow: 'border-violet-400/70 bg-violet-500/15 shadow-[0_0_28px_rgba(139,92,246,0.28)]',
  },
  {
    icon: LineChart,
    title: 'Analytics',
    detail: 'Real streaks, accuracy & weak-topic tracking',
    accent: 'text-purple-300',
    glow: 'border-purple-400/70 bg-purple-500/15 shadow-[0_0_28px_rgba(168,85,247,0.28)]',
  },
];

const LEFT_FEATURES = INTRO_FEATURES.slice(0, 3);
const RIGHT_FEATURES = INTRO_FEATURES.slice(3, 6);
const PARTICLE_COLORS = ['#60A5FA', '#38BDF8', '#818CF8', '#A78BFA', '#22D3EE'];

export function IntroAnimation({
  mode = 'animated',
  customVideoUrl = null,
  customVideoName = null,
  isReplay = false,
  onComplete,
  onOpenVideoOptions,
}: IntroAnimationProps) {
  const useCustomVideo = mode === 'video' && Boolean(customVideoUrl);

  const [scene, setScene] = useState<IntroScene>(1);
  const [activeFeature, setActiveFeature] = useState<number>(-1);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoTimeText, setVideoTimeText] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<IntroAudioEngine | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const completedRef = useRef(false);
  const exitingRef = useRef(false);
  const pausedRef = useRef(false);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const lastSceneRef = useRef<IntroScene>(1);
  const lastFeatureRef = useRef<number>(-1);

  const effectiveVideoMode = useCustomVideo && !videoFailed;

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    audioRef.current?.dispose();
    onComplete();
  }, [onComplete]);

  const startExit = useCallback(() => {
    if (exitingRef.current || completedRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    audioRef.current?.playTransitionSweep();
    window.setTimeout(() => {
      finishIntro();
    }, INTRO_TIMELINE.fadeOutMs);
  }, [finishIntro]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const togglePlayPause = useCallback(() => {
    if (effectiveVideoMode) {
      const vid = videoRef.current;
      if (!vid) return;
      if (vid.paused) {
        void vid.play().catch(() => undefined);
        setPaused(false);
      } else {
        vid.pause();
        setPaused(true);
      }
      return;
    }
    setPaused((prev) => {
      const next = !prev;
      if (!next) {
        lastTickRef.current = performance.now();
      }
      return next;
    });
  }, [effectiveVideoMode]);

  const handleReplay = useCallback(() => {
    setExiting(false);
    exitingRef.current = false;
    setPaused(false);
    pausedRef.current = false;

    if (effectiveVideoMode) {
      const vid = videoRef.current;
      if (vid) {
        vid.currentTime = 0;
        void vid.play().catch(() => undefined);
      }
      setProgress(0);
      return;
    }

    elapsedRef.current = 0;
    lastTickRef.current = performance.now();
    lastSceneRef.current = 1;
    lastFeatureRef.current = -1;
    setScene(1);
    setActiveFeature(-1);
    setProgress(0);
    audioRef.current?.dispose();
    audioRef.current = null;
    if (soundOn) {
      audioRef.current = new IntroAudioEngine();
      audioRef.current.enable();
    }
  }, [effectiveVideoMode, soundOn]);

  const handleSeek = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(rect.width, 1)));

      if (effectiveVideoMode) {
        const vid = videoRef.current;
        if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
          vid.currentTime = ratio * vid.duration;
          setProgress(ratio);
        }
        return;
      }

      const nextElapsed = ratio * INTRO_TIMELINE.totalDurationMs;
      elapsedRef.current = nextElapsed;
      lastTickRef.current = performance.now();
      const nextScene = getIntroScene(nextElapsed);
      const nextFeat = getActiveFeatureIndex(nextElapsed, INTRO_FEATURES.length);
      lastSceneRef.current = nextScene;
      lastFeatureRef.current = nextFeat;
      setScene(nextScene);
      setActiveFeature(nextFeat);
      setProgress(ratio);
    },
    [effectiveVideoMode],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        startExit();
      } else if (event.key === ' ' && event.target === document.body) {
        event.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startExit, togglePlayPause]);

  const toggleSound = useCallback(() => {
    if (effectiveVideoMode) {
      const vid = videoRef.current;
      const nextOn = !soundOn;
      setSoundOn(nextOn);
      if (vid) {
        vid.muted = !nextOn;
        if (nextOn && vid.paused && !paused) {
          void vid.play().catch(() => undefined);
        }
      }
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new IntroAudioEngine();
    }
    if (soundOn) {
      audioRef.current.disable();
      setSoundOn(false);
    } else {
      const ok = audioRef.current.enable();
      setSoundOn(ok);
      if (ok && scene >= 3) {
        audioRef.current.playLogoReveal();
      }
    }
  }, [effectiveVideoMode, paused, scene, soundOn]);

  useEffect(() => {
    if (!effectiveVideoMode) return;
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !soundOn;
    vid.play().catch(() => {
      setPaused(true);
    });
  }, [effectiveVideoMode, customVideoUrl, soundOn]);

  useEffect(() => {
    if (effectiveVideoMode) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReducedMotion(prefersReduced);

    if (prefersReduced && !isReplay) {
      setScene(3);
      setActiveFeature(INTRO_FEATURES.length - 1);
      setProgress(1);
      const t = window.setTimeout(() => startExit(), INTRO_TIMELINE.reducedMotionDurationMs);
      return () => {
        window.clearTimeout(t);
        audioRef.current?.dispose();
      };
    }

    elapsedRef.current = 0;
    lastTickRef.current = performance.now();
    lastSceneRef.current = 1;
    lastFeatureRef.current = -1;
    let rafId = 0;

    const safetyTimer = !isReplay
      ? window.setTimeout(() => {
          if (!pausedRef.current) startExit();
        }, INTRO_TIMELINE.safetyTimeoutMs)
      : undefined;

    const tick = (now: number) => {
      if (exitingRef.current || completedRef.current) return;

      if (!pausedRef.current) {
        const prev = lastTickRef.current ?? now;
        const dt = Math.min(100, Math.max(0, now - prev));
        lastTickRef.current = now;
        elapsedRef.current += dt;

        const elapsed = elapsedRef.current;
        const nextScene = getIntroScene(elapsed);
        const nextFeat = getActiveFeatureIndex(elapsed, INTRO_FEATURES.length);
        const nextProgress = getIntroProgress(elapsed, INTRO_TIMELINE.totalDurationMs);

        setProgress(nextProgress);

        if (nextFeat !== lastFeatureRef.current) {
          lastFeatureRef.current = nextFeat;
          setActiveFeature(nextFeat);
        }

        if (nextScene !== lastSceneRef.current) {
          lastSceneRef.current = nextScene;
          setScene(nextScene);
          if (nextScene === 3) {
            audioRef.current?.playLogoReveal();
          }
          if (nextScene === 4) {
            audioRef.current?.playTransitionSweep();
          }
        }

        if (elapsed >= INTRO_TIMELINE.totalDurationMs) {
          startExit();
          return;
        }
      } else {
        lastTickRef.current = now;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (safetyTimer !== undefined) window.clearTimeout(safetyTimer);
      audioRef.current?.dispose();
    };
  }, [effectiveVideoMode, isReplay, startExit]);

  useEffect(() => {
    if (effectiveVideoMode || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];
    let rafId = 0;

    const initParticles = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nav = navigator as Navigator & { deviceMemory?: number };
      const count = getAdaptiveParticleCount({
        viewportWidth: width,
        viewportHeight: height,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemory: nav.deviceMemory,
        reducedMotion: false,
      });

      particles = Array.from({ length: count }, (_, idx) => {
        const depth = 0.35 + Math.random() * 0.65;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.38 * depth,
          vy: (Math.random() - 0.5) * 0.32 * depth,
          depth,
          radius: 1.2 + depth * 2.1,
          color: PARTICLE_COLORS[idx % PARTICLE_COLORS.length],
          alpha: 0.32 + depth * 0.52,
        };
      });
    };

    initParticles();

    const onResize = () => initParticles();
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(width, 1) - 0.5) * 2;
      pointerRef.current.y = (e.clientY / Math.max(height, 1) - 0.5) * 2;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const maxDist = width < 640 ? 96 : 138;
    const maxDistSq = maxDist * maxDist;

    const renderFrame = (timeMs: number) => {
      if (!ctx || completedRef.current) return;
      ctx.clearRect(0, 0, width, height);

      const autoDriftX = Math.sin(timeMs * 0.00028) * 14;
      const autoDriftY = Math.cos(timeMs * 0.00022) * 10;
      const px = pointerRef.current.x * 16 + autoDriftX;
      const py = pointerRef.current.y * 12 + autoDriftY;

      if (!pausedRef.current) {
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;
        }
      }

      ctx.lineWidth = 0.85;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const ax = a.x + px * a.depth;
        const ay = a.y + py * a.depth;

        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const bx = b.x + px * b.depth;
          const by = b.y + py * b.depth;
          const dx = ax - bx;
          const dy = ay - by;
          const dSq = dx * dx + dy * dy;

          if (dSq < maxDistSq) {
            const strength = 1 - Math.sqrt(dSq) / maxDist;
            ctx.strokeStyle = `rgba(99, 152, 255, ${(strength * 0.38).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        const sx = p.x + px * p.depth;
        const sy = p.y + py * p.depth;

        ctx.globalAlpha = p.alpha * 0.28;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, sy, p.radius * 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [effectiveVideoMode, reducedMotion]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const renderFeatureCard = (feat: IntroFeature, idx: number, align: 'left' | 'right') => {
    const Icon = feat.icon;
    const revealed = activeFeature >= idx;
    const highlighted = activeFeature === idx;
    return (
      <motion.div
        key={feat.title}
        initial={{ opacity: 0, x: align === 'left' ? -22 : 22, scale: 0.94 }}
        animate={{
          opacity: revealed ? (highlighted ? 1 : 0.72) : 0.14,
          x: revealed ? 0 : align === 'left' ? -14 : 14,
          scale: highlighted ? 1.03 : 1,
        }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
          highlighted
            ? feat.glow
            : revealed
              ? 'border-slate-500/35 bg-[#091530]/78'
              : 'border-slate-700/30 bg-[#071024]/45'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0D1E42] border border-slate-500/25 flex items-center justify-center shrink-0">
            <Icon className={`w-4 h-4 ${feat.accent}`} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white leading-tight">{feat.title}</p>
            <p className="mt-1 text-xs text-slate-300/85 leading-snug">{feat.detail}</p>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="StudyAI cinematic introduction"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.02 : 1 }}
      transition={{ duration: INTRO_TIMELINE.fadeOutMs / 1000, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 overflow-hidden bg-[#020614] text-white flex items-center justify-center"
    >
      {/* Top-right controls: Play/Pause, Replay, Sound, Video Options, Skip/Close */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 flex flex-wrap justify-end items-center gap-2 max-w-[calc(100vw-2rem)]">
        <button
          type="button"
          onClick={togglePlayPause}
          aria-label={paused ? 'Play intro' : 'Pause intro'}
          title={paused ? 'Play' : 'Pause'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-400/25 bg-[#081229]/75 text-slate-200 hover:bg-[#102046]/90 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          {paused ? (
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Pause className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={handleReplay}
          aria-label="Replay intro"
          title="Replay"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-400/25 bg-[#081229]/75 text-slate-200 hover:bg-[#102046]/90 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundOn ? 'Mute intro sound' : 'Enable intro sound'}
          aria-pressed={soundOn}
          title={soundOn ? 'Mute' : 'Unmute'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-slate-400/25 bg-[#081229]/75 text-slate-200 hover:bg-[#102046]/90 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          {soundOn ? (
            <Volume2 className="w-4 h-4 text-cyan-300" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-300" aria-hidden="true" />
          )}
        </button>

        {onOpenVideoOptions && (
          <button
            type="button"
            onClick={() => {
              setPaused(true);
              if (videoRef.current) videoRef.current.pause();
              onOpenVideoOptions();
            }}
            aria-label="Video options"
            title="Video options"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border border-slate-400/25 bg-[#081229]/75 text-xs sm:text-sm font-medium text-slate-100 hover:bg-[#11244f]/90 hover:border-cyan-400/45 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <Film className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
            <span>Video</span>
          </button>
        )}

        <button
          type="button"
          onClick={startExit}
          className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-full border border-slate-400/25 bg-[#081229]/75 text-xs sm:text-sm font-medium tracking-wide text-slate-100 hover:bg-[#11244f]/90 hover:border-cyan-400/45 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          {isReplay ? 'Close' : 'Skip Intro'}
        </button>
      </div>

      {effectiveVideoMode && customVideoUrl ? (
        <video
          ref={videoRef}
          src={customVideoUrl}
          playsInline
          muted={!soundOn}
          onClick={togglePlayPause}
          onError={() => setVideoFailed(true)}
          onEnded={startExit}
          onTimeUpdate={(e) => {
            const vid = e.currentTarget;
            if (vid.duration > 0) {
              setProgress(Math.max(0, Math.min(1, vid.currentTime / vid.duration)));
              setVideoTimeText(`${formatTime(vid.currentTime)} / ${formatTime(vid.duration)}`);
            }
          }}
          className="w-full h-full object-contain bg-[#020614] cursor-pointer"
        />
      ) : (
        <>
          {/* Layered deep-navy & midnight atmospheric backdrop */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 80% 65% at 50% 48%, rgba(29, 55, 132, 0.44) 0%, rgba(11, 20, 52, 0.72) 45%, #020614 100%)',
            }}
          />

          <motion.div
            aria-hidden="true"
            animate={
              reducedMotion
                ? { opacity: 0.45 }
                : { opacity: [0.3, 0.55, 0.34], scale: [1, 1.08, 1] }
            }
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-40 -left-32 w-[560px] h-[560px] sm:w-[760px] sm:h-[760px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(59,130,246,0.28) 0%, rgba(37,99,235,0.08) 45%, transparent 72%)',
            }}
          />
          <motion.div
            aria-hidden="true"
            animate={
              reducedMotion
                ? { opacity: 0.38 }
                : { opacity: [0.24, 0.46, 0.28], scale: [1.04, 0.96, 1.04] }
            }
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -bottom-40 -right-28 w-[560px] h-[560px] sm:w-[760px] sm:h-[760px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(139,92,246,0.28) 0%, rgba(99,102,241,0.08) 45%, transparent 72%)',
            }}
          />

          {!reducedMotion && (
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          )}

          {/* Scene 4 expanding light wash */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{
              opacity: scene === 4 ? (exiting ? 0.65 : 0.36) : 0,
              scale: scene === 4 ? (exiting ? 2.6 : 1.75) : 0.5,
            }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-[520px] h-[520px] rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(125,211,252,0.45) 0%, rgba(99,102,241,0.22) 42%, rgba(2,6,20,0) 72%)',
            }}
          />

          {/* Scene 1 Opening Eyebrow */}
          <AnimatePresence>
            {!reducedMotion && scene === 1 && (
              <motion.div
                key="scene1-eyebrow"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center pointer-events-none"
              >
                <div className="max-w-xl">
                  <p className="text-xs sm:text-sm uppercase tracking-[0.28em] text-cyan-300/90">
                    StudyAI Platform
                  </p>
                  <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-bold tracking-tight text-white">
                    Personalized AI Learning &amp; Intelligent Assessment
                  </h2>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 2 Dynamic Features Showcase orbiting around the AI Neural Sphere */}
          <AnimatePresence>
            {!reducedMotion && scene === 2 && (
              <motion.div
                key="scene2-features"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center px-5 sm:px-8 pt-16 sm:pt-12 pb-24 pointer-events-none"
              >
                <div className="w-full max-w-6xl flex flex-col items-center justify-center">
                <p className="mb-4 sm:mb-6 text-xs uppercase tracking-[0.24em] text-cyan-300/90 text-center">
                  Platform Capabilities
                </p>

                {/* Desktop 3-column layout: Left Features · Center Neural Sphere · Right Features */}
                <div className="hidden lg:grid lg:grid-cols-[275px_1fr_275px] gap-6 items-center w-full">
                  <div className="space-y-3.5">
                    {LEFT_FEATURES.map((feat, i) => renderFeatureCard(feat, i, 'left'))}
                  </div>
                  <div className="flex items-center justify-center">
                    <IntroNeuralSphere visible receded={false} />
                  </div>
                  <div className="space-y-3.5">
                    {RIGHT_FEATURES.map((feat, i) => renderFeatureCard(feat, i + 3, 'right'))}
                  </div>
                </div>

                {/* Tablet & Mobile layout: Compact sphere + 2-column feature grid */}
                <div className="lg:hidden flex flex-col items-center gap-4 w-full max-w-md">
                  <div className="scale-[0.68] sm:scale-[0.82] -my-12 sm:-my-8">
                    <IntroNeuralSphere visible receded={false} />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    {INTRO_FEATURES.map((feat, idx) => {
                      const Icon = feat.icon;
                      const revealed = activeFeature >= idx;
                      const highlighted = activeFeature === idx;
                      return (
                        <div
                          key={feat.title}
                          className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                            highlighted
                              ? feat.glow
                              : revealed
                                ? 'border-slate-500/35 bg-[#091530]/82'
                                : 'border-slate-700/30 bg-[#071024]/45 opacity-45'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Icon className={`w-4 h-4 shrink-0 ${feat.accent}`} aria-hidden="true" />
                            <p className="text-xs font-semibold text-white truncate">{feat.title}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 3 & 4 StudyAI Logo Reveal + Transition */}
          <AnimatePresence>
            {(scene >= 3 || reducedMotion) && (
              <motion.div
                key="scene3-brand"
                initial={reducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0.25 : 0.38, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center pointer-events-none"
              >
                <div className="relative flex flex-col items-center justify-center w-full max-w-2xl">
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  {!reducedMotion && <IntroNeuralSphere visible receded />}
                </div>

                {!reducedMotion && scene === 3 && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.35, opacity: 0.85 }}
                    animate={{ scale: 2.35, opacity: 0 }}
                    transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute w-44 h-44 rounded-full border border-cyan-300/75 pointer-events-none shadow-[0_0_90px_rgba(56,189,248,0.6)]"
                  />
                )}

                <div className="relative flex flex-col items-center">
                  <div className="relative mb-5">
                    <div
                      aria-hidden="true"
                      className="absolute -inset-6 rounded-full opacity-85 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(99,102,241,0.28) 45%, transparent 72%)',
                      }}
                    />
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl p-[1.5px] bg-gradient-to-br from-cyan-300/85 via-indigo-400/75 to-violet-500/85 shadow-[0_0_40px_rgba(59,130,246,0.5)]">
                      <div className="w-full h-full rounded-[15px] bg-[#060F24] flex items-center justify-center">
                        <svg
                          width="42"
                          height="42"
                          viewBox="0 0 32 32"
                          fill="none"
                          aria-hidden="true"
                          className="w-9 h-9 sm:w-11 sm:h-11"
                        >
                          <defs>
                            <linearGradient
                              id="intro-mark-grad"
                              x1="4"
                              y1="4"
                              x2="28"
                              y2="28"
                              gradientUnits="userSpaceOnUse"
                            >
                              <stop stopColor="#38BDF8" />
                              <stop offset="0.52" stopColor="#818CF8" />
                              <stop offset="1" stopColor="#C084FC" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M8.5 22L16 9L23.5 22M11.4 18.2H20.6"
                            stroke="url(#intro-mark-grad)"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle cx="16" cy="9" r="2.1" fill="#E0F2FE" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  <h1 className="font-[family-name:var(--font-display)] text-[2.6rem] sm:text-6xl md:text-7xl font-extrabold tracking-[0.14em] sm:tracking-[0.2em] pl-[0.14em] sm:pl-[0.2em] leading-none bg-gradient-to-r from-sky-300 via-blue-400 to-violet-400 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(59,130,246,0.42)]">
                    STUDYAI
                  </h1>

                  <p className="mt-4 text-base sm:text-lg md:text-xl font-medium tracking-wide text-slate-100/95">
                    Learn Smarter. Think Deeper. Achieve More.
                  </p>

                  <motion.p
                    initial={reducedMotion ? { opacity: 0.9 } : { opacity: 0, y: 8 }}
                    animate={{
                      opacity: scene >= 4 || reducedMotion ? 0.9 : 0,
                      y: scene >= 4 || reducedMotion ? 0 : 8,
                    }}
                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-2.5 text-sm sm:text-base text-cyan-200/90 tracking-wide"
                  >
                    Your Personal AI Learning Companion
                  </motion.p>

                  <motion.p
                    initial={reducedMotion ? { opacity: 0.72 } : { opacity: 0 }}
                    animate={{ opacity: scene >= 4 || reducedMotion ? 0.75 : 0 }}
                    transition={{ duration: 0.36, delay: 0.08 }}
                    className="mt-4 text-xs tracking-wide text-slate-300/80"
                  >
                    AI Tutor · Citation RAG · Study Planner · Courses · Assessments · Analytics
                  </motion.p>
                </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Bottom scrubbable glowing progress bar synced to video or storyboard */}
      <div className="absolute bottom-6 sm:bottom-9 left-1/2 -translate-x-1/2 z-30 w-[min(380px,84vw)] flex flex-col items-center gap-2">
        <div
          onClick={handleSeek}
          className="w-full py-2 cursor-pointer group"
          role="progressbar"
          aria-label="Intro video progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="w-full h-[3px] group-hover:h-[4px] transition-all rounded-full bg-slate-700/55 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-400 shadow-[0_0_16px_rgba(56,189,248,0.8)] transition-[width] duration-75 ease-linear"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-slate-300/85 min-h-[16px]">
          {effectiveVideoMode
            ? paused
              ? `Paused · ${videoTimeText || customVideoName || 'Custom Video'}`
              : videoTimeText || customVideoName || 'Playing Custom Video'
            : paused
              ? 'Paused'
              : reducedMotion
                ? 'Welcome to StudyAI'
                : scene === 1
                  ? 'Initializing Neural Space'
                  : scene === 2
                    ? `Showcasing Features · ${Math.max(1, activeFeature + 1)}/6`
                    : scene === 3
                      ? 'Launching Personal Companion'
                      : 'Entering Workspace'}
        </p>
      </div>
    </motion.div>
  );
}
