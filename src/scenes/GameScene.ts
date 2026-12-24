import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { COLORS, DROP_SCREEN_Y, GAME_H, GAME_W, GROUND_H, LANES, LANE_W, WORLD_H } from '../config';
import { DROP_TEX_R } from '../art/textures';
import { type City, generateCity, gridRowAtOrBelow, hasWindow, windowRows } from '../logic/city';
import { circleCircle, circleRect } from '../logic/collision';
import { altitudeMeters, cloudChance, progressAt, rowInterval, rowKind, zoneAt } from '../logic/difficulty';
import { DROP, absorb, applyHit, evaporate, isDry, radiusFor } from '../logic/drop';
import { LaneMover, laneAt, laneX } from '../logic/lanes';
import { makeRow } from '../logic/pattern';
import { PHYS, knock, stepFall } from '../logic/physics';
import { computeScore } from '../logic/scoring';
import { FONT } from '../ui/button';
import type { GameOverData } from './GameOverScene';

/** Y (mundo) da boca de Deus, de onde sai a cusparada. */
const GOD_MOUTH_Y = -420;

/** A janela acende quando a gota está a este tempo de chegar nela. */
export const WINDOW_WARN_LEAD = 1.15;
/** Depois de acender, a pessoa aparece após este tempo. */
export const WINDOW_WARN_TIME = 0.45;

type Phase = 'abertura' | 'queda' | 'fim';

interface Obstacle {
  kind: 'aviao' | 'passaro';
  sprite: Phaser.GameObjects.Image;
  vx: number;
  lane: number;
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

const ALL_LANES = Array.from({ length: LANES }, (_, i) => i);

export class GameScene extends Phaser.Scene {
  private city!: City;
  private dropSprite!: Phaser.GameObjects.Image;
  private mover!: LaneMover;
  private dropX = GAME_W / 2;
  private dropY = 0;
  private vy = 0;
  private size = DROP.startSize;
  private invulnerable = 0;
  private knockX = 0;
  private obstacles: Obstacle[] = [];
  private clouds: Cloud[] = [];
  private windows: ArmedWindow[] = [];
  private nextRowY = 900;
  private prevFree: number[] = ALL_LANES;
  private phase: Phase = 'abertura';
  private god!: Phaser.GameObjects.Image;

  private hudSize!: Phaser.GameObjects.Graphics;
  private hudAltitude!: Phaser.GameObjects.Text;
  private hudSpeed!: Phaser.GameObjects.Text;
  private targetMarker!: Phaser.GameObjects.Triangle;
  private splash!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speedLines!: Phaser.GameObjects.Graphics;
  private lines: { x: number; y: number; len: number }[] = [];
  private lastZone = 'alto';

  constructor() {
    super('game');
  }

  create(): void {
    this.resetState();
    this.city = generateCity();

    this.drawStars();
    this.drawCity();
    this.drawGround();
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
    this.lines = Array.from({ length: 14 }, () => ({
      x: Phaser.Math.Between(0, GAME_W),
      y: Phaser.Math.Between(0, GAME_H),
      len: Phaser.Math.Between(30, 90),
    }));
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
    this.size = DROP.startSize;
    this.invulnerable = 0;
    this.knockX = 0;
    this.obstacles = [];
    this.clouds = [];
    this.windows = [];
    this.nextRowY = 900;
    this.prevFree = ALL_LANES;
    this.phase = 'abertura';
    this.lastZone = 'alto';
  }

  private press(dir: -1 | 1): void {
    if (this.phase !== 'queda') return;
    this.mover.press(dir, this.size);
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
            this.vy = PHYS.startSpeed * 0.5;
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
      const y = Phaser.Math.Between(-900, 3500);
      const fade = 1 - Math.max(0, y) / 3500;
      g.fillStyle(0xffffff, 0.15 + 0.5 * fade * Math.random());
      g.fillCircle(Phaser.Math.Between(0, GAME_W), y, Math.random() < 0.15 ? 2 : 1.2);
    }
  }

