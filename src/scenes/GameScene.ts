import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { COLORS, CYCLE_H, GAME_H, GAME_W, LANES, LANE_W } from '../config';
import { DROP_TEX_R } from '../art/textures';
import { type CitySegment, generateCitySegment, gridRowAtOrBelow, hasWindow, windowRows } from '../logic/city';
import { circleCircle, circleRect } from '../logic/collision';
import {
  BANDS,
  GOLD_CHANCE,
  bandPos,
  clamp01,
  cloudChance,
  crossSpeed,
  cycleOf,
  difficultyAt,
  distanceMeters,
  rowInterval,
  rowKind,
  speedAt,
  zoneAt,
} from '../logic/difficulty';
import { DROP, EVAP_REF_SPEED, absorb, applyHit, evaporate, isDry, radiusFor } from '../logic/drop';
import { LaneMover, laneX, switchDuration } from '../logic/lanes';
import { makeRow } from '../logic/pattern';
import { ScoreKeeper } from '../logic/scoring';
import { FONT } from '../ui/button';
import type { GameOverData } from './GameOverScene';

/** Y (mundo) da boca de Deus, de onde sai a cusparada. */
const GOD_MOUTH_Y = -420;

/** A janela acende quando a gota está a este tempo de chegar nela. */
export const WINDOW_WARN_LEAD = 1.1;
/** Depois de acender, a pessoa aparece após este tempo. */
export const WINDOW_WARN_TIME = 0.4;

type Phase = 'abertura' | 'queda' | 'fim';

/** Avião ou pássaro atravessando as lanes. */
interface Crosser {
  kind: 'aviao' | 'passaro';
  sprite: Phaser.GameObjects.Image;
  vx: number;
  baseY: number;
  t: number;
  hit: boolean;
}

interface Cloud {
  sprite: Phaser.GameObjects.Image;
  water: number;
  maxWater: number;
  lane: number;
}

interface Gold {
  sprite: Phaser.GameObjects.Image;
  lane: number;
  taken: boolean;
}

/** Janela que vai acender e mostrar uma pessoa quando a gota se aproximar. */
interface ArmedWindow {
  lane: number;
  y: number;
  state: 'escura' | 'acesa' | 'pessoa';
  timer: number;
  lit: Phaser.GameObjects.Image;
  person: Phaser.GameObjects.Image;
  hit: boolean;
}

interface DrawnSegment {
  seg: CitySegment;
  gfx: Phaser.GameObjects.Graphics;
}

const ALL_LANES = Array.from({ length: LANES }, (_, i) => i);

export class GameScene extends Phaser.Scene {
  private dropSprite!: Phaser.GameObjects.Image;
  private mover!: LaneMover;
  private dropX = GAME_W / 2;
  private dropY = 0;
  private vy = 0;
  private elapsed = 0;
  private size = DROP.startSize;
  private invulnerable = 0;
  private knockX = 0;
  private keeper = new ScoreKeeper();
  private lastMult = 1;
  private obstacles: Crosser[] = [];
  private clouds: Cloud[] = [];
  private golds: Gold[] = [];
  private windows: ArmedWindow[] = [];
  private segments = new Map<number, DrawnSegment>();
  private decorBanks = new Set<number>();
  private nextRowY = 700;
  private prevFree: number[] = ALL_LANES;
  private phase: Phase = 'abertura';
  private god!: Phaser.GameObjects.Image;

  private hudBar!: Phaser.GameObjects.Graphics;
  private hudScore!: Phaser.GameObjects.Text;
  private hudMult!: Phaser.GameObjects.Text;
  private hudDistance!: Phaser.GameObjects.Text;
  private arrows!: Phaser.GameObjects.Graphics;
  private splash!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speedLines!: Phaser.GameObjects.Graphics;
  private lines: { x: number; y: number; len: number }[] = [];
  private lastZone = 'alto';

  constructor() {
    super('game');
  }

