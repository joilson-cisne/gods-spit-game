/**
 * Todo o som do jogo é sintetizado aqui com Web Audio. Nenhum arquivo de áudio.
 * O navegador só libera o áudio depois de um toque ou tecla, então o contexto
 * é criado no primeiro gesto do jogador.
 */
import { FORMANTS, VOICES, planSpeech, type SpeechPlan, type VoiceId } from './voice';

type Wave = OscillatorType;

const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);

/**
 * Temas de música. Acordes em semitons a partir do Lá 440 (tríades), um acorde
 * por compasso de 16 semicolcheias. Padrões de 16 passos: bateria (1 = toca),
 * baixo (0 = pausa, 1 = tônica, 5 = quinta, 8 = oitava) e melodia (nota em
 * semitons acima da tônica do acorde, null = pausa), dois compassos de melodia.
 */
export interface MusicTheme {
  bpm: number;
  chords: number[][];
  kick: number[];
  snare: number[];
  hat: number[];
  bass: number[];
  bassWave: Wave;
  lead: (number | null)[];
  leadWave: Wave;
  arp: boolean;
}

const _ = null;
const FOUR = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const BACKBEAT = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
const OFFHAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
const ALLHAT = [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1];

export const THEMES: Record<string, MusicTheme> = {
  // céu de dia: alegre, maior
  dia: {
    bpm: 124,
    chords: [[-9, -5, -2], [-14, -10, -7], [-12, -9, -5], [-16, -12, -9]], // C G Am F
    kick: FOUR,
    snare: BACKBEAT,
    hat: OFFHAT,
    bass: [1, 0, 0, 8, 0, 0, 5, 0, 1, 0, 0, 8, 0, 5, 0, 0],
    bassWave: 'triangle',
    lead: [12, _, 16, _, 19, _, 16, _, 14, _, 12, _, 7, _, _, _, 12, _, 16, 19, 21, _, 19, _, 16, _, 14, _, 12, _, _, _],
    leadWave: 'square',
    arp: true,
  },
  // prédio: funk animado
  predio: {
    bpm: 122,
    chords: [[-14, -10, -7], [-12, -9, -5], [-16, -12, -9], [-14, -10, -7]], // G Am F G
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: BACKBEAT,
    hat: ALLHAT,
    bass: [1, 0, 1, 0, 0, 8, 0, 1, 0, 1, 0, 5, 8, 0, 5, 0],
    bassWave: 'sawtooth',
    lead: [_, _, 12, 14, 15, _, 12, _, _, _, 10, 12, _, _, 7, _, _, _, 12, 14, 15, _, 17, _, 15, _, 12, _, 10, _, 12, _],
    leadWave: 'square',
    arp: false,
  },
  predioB: {
    bpm: 126,
    chords: [[-12, -8, -5], [-7, -3, 0], [-10, -6, -3], [-5, -1, 2]], // A D B E (maior, mais brilhante)
    kick: FOUR,
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: ALLHAT,
    bass: [1, 0, 8, 0, 1, 0, 8, 0, 1, 0, 8, 0, 5, 0, 8, 0],
    bassWave: 'triangle',
    lead: [12, _, 11, 12, 16, _, 12, _, 19, _, 16, _, 14, _, 12, _, 12, _, 11, 12, 16, _, 19, _, 21, _, 19, _, 16, _, _, _],
    leadWave: 'square',
    arp: true,
  },
  // cidade: pop de rua
  cidade: {
    bpm: 128,
    chords: [[-7, -3, 0], [-12, -9, -5], [-10, -7, -3], [-14, -10, -7]], // D Am Bm G
    kick: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: BACKBEAT,
    hat: OFFHAT,
    bass: [1, 0, 0, 1, 0, 0, 8, 0, 1, 0, 0, 1, 0, 5, 0, 0],
    bassWave: 'sawtooth',
    lead: [7, _, 9, _, 12, _, 9, 7, _, _, 4, _, 7, _, _, _, 7, _, 9, _, 12, _, 14, _, 12, _, 9, _, 7, _, _, _],
    leadWave: 'triangle',
    arp: true,
  },
  // debaixo da terra: menor, pesado
  terra: {
    bpm: 120,
    chords: [[-12, -9, -5], [-16, -12, -9], [-19, -15, -12], [-14, -11, -7]], // Am F D Gm-ish
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: BACKBEAT,
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    bass: [1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 5, 0, 8],
    bassWave: 'sawtooth',
    lead: [_, _, 12, _, 15, _, 12, _, 10, _, 7, _, _, _, _, _, _, _, 12, _, 15, _, 17, _, 15, _, 12, _, 10, _, _, _],
    leadWave: 'triangle',
    arp: false,
  },
  // caverna: misterioso, com eco no arpejo
  caverna: {
    bpm: 116,
    chords: [[-17, -14, -10], [-16, -12, -9], [-17, -14, -10], [-19, -15, -12]], // Em F Em D
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    bassWave: 'triangle',
    lead: [_, _, _, _, 12, _, 13, _, 15, _, _, _, 13, _, 12, _, _, _, _, _, 15, _, 17, _, 19, _, _, _, 17, _, 15, _],
    leadWave: 'sine',
    arp: true,
  },
  // magma: rápido e intenso
  magma: {
    bpm: 136,
    chords: [[-19, -16, -12], [-20, -16, -13], [-17, -14, -10], [-15, -12, -8]], // Dm C# Em F#? tenso
    kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: ALLHAT,
    bass: [1, 1, 8, 1, 1, 1, 8, 1, 1, 1, 8, 1, 5, 5, 8, 5],
    bassWave: 'sawtooth',
    lead: [12, _, 15, _, 12, 17, _, 15, 12, _, 10, _, 12, _, _, _, 12, _, 15, _, 17, _, 19, _, 20, _, 19, _, 17, _, 15, _],
    leadWave: 'square',
    arp: false,
  },
  // pôr do sol: calmo e quente
  por: {
    bpm: 112,
    chords: [[-6, -2, 1], [-11, -7, -4], [-8, -5, -1], [-13, -9, -6]], // Eb Bb Cm Ab
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: BACKBEAT,
    hat: OFFHAT,
    bass: [1, 0, 0, 0, 0, 0, 5, 0, 8, 0, 0, 0, 5, 0, 0, 0],
    bassWave: 'sine',
    lead: [12, _, _, 14, 16, _, _, _, 19, _, 16, _, 14, _, _, _, 12, _, _, 14, 16, _, 19, _, 21, _, _, _, 19, _, _, _],
    leadWave: 'triangle',
    arp: true,
  },
  // noite: synthwave
  noite: {
    bpm: 118,
    chords: [[-12, -9, -5], [-16, -12, -9], [-21, -17, -14], [-14, -10, -7]], // Am F C G
    kick: FOUR,
    snare: BACKBEAT,
    hat: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
    bass: [1, 8, 1, 8, 1, 8, 1, 8, 1, 8, 1, 8, 1, 8, 1, 8],
    bassWave: 'sawtooth',
    lead: [12, _, _, _, 15, _, 14, _, 12, _, _, _, 10, _, 12, _, 12, _, _, _, 15, _, 17, _, 19, _, _, _, 17, _, 15, _],
    leadWave: 'sawtooth',
    arp: true,
  },
  // amanhecer: leve
  amanhecer: {
    bpm: 120,
    chords: [[-16, -12, -9], [-21, -17, -14], [-14, -10, -7], [-12, -9, -5]], // F C G Am
    kick: FOUR,
    snare: BACKBEAT,
    hat: OFFHAT,
    bass: [1, 0, 0, 8, 0, 0, 1, 0, 0, 0, 5, 0, 8, 0, 0, 0],
    bassWave: 'triangle',
    lead: [7, _, 12, _, 14, _, 16, _, 14, _, 12, _, _, _, _, _, 7, _, 12, _, 16, _, 19, _, 16, _, 14, _, 12, _, _, _],
    leadWave: 'triangle',
    arp: true,
  },
};

