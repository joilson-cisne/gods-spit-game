import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { DROP_R, GAME_H, GAME_W, LANES, LANE_W, M_PER_PX } from '../config';
import { DROP_TEX_R } from '../art/textures';
import { CharacterFace } from '../art/face';
import { worldAt } from '../logic/worlds';
import { phaseAt } from '../logic/daycycle';
import { gridRowAtOrBelow } from '../logic/city';
import { circleCircle, circleRect } from '../logic/collision';
import { SPEED, clamp01, crossSpeed, difficultyAt, distanceMeters, rowInterval, speedAt } from '../logic/difficulty';
import { LaneMover, laneX, switchDuration } from '../logic/lanes';
import { makeRow } from '../logic/pattern';
import type { ModeKey } from '../logic/storage';
import { MODES, type ModeDef } from '../modes';
import type { CrossKind, Decor, StaticKind } from '../modes/types';
import { store } from '../state';
import { FONT } from '../ui/button';
import type { GameOverData } from './GameOverScene';

/** Y (mundo) da boca de Deus, de onde sai a cusparada. */
export const GOD_MOUTH_Y = -420;
/** Depois de acender, a pessoa aparece no máximo após este tempo. */
export const WINDOW_WARN_TIME = 0.35;
/** Altura de cada pedaço de cenário desenhado. */
const CHUNK_H = 1200;

type Phase = 'preambulo' | 'abertura' | 'queda' | 'fim';

export interface GameData {
  mode?: ModeKey;
  /** Pula o preâmbulo (usado pelos testes automáticos). */
  skipPreamble?: boolean;
}

/** Avião, pássaro ou morcego atravessando as lanes. */
interface Crosser {
  kind: CrossKind;
  sprite: Phaser.GameObjects.Image;
  vx: number;
  baseY: number;
  t: number;
  /** Lane onde ele estará quando a gota passar (previsão). */
  lane: number;
}

/** Obstáculo parado numa lane (ar-condicionado, pedra, estalactite, lava, balão). */
interface Static {
  kind: StaticKind;
  sprite: Phaser.GameObjects.Image;
  lane: number;
  y: number;
  t: number;
}

/** Nuvem: não mata, só tapa a visão por um instante. */
interface Cloud {
  sprite: Phaser.GameObjects.Image;
  lane: number;
  used: boolean;
}

/** Janela que acende quando entra na tela e mostra uma pessoa logo depois. */
interface ArmedWindow {
  lane: number;
  y: number;
  state: 'escura' | 'acesa' | 'pessoa';
  timer: number;
  lit: Phaser.GameObjects.Image;
  person: Phaser.GameObjects.Image;
}

const ALL_LANES = Array.from({ length: LANES }, (_, i) => i);

const CAUSE: Record<string, string> = {
  aviao: 'Bateu num avião!',
  passaro: 'Bateu num pássaro!',
  morcego: 'Bateu num morcego!',
  janela: 'Acertou alguém na janela!',
  ar: 'Bateu no ar-condicionado!',
  pedra: 'Bateu numa pedra!',
  estalactite: 'Bateu numa estalactite!',
  lava: 'Caiu na lava!',
  balao: 'Furou um balão!',
};

const STATIC_TEX: Record<StaticKind, string> = {
  janela: 'person-window',
  ar: 'ar',
  pedra: 'pedra',
  estalactite: 'estalactite',
  lava: 'lava',
  balao: 'balao',
};

export class GameScene extends Phaser.Scene {
  mode!: ModeDef;
  private dropSprite!: Phaser.GameObjects.Image;
  mover!: LaneMover;
  dropX = GAME_W / 2;
  dropY = 0;
  vy = 0;
  elapsed = 0;
  crossers: Crosser[] = [];
  statics: Static[] = [];
  clouds: Cloud[] = [];
  windows: ArmedWindow[] = [];
  private chunks = new Map<number, Phaser.GameObjects.Graphics>();
  private nextRowY = 700;
  private prevFree: number[] = ALL_LANES;
  phase: Phase = 'preambulo';
  private god!: CharacterFace;
  private comparsa!: CharacterFace;
  private preambleItems: Phaser.GameObjects.GameObject[] = [];
  private preambleTimers: Phaser.Time.TimerEvent[] = [];
  private decor?: Decor;
  private region = '';
  private best = 0;
  /** Quanto falta para a neblina da nuvem sumir (s). */
  private fogT = 0;
  private fog!: Phaser.GameObjects.Rectangle;
  cause = '';
  private skipPreambleFlag = false;
  /** No preâmbulo a câmera sobe um pouco para mostrar os dois tramando. */
  camLift = 110;