  create(): void {
    this.resetState();
    this.drawStars();
    this.drawLaneGuides();

    this.dropSprite = this.add.image(this.dropX, this.dropY, 'drop').setOrigin(0.5, 44 / 76).setDepth(20).setVisible(false);
    this.createOpening();

    this.splash = this.add
      .particles(0, 0, 'splash', {
        speed: { min: 80, max: 280 },
        angle: { min: 0, max: 360 },
        gravityY: 500,
        lifespan: 650,
        scale: { start: 0.9, end: 0.2 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(25);
    this.sparkle = this.add
      .particles(0, 0, 'splash', {
        speed: { min: 40, max: 160 },
        angle: { min: 0, max: 360 },
        lifespan: 450,
        scale: { start: 0.7, end: 0 },
        tint: 0xffd84d,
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
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x < GAME_W / 2 ? -1 : 1));

    this.createHud();
    this.updateCamera();
  }

  private resetState(): void {
    this.mover = new LaneMover(Math.floor(LANES / 2));
    this.dropX = this.mover.x;
    this.dropY = GOD_MOUTH_Y;
    this.vy = 0;
    this.elapsed = 0;
    this.size = DROP.startSize;
    this.invulnerable = 0;
    this.knockX = 0;
    this.keeper = new ScoreKeeper();
    this.lastMult = 1;
    this.obstacles = [];
    this.clouds = [];
    this.golds = [];
    this.windows = [];
    this.segments = new Map();
    this.decorBanks = new Set();
    this.nextRowY = 700;
    this.prevFree = ALL_LANES;
    this.phase = 'abertura';
    this.lastZone = 'alto';
  }

  private press(dir: -1 | 1): void {
    if (this.phase !== 'queda') return;
    this.mover.press(dir, this.size, this.vy);
  }

  // ---------- abertura ----------

  /** Deus enche as bochechas, cospe para cima, a gota sobe, para e começa a cair. */
  private createOpening(): void {
    this.god = this.add.image(GAME_W / 2, GOD_MOUTH_Y, 'god').setOrigin(0.5, 184 / 270).setDepth(8);
    for (let i = 0; i < 5; i++) {
      this.add
        .image(-20 + i * 130, GOD_MOUTH_Y + 115 + (i % 2) * 22, 'cloud')
        .setScale(1.1)
        .setDepth(12);
    }
    this.tweens.add({ targets: this.god, scaleX: 1.06, scaleY: 0.97, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.InOut' });
    this.time.delayedCall(950, () => {
      this.god.setTexture('godSpit');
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
            sound.startMusic();
          });
        },
      });
      this.time.delayedCall(450, () => this.god.setTexture('god'));
    });
  }

  // ---------- cenário ----------

  private drawStars(): void {
    const g = this.add.graphics().setDepth(1);
    for (let i = 0; i < 90; i++) {
      const y = Phaser.Math.Between(-900, 2500);
      const fade = 1 - Math.max(0, y) / 2500;
      g.fillStyle(0xffffff, 0.15 + 0.5 * fade * Math.random());
      g.fillCircle(Phaser.Math.Between(0, GAME_W), y, Math.random() < 0.15 ? 2 : 1.2);
    }
  }

  /** Desenha o trecho de cidade de um ciclo quando ele se aproxima, e apaga os que já passaram. */
  private manageCity(): void {
    const camY = this.cameras.main.scrollY;
    const c = cycleOf(camY + GAME_H * 2);
    for (const cycle of [c - 1, c]) {
      if (cycle < 0 || this.segments.has(cycle)) continue;
      const seg = generateCitySegment(cycle);
      if (seg.startY > camY + GAME_H * 3) continue;
      this.segments.set(cycle, { seg, gfx: this.drawSegment(seg) });
    }
    for (const [cycle, d] of this.segments) {
      if (d.seg.endY < camY - 400) {
        d.gfx.destroy();
        this.segments.delete(cycle);
      }
    }
    // banco de nuvens na passagem da cidade para o céu do próximo ciclo
    const bankY = (cycleOf(camY + GAME_H * 2) + (bandPos(camY + GAME_H * 2) > 0.5 ? 1 : 0)) * CYCLE_H;
    if (bankY > 0 && !this.decorBanks.has(bankY)) {
      this.decorBanks.add(bankY);
      for (let i = 0; i < 6; i++) {
        this.add
          .image(-40 + i * 105, bankY - 10 + (i % 2) * 26, 'cloud')
          .setScale(1.15)
          .setDepth(12)
          .setAlpha(0.95);
      }
    }
  }