/** O tema acelera até este fator quando a queda está no máximo de intensidade. */
export const MAX_TEMPO_BOOST = 0.55;

/** BPM do tema conforme a intensidade (0 a 1, cresce com a velocidade). */
export function tempoFor(theme: MusicTheme, intensity: number): number {
  return theme.bpm * (1 + MAX_TEMPO_BOOST * Math.max(0, Math.min(1, intensity)));
}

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
      this.musicBus.gain.value = 0.3;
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
   * Toca uma fala planejada em voice.ts: uma única voz contínua (dente de serra
   * mais uma oitava abaixo), passando por três filtros de formante que deslizam
   * de vogal em vogal, com vibrato, consoantes de ruído e respiração. Fica bem
   * mais parecido com uma voz do que bipes soltos.
   */
  speak(plan: SpeechPlan): void {
    const ctx = this.ready();
    if (!ctx || plan.syllables.length === 0) return;
    const prof = VOICES[plan.voice];
    const t0 = ctx.currentTime + 0.03;
    const end = t0 + plan.duration + 0.15;
    const first = plan.syllables[0];

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    const vib = ctx.createOscillator();
    vib.frequency.value = plan.voice === 'deus' ? 5 : 6.5;
    const vibAmt = ctx.createGain();
    vibAmt.gain.value = first.f0 * 0.018;
    vib.connect(vibAmt);
    vibAmt.connect(osc.frequency);
    const subMix = ctx.createGain();
    subMix.gain.value = plan.voice === 'deus' ? 0.55 : 0.2;
    sub.connect(subMix);

    const env = ctx.createGain(); // abre e fecha a cada sílaba
    env.gain.setValueAtTime(0.0001, t0);
    osc.connect(env);
    subMix.connect(env);

    const sum = ctx.createGain();
    sum.gain.value = 1;
    const formants = [0, 1, 2].map((i) => {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = [7, 9, 11][i];
      f.frequency.setValueAtTime(FORMANTS[first.vowel][i] * prof.formantScale, t0);
      const g = ctx.createGain();
      g.gain.value = [1.4, 0.8, 0.35][i];
      env.connect(f).connect(g).connect(sum);
      return f;
    });
    // um pouco do som direto, abafado, para dar corpo
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = 900;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.18;
    env.connect(body).connect(bodyGain).connect(sum);
    const out = ctx.createGain();
    out.gain.value = plan.voice === 'deus' ? 0.55 : 0.42;
    sum.connect(out).connect(this.master!);

    for (const sy of plan.syllables) {
      const a = t0 + sy.t;
      const b = a + sy.d;
      const peak = 0.5 * sy.amp;
      const vowelAt = sy.consonant === 'plosiva' ? a + 0.03 : sy.consonant ? a + 0.05 : a;
      // altura: desliza do começo ao fim da sílaba
      osc.frequency.setValueAtTime(sy.f0 * (sy.consonant === 'plosiva' ? 0.92 : 1), a);
      osc.frequency.linearRampToValueAtTime(sy.f0, vowelAt + 0.01);
      osc.frequency.linearRampToValueAtTime(sy.f1, b);
      sub.frequency.setValueAtTime(sy.f0 / 2, a);
      sub.frequency.linearRampToValueAtTime(sy.f1 / 2, b);
      // vogal: os formantes deslizam suavemente
      formants.forEach((f, i) => f.frequency.setTargetAtTime(FORMANTS[sy.vowel][i] * prof.formantScale, vowelAt, 0.025));
      // volume da sílaba
      if (sy.consonant === 'nasal') {
        env.gain.setTargetAtTime(peak * 0.35, a, 0.01); // "mmm" fechado
        env.gain.setTargetAtTime(peak, vowelAt, 0.015);
      } else if (sy.consonant === 'plosiva') {
        env.gain.setValueAtTime(0.0001, a);
        env.gain.setTargetAtTime(peak, vowelAt, 0.008);
        this.burst(a, 0.025, { freq: 1800, q: 0.9, gain: 0.25 * sy.amp });
      } else {
        env.gain.setTargetAtTime(peak, vowelAt, 0.015);
      }
      if (sy.consonant === 'fricativa') this.burst(a, 0.07, { freq: 5000, q: 0.7, gain: 0.18, type: 'highpass' });
      if (sy.consonant === 'sopro' || plan.laugh) this.burst(a, plan.laugh ? 0.06 : 0.05, { freq: 1400, q: 0.6, gain: plan.laugh ? 0.22 : 0.12 });
      env.gain.setTargetAtTime(0.0001, b - 0.03, 0.02);
    }
    for (const o of [osc, sub, vib]) {
      o.start(t0);
      o.stop(end);
    }
  }

  /** Planeja e toca uma fala. Devolve o roteiro para a boca acompanhar. */
  say(voice: VoiceId, text: string, opts: { laugh?: boolean } = {}): SpeechPlan {
    const plan = planSpeech(voice, text, Math.random, opts);
    this.speak(plan);
    return plan;
  }

  /** Respingo grudando na tela. */
  splat(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.35, { freq: 900, to: 200, q: 0.8, gain: 0.6, type: 'lowpass' });
    this.tone(320, t, 0.22, { wave: 'sine', to: 90, gain: 0.35 });
    this.tone(700, t + 0.02, 0.12, { wave: 'triangle', to: 1400, gain: 0.12 });
  }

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

  private theme: MusicTheme = THEMES.dia;
  private pendingTheme: MusicTheme | null = null;
  private transpose = 0;
  private pendingTranspose = 0;
  private intensity = 0;

  /** Troca o tema da música no próximo compasso (com transposição opcional). */
  setMusicTheme(name: string, transpose = 0): void {
    const th = THEMES[name] ?? THEMES.dia;
    if (th === this.theme && transpose === this.transpose && !this.pendingTheme) return;
    if (this.musicTimer === null) {
      this.theme = th;
      this.transpose = transpose;
      return;
    }
    this.pendingTheme = th;
    this.pendingTranspose = transpose;
  }

  /** 0 a 1: quanto mais rápida a queda, mais rápida a música. */
  setMusicIntensity(x: number): void {
    this.intensity = Math.max(0, Math.min(1, x));
  }

  get musicBpm(): number {
    return tempoFor(this.theme, this.intensity);
  }

  startMusic(): void {
    if (this.musicTimer !== null) return;
    this.unlock();
    if (!this.ctx) return;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 50);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.pendingTheme = null;
    this.intensity = 0;
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    while (this.nextStepTime < ctx.currentTime + 0.2) {
      const t = this.nextStepTime;
      const s = this.step % 16;
      if (s === 0 && this.pendingTheme) {
        this.theme = this.pendingTheme;
        this.transpose = this.pendingTranspose;
        this.pendingTheme = null;
      }
      const th = this.theme;
      const stepDur = 60 / tempoFor(th, this.intensity) / 4;
      if (this.enabled) {
        const bar = Math.floor(this.step / 16);
        const chord = th.chords[bar % th.chords.length].map((n) => n + this.transpose);
        const root = chord[0];
        const bus = this.musicBus;
        if (th.kick[s]) this.kick(t);
        if (th.snare[s]) this.snare(t);
        if (th.hat[s]) this.burstOnMusic(t);
        const b = th.bass[s];
        if (b) this.tone(NOTE(root - 12 + (b === 5 ? 7 : b === 8 ? 12 : 0)), t, stepDur * 1.8, { wave: th.bassWave, gain: th.bassWave === 'sawtooth' ? 0.16 : 0.4, bus });
        if (th.arp && s % 2 === 0) this.tone(NOTE(chord[(s / 2) % 3] + 12), t, stepDur * 1.6, { wave: 'triangle', gain: 0.1, bus });
        const m = th.lead[(bar % 2) * 16 + s];
        if (m !== null && m !== undefined) {
          const lw = th.leadWave;
          this.tone(NOTE(root + m), t, stepDur * 1.9, { wave: lw, gain: lw === 'square' || lw === 'sawtooth' ? 0.07 : 0.2, bus });
        }
      }
      this.nextStepTime += stepDur;
      this.step++;
    }
  }

  private kick(t: number): void {
    this.tone(150, t, 0.16, { wave: 'sine', to: 42, gain: 0.7, bus: this.musicBus! });
  }

  private snare(t: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1900;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    src.connect(f).connect(g).connect(this.musicBus!);
    src.start(t);
    src.stop(t + 0.15);
    this.tone(210, t, 0.07, { wave: 'triangle', to: 150, gain: 0.18, bus: this.musicBus! });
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
