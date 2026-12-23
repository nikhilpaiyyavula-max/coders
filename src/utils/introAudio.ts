/**
 * Subtle, opt-in Web Audio API synthesizer for the StudyAI cinematic intro.
 * Strictly muted by default — never creates or resumes an AudioContext until
 * the user explicitly clicks the sound toggle button.
 */
export class IntroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = false;
  private revealPlayed = false;
  private transitionPlayed = false;

  enable(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0001;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      this.enabled = true;
      const now = this.ctx.currentTime;
      this.masterGain?.gain.cancelScheduledValues(now);
      this.masterGain?.gain.setTargetAtTime(0.22, now, 0.08);
      this.playSoftPulse(220, 0.25);
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
    } catch {
      // ignore audio teardown errors
    }
  }

  private playSoftPulse(freq: number, duration = 0.65): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playLogoReveal(): void {
    if (!this.enabled || this.revealPlayed || !this.ctx || !this.masterGain) return;
    this.revealPlayed = true;
    try {
      const now = this.ctx.currentTime;
      // Soft futuristic fifth-interval harmonic chime (A3 -> E4 -> A4 -> C#5)
      const freqs = [220, 329.63, 440, 554.37];
      freqs.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const start = now + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, start);
        filter.frequency.exponentialRampToValueAtTime(620, start + 1.6);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.16 / (idx + 1), start + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.65);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 1.75);
      });
    } catch {
      // ignore audio playback errors
    }
  }

  playTransitionSweep(): void {
    if (!this.enabled || this.transitionPlayed || !this.ctx || !this.masterGain) return;
    this.transitionPlayed = true;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.9);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.15);
    } catch {
      // ignore
    }
  }

  dispose(): void {
    this.enabled = false;
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore close errors
      }
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
