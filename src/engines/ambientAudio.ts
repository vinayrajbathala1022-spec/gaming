import type { WeatherTriggerEffect } from '../types/world';

/**
 * Zero-dependency procedural Web Audio engine for Three.js 3D exploration.
 * Synthesizes dynamic ambient wind, weather shifts, terrain footsteps, and
 * portal/event chimes without external audio file dependencies.
 */
export class WorldAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private stepTimer = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.35;
      master.connect(ctx.destination);

      // Pink-ish noise buffer (3 seconds looping)
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }

      // Wind bed
      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.6;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.24;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();

      // Storm rain texture layer
      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1400;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;

      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.windFilter = windFilter;
      this.windGain = windGain;
      this.rainGain = rainGain;
      this.initialized = true;
    } catch {
      // Audio unavailable in headless or restricted context
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.08);
    }
  }

  public updateMovement(speedRatio: number, isStorm: boolean, delta: number): void {
    if (!this.ctx || !this.windFilter || !this.windGain || !this.rainGain || this.muted) return;
    const now = this.ctx.currentTime;
    const targetFreq = (isStorm ? 560 : 320) + speedRatio * 240;
    const targetWind = (isStorm ? 0.48 : 0.2) + speedRatio * 0.14;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.2);
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.2);
    this.rainGain.gain.setTargetAtTime(isStorm ? 0.34 : 0.0, now, 0.45);

    if (speedRatio > 0.22) {
      const cadence = speedRatio > 0.8 ? 0.32 : 0.48;
      this.stepTimer += delta;
      if (this.stepTimer >= cadence) {
        this.stepTimer = 0;
        this.playFootstep(speedRatio > 0.8);
      }
    } else {
      this.stepTimer = 0.28;
    }
  }

  private playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = sprinting ? 95 + Math.random() * 25 : 74 + Math.random() * 18;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.075);

    gain.gain.setValueAtTime(sprinting ? 0.14 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playTriggerCue(effect: WeatherTriggerEffect): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chords: Record<WeatherTriggerEffect, number[]> = {
      storm: [146.83, 220, 261.63],
      golden: [261.63, 329.63, 392.0, 523.25],
      twilight: [220.0, 293.66, 349.23, 440.0],
      pulse: [329.63, 440.0, 659.25],
    };

    chords[effect].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = effect === 'storm' ? 'sawtooth' : 'sine';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = effect === 'storm' ? 420 : 1800;

      const t0 = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.95);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 1.0);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.initialized = false;
    }
  }
}
