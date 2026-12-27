/**
 * Todo o som do jogo é sintetizado aqui com Web Audio. Nenhum arquivo de áudio.
 * O navegador só libera o áudio depois de um toque ou tecla, então o contexto
 * é criado no primeiro gesto do jogador.
 */
type Wave = OscillatorType;

const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);

// Progressão C – Am – F – G em semitons a partir do Lá 440.
const CHORDS = [
  [-9, -5, -2], // C E G
  [-12, -9, -5], // A C E
  [-16, -12, -9], // F A C
  [-14, -10, -7], // G B D
];
const BPM = 112;
const STEP = 60 / BPM / 2; // colcheias

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private enabled = true;
  private musicTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private lastGrow = 0;

  constructor() {
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  private unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.8 : 0;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private ready(): AudioContext | null {
    return this.ctx && this.master && this.enabled ? this.ctx : null;
  }

  private tone(freq: number, start: number, dur: number, opts: { wave?: Wave; gain?: number; to?: number; bus?: AudioNode } = {}): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.wave ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    const peak = opts.gain ?? 0.3;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(opts.bus ?? this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private burst(start: number, dur: number, opts: { freq?: number; q?: number; gain?: number; type?: BiquadFilterType; to?: number } = {}): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.freq ?? 1200, start);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain ?? 0.4, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(start);
    src.stop(start + dur + 0.05);
  }

  spit(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.18, { freq: 2500, to: 600, q: 0.8, gain: 0.5 });
    this.tone(900, t + 0.05, 0.18, { wave: 'triangle', to: 300, gain: 0.25 });
  }

  /** Bolhinhas subindo enquanto a gota bebe a nuvem (com limite de frequência). */
  grow(): void {
    const ctx = this.ready();
    if (!ctx || ctx.currentTime - this.lastGrow < 0.12) return;
    this.lastGrow = ctx.currentTime;
    const base = 600 + Math.random() * 300;
    this.tone(base, ctx.currentTime, 0.09, { wave: 'sine', to: base * 1.6, gain: 0.12 });
  }

  hit(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(180, t, 0.25, { wave: 'square', to: 60, gain: 0.18 });
    this.burst(t, 0.2, { freq: 500, q: 0.7, gain: 0.45, type: 'lowpass' });
  }

  land(goodness: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.45, { freq: 3000, to: 400, q: 0.6, gain: 0.55 });
    // arpejo de vitória, mais longo quanto melhor o acerto
    const notes = [3, 7, 10, 15].slice(0, 2 + Math.round(goodness * 2));
    notes.forEach((n, i) => this.tone(NOTE(n), t + 0.15 + i * 0.1, 0.35, { wave: 'triangle', gain: 0.22 }));
  }

  dry(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(600, t, 0.9, { wave: 'sawtooth', to: 80, gain: 0.12 });
    this.burst(t, 0.8, { freq: 4000, to: 800, q: 0.5, gain: 0.15, type: 'highpass' });
  }

  click(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(700, ctx.currentTime, 0.06, { wave: 'triangle', gain: 0.15 });
  }

  /**
   * "Fala" sem idioma: sílabas de grunhido com vogais (formantes) e entonação,
   * tipo filme de homem das cavernas. Voz grave (Deus) ou aguda (comparsa).
   */
  babble(voice: 'deus' | 'comparsa', syllables = 4, mood: 'pergunta' | 'ideia' | 'normal' = 'normal'): number {
    const ctx = this.ready();
    const base = voice === 'deus' ? 105 : 210;
    const dur = voice === 'deus' ? 0.2 : 0.15;
    if (!ctx) return syllables * dur;
    const vowels: [number, number][] = [
      [800, 1200], // a
      [500, 900], // o
      [350, 800], // u
      [500, 1700], // e
      [300, 2200], // i
    ];
    let t = ctx.currentTime + 0.02;
    for (let i = 0; i < syllables; i++) {
      const [f1, f2] = vowels[Math.floor(Math.random() * vowels.length)];
      const last = i === syllables - 1;
      let p0 = base * (0.9 + Math.random() * 0.3);
      let p1 = p0 * (0.85 + Math.random() * 0.2);
      if (last && mood === 'pergunta') p1 = p0 * 1.6;
      if (mood === 'ideia') {
        p0 *= 1.2;
        p1 = p0 * 1.3;
      }
      const d = dur * (last ? 1.5 : 0.8 + Math.random() * 0.5);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(p0, t);
      osc.frequency.exponentialRampToValueAtTime(p1, t + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const out = ctx.createGain();
      out.gain.value = 0.6;
      for (const [f, q] of [
        [f1, 6],
        [f2, 9],
      ]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f * (voice === 'deus' ? 0.9 : 1.15);
        bp.Q.value = q;
        osc.connect(bp).connect(g);
      }
      g.connect(out).connect(this.master!);
      osc.start(t);
      osc.stop(t + d + 0.05);
      t += d + 0.04 + Math.random() * 0.05;
    }
    return t - ctx.currentTime;
  }

  /** Risadinha: "ha-ha-ha" descendo. */
  laugh(voice: 'deus' | 'comparsa'): void {
    const ctx = this.ready();
    if (!ctx) return;
    const base = voice === 'deus' ? 150 : 300;
    for (let i = 0; i < 5; i++) {
      const t = ctx.currentTime + i * 0.13 + (voice === 'deus' ? 0.06 : 0);
      this.burst(t, 0.07, { freq: voice === 'deus' ? 900 : 1600, q: 2, gain: 0.12 });
      this.tone(base * (1 - i * 0.06), t, 0.09, { wave: 'triangle', gain: 0.16 });
    }
  }

  /** Batida que encerra a partida. */
  crash(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(220, t, 0.45, { wave: 'square', to: 50, gain: 0.2 });
    this.burst(t, 0.5, { freq: 2500, to: 300, q: 0.6, gain: 0.5 });
  }

  /** Névoa ao entrar numa nuvem. */
  whoosh(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.burst(ctx.currentTime, 0.35, { freq: 500, to: 2500, q: 0.7, gain: 0.25 });
  }

  /** Bip curto ao trocar de mundo/fase. */
  chime(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 4, 7].forEach((n, i) => this.tone(NOTE(n + 12), t + i * 0.08, 0.25, { wave: 'triangle', gain: 0.15 }));
  }

  startMusic(): void {
    if (this.musicTimer !== null) return;
    this.unlock();
    if (!this.ctx) return;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 60);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    while (this.nextStepTime < ctx.currentTime + 0.25) {
      const t = this.nextStepTime;
      if (this.enabled) {
        const chord = CHORDS[Math.floor(this.step / 8) % CHORDS.length];
        const s = this.step % 8;
        // arpejo
        const n = chord[[0, 1, 2, 1, 0, 1, 2, 1][s]] + 12;
        this.tone(NOTE(n), t, STEP * 0.9, { wave: 'triangle', gain: 0.25, bus: this.musicBus });
        // baixo
        if (s === 0 || s === 4) this.tone(NOTE(chord[0] - 12), t, STEP * 3.5, { wave: 'sine', gain: 0.45, bus: this.musicBus });
        // chimbal
        if (s % 2 === 1) this.burstOnMusic(t);
      }
      this.nextStepTime += STEP;
      this.step++;
    }
  }

  private burstOnMusic(t: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    src.connect(f).connect(g).connect(this.musicBus!);
    src.start(t);
    src.stop(t + 0.06);
  }
}

export const sound = new SoundEngine();
