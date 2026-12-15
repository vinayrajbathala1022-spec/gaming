/**
 * Procedural Web Audio Engine for the Midnight CBIT Horror Campus:
 * - Eerie howling midnight wind (muffles naturally when indoors)
 * - Subtle electrical fluorescent hum when near flickering corridor tubes
 * - Surface-aware footsteps (hollow granite clack indoors vs asphalt/grass outdoors)
 * - Punchy pistol gunshot, booming 12-gauge shotgun blast + pump rack, reload & dry-fire
 * - Crisp multi-shard glass shatter, wood plank splintering, and flashlight click
 */
export class HorrorAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.windGain = null;
    this.windFilter = null;
    this.humGain = null;
    this.muted = false;
    this.volume = 0.8;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);

      // Shared 2-second white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // 1. Midnight Pine Woods Wind Bed
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 2.4;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(this.windFilter.frequency);
      lfo.start();

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.085;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      // 2. Subtle Fluorescent Ballast Hum (ramps up near flickering indoor tubes)
      const humOsc = this.ctx.createOscillator();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 100;
      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 340;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.0;
      humOsc.connect(humFilter);
      humFilter.connect(this.humGain);
      this.humGain.connect(this.master);
      humOsc.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  updateAmbience(indoors, nearestFlickerDist, flickerIntensity) {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.humGain) return;
    const now = this.ctx.currentTime;
    const targetWindGain = indoors ? 0.025 : 0.095;
    const targetWindFreq = indoors ? 180 : 340;
    this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.25);
    this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.25);

    const proximity = Math.max(0, 1 - nearestFlickerDist / 16);
    const humVal = indoors ? proximity * proximity * 0.032 * Math.max(0.2, flickerIntensity) : 0;
    this.humGain.gain.setTargetAtTime(humVal, now, 0.06);
  }

  playFootstep(indoors, sprinting, crouching) {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = indoors
      ? 950 + Math.random() * 280
      : 380 + Math.random() * 140;
    filter.Q.value = indoors ? 3.2 : 1.3;

    const gain = this.ctx.createGain();
    const baseAmp = crouching ? 0.06 : sprinting ? 0.2 : 0.13;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(baseAmp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (indoors ? 0.09 : 0.12));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 1.2, 0.14);

    // Subtle shoe-heel thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(indoors ? 145 : 88, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(baseAmp * 0.75, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(og);
    og.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playFlashlightClick() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1950, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playDryFire() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.024);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playReload(weaponType) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const clicks = weaponType === 'shotgun' ? [0.08, 0.35, 0.65, 1.05, 1.45] : [0.08, 0.52, 0.95];
    clicks.forEach((t, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(750 + idx * 180, now + t);
      osc.frequency.exponentialRampToValueAtTime(240, now + t + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now + t);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.05);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + t);
      osc.stop(now + t + 0.055);
    });
  }

  playPistolShot(indoors) {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;

    // Crack noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1450, now);
    hp.frequency.exponentialRampToValueAtTime(320, now + 0.16);
    hp.Q.value = 0.85;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (indoors ? 0.38 : 0.22));
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 0.5, 0.42);

    // Punchy body transient
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.45, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(og);
    og.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playShotgunShot(indoors) {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;

    // Massive wide-band blast
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.48);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (indoors ? 0.65 : 0.42));
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 0.5, 0.7);

    // Sub-bass boom
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.7, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(og);
    og.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);

    // Delayed pump-action rack clack (chk-chk!)
    [0.32, 0.46].forEach((t, idx) => {
      const rack = this.ctx.createBufferSource();
      rack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = idx === 0 ? 1500 : 2100;
      bp.Q.value = 3.5;
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.22, now + t);
      rg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.06);
      rack.connect(bp);
      bp.connect(rg);
      rg.connect(this.master);
      rack.start(now + t, Math.random(), 0.08);
    });
  }

  playGlassShatter() {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;

    // Initial crash
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random(), 0.26);

    // Cascading crystalline glass shard tinkles
    for (let i = 0; i < 9; i++) {
      const t = now + 0.02 + Math.random() * 0.38;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400 + Math.random() * 4400, t);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.08 + Math.random() * 0.06, t);
      sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.07 + Math.random() * 0.09);
      osc.connect(sg);
      sg.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  playWoodBreak() {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.exponentialRampToValueAtTime(190, now + 0.18);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random(), 0.22);

    // Secondary splinter snaps
    [0.04, 0.1].forEach((dt) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320 + Math.random() * 240, now + dt);
      osc.frequency.exponentialRampToValueAtTime(75, now + dt + 0.06);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.24, now + dt);
      sg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.065);
      osc.connect(sg);
      sg.connect(this.master);
      osc.start(now + dt);
      osc.stop(now + dt + 0.07);
    });
  }

  playConcreteImpact() {
    if (!this.ctx || !this.noiseBuffer || !this.master) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200 + Math.random() * 500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random(), 0.09);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
