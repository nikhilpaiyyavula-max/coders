import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INTRO_TIMELINE,
  getActiveFeatureIndex,
  getAdaptiveParticleCount,
  getIntroProgress,
  getIntroScene,
  shouldPlayIntro,
} from './introConfig.ts';

test('getIntroScene maps elapsed milliseconds across all 4 storyboard scenes', () => {
  assert.equal(getIntroScene(0), 1);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene1EndMs - 1), 1);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene1EndMs), 2);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene2EndMs - 1), 2);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene2EndMs), 3);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene3EndMs - 1), 3);
  assert.equal(getIntroScene(INTRO_TIMELINE.scene3EndMs), 4);
  assert.equal(getIntroScene(12000), 4);
});

test('getActiveFeatureIndex steps smoothly across features during scene 2', () => {
  assert.equal(getActiveFeatureIndex(500, 6), -1);
  assert.equal(getActiveFeatureIndex(INTRO_TIMELINE.scene1EndMs, 6), 0);
  const midMs = (INTRO_TIMELINE.scene1EndMs + INTRO_TIMELINE.scene2EndMs) / 2;
  assert.equal(getActiveFeatureIndex(midMs, 6), 3);
  assert.equal(getActiveFeatureIndex(INTRO_TIMELINE.scene2EndMs + 100, 6), 5);
  assert.equal(getActiveFeatureIndex(2500, 0), -1);
});

test('getIntroProgress clamps values between 0 and 1 safely', () => {
  assert.equal(getIntroProgress(-100), 0);
  assert.equal(getIntroProgress(0), 0);
  assert.equal(getIntroProgress(INTRO_TIMELINE.totalDurationMs / 2), 0.5);
  assert.equal(getIntroProgress(INTRO_TIMELINE.totalDurationMs + 2000), 1);
  assert.equal(getIntroProgress(Number.NaN), 0);
  assert.equal(getIntroProgress(500, 0), 0);
});

test('getAdaptiveParticleCount scales cleanly for reduced motion, mobile, and desktop', () => {
  assert.equal(
    getAdaptiveParticleCount({ viewportWidth: 1440, viewportHeight: 900, reducedMotion: true }),
    0,
  );
  const mobileCount = getAdaptiveParticleCount({
    viewportWidth: 390,
    viewportHeight: 844,
    hardwareConcurrency: 4,
  });
  const desktopCount = getAdaptiveParticleCount({
    viewportWidth: 1440,
    viewportHeight: 900,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.ok(mobileCount > 0 && mobileCount <= 30);
  assert.ok(desktopCount > mobileCount && desktopCount <= 80);
});

test('shouldPlayIntro plays on every app open unless bypass query flag is set', () => {
  assert.equal(shouldPlayIntro({ search: '' }), true);
  assert.equal(shouldPlayIntro({ search: '?replayIntro=1' }), true);
  assert.equal(shouldPlayIntro({ search: '?skipIntro=1' }), false);
  assert.equal(shouldPlayIntro({ search: '?autostart=1' }), false);
});