  /** Fachadas de frente: um prédio por lane, janelas grandes no centro da lane. */
  private drawCity(): void {
    const g = this.add.graphics().setDepth(3);
    for (const b of this.city.buildings) {
      const dark = Phaser.Display.Color.ValueToColor(b.color).darken(22).color;
      g.fillStyle(b.color, 1);
      g.fillRect(b.x, b.roofY, b.w, WORLD_H - b.roofY);
      // cornija e antena
      g.fillStyle(dark, 1);
      g.fillRect(b.x, b.roofY - 10, b.w, 12);
      g.fillRect(b.x + b.w * 0.7, b.roofY - 60, 4, 52);
      g.fillCircle(b.x + b.w * 0.7 + 2, b.roofY - 62, 5);
      // separação entre prédios
      g.fillStyle(0x000000, 0.18);
      g.fillRect(b.x, b.roofY, 3, WORLD_H - b.roofY);
      // janelas pequenas de enfeite nas laterais (nunca têm gente)
      g.fillStyle(0x2a3550, 0.35);
      for (let y = b.roofY + 30; y < WORLD_H - 40; y += 42) {
        g.fillRect(b.x + 10, y, 14, 24);
        g.fillRect(b.x + b.w - 24, y, 14, 24);
      }
      // janelas grandes, alinhadas à lane: é nelas que as pessoas aparecem
      const cx = laneX(b.lane);
      for (const y of windowRows(b)) {
        g.fillStyle(dark, 1);
        g.fillRect(cx - 30, y - 37, 60, 76);
        g.fillStyle(0x2a3550, 1);
        g.fillRect(cx - 26, y - 33, 52, 62);
        g.fillStyle(0x3d4d70, 1);
        g.fillRect(cx - 1, y - 33, 2, 62);
      }
    }
  }

  private drawGround(): void {
    const g = this.add.graphics().setDepth(6);
    g.fillStyle(COLORS.street, 1);
    g.fillRect(0, WORLD_H, GAME_W, GROUND_H);
    g.fillStyle(0xffffff, 0.5);
    for (let i = 1; i < LANES; i++) {
      for (let y = WORLD_H + 8; y < WORLD_H + GROUND_H; y += 26) g.fillRect(i * LANE_W - 2, y, 4, 14);
    }
    const tx = laneX(this.city.targetLane);
    const ty = WORLD_H + 26;
    const r = Math.min(70, LANE_W * 0.45);
    const rings: [number, number][] = [
      [1, 0xd23b3b],
      [0.75, 0xffffff],
      [0.5, 0xd23b3b],
      [0.25, 0xffffff],
    ];
    for (const [f, color] of rings) {
      g.fillStyle(color, 1);
      g.fillEllipse(tx, ty, r * 2 * f, 34 * f);
    }
    g.fillStyle(0x333333, 1);
    g.fillRect(tx - 1.5, ty - 70, 3, 70);
    g.fillStyle(0xffd23b, 1);
    g.fillTriangle(tx + 1.5, ty - 70, tx + 30, ty - 60, tx + 1.5, ty - 50);
  }

  /** Linhas bem leves marcando as lanes. */
  private drawLaneGuides(): void {
    const g = this.add.graphics().setScrollFactor(0).setDepth(2);
    g.fillStyle(0xffffff, 0.07);
    for (let i = 1; i < LANES; i++) {
      for (let y = 0; y < GAME_H; y += 36) g.fillRect(i * LANE_W - 1, y, 2, 18);
    }
  }