  private hudDistance!: Phaser.GameObjects.Text;
  private hudSpeed!: Phaser.GameObjects.Text;
  private hudBest!: Phaser.GameObjects.Text;
  private arrows!: Phaser.GameObjects.Graphics;
  private splash!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speedLines!: Phaser.GameObjects.Graphics;
  private lines: { x: number; y: number; len: number }[] = [];

  constructor() {
    super('game');
  }

  init(data: GameData): void {
    const key = data?.mode ?? store.settings().lastMode;
    this.mode = MODES[key] ?? MODES.predio;
    this.skipPreambleFlag = !!data?.skipPreamble;
  }

  create(): void {
    this.resetState();
    const p = store.currentPlayer();
    this.best = store.bestFor(p?.id ?? 'convidado', this.mode.id);
    this.drawLaneGuides();
    this.decor = this.mode.createDecor?.(this);

    this.dropSprite = this.add.image(this.dropX, this.dropY, 'drop').setOrigin(0.5, 44 / 76).setDepth(20).setVisible(false);
    this.createGods();

    this.splash = this.add
      .particles(0, 0, 'splash', {
        speed: { min: 80, max: 320 },
        angle: { min: 0, max: 360 },
        gravityY: 500,
        lifespan: 750,
        scale: { start: 1, end: 0.2 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(25);
    this.trail = this.add
      .particles(0, 0, 'splash', {
        frequency: 40,
        lifespan: 420,
        speed: { min: 5, max: 30 },
        scale: { start: 0.45, end: 0 },
        alpha: { start: 0.7, end: 0 },
        emitting: false,
      })
      .setDepth(19);
    this.trail.startFollow(this.dropSprite);

    this.speedLines = this.add.graphics().setScrollFactor(0).setDepth(18);
    this.lines = Array.from({ length: 16 }, () => ({
      x: Phaser.Math.Between(0, GAME_W),
      y: Phaser.Math.Between(0, GAME_H),
      len: Phaser.Math.Between(30, 90),
    }));
    this.arrows = this.add.graphics().setScrollFactor(0).setDepth(90);
    this.fog = this.add.rectangle(0, 0, GAME_W, GAME_H, 0xffffff, 1).setOrigin(0).setScrollFactor(0).setDepth(95).setAlpha(0);
    this.events.once('shutdown', () => sound.stopMusic());

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.press(-1));
    kb.on('keydown-A', () => this.press(-1));
    kb.on('keydown-RIGHT', () => this.press(1));
    kb.on('keydown-D', () => this.press(1));
    kb.on('keydown-ESC', () => {
      this.scene.stop('gameover');
      this.scene.start('menu');
    });
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.press(ptr.x < GAME_W / 2 ? -1 : 1));

    this.createHud();
    this.updateCamera();
    this.manageChunks();
    this.cameras.main.setBackgroundColor(this.mode.skyColor(0));
    this.decor?.update(0);
    if (this.skipPreambleFlag) this.startSpit();
    else this.playPreamble();
  }

  private resetState(): void {
    this.mover = new LaneMover(Math.floor(LANES / 2));
    this.dropX = this.mover.x;
    this.dropY = GOD_MOUTH_Y;
    this.vy = 0;
    this.elapsed = 0;
    this.crossers = [];
    this.statics = [];
    this.clouds = [];
    this.windows = [];
    this.chunks = new Map();
    this.nextRowY = 700;
    this.prevFree = ALL_LANES;
    this.phase = 'preambulo';
    this.preambleItems = [];
    this.preambleTimers = [];
    this.region = this.mode.regionAt(0);
    this.fogT = 0;
    this.cause = '';
    this.camLift = 110;
  }

  private press(dir: -1 | 1): void {
    if (this.phase === 'preambulo') {
      this.startSpit();
      return;
    }
    if (this.phase !== 'queda') return;
    this.mover.press(dir, this.vy);
  }

  // ---------- preâmbulo ----------

  private createGods(): void {
    this.god = new CharacterFace(this, 'deus', GAME_W / 2, GOD_MOUTH_Y);
    this.god.container.setDepth(8);
    this.comparsa = new CharacterFace(this, 'comparsa', GAME_W + 90, GOD_MOUTH_Y - 70);
    this.comparsa.container.setDepth(13).setScale(1);
    for (let i = 0; i < 5; i++) {
      this.add
        .image(-20 + i * 130, GOD_MOUTH_Y + 115 + (i % 2) * 22, 'cloud')
        .setScale(1.1)
        .setDepth(12);
    }
  }

  private later(ms: number, fn: () => void): void {
    this.preambleTimers.push(this.time.delayedCall(ms, fn));
  }

  /** Balão de fala com um símbolo ou um ícone dentro (eles não falam nenhuma língua). */
  private bubble(x: number, y: number, content: string, tailRight: boolean, ms: number): void {
    const isIcon = this.textures.exists(content);
    const w = isIcon ? 92 : Math.max(70, content.length * 24 + 34);
    const h = isIcon ? 86 : 58;
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.lineStyle(3, 0x2b2b2b, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
    const tx = tailRight ? w / 2 - 22 : -w / 2 + 22;
    const tip = tx + (tailRight ? 14 : -14);
    g.fillTriangle(tx - 10, h / 2 - 2, tx + 10, h / 2 - 2, tip, h / 2 + 18);
    g.lineBetween(tx - 10, h / 2, tip, h / 2 + 18);
    g.lineBetween(tx + 10, h / 2, tip, h / 2 + 18);
    const inner = isIcon
      ? this.add.image(0, 0, content).setScale(Math.min(1.05, 68 / this.textures.getFrame(content).height))
      : this.add.text(0, 2, content, { fontFamily: FONT, fontSize: '32px', color: '#2b2b2b', fontStyle: 'bold' }).setOrigin(0.5);
    const c = this.add.container(x, y, [g, inner]).setDepth(40).setScale(0.2);
    this.preambleItems.push(c);
    this.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.Out' });
    this.tweens.add({ targets: c, angle: { from: -3, to: 3 }, duration: 260, yoyo: true, repeat: Math.ceil(ms / 520) });
    this.later(ms, () => this.tweens.add({ targets: c, alpha: 0, scale: 0.8, duration: 160, onComplete: () => c.destroy() }));
  }

  /** Fala uma frase inventada: toca a voz e a boca acompanha sílaba por sílaba. Devolve a duração em ms. */
  private say(who: CharacterFace, text: string, opts: { laugh?: boolean } = {}): number {
    const plan = sound.say(who.who, text, opts);
    who.speak(plan);
    return Math.round(plan.duration * 1000);
  }

  /**
   * Deus e o comparsa tramam a brincadeira: o comparsa chega voando todo animado,
   * cochicha o plano e aponta lá para baixo; Deus desconfia, pensa, entende e abre
   * um sorriso maldoso; os dois caem na risada e Deus enche as bochechas.
   * As falas são inventadas e as expressões mudam a cada fala. Um toque pula.
   */
  private playPreamble(): void {
    const cy = GOD_MOUTH_Y;
    const cx = GAME_W - 78;
    const god = this.god;
    const pal = this.comparsa;
    const skip = this.add
      .text(GAME_W / 2, cy + 236, 'Toque para pular', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(41)
      .setStroke('#00000066', 3)
      .setAlpha(0.8);
    this.preambleItems.push(skip);
    god.setExpression('neutro');
    god.lookAt = 0;
    pal.setExpression('animado');
    pal.lookAt = -0.8;
    this.tweens.add({ targets: pal.container, x: cx, duration: 650, ease: 'Back.Out' });
    this.tweens.add({ targets: pal.container, y: cy - 78, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    let t = 700;
    // 1. o comparsa chama
    this.later(t, () => {
      god.lookAt = 0.75;
      god.setExpression('duvida');
      this.bubble(cx - 30, cy - 175, '!', false, 700);
      this.say(pal, 'Psst! Ô-êi!');
    });
    t += 900;
    // 2. cochicha o plano, todo maroto, e aponta lá para baixo
    this.later(t, () => {
      pal.setExpression('maroto');
      this.bubble(cx - 40, cy - 195, this.mode.icon, false, 1500);
      const d = this.say(pal, 'Ki-ki ta-ra-lá… bim-bo-lô, ptu-ptu?');
      this.tweens.add({ targets: pal.container, angle: -14, duration: 220, yoyo: true, hold: Math.max(300, d - 500) });
      god.setExpression('duvida');
    });
    t += 1900;
    // 3. Deus para e pensa (tempo de "cair a ficha")
    this.later(t, () => {
      god.setExpression('pensando');
      pal.setExpression('animado');
      this.bubble(GAME_W / 2 - 80, cy - 230, '...', true, 650);
      this.say(god, 'Hmmm…');
    });
    t += 950;
    // 4. entende e abre um sorriso maldoso
    this.later(t, () => {
      god.snap('surpreso');
      god.lookAt = 0.75;
      this.later(260, () => god.setExpression('malvado'));
      this.bubble(GAME_W / 2 - 80, cy - 235, 'drop', true, 1100);
      this.say(god, 'Ôô! Ho-ho… bô-ra!');
      pal.setExpression('malvado');
    });
    t += 1650;
    // 5. os dois caem na risada
    this.later(t, () => {
      god.setExpression('rindo');
      pal.setExpression('rindo');
      const d1 = this.say(god, 'Ha-ha-ha-ha!', { laugh: true });
      this.later(140, () => this.say(pal, 'Hi-hi-hi-hi-hi!', { laugh: true }));
      this.tweens.add({ targets: god.container, y: cy - 7, duration: 110, yoyo: true, repeat: Math.round(d1 / 220) });
      ['Rá!', 'Rá!', 'Hi!'].forEach((s, i) => {
        const tx = this.add
          .text(GAME_W / 2 - 110 + i * 110, cy - 205 - (i % 2) * 20, s, { fontFamily: FONT, fontSize: '28px', color: '#ffffff', fontStyle: 'bold' })
          .setOrigin(0.5)
          .setDepth(40)
          .setStroke('#2b2b2b', 5)
          .setAlpha(0);
        this.preambleItems.push(tx);
        this.tweens.add({ targets: tx, alpha: 1, y: tx.y - 30, delay: i * 160, duration: 400, yoyo: true, hold: 200 });
      });
    });
    t += 1350;
    this.later(t, () => this.startSpit());
  }

  private endPreamble(): void {
    for (const t of this.preambleTimers) t.remove(false);
    this.preambleTimers = [];
    for (const o of this.preambleItems) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.preambleItems = [];
    this.tweens.killTweensOf(this.comparsa.container);
    this.tweens.killTweensOf(this.god.container);
    this.god.container.setScale(1).setY(GOD_MOUTH_Y).setAngle(0);
    this.comparsa.container.setAngle(0).setPosition(GAME_W - 78, GOD_MOUTH_Y - 70);
    this.god.stopSpeaking();
    this.comparsa.stopSpeaking();
    this.comparsa.setExpression('animado');
    this.comparsa.lookAt = -0.8;
    this.god.lookAt = 0;
  }

  /** Deus enche as bochechas, cospe para cima, a gota sobe, para e começa a cair. */
  private startSpit(): void {
    if (this.phase !== 'preambulo') return;
    this.endPreamble();
    this.phase = 'abertura';
    this.god.setExpression('bochecha');
    this.tweens.add({ targets: this, camLift: 0, duration: 1500, ease: 'Sine.InOut' });
    this.tweens.add({ targets: this.god.container, scaleX: 1.06, scaleY: 0.97, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.InOut' });
    this.time.delayedCall(950, () => {
      this.god.snap('cuspindo');
      this.comparsa.setExpression('surpreso');
      this.dropSprite.setVisible(true);
      this.events.emit('spit');
      sound.spit();
      const ptui = this.add
        .text(GAME_W / 2 + 70, GOD_MOUTH_Y - 60, 'Ptuí!', { fontFamily: FONT, fontSize: '30px', color: '#ffffff', fontStyle: 'bold' })
        .setDepth(30)
        .setShadow(0, 3, '#00000066', 4)
        .setScale(0.3);
      this.tweens.add({ targets: ptui, scale: 1, duration: 200, ease: 'Back.Out' });
      this.tweens.add({ targets: ptui, alpha: 0, delay: 900, duration: 400, onComplete: () => ptui.destroy() });
      this.tweens.add({
        targets: this,
        dropY: GOD_MOUTH_Y - 170,
        duration: 600,
        ease: 'Quad.Out',
        onComplete: () => {
          this.time.delayedCall(350, () => {
            this.phase = 'queda';
            this.trail.start();
            this.startMusicFor(this.meters);
          });
        },
      });
      this.time.delayedCall(450, () => {
        this.god.setExpression('maroto');
        this.comparsa.setExpression('rindo');
      });
    });
  }

  /** Tema de música da região atual (mundo, fase do dia ou km do prédio). */
  private musicFor(m: number): { theme: string; transpose: number } {
    if (this.mode.id === 'mundos') {
      const w = worldAt(m).id;
      return { theme: w === 'ceu' ? 'dia' : w, transpose: 0 };
    }
    if (this.mode.id === 'ceu') {
      const name = phaseAt(m).name;
      return { theme: name === 'Dia' ? 'dia' : name === 'Pôr do sol' ? 'por' : name === 'Noite' ? 'noite' : 'amanhecer', transpose: 0 };
    }
    const km = Math.floor(m / 1000);
    return { theme: km % 2 === 0 ? 'predio' : 'predioB', transpose: (km * 2) % 7 };
  }

  private startMusicFor(m: number): void {
    const mus = this.musicFor(m);
    sound.setMusicTheme(mus.theme, mus.transpose);
    sound.startMusic();
  }

  // ---------- cenário ----------

  /** Desenha os pedaços de cenário que se aproximam e apaga os que já passaram. */
  private manageChunks(): void {
    const camY = this.cameras.main.scrollY;
    const first = Math.floor((camY - 200) / CHUNK_H);
    const last = Math.floor((camY + GAME_H * 2.5) / CHUNK_H);
    for (let c = first; c <= last; c++) {
      if (this.chunks.has(c)) continue;
      const g = this.add.graphics().setDepth(3);
      this.mode.drawChunk(g, c * CHUNK_H, (c + 1) * CHUNK_H, c);
      this.chunks.set(c, g);
    }
    for (const [c, g] of this.chunks) {
      if ((c + 1) * CHUNK_H < camY - 400) {
        g.destroy();
        this.chunks.delete(c);
      }
    }
  }

  private drawLaneGuides(): void {
    const g = this.add.graphics().setScrollFactor(0).setDepth(2);
    g.fillStyle(0xffffff, 0.07);
    for (let i = 1; i < LANES; i++) {
      for (let y = 0; y < GAME_H; y += 36) g.fillRect(i * LANE_W - 1, y, 2, 18);
    }
  }

  private announce(text: string): void {
    const t = this.add
      .text(GAME_W / 2, GAME_H * 0.62, text, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(110)
      .setStroke('#00000099', 5)
      .setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 300, yoyo: true, hold: 1100, onComplete: () => t.destroy() });
  }

  private updateSpeedLines(dt: number): void {
    const g = this.speedLines;
    g.clear();
    g.lineStyle(2, 0xffffff, Math.min(0.35, this.vy / 1800));
    for (const l of this.lines) {
      l.y -= this.vy * 1.6 * dt;
      if (l.y + l.len < 0) {
        l.y = GAME_H + Phaser.Math.Between(0, 200);
        l.x = Phaser.Math.Between(0, GAME_W);
      }
      g.lineBetween(l.x, l.y, l.x, l.y + l.len);
    }
  }

  // ---------- HUD ----------

  private createHud(): void {
    const style = { fontFamily: FONT, color: '#ffffff', fontStyle: 'bold' };
    this.hudDistance = this.add
      .text(16, 10, '', { ...style, fontSize: '30px' })
      .setScrollFactor(0)
      .setDepth(100)
      .setStroke('#00000088', 5);
    this.hudSpeed = this.add
      .text(18, 48, '', { ...style, fontSize: '15px' })
      .setScrollFactor(0)
      .setDepth(100)
      .setStroke('#00000088', 4);
    this.hudBest = this.add
      .text(GAME_W - 16, 14, this.best > 0 ? `Recorde ${this.best} m` : this.mode.name, { ...style, fontSize: '16px', color: '#ffe27a' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setStroke('#00000088', 4);
  }

  get meters(): number {
    return distanceMeters(this.dropY);
  }

  private updateHud(): void {
    const falling = this.phase === 'queda' || this.phase === 'fim';
    this.hudDistance.setText(falling ? `${this.meters} m` : '');
    this.hudSpeed.setText(this.phase === 'queda' ? `${Math.round(this.vy * 0.2)} km/h` : '');
    this.hudBest.setVisible(this.phase !== 'preambulo');
    if (this.best > 0 && this.meters > this.best) this.hudBest.setText('Novo recorde!');
  }

  /** Setas na borda da tela mostrando de onde vem quem atravessa as lanes. */
  private updateArrows(): void {
    const g = this.arrows;
    g.clear();
    const camY = this.cameras.main.scrollY;
    for (const o of this.crossers) {
      const sy = o.sprite.y - camY;
      const offLeft = o.sprite.x < 20 && o.vx > 0;
      const offRight = o.sprite.x > GAME_W - 20 && o.vx < 0;
      if (sy < 60 || sy > GAME_H - 10 || (!offLeft && !offRight)) continue;
      g.fillStyle(0x000000, 0.4);
      if (offLeft) g.fillTriangle(25, sy, 5, sy - 15, 5, sy + 15);
      else g.fillTriangle(GAME_W - 25, sy, GAME_W - 5, sy - 15, GAME_W - 5, sy + 15);
      g.fillStyle(o.kind === 'aviao' ? 0xffffff : 0xffb13b, 1);
      if (offLeft) g.fillTriangle(22, sy, 7, sy - 11, 7, sy + 11);
      else g.fillTriangle(GAME_W - 22, sy, GAME_W - 7, sy - 11, GAME_W - 7, sy + 11);
    }
  }

  // ---------- loop ----------

  update(_time: number, deltaMs: number): void {
    const fdt = Math.min(deltaMs / 1000, 0.05);
    if (this.god.container.y > this.cameras.main.scrollY - 300) {
      this.god.update(fdt);
      this.comparsa.update(fdt);
    }
    if (this.phase === 'fim') {
      this.updateFog(deltaMs / 1000);
      return;
    }
    if (this.phase !== 'queda') {
      this.updateCamera();
      this.updateDropVisual();
      this.updateHud();
      return;
    }
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.elapsed += dt;
    this.vy = speedAt(this.elapsed);
    this.dropY += this.vy * dt;
    this.dropX = this.mover.update(dt, this.vy);

    this.manageChunks();
    this.updateClouds();
    this.updateCrossers(dt);
    this.updateStatics(dt);
    this.updateWindows(dt);
    if (this.phase !== 'queda') return;
    this.spawnAhead();
    this.updateCamera();
    this.updateDropVisual();
    this.updateHud();
    this.updateArrows();
    this.updateFog(dt);
    const m = this.meters;
    this.cameras.main.setBackgroundColor(this.mode.skyColor(m));
    this.decor?.update(m);
    this.updateSpeedLines(dt);
    sound.setMusicIntensity(clamp01((this.vy - SPEED.base) / 900));
    const mus = this.musicFor(m);
    sound.setMusicTheme(mus.theme, mus.transpose);
    const region = this.mode.regionAt(m);
    if (region !== this.region) {
      this.region = region;
      if (region) {
        this.announce(region);
        sound.chime();
      }
    }
  }

  private updateCamera(): void {
    // em velocidade alta a gota sobe na tela para sobrar mais visão do que vem
    const frac = 0.27 - 0.11 * clamp01((this.vy - 250) / 700);
    this.cameras.main.scrollY = this.dropY - GAME_H * frac - this.camLift;
  }

  private updateDropVisual(): void {
    const s = DROP_R / DROP_TEX_R;
    const stretch = 1 + Math.min(0.3, this.vy / 2500);
    const tilt = this.mover.moving ? (this.mover.x < laneX(this.mover.lane) ? 0.25 : -0.25) : 0;
    this.dropSprite
      .setPosition(this.dropX, this.dropY)
      .setScale(s / Math.sqrt(stretch), s * stretch)
      .setRotation(tilt);
  }

  private updateFog(dt: number): void {
    if (this.fogT <= 0) {
      this.fog.setAlpha(0);
      return;
    }
    this.fogT = Math.max(0, this.fogT - dt);
    // segura branco por ~0,25 s e depois some em ~0,45 s
    const a = this.fogT > 0.45 ? 0.62 : 0.62 * (this.fogT / 0.45);
    this.fog.setAlpha(a);
  }

  // ---------- geração por fileiras ----------

  /** Segundos até a gota descer dy pixels, seguindo a curva de velocidade. */
  timeToFall(dy: number): number {
    let t = 0;
    let y = 0;
    const step = 1 / 60;
    while (y < dy && t < 10) {
      y += speedAt(this.elapsed + t) * step;
      t += step;
    }
    return t;
  }

  /** Cria fileiras abaixo da tela, sempre deixando uma lane livre alcançável. */
  private spawnAhead(): void {
    const limit = this.cameras.main.scrollY + GAME_H + 120;
    while (this.nextRowY < limit) {
      const y0 = this.nextRowY;
      const tAhead = this.elapsed + this.timeToFall(y0 - this.dropY);
      const d = difficultyAt(tAhead);
      const vEst = speedAt(tAhead);
      const interval = rowInterval(d);
      const sw = switchDuration(vEst);
      let kind = this.mode.rowKind(y0 * M_PER_PX, Math.random());
      let y = y0;
      if (kind === 'janela') {
        y = gridRowAtOrBelow(y0);
        if (!this.mode.windowsAt(y * M_PER_PX)) kind = 'passaro';
      }
      if (kind === 'ar') y = gridRowAtOrBelow(y0) + 62;
      if (kind === 'aviao' || kind === 'passaro' || kind === 'morcego') {
        const target = Phaser.Math.Between(0, LANES - 1);
        this.spawnCrosser(kind, y, d, target);
        this.prevFree = ALL_LANES.filter((l) => l !== target);
      } else {
        const row = makeRow(d, LANES, Math.random, this.prevFree, interval, sw);
        for (const lane of row.blocked) {
          if (kind === 'janela') this.armWindow(lane, y);
          else this.spawnStatic(kind, lane, y);
        }
        this.prevFree = row.free;
      }
      const gap = interval * vEst;
      const midY = y + gap / 2;
      if (Math.random() < this.mode.cloudChance(midY * M_PER_PX)) {
        this.spawnCloud(Phaser.Math.Between(0, LANES - 1), midY);
      }
      this.nextRowY = y + gap;
    }
  }

  private spawnCloud(lane: number, y: number): void {
    const scale = Phaser.Math.FloatBetween(0.75, 0.95) * (LANE_W / 170);
    const sprite = this.add.image(laneX(lane), y, 'cloud').setScale(scale).setDepth(16).setAlpha(0.92);
    this.clouds.push({ sprite, lane, used: false });
  }

  private spawnStatic(kind: StaticKind, lane: number, y: number): void {
    const tex = kind === 'pedra' ? `pedra${Phaser.Math.Between(0, 2)}` : STATIC_TEX[kind];
    const sprite = this.add.image(laneX(lane), y, tex).setDepth(kind === 'balao' ? 15 : 6);
    if (kind === 'pedra') sprite.setFlipX(Math.random() < 0.5);
    if (kind === 'lava') this.tweens.add({ targets: sprite, scale: 1.08, duration: 420, yoyo: true, repeat: -1 });
    this.statics.push({ kind, sprite, lane, y, t: Math.random() * 6 });
  }

  /**
   * Avião, pássaro ou morcego que atravessa as lanes. Sai no ponto certo para
   * estar no centro da lane-alvo quando a gota passar pela fileira.
   */
  private spawnCrosser(kind: CrossKind, y: number, d: number, target: number): void {
    const fromLeft = Math.random() < 0.5;
    const speed = crossSpeed(kind, d) * Phaser.Math.FloatBetween(0.9, 1.1);
    const vx = fromLeft ? speed : -speed;
    const tArrive = this.timeToFall(y - this.dropY);
    const x = laneX(target) - vx * tArrive;
    const tex = kind === 'aviao' ? 'plane' : kind === 'morcego' ? 'bat0' : 'bird0';
    const sprite = this.add.image(x, y, tex).setDepth(15).setFlipX(!fromLeft);
    this.crossers.push({ kind, sprite, vx, baseY: y, t: Math.random() * 6, lane: target });
  }

  private armWindow(lane: number, y: number): void {
    const x = laneX(lane);
    const lit = this.add.image(x, y - 2, 'window-lit').setDepth(4).setAlpha(0);
    const person = this.add.image(x, y + 6, 'person-window').setDepth(4.5).setVisible(false);
    this.windows.push({ lane, y, state: 'escura', timer: 0, lit, person });
  }

  // ---------- atualização ----------

  private get dropR(): number {
    return DROP_R * 0.85;
  }

  private updateClouds(): void {
    const top = this.cameras.main.scrollY - 200;
    for (const c of this.clouds) {
      const s = c.sprite;
      const w = s.displayWidth;
      const h = s.displayHeight;
      if (!c.used && circleRect(this.dropX, this.dropY, this.dropR, s.x - w * 0.38, s.y - h * 0.25, w * 0.76, h * 0.5)) {
        c.used = true;
        this.fogT = 0.7;
        sound.whoosh();
        this.tweens.add({ targets: s, alpha: 0.25, scale: s.scale * 1.3, duration: 300 });
      }
    }
    this.clouds = this.clouds.filter((c) => {
      if (c.sprite.y > top) return true;
      c.sprite.destroy();
      return false;
    });
  }

  private updateCrossers(dt: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const o of this.crossers) {
      o.t += dt;
      const s = o.sprite;
      s.x += o.vx * dt;
      if (o.kind === 'passaro') {
        s.y = o.baseY + Math.sin(o.t * 3) * 6;
        s.setTexture(Math.floor(o.t / 0.14) % 2 === 0 ? 'bird0' : 'bird1');
      } else if (o.kind === 'morcego') {
        s.y = o.baseY + Math.sin(o.t * 5) * 7;
        s.setTexture(Math.floor(o.t / 0.1) % 2 === 0 ? 'bat0' : 'bat1');
      }
      if (this.phase === 'queda' && this.hitsCrosser(o)) this.finish(o.kind);
    }
    this.crossers = this.crossers.filter((o) => {
      const gone = o.sprite.y < top || (o.vx > 0 && o.sprite.x > GAME_W + 2000) || (o.vx < 0 && o.sprite.x < -2000);
      if (gone) o.sprite.destroy();
      return !gone;
    });
  }

  private hitsCrosser(o: Crosser): boolean {
    const s = o.sprite;
    const r = this.dropR;
    if (o.kind === 'aviao') return circleRect(this.dropX, this.dropY, r, s.x - 50, s.y - 10, 100, 20);
    return circleCircle(this.dropX, this.dropY, r, s.x, s.y, 15);
  }

  private updateStatics(dt: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const o of this.statics) {
      o.t += dt;
      const s = o.sprite;
      if (o.kind === 'balao') s.y = o.y + Math.sin(o.t * 1.6) * 5;
      if (this.phase === 'queda' && this.hitsStatic(o)) this.finish(o.kind);
    }
    this.statics = this.statics.filter((o) => {
      if (o.sprite.y > top) return true;
      o.sprite.destroy();
      return false;
    });
  }

  private hitsStatic(o: Static): boolean {
    const s = o.sprite;
    const r = this.dropR;
    const w = s.width * 0.8;
    const h = s.height * 0.8;
    if (o.kind === 'pedra' || o.kind === 'lava') return circleCircle(this.dropX, this.dropY, r, s.x, s.y, Math.min(w, h) / 2);
    return circleRect(this.dropX, this.dropY, r, s.x - w / 2, s.y - h / 2, w, h);
  }

  /** A janela acende quando entra na tela; a pessoa aparece logo depois (ou antes da gota chegar). */
  private updateWindows(dt: number): void {
    const camY = this.cameras.main.scrollY;
    for (const w of this.windows) {
      const timeToArrive = (w.y - this.dropY) / Math.max(this.vy, 1);
      if (w.state === 'escura' && w.y - camY < GAME_H - 30) {
        w.state = 'acesa';
        w.timer = 0;
        this.tweens.add({ targets: w.lit, alpha: 1, duration: 80 });
      } else if (w.state === 'acesa') {
        w.timer += dt;
        if (w.timer >= WINDOW_WARN_TIME || timeToArrive <= 0.22) {
          w.state = 'pessoa';
          w.person.setVisible(true).setScale(0.5, 0.2);
          this.tweens.add({ targets: w.person, scaleX: 1, scaleY: 1, duration: 110, ease: 'Back.Out' });
        }
      }
      if (this.phase === 'queda' && w.state === 'pessoa') {
        const x = laneX(w.lane);
        if (circleRect(this.dropX, this.dropY, this.dropR, x - 24, w.y - 26, 48, 52)) this.finish('janela');
      }
    }
    this.windows = this.windows.filter((w) => {
      if (w.y > camY - 200) return true;
      w.lit.destroy();
      w.person.destroy();
      return false;
    });
  }

  // ---------- fim ----------

  /** Bateu, acabou. */
  private finish(what: string): void {
    if (this.phase !== 'queda') return;
    this.phase = 'fim';
    this.cause = CAUSE[what] ?? 'Bateu!';
    sound.stopMusic();
    sound.crash();
    this.trail.stop();
    this.arrows.clear();
    this.fogT = 0;
    this.splash.explode(26, this.dropX, this.dropY);
    this.cameras.main.shake(260, 0.02);
    this.dropSprite.setVisible(false);
    this.events.emit('crashed', what);
    const t = this.add
      .text(GAME_W / 2, GAME_H * 0.45, this.cause, { fontFamily: FONT, fontSize: '28px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(110)
      .setStroke('#7a1010', 6)
      .setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 220, ease: 'Back.Out' });
    const data: GameOverData = {
      mode: this.mode.id,
      distance: this.meters,
      seconds: Math.round(this.elapsed),
      cause: this.cause,
    };
    this.time.delayedCall(1100, () => {
      t.destroy();
      this.scene.launch('gameover', data);
    });
  }
}
