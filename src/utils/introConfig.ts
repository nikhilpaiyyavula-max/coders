export const INTRO_STORAGE_KEY = 'studyai_intro_seen_v1';

export const INTRO_TIMELINE = {
  scene1EndMs: 1000, // Digital Universe & Neural Network (0-1.0s)
  scene2EndMs: 2600, // AI Brain Sphere + Dynamic Feature Showcase (1.0-2.6s)
  scene3EndMs: 3650, // StudyAI Logo & Tagline Reveal (2.6-3.65s)
  totalDurationMs: 4600, // Smooth Transition into Landing / Dashboard (3.65-4.6s)
  fadeOutMs: 520, // Smooth dissolve into app
  safetyTimeoutMs: 6200, // Non-blocking failsafe timeout
  reducedMotionDurationMs: 1200,
} as const;

export type IntroScene = 1 | 2 | 3 | 4;

export function getIntroScene(elapsedMs: number): IntroScene {
  if (elapsedMs < INTRO_TIMELINE.scene1EndMs) return 1;
  if (elapsedMs < INTRO_TIMELINE.scene2EndMs) return 2;
  if (elapsedMs < INTRO_TIMELINE.scene3EndMs) return 3;
  return 4;
}

export function getActiveFeatureIndex(elapsedMs: number, featureCount: number): number {
  if (featureCount <= 0) return -1;
  if (elapsedMs < INTRO_TIMELINE.scene1EndMs) return -1;
  if (elapsedMs >= INTRO_TIMELINE.scene2EndMs) return featureCount - 1;
  const span = INTRO_TIMELINE.scene2EndMs - INTRO_TIMELINE.scene1EndMs;
  const ratio = Math.max(0, Math.min(0.9999, (elapsedMs - INTRO_TIMELINE.scene1EndMs) / span));
  return Math.floor(ratio * featureCount);
}

export function getIntroProgress(
  elapsedMs: number,
  totalDurationMs: number = INTRO_TIMELINE.totalDurationMs,
): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(totalDurationMs) || totalDurationMs <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, elapsedMs / totalDurationMs));
}

export function getAdaptiveParticleCount(options: {
  viewportWidth: number;
  viewportHeight: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  reducedMotion?: boolean;
}): number {
  const { viewportWidth, viewportHeight, hardwareConcurrency, deviceMemory, reducedMotion } =
    options;

  if (reducedMotion) return 0;

  const area = Math.max(1, viewportWidth * viewportHeight);
  const lowPower =
    (typeof hardwareConcurrency === 'number' && hardwareConcurrency > 0 && hardwareConcurrency <= 4) ||
    (typeof deviceMemory === 'number' && deviceMemory > 0 && deviceMemory <= 4);

  if (viewportWidth < 640) {
    return lowPower ? 20 : 28;
  }
  if (viewportWidth < 1024) {
    return lowPower ? 32 : 44;
  }
  if (area >= 1920 * 1080) {
    return lowPower ? 44 : 74;
  }
  return lowPower ? 38 : 60;
}

/**
 * Plays the StudyAI intro every time the app opens by default.
 * Only skips automatically when explicit bypass flags (?skipIntro=1 or ?autostart=1) are set.
 */
export function shouldPlayIntro(options?: {
  search?: string;
}): boolean {
  try {
    const search =
      options?.search !== undefined
        ? options.search
        : typeof window !== 'undefined'
          ? window.location.search
          : '';
    if (search) {
      const params = new URLSearchParams(search);
      if (params.get('skipIntro') === '1' || params.get('autostart') === '1') {
        return false;
      }
    }
    return true;
  } catch {
    return true;
  }
}

export function markIntroSeen(storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const target =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.sessionStorage
          : null;
    target?.setItem(INTRO_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}
