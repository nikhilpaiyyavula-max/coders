export type IntroVideoMode = 'animated' | 'video';

export interface IntroVideoPreferences {
  mode: IntroVideoMode;
  autoPlayOnLaunch: boolean;
  customVideoName: string | null;
  customVideoMime: string | null;
}

export const INTRO_PREFS_KEY = 'studyai_intro_prefs_v1';
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB local browser storage limit

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

const ALLOWED_VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i;

export const DEFAULT_INTRO_PREFS: IntroVideoPreferences = {
  mode: 'animated',
  autoPlayOnLaunch: true,
  customVideoName: null,
  customVideoMime: null,
};

export function validateVideoFile(file: { name: string; type: string; size: number }): {
  ok: boolean;
  error?: string;
} {
  if (!file || file.size <= 0) {
    return { ok: false, error: 'Please choose a non-empty video file.' };
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return { ok: false, error: 'Video file must be 60 MB or smaller for local playback.' };
  }
  const hasAllowedMime = Boolean(file.type && ALLOWED_VIDEO_MIMES.has(file.type.toLowerCase()));
  const hasAllowedExt = ALLOWED_VIDEO_EXT.test(file.name);
  if (!hasAllowedMime && !hasAllowedExt) {
    return { ok: false, error: 'Supported formats: MP4, WebM, MOV, or OGG video.' };
  }
  return { ok: true };
}

export function loadIntroPreferences(storage?: Pick<Storage, 'getItem'> | null): IntroVideoPreferences {
  try {
    const target =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!target) return { ...DEFAULT_INTRO_PREFS };
    const raw = target.getItem(INTRO_PREFS_KEY);
    if (!raw) return { ...DEFAULT_INTRO_PREFS };
    const parsed = JSON.parse(raw) as Partial<IntroVideoPreferences>;
    return {
      mode: parsed.mode === 'video' ? 'video' : 'animated',
      autoPlayOnLaunch:
        typeof parsed.autoPlayOnLaunch === 'boolean'
          ? parsed.autoPlayOnLaunch
          : DEFAULT_INTRO_PREFS.autoPlayOnLaunch,
      customVideoName: typeof parsed.customVideoName === 'string' ? parsed.customVideoName : null,
      customVideoMime: typeof parsed.customVideoMime === 'string' ? parsed.customVideoMime : null,
    };
  } catch {
    return { ...DEFAULT_INTRO_PREFS };
  }
}

export function saveIntroPreferences(
  prefs: IntroVideoPreferences,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const target =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    target?.setItem(INTRO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

const DB_NAME = 'studyai_media_store';
const STORE_NAME = 'intro_videos';
const VIDEO_KEY = 'custom_intro';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open media storage'));
  });
}

export async function saveCustomIntroVideo(blob: Blob): Promise<boolean> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, VIDEO_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to store video'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadCustomIntroVideo(): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(VIDEO_KEY);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read video'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearCustomIntroVideo(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(VIDEO_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete video'));
    });
    db.close();
  } catch {
    // ignore cleanup failures
  }
}
