import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_INTRO_PREFS,
  INTRO_PREFS_KEY,
  MAX_VIDEO_BYTES,
  loadIntroPreferences,
  saveIntroPreferences,
  validateVideoFile,
} from './introPreferences.ts';

test('validateVideoFile accepts supported video formats within size limits', () => {
  assert.deepEqual(
    validateVideoFile({ name: 'intro.mp4', type: 'video/mp4', size: 1024 * 1024 }),
    { ok: true },
  );
  assert.deepEqual(
    validateVideoFile({ name: 'intro.webm', type: 'video/webm', size: 5 * 1024 * 1024 }),
    { ok: true },
  );
  assert.deepEqual(
    validateVideoFile({ name: 'clip.mov', type: '', size: 2 * 1024 * 1024 }),
    { ok: true },
  );
});

test('validateVideoFile rejects empty, oversized, or non-video files', () => {
  assert.equal(validateVideoFile({ name: 'empty.mp4', type: 'video/mp4', size: 0 }).ok, false);
  assert.equal(
    validateVideoFile({ name: 'huge.mp4', type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 }).ok,
    false,
  );
  assert.equal(validateVideoFile({ name: 'notes.pdf', type: 'application/pdf', size: 4096 }).ok, false);
});

test('loadIntroPreferences and saveIntroPreferences round-trip safely', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.deepEqual(loadIntroPreferences(mockStorage), DEFAULT_INTRO_PREFS);

  const custom = {
    mode: 'video' as const,
    autoPlayOnLaunch: false,
    customVideoName: 'studyai-intro.mp4',
    customVideoMime: 'video/mp4',
  };
  saveIntroPreferences(custom, mockStorage);
  assert.deepEqual(loadIntroPreferences(mockStorage), custom);

  store.set(INTRO_PREFS_KEY, '{broken json');
  assert.deepEqual(loadIntroPreferences(mockStorage), DEFAULT_INTRO_PREFS);
});