  /** Fachadas de frente: um prédio por lane, janelas grandes e claras no centro da lane. */
  private drawSegment(seg: CitySegment): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(3);
    for (const b of seg.buildings) {
      const dark = Phaser.Display.Color.ValueToColor(b.color).darken(22).color;
      const h = b.bottomY - b.roofY;
      g.fillStyle(b.color, 1);
      g.fillRect(b.x, b.roofY, b.w, h);
      g.fillStyle(dark, 1);
      g.fillRect(b.x, b.roofY - 10, b.w, 12);
      g.fillRect(b.x + b.w * 0.7, b.roofY - 60, 4, 52);
      g.fillCircle(b.x + b.w * 0.7 + 2, b.roofY - 62, 5);
      g.fillStyle(0x000000, 0.18);
      g.fillRect(b.x, b.roofY, 3, h);
      // janelinhas de enfeite nas laterais (nunca têm gente)
      g.fillStyle(0xffffff, 0.28);
      for (let y = b.roofY + 30; y < b.bottomY - 40; y += 42) {
        g.fillRect(b.x + 10, y, 14, 24);
        g.fillRect(b.x + b.w - 24, y, 14, 24);
      }
      // janelas grandes e claras, alinhadas à lane: é nelas que as pessoas aparecem
      const cx = laneX(b.lane);
      for (const y of windowRows(b)) {
        g.fillStyle(dark, 1);
        g.fillRect(cx - 30, y - 37, 60, 76);
        g.fillStyle(0xbcd6ee, 1);
        g.fillRect(cx - 26, y - 33, 52, 62);
        g.fillStyle(0xe4f0fa, 1);
        g.fillTriangle(cx - 26, y - 33, cx - 6, y - 33, cx - 26, y - 5);
        g.fillStyle(dark, 1);
        g.fillRect(cx - 1, y - 33, 2, 62);
      }
    }
    return g;
  }

  private segmentAt(y: number): CitySegment | null {
    return this.segments.get(cycleOf(y))?.seg ?? null;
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
      .text(GAME_W / 2, GAME_H * 0.62, text, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(110)
      .setShadow(0, 3, '#00000088', 5)
      .setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 300, yoyo: true, hold: 1300, onComplete: () => t.destroy() });
  }

  private popText(text: string, x: number, y: number, color = '#ffd84d'): void {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '22px', color, fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(30)
      .setStroke('#3a2a00', 4);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 700, ease: 'Quad.Out', onComplete: () => t.destroy() });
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
    this.hudBar = this.add.graphics().setScrollFactor(0).setDepth(100);
    const style = { fontFamily: FONT, color: '#ffffff', fontStyle: 'bold' };
    this.hudScore = this.add
      .text(GAME_W - 16, 10, '0', { ...style, fontSize: '28px' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setShadow(0, 2, '#00000088', 3);
    this.hudMult = this.add
      .text(GAME_W - 16, 44, '', { ...style, fontSize: '18px', color: '#ffd84d' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setShadow(0, 2, '#00000088', 3);
    this.hudDistance = this.add
      .text(16, 44, '', { ...style, fontSize: '15px' })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setShadow(0, 2, '#00000088', 3);
  }

  private updateHud(): void {
    const g = this.hudBar;
    g.clear();
    const w = 150;
    const fill = this.size / DROP.maxSize;
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(14, 16, w + 8, 22, 11);
    g.fillStyle(fill < 0.2 ? 0xff6b6b : COLORS.drop, 1);
    if (fill > 0) g.fillRoundedRect(18, 20, Math.max(8, w * fill), 14, 7);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(14, 27, 9);
    g.fillStyle(COLORS.drop, 1);
    g.fillCircle(14, 27, 6);
    this.hudScore.setText(String(this.keeper.total));
    const m = this.keeper.mult;
    this.hudMult.setText(this.phase === 'queda' ? `x${m}` : '');
    const kmh = Math.round(this.vy * 0.2);
    this.hudDistance.setText(this.phase === 'queda' ? `${distanceMeters(this.dropY)} m · ${kmh} km/h` : '');
  }

  /** Setas na borda da tela mostrando de onde vem quem atravessa as lanes. */
  private updateArrows(): void {
    const g = this.arrows;
    g.clear();
    const camY = this.cameras.main.scrollY;
    for (const o of this.obstacles) {
      const sy = o.sprite.y - camY;
      const offLeft = o.sprite.x < 20 && o.vx > 0;
      const offRight = o.sprite.x > GAME_W - 20 && o.vx < 0;
      if (sy < 60 || sy > GAME_H - 20 || (!offLeft && !offRight)) continue;
      const color = o.kind === 'aviao' ? 0xffffff : 0xff7a59;
      g.fillStyle(0x000000, 0.35);
      g.fillStyle(color, 0.95);
      if (offLeft) g.fillTriangle(22, sy, 6, sy - 12, 6, sy + 12);
      else g.fillTriangle(GAME_W - 22, sy, GAME_W - 6, sy - 12, GAME_W - 6, sy + 12);
    }
  }

  // ---------- loop ----------

  update(_time: number, deltaMs: number): void {
    if (this.phase === 'fim') return;
    if (this.phase === 'abertura') {
      this.updateCamera();
      this.updateDropVisual();
      this.updateHud();
      return;
    }
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.elapsed += dt;
    this.vy = speedAt(this.elapsed);
    this.dropY += this.vy * dt;
    this.dropX = this.mover.update(dt, this.size, this.vy);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.knockX *= Math.max(0, 1 - dt * 12);

    const r = radiusFor(this.size);
    this.size = evaporate(this.size, dt, this.vy / EVAP_REF_SPEED);
    this.keeper.tick(dt, distanceMeters(this.dropY));
    if (this.keeper.mult > this.lastMult) {
      this.popText(`x${this.keeper.mult}!`, this.dropX, this.dropY - 50);
      sound.grow();
    }
    this.lastMult = this.keeper.mult;

    this.manageCity();
    this.updateClouds(dt, r);
    this.updateGolds(r);
    this.updateObstacles(dt, r);
    this.updateWindows(dt, r);
    this.spawnAhead();
    this.updateCamera();
    this.updateDropVisual();
    this.updateHud();
    this.updateArrows();
    this.cameras.main.setBackgroundColor(this.skyColor(this.dropY));
    this.updateSpeedLines(dt);
    const zone = zoneAt(this.dropY);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      if (zone === 'meio') this.announce('Pássaros!');
      else if (zone === 'cidade') this.announce('Cidade!\nJanela acesa: alguém vai aparecer');
      else this.announce('Mais rápido!');
    }

    if (isDry(this.size)) this.finish();
  }

  /** Céu escurece no alto, clareia até a cidade e volta a escurecer antes do próximo ciclo. */
  private skyColor(y: number): number {
    const p = bandPos(y);
    const c = Phaser.Display.Color;
    const mix = (a: number, b: number, t: number) => {
      const o = c.Interpolate.ColorWithColor(c.ValueToColor(a), c.ValueToColor(b), 100, Math.round(clamp01(t) * 100));
      return c.GetColor(o.r, o.g, o.b);
    };
    if (p < BANDS.meio) return mix(COLORS.skyHigh, COLORS.skyMid, p / BANDS.meio);
    if (p < BANDS.cidade) return mix(COLORS.skyMid, COLORS.skyLow, (p - BANDS.meio) / (BANDS.cidade - BANDS.meio));
    return mix(COLORS.skyLow, COLORS.skyHigh, (p - 0.9) / 0.1);
  }

  private updateCamera(): void {
    // em velocidade alta a gota sobe na tela para sobrar mais visão do que vem
    const frac = 0.27 - 0.11 * clamp01((this.vy - 250) / 700);
    this.cameras.main.scrollY = this.dropY - GAME_H * frac;
  }

  private updateDropVisual(): void {
    const r = radiusFor(this.size);
    const s = r / DROP_TEX_R;
    const stretch = 1 + Math.min(0.3, this.vy / 2500);
    const tilt = this.mover.moving ? (this.mover.x < laneX(this.mover.lane) ? 0.25 : -0.25) : 0;
    this.dropSprite
      .setPosition(this.dropX + this.knockX, this.dropY)
      .setScale(s / Math.sqrt(stretch), s * stretch)
      .setRotation(tilt);
    this.dropSprite.setAlpha(this.invulnerable > 0 && Math.floor(this.invulnerable * 12) % 2 === 0 ? 0.35 : 1);
  }

  private takeHit(): void {
    if (this.invulnerable > 0) return;
    this.size = applyHit(this.size);
    this.invulnerable = DROP.invulnerableSec;
    if (this.keeper.mult > 1) this.popText('x1', this.dropX, this.dropY - 50, '#ff8a8a');
    this.keeper.hit();
    this.lastMult = 1;
    this.knockX = (Math.random() < 0.5 ? -1 : 1) * 16;
    sound.hit();
    this.cameras.main.shake(160, 0.012);
    this.splash.explode(14, this.dropX, this.dropY);
    this.dropSprite.setTint(0xff9a9a);
    this.time.delayedCall(180, () => this.dropSprite.clearTint());
  }

  // ---------- geração por fileiras ----------

  /** Cria fileiras abaixo da tela. Fileiras de janelas sempre deixam uma lane livre alcançável. */
  private spawnAhead(): void {
    const limit = this.cameras.main.scrollY + GAME_H + 100;
    while (this.nextRowY < limit) {
      const y0 = this.nextRowY;
      const zone = zoneAt(y0);
      const tAhead = this.elapsed + (y0 - this.dropY) / Math.max(this.vy, 1);
      const d = difficultyAt(tAhead);
      const vEst = speedAt(tAhead);
      const interval = rowInterval(d);
      const sw = switchDuration(DROP.maxSize, vEst);
      let kind = rowKind(zone, Math.random());
      let y = y0;
      const seg = this.segmentAt(y0);
      if (kind === 'pessoa') {
        y = gridRowAtOrBelow(y0);
        if (!seg || !ALL_LANES.some((l) => hasWindow(seg, l, y))) kind = 'passaro';
      }
      if (kind === 'pessoa' && seg) {
        const row = makeRow(d, LANES, Math.random, this.prevFree, interval, sw);
        const blocked = row.blocked.filter((l) => hasWindow(seg, l, y));
        for (const lane of blocked) this.armWindow(lane, y);
        this.prevFree = ALL_LANES.filter((l) => !blocked.includes(l));
      } else {
        this.spawnCrosser(kind === 'aviao' ? 'aviao' : 'passaro', y, d);
        this.prevFree = ALL_LANES;
      }
      const gap = interval * vEst;
      const midY = y + gap / 2;
      if (Math.random() < cloudChance(zoneAt(midY), d)) {
        const lane = Math.random() < 0.6 ? Phaser.Utils.Array.GetRandom(this.prevFree) : Phaser.Math.Between(0, LANES - 1);
        this.spawnCloud(lane, midY);
      } else if (Math.random() < GOLD_CHANCE) {
        const lane = Phaser.Math.Between(0, LANES - 1);
        const n = Math.random() < 0.4 ? 3 : 1;
        for (let i = 0; i < n; i++) this.spawnGold(lane, midY + (i - (n - 1) / 2) * 46);
      }
      this.nextRowY = y + gap;
    }
  }

  private spawnCloud(lane: number, y: number): void {
    const scale = Phaser.Math.FloatBetween(0.75, 1) * (LANE_W / 170);
    const sprite = this.add.image(laneX(lane), y, 'cloud').setScale(scale).setDepth(10).setAlpha(0.95);
    const maxWater = 0.22 * scale + 0.06;
    this.clouds.push({ sprite, water: maxWater, maxWater, lane });
  }

  private spawnGold(lane: number, y: number): void {
    const sprite = this.add.image(laneX(lane), y, 'gold').setDepth(14);
    this.tweens.add({ targets: sprite, scale: 1.15, duration: 380, yoyo: true, repeat: -1 });
    this.golds.push({ sprite, lane, taken: false });
  }

  /**
   * Avião ou pássaro que atravessa as lanes. Começa fora da tela, do lado de onde
   * vem, e uma seta na borda avisa.
   */
  private spawnCrosser(kind: 'aviao' | 'passaro', y: number, d: number): void {
    const fromLeft = Math.random() < 0.5;
    const speed = crossSpeed(kind, d) * Phaser.Math.FloatBetween(0.85, 1.15);
    const startOff = Phaser.Math.Between(40, 220);
    const x = fromLeft ? -startOff : GAME_W + startOff;
    const sprite = this.add
      .image(x, y, kind === 'aviao' ? 'plane' : 'bird0')
      .setDepth(15)
      .setFlipX(!fromLeft);
    this.obstacles.push({ kind, sprite, vx: fromLeft ? speed : -speed, baseY: y, t: Math.random() * 6, hit: false });
  }

  private armWindow(lane: number, y: number): void {
    const x = laneX(lane);
    const lit = this.add.image(x, y - 2, 'window-lit').setDepth(4).setAlpha(0);
    const person = this.add.image(x, y + 6, 'person-window').setDepth(4.5).setVisible(false);
    this.windows.push({ lane, y, state: 'escura', timer: 0, lit, person, hit: false });
  }

  // ---------- atualização ----------

  private updateClouds(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const c of this.clouds) {
      const s = c.sprite;
      const w = s.displayWidth;
      const h = s.displayHeight;
      if (c.water > 0 && circleRect(this.dropX, this.dropY, r * 0.8, s.x - w * 0.38, s.y - h * 0.2, w * 0.76, h * 0.5)) {
        const res = absorb(this.size, c.water, dt);
        if (res.size > this.size) {
          sound.grow();
          if (Math.random() < dt * 20) this.splash.explode(1, this.dropX + Phaser.Math.Between(-r, r), this.dropY);
        }
        this.size = res.size;
        c.water = res.water;
        s.setAlpha(0.3 + 0.65 * (c.water / c.maxWater));
      }
    }
    this.clouds = this.clouds.filter((c) => {
      if (c.sprite.y > top) return true;
      c.sprite.destroy();
      return false;
    });
  }

  private updateGolds(r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const gd of this.golds) {
      if (!gd.taken && circleCircle(this.dropX, this.dropY, r, gd.sprite.x, gd.sprite.y, 16)) {
        gd.taken = true;
        const pts = this.keeper.collectGold();
        this.sparkle.explode(10, gd.sprite.x, gd.sprite.y);
        this.popText(`+${pts}`, gd.sprite.x, gd.sprite.y - 20);
        sound.click();
        gd.sprite.setVisible(false);
      }
    }
    this.golds = this.golds.filter((gd) => {
      if (gd.sprite.y > top) return true;
      gd.sprite.destroy();
      return false;
    });
  }

  private updateObstacles(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const o of this.obstacles) {
      o.t += dt;
      const s = o.sprite;
      s.x += o.vx * dt;
      if (o.kind === 'passaro') {
        s.y = o.baseY + Math.sin(o.t * 3) * 8;
        s.setTexture(Math.floor(o.t / 0.14) % 2 === 0 ? 'bird0' : 'bird1');
      }
      if (!o.hit && this.collides(o, r)) {
        o.hit = this.invulnerable <= 0;
        this.takeHit();
      }
    }
    this.obstacles = this.obstacles.filter((o) => {
      const gone = o.sprite.y < top || (o.vx > 0 && o.sprite.x > GAME_W + 260) || (o.vx < 0 && o.sprite.x < -260);
      if (gone) o.sprite.destroy();
      return !gone;
    });
  }

  private collides(o: Crosser, r: number): boolean {
    const s = o.sprite;
    if (o.kind === 'aviao') return circleRect(this.dropX, this.dropY, r * 0.85, s.x - 52, s.y - 10, 104, 20);
    return circleCircle(this.dropX, this.dropY, r * 0.85, s.x, s.y, 15);
  }

  /** A janela acende quando a gota chega perto, e a pessoa aparece logo depois. */
  private updateWindows(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const w of this.windows) {
      const timeToArrive = (w.y - this.dropY) / Math.max(this.vy, 1);
      if (w.state === 'escura' && timeToArrive <= WINDOW_WARN_LEAD) {
        w.state = 'acesa';
        w.timer = 0;
        this.tweens.add({ targets: w.lit, alpha: 1, duration: 100 });
      } else if (w.state === 'acesa') {
        w.timer += dt;
        if (w.timer >= WINDOW_WARN_TIME) {
          w.state = 'pessoa';
          w.person.setVisible(true).setScale(0.5, 0.2);
          this.tweens.add({ targets: w.person, scaleX: 1, scaleY: 1, duration: 120, ease: 'Back.Out' });
        }
      }
      if (w.state === 'pessoa' && !w.hit) {
        const x = laneX(w.lane);
        if (circleRect(this.dropX, this.dropY, r * 0.85, x - 24, w.y - 26, 48, 52)) {
          w.hit = this.invulnerable <= 0;
          this.takeHit();
        }
      }
    }
    this.windows = this.windows.filter((w) => {
      if (w.y > top) return true;
      w.lit.destroy();
      w.person.destroy();
      return false;
    });
  }

  // ---------- fim ----------

  private finish(): void {
    this.phase = 'fim';
    sound.stopMusic();
    this.trail.stop();
    this.arrows.clear();
    this.tweens.add({ targets: this.dropSprite, alpha: 0, scale: 0, duration: 500 });
    this.events.emit('dried');
    sound.dry();
    const data: GameOverData = {
      score: this.keeper.total,
      distance: distanceMeters(this.dropY),
      golds: this.keeper.golds,
      seconds: Math.round(this.elapsed),
    };
    this.time.delayedCall(1000, () => this.scene.launch('gameover', data));
  }
}