  private announce(text: string): void {
    const t = this.add
      .text(GAME_W / 2, GAME_H * 0.6, text, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(110)
      .setShadow(0, 3, '#00000088', 5)
      .setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: t.y - 20, duration: 300, yoyo: true, hold: 1500, onComplete: () => t.destroy() });
  }

  private updateSpeedLines(dt: number): void {
    const g = this.speedLines;
    g.clear();
    g.lineStyle(2, 0xffffff, Math.min(0.3, this.vy / 1500));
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
    this.hudSize = this.add.graphics().setScrollFactor(0).setDepth(100);
    const style = { fontFamily: FONT, color: '#ffffff', fontStyle: 'bold' };
    this.hudAltitude = this.add
      .text(GAME_W - 16, 14, '', { ...style, fontSize: '20px' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setShadow(0, 2, '#00000088', 3);
    this.hudSpeed = this.add
      .text(GAME_W - 16, 40, '', { ...style, fontSize: '15px' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100)
      .setShadow(0, 2, '#00000088', 3);
    this.targetMarker = this.add
      .triangle(0, GAME_H - 14, 0, 0, 20, 0, 10, 14, 0xffd23b)
      .setStrokeStyle(2, 0x7a5a00)
      .setScrollFactor(0)
      .setDepth(100);
  }

  private updateHud(): void {
    const g = this.hudSize;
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
    this.hudAltitude.setText(`${altitudeMeters(this.dropY)} m`);
    this.hudSpeed.setText(this.phase === 'queda' ? `${Math.round(this.vy * 0.2)} km/h` : '');
    this.targetMarker.x = laneX(this.city.targetLane) - 10;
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
    const p = progressAt(this.dropY);

    const r = radiusFor(this.size);
    const inCloud = this.updateClouds(dt, r);
    this.vy = stepFall(this.vy, dt, inCloud);
    this.dropY += this.vy * dt;
    this.dropX = this.mover.update(dt, this.size);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.knockX *= Math.max(0, 1 - dt * 12);

    this.size = evaporate(this.size, dt);
    this.updateObstacles(dt, r);
    this.updateWindows(dt, r);
    this.spawnAhead();
    this.updateCamera();
    this.updateDropVisual();
    this.updateHud();
    this.cameras.main.setBackgroundColor(this.skyColor(p));
    this.updateSpeedLines(dt);
    const zone = zoneAt(p);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      this.announce(zone === 'meio' ? 'Cuidado com os pássaros!' : 'Cidade à vista!\nJanela acesa: alguém vai aparecer');
    }

    if (isDry(this.size)) {
      this.finish(false);
    } else if (this.dropY + radiusFor(this.size) >= WORLD_H) {
      this.dropY = WORLD_H - radiusFor(this.size);
      this.updateDropVisual();
      this.finish(true);
    }
  }

  private skyColor(p: number): number {
    const c = Phaser.Display.Color;
    const a = c.ValueToColor(p < 0.5 ? COLORS.skyHigh : COLORS.skyMid);
    const b = c.ValueToColor(p < 0.5 ? COLORS.skyMid : COLORS.skyLow);
    const t = p < 0.5 ? p / 0.5 : (p - 0.5) / 0.5;
    const o = c.Interpolate.ColorWithColor(a, b, 100, Math.round(t * 100));
    return c.GetColor(o.r, o.g, o.b);
  }

  private updateCamera(): void {
    const maxScroll = WORLD_H + GROUND_H - GAME_H;
    this.cameras.main.scrollY = Math.min(this.dropY - GAME_H * DROP_SCREEN_Y, maxScroll);
  }

  private updateDropVisual(): void {
    const r = radiusFor(this.size);
    const s = r / DROP_TEX_R;
    const stretch = 1 + Math.min(0.25, this.vy / 2200);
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
    this.vy = knock(this.vy);
    this.knockX = (Math.random() < 0.5 ? -1 : 1) * 16;
    sound.hit();
    this.cameras.main.shake(160, 0.012);
    this.splash.explode(14, this.dropX, this.dropY);
    this.dropSprite.setTint(0xff9a9a);
    this.time.delayedCall(180, () => this.dropSprite.clearTint());
  }

  // ---------- geração por fileiras ----------

  /** Cria fileiras de obstáculos abaixo da tela, sempre com uma lane livre alcançável. */
  private spawnAhead(): void {
    const limit = this.cameras.main.scrollY + GAME_H + 80;
    while (this.nextRowY < limit && this.nextRowY < WORLD_H - 240) {
      const y0 = this.nextRowY;
      const p = progressAt(y0);
      const interval = rowInterval(p);
      const kind = rowKind(p, Math.random());
      let y = y0;
      if (kind === 'aviao') {
        this.spawnPlane(y);
        this.prevFree = ALL_LANES;
      } else {
        if (kind === 'pessoa') y = gridRowAtOrBelow(y0);
        const row = makeRow(p, LANES, Math.random, this.prevFree, interval);
        for (const lane of row.blocked) {
          if (kind === 'pessoa' && hasWindow(this.city, lane, y)) this.armWindow(lane, y);
          else this.spawnBird(lane, y);
        }
        this.prevFree = row.free;
      }
      const vEst = Math.min(PHYS.terminal, Math.max(this.vy, PHYS.startSpeed) + PHYS.gravity * 3);
      const gap = interval * vEst;
      if (Math.random() < cloudChance(p) && y + gap / 2 < WORLD_H - 300) {
        const lane = Math.random() < 0.6 ? Phaser.Utils.Array.GetRandom(this.prevFree) : Phaser.Math.Between(0, LANES - 1);
        this.spawnCloud(lane, y + gap / 2);
      }
      // a próxima fileira conta a partir de onde esta ficou (janelas se alinham à grade)
      this.nextRowY = y + gap;
    }
  }

  private spawnCloud(lane: number, y: number): void {
    const scale = Phaser.Math.FloatBetween(0.75, 1) * (LANE_W / 170);
    const sprite = this.add.image(laneX(lane), y, 'cloud').setScale(scale).setDepth(10).setAlpha(0.95);
    const maxWater = 0.2 * scale + 0.06;
    this.clouds.push({ sprite, water: maxWater, maxWater, lane });
  }

  private spawnPlane(y: number): void {
    const fromLeft = Math.random() < 0.5;
    const speed = Phaser.Math.Between(150, 230);
    const sprite = this.add
      .image(fromLeft ? -70 : GAME_W + 70, y, 'plane')
      .setDepth(15)
      .setFlipX(!fromLeft);
    this.obstacles.push({ kind: 'aviao', sprite, vx: fromLeft ? speed : -speed, lane: -1, baseY: y, t: 0, hit: false });
  }

  private spawnBird(lane: number, y: number): void {
    const sprite = this.add.image(laneX(lane), y, 'bird0').setDepth(15).setFlipX(Math.random() < 0.5);
    this.obstacles.push({ kind: 'passaro', sprite, vx: 0, lane, baseY: y, t: Math.random() * 6, hit: false });
  }

  private armWindow(lane: number, y: number): void {
    const x = laneX(lane);
    const lit = this.add.image(x, y - 2, 'window-lit').setDepth(4).setAlpha(0);
    const person = this.add.image(x, y + 6, 'person-window').setDepth(4.5).setVisible(false);
    this.windows.push({ lane, y, state: 'escura', timer: 0, lit, person, hit: false });
  }

  // ---------- atualização ----------

  /** Atualiza as nuvens e devolve se a gota está dentro de alguma. */
  private updateClouds(dt: number, r: number): boolean {
    const top = this.cameras.main.scrollY - 200;
    let inside = false;
    for (const c of this.clouds) {
      const s = c.sprite;
      const w = s.displayWidth;
      const h = s.displayHeight;
      if (c.water > 0 && circleRect(this.dropX, this.dropY, r * 0.8, s.x - w * 0.38, s.y - h * 0.2, w * 0.76, h * 0.5)) {
        inside = true;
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
    return inside;
  }

  private updateObstacles(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const o of this.obstacles) {
      o.t += dt;
      const s = o.sprite;
      if (o.kind === 'aviao') {
        s.x += o.vx * dt;
      } else {
        s.x = laneX(o.lane) + Math.sin(o.t * 2.2) * 10;
        s.y = o.baseY + Math.sin(o.t * 3) * 8;
        s.setTexture(Math.floor(o.t / 0.14) % 2 === 0 ? 'bird0' : 'bird1');
      }
      if (!o.hit && this.collides(o, r)) {
        o.hit = this.invulnerable <= 0;
        this.takeHit();
      }
    }
    this.obstacles = this.obstacles.filter((o) => {
      const gone = o.sprite.y < top || o.sprite.x < -200 || o.sprite.x > GAME_W + 200;
      if (gone) o.sprite.destroy();
      return !gone;
    });
  }

  private collides(o: Obstacle, r: number): boolean {
    const s = o.sprite;
    if (o.kind === 'aviao') return circleRect(this.dropX, this.dropY, r * 0.85, s.x - 52, s.y - 10, 104, 20);
    return circleCircle(this.dropX, this.dropY, r * 0.85, s.x, s.y, 14);
  }

  /** A janela acende quando a gota chega perto, e a pessoa aparece logo depois. */
  private updateWindows(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const w of this.windows) {
      const timeToArrive = (w.y - this.dropY) / Math.max(this.vy, 1);
      if (w.state === 'escura' && timeToArrive <= WINDOW_WARN_LEAD) {
        w.state = 'acesa';
        w.timer = 0;
        this.tweens.add({ targets: w.lit, alpha: 1, duration: 120 });
      } else if (w.state === 'acesa') {
        w.timer += dt;
        if (w.timer >= WINDOW_WARN_TIME) {
          w.state = 'pessoa';
          w.person.setVisible(true).setScale(0.5, 0.2);
          this.tweens.add({ targets: w.person, scaleX: 1, scaleY: 1, duration: 140, ease: 'Back.Out' });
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

  private finish(landed: boolean): void {
    this.phase = 'fim';
    sound.stopMusic();
    this.trail.stop();
    const laneDistance = laneAt(this.dropX) - this.city.targetLane;
    const result = landed ? computeScore(this.size, laneDistance) : null;
    if (landed) {
      this.splash.explode(28, this.dropX, WORLD_H);
      this.dropSprite.setVisible(false);
      this.events.emit('landed');
      sound.land(result ? (result.multiplier - 1) / 2 : 0);
      this.celebrateLanding(result!.score);
    } else {
      this.tweens.add({ targets: this.dropSprite, alpha: 0, scale: 0, duration: 500 });
      this.events.emit('dried');
      sound.dry();
    }
    const data: GameOverData = { landed, result };
    this.time.delayedCall(1100, () => this.scene.launch('gameover', data));
  }

  private celebrateLanding(score: number): void {
    const ring = this.add.ellipse(laneX(this.city.targetLane), WORLD_H + 26, 40, 14).setStrokeStyle(4, 0xffffff).setDepth(24);
    this.tweens.add({ targets: ring, scaleX: 5, scaleY: 5, alpha: 0, duration: 700, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    const t = this.add
      .text(this.dropX, WORLD_H - 30, `+${score}`, { fontFamily: FONT, fontSize: '30px', color: '#ffd23b', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(30)
      .setStroke('#3a2a00', 5);
    this.tweens.add({ targets: t, y: t.y - 90, alpha: 0, duration: 1100, ease: 'Quad.Out', onComplete: () => t.destroy() });
  }
}
