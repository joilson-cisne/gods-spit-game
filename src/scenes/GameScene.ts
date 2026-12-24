import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { COLORS, DROP_SCREEN_Y, GAME_H, GAME_W, GROUND_H, WORLD_H } from '../config';
import { DROP_TEX_R } from '../art/textures';
import { type Building, type City, corridorAt, generateCity, roofCrossed } from '../logic/city';
import { circleCircle, circleRect } from '../logic/collision';
import {
  altitudeMeters,
  cloudInterval,
  fallSpeed,
  obstacleInterval,
  obstacleKind,
  progressAt,
  zoneAt,
} from '../logic/difficulty';
import { DROP, absorb, applyHit, evaporate, isDry, lateralSpeed, radiusFor } from '../logic/drop';
import { TARGET_RADIUS, computeScore } from '../logic/scoring';
import { FONT } from '../ui/button';
import type { GameOverData } from './GameOverScene';

/** Y (mundo) da boca de Deus, de onde sai a cusparada. */
const GOD_MOUTH_Y = -420;

type Phase = 'abertura' | 'queda' | 'fim';

type Kind = 'aviao' | 'passaro' | 'pessoa';

interface Obstacle {
  kind: Kind;
  sprite: Phaser.GameObjects.Image;
  vx: number;
  baseY: number;
  t: number;
  hit: boolean;
  /** Para pessoas: borda da parede de onde ela sai. */
  wallX?: number;
  side?: 'esq' | 'dir';
  window?: Phaser.GameObjects.Rectangle;
}

interface Cloud {
  sprite: Phaser.GameObjects.Image;
  water: number;
  maxWater: number;
}

export class GameScene extends Phaser.Scene {
  private city!: City;
  private dropSprite!: Phaser.GameObjects.Image;
  private dropX = GAME_W / 2;
  private dropY = 0;
  private vx = 0;
  private vy = 0;
  private size = DROP.startSize;
  private invulnerable = 0;
  private obstacles: Obstacle[] = [];
  private clouds: Cloud[] = [];
  private obstacleTimer = 1;
  private cloudTimer = 0.2;
  private phase: Phase = 'abertura';
  private elapsed = 0;
  private god!: Phaser.GameObjects.Image;

  private keys!: Record<'LEFT' | 'RIGHT' | 'A' | 'D', Phaser.Input.Keyboard.Key>;
  private hudSize!: Phaser.GameObjects.Graphics;
  private hudAltitude!: Phaser.GameObjects.Text;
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

    this.drawCity(this.city.buildings);
    this.drawGround();
    this.prefillClouds();

    this.dropSprite = this.add.image(this.dropX, this.dropY, 'drop').setOrigin(0.5, 44 / 76).setDepth(20).setVisible(false);
    this.createOpening();

    this.splash = this.add
      .particles(0, 0, 'splash', {
        speed: { min: 80, max: 260 },
        angle: { min: 200, max: 340 },
        gravityY: 600,
        lifespan: 700,
        scale: { start: 0.9, end: 0.2 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(25);

    this.trail = this.add
      .particles(0, 0, 'splash', {
        frequency: 45,
        lifespan: 450,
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
    this.drawStars();
    this.events.once('shutdown', () => sound.stopMusic());

    this.keys = this.input.keyboard!.addKeys('LEFT,RIGHT,A,D') as GameScene['keys'];
    this.input.keyboard!.on('keydown-ESC', () => {
      this.scene.stop('gameover');
      this.scene.start('menu');
    });
    this.createHud();
    this.updateCamera();
  }

  private resetState(): void {
    this.dropX = GAME_W / 2;
    this.dropY = GOD_MOUTH_Y;
    this.vx = 0;
    this.vy = 0;
    this.size = DROP.startSize;
    this.invulnerable = 0;
    this.obstacles = [];
    this.clouds = [];
    this.lastZone = 'alto';
    this.obstacleTimer = 1.2;
    this.cloudTimer = 0.2;
    this.phase = 'abertura';
    this.elapsed = 0;
  }

  // ---------- abertura ----------

  /** Deus enche as bochechas, cospe para cima, a gota sobe, para e começa a cair. */
  private createOpening(): void {
    this.god = this.add
      .image(GAME_W / 2, GOD_MOUTH_Y, 'god')
      .setOrigin(0.5, 184 / 270)
      .setDepth(8);
    // cama de nuvens na frente da barba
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
            this.vy = 0;
            this.trail.start();
            sound.startMusic();
          });
        },
      });
      this.time.delayedCall(450, () => this.god.setTexture('god'));
    });
  }

  // ---------- cenário ----------

  /** Estrelas fracas no alto, onde o céu é mais escuro. */
  private drawStars(): void {
    const g = this.add.graphics().setDepth(1);
    for (let i = 0; i < 90; i++) {
      const y = Phaser.Math.Between(-900, 3500);
      const fade = 1 - Math.max(0, y) / 3500;
      g.fillStyle(0xffffff, 0.15 + 0.5 * fade * Math.random());
      g.fillCircle(Phaser.Math.Between(0, GAME_W), y, Math.random() < 0.15 ? 2 : 1.2);
    }
  }

  private announce(text: string): void {
    const t = this.add
      .text(GAME_W / 2, GAME_H * 0.58, text, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold', align: 'center' })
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
    const speed = this.vy * 1.6;
    g.lineStyle(2, 0xffffff, Math.min(0.25, this.vy / 1400));
    for (const l of this.lines) {
      l.y -= speed * dt;
      if (l.y + l.len < 0) {
        l.y = GAME_H + Phaser.Math.Between(0, 200);
        l.x = Phaser.Math.Between(0, GAME_W);
      }
      g.lineBetween(l.x, l.y, l.x, l.y + l.len);
    }
  }

  private drawCity(buildings: Building[]): void {
    const g = this.add.graphics().setDepth(5);
    for (const b of buildings) {
      const h = WORLD_H - b.roofY;
      g.fillStyle(b.color, 1);
      g.fillRect(b.x, b.roofY, b.w, h);
      // borda do telhado
      g.fillStyle(Phaser.Display.Color.ValueToColor(b.color).darken(25).color, 1);
      g.fillRect(b.x - 2, b.roofY - 6, b.w + 4, 8);
      // sombra da fachada que dá para a rua
      g.fillStyle(0x000000, 0.12);
      if (b.side === 'esq') g.fillRect(b.x + b.w - 5, b.roofY, 5, h);
      else g.fillRect(b.x, b.roofY, 5, h);
      // janelas
      g.fillStyle(0x2a3550, 0.55);
      const cols = Math.max(1, Math.floor((b.w - 8) / 14));
      const gap = (b.w - cols * 9) / (cols + 1);
      for (let y = b.roofY + 18; y < WORLD_H - 20; y += 36) {
        for (let c = 0; c < cols; c++) g.fillRect(b.x + gap + c * (9 + gap), y, 9, 14);
      }
    }
  }

  private drawGround(): void {
    const { left, right } = corridorAt(this.city.buildings, WORLD_H);
    const g = this.add.graphics().setDepth(6);
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(0, WORLD_H, GAME_W, GROUND_H);
    g.fillStyle(COLORS.street, 1);
    g.fillRect(left, WORLD_H, right - left, GROUND_H);
    g.fillStyle(0xffffff, 0.5);
    for (let x = left + 10; x < right - 20; x += 40) g.fillRect(x, WORLD_H + 70, 22, 4);

    const tx = this.city.targetX;
    const ty = WORLD_H + 22;
    const rings: [number, number][] = [
      [1, 0xd23b3b],
      [0.78, 0xffffff],
      [0.55, 0xd23b3b],
      [0.34, 0xffffff],
      [0.2, 0xd23b3b],
    ];
    for (const [f, color] of rings) {
      g.fillStyle(color, 1);
      g.fillEllipse(tx, ty, TARGET_RADIUS * 2 * f, 34 * f);
    }
    // bandeirinha para ver o alvo de longe
    g.fillStyle(0x333333, 1);
    g.fillRect(tx - 1.5, ty - 70, 3, 70);
    g.fillStyle(0xffd23b, 1);
    g.fillTriangle(tx + 1.5, ty - 70, tx + 30, ty - 60, tx + 1.5, ty - 50);
  }

  private prefillClouds(): void {
    for (let y = 200; y < GAME_H; y += 240) this.spawnCloud(y);
  }

  // ---------- HUD ----------

  private createHud(): void {
    this.hudSize = this.add.graphics().setScrollFactor(0).setDepth(100);
    this.hudAltitude = this.add
      .text(GAME_W - 16, 16, '', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#ffffff', fontStyle: 'bold' })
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
    this.targetMarker.x = this.city.targetX - 10;
  }

  // ---------- entrada ----------

  private inputDirection(): number {
    let dir = 0;
    if (this.keys.LEFT.isDown || this.keys.A.isDown) dir -= 1;
    if (this.keys.RIGHT.isDown || this.keys.D.isDown) dir += 1;
    let touch = 0;
    for (const p of this.input.manager.pointers) {
      if (!p.isDown) continue;
      touch += p.x < GAME_W / 2 ? -1 : 1;
    }
    return Phaser.Math.Clamp(dir + Math.sign(touch), -1, 1);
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
    const p = progressAt(this.dropY);

    // queda
    this.vy = Math.min(fallSpeed(p), this.vy + 500 * dt);
    const prevY = this.dropY;
    this.dropY += this.vy * dt;

    // lados
    const target = this.inputDirection() * lateralSpeed(this.size);
    this.vx += (target - this.vx) * Math.min(1, dt * 12);
    this.dropX += this.vx * dt;

    const r = radiusFor(this.size);
    this.invulnerable = Math.max(0, this.invulnerable - dt);

    // telhados e paredes
    const roof = roofCrossed(this.city.buildings, this.dropX, prevY + r, this.dropY + r);
    if (roof) {
      this.dropX = roof.side === 'esq' ? roof.x + roof.w + r + 2 : roof.x - r - 2;
      this.takeHit();
    }
    const { left, right } = corridorAt(this.city.buildings, this.dropY + r);
    this.dropX = Phaser.Math.Clamp(this.dropX, left + r, right - r);

    this.size = evaporate(this.size, dt);
    this.updateClouds(dt, r);
    this.updateObstacles(dt, r);
    this.spawn(dt, p);
    this.updateCamera();
    this.updateDropVisual();
    this.updateHud();
    this.cameras.main.setBackgroundColor(this.skyColor(p));
    this.updateSpeedLines(dt);
    const zone = zoneAt(p);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      this.announce(zone === 'meio' ? 'Cuidado com os pássaros!' : 'Cidade à vista!\nMire no alvo');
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
    const cam = this.cameras.main;
    const maxScroll = WORLD_H + GROUND_H - GAME_H;
    cam.scrollY = Math.min(this.dropY - GAME_H * DROP_SCREEN_Y, maxScroll);
  }

  private updateDropVisual(): void {
    const r = radiusFor(this.size);
    const s = r / DROP_TEX_R;
    const stretch = 1 + Math.min(0.15, this.vy / 3000);
    this.dropSprite
      .setPosition(this.dropX, this.dropY)
      .setScale(s / Math.sqrt(stretch), s * stretch)
      .setRotation(Phaser.Math.Clamp(-this.vx / 1400, -0.3, 0.3));
    this.dropSprite.setAlpha(this.invulnerable > 0 && Math.floor(this.invulnerable * 12) % 2 === 0 ? 0.35 : 1);
  }

  private takeHit(): void {
    if (this.invulnerable > 0) return;
    this.size = applyHit(this.size);
    this.invulnerable = DROP.invulnerableSec;
    sound.hit();
    this.dropSprite.setTint(0xff9a9a);
    this.time.delayedCall(180, () => this.dropSprite.clearTint());
    this.cameras.main.shake(140, 0.008);
    this.splash.explode(8, this.dropX, this.dropY);
  }

  // ---------- nuvens ----------

  private spawnCloud(y: number): void {
    const scale = Phaser.Math.FloatBetween(0.7, 1.25);
    const x = Phaser.Math.Between(40, GAME_W - 40);
    const sprite = this.add.image(x, y, 'cloud').setScale(scale).setDepth(10).setAlpha(0.95);
    const maxWater = 0.18 * scale + 0.04;
    this.clouds.push({ sprite, water: maxWater, maxWater });
  }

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

  // ---------- obstáculos ----------

  private spawn(dt: number, p: number): void {
    const cam = this.cameras.main;
    const spawnY = cam.scrollY + GAME_H + 60;
    if (spawnY > WORLD_H - 160) return;

    this.cloudTimer -= dt;
    if (this.cloudTimer <= 0) {
      this.cloudTimer = cloudInterval(p) * Phaser.Math.FloatBetween(0.7, 1.3);
      this.spawnCloud(spawnY + 40);
    }

    this.obstacleTimer -= dt;
    if (this.obstacleTimer <= 0) {
      this.obstacleTimer = obstacleInterval(p) * Phaser.Math.FloatBetween(0.75, 1.25);
      const kind = obstacleKind(p, Math.random());
      if (kind === 'aviao') this.spawnPlane(spawnY);
      else if (kind === 'pessoa' && !this.spawnPerson(spawnY)) this.spawnBird(spawnY);
      else if (kind === 'passaro') this.spawnBird(spawnY);
    }
  }

  private spawnPlane(y: number): void {
    const fromLeft = Math.random() < 0.5;
    const speed = Phaser.Math.Between(170, 250);
    const sprite = this.add
      .image(fromLeft ? -70 : GAME_W + 70, y, 'plane')
      .setDepth(15)
      .setFlipX(!fromLeft);
    this.obstacles.push({ kind: 'aviao', sprite, vx: fromLeft ? speed : -speed, baseY: y, t: 0, hit: false });
  }

  private spawnBird(y: number): void {
    const { left, right } = corridorAt(this.city.buildings, y);
    const x = Phaser.Math.Between(left + 30, right - 30);
    const speed = Phaser.Math.Between(60, 130) * (Math.random() < 0.5 ? -1 : 1);
    const sprite = this.add.image(x, y, 'bird0').setDepth(15).setFlipX(speed < 0);
    this.obstacles.push({ kind: 'passaro', sprite, vx: speed, baseY: y, t: Math.random() * 6, hit: false });
  }

  /** Pessoa que aparece e some na janela de um prédio. Devolve false se não há prédio nessa altura. */
  private spawnPerson(y: number): boolean {
    const { left, right } = corridorAt(this.city.buildings, y - 20);
    const sides: ('esq' | 'dir')[] = [];
    if (left > 0) sides.push('esq');
    if (right < GAME_W) sides.push('dir');
    if (sides.length === 0) return false;
    const side = Phaser.Utils.Array.GetRandom(sides);
    const wallX = side === 'esq' ? left : right;
    const window = this.add
      .rectangle(side === 'esq' ? wallX - 7 : wallX + 7, y, 12, 26, 0xffe9a3)
      .setDepth(7);
    const hidden = side === 'esq' ? wallX - 58 : wallX + 58;
    const out = side === 'esq' ? wallX - 6 : wallX + 6;
    const sprite = this.add
      .image(hidden, y, 'person')
      .setOrigin(side === 'esq' ? 0 : 1, 0.5)
      .setFlipX(side === 'dir')
      .setDepth(4);
    this.tweens.add({
      targets: sprite,
      x: out,
      duration: 380,
      ease: 'Back.Out',
      hold: 1000,
      yoyo: true,
      repeat: -1,
      repeatDelay: 650,
      delay: Phaser.Math.Between(0, 500),
    });
    this.obstacles.push({ kind: 'pessoa', sprite, vx: 0, baseY: y, t: 0, hit: false, wallX, side, window });
    return true;
  }

  private updateObstacles(dt: number, r: number): void {
    const top = this.cameras.main.scrollY - 200;
    for (const o of this.obstacles) {
      o.t += dt;
      const s = o.sprite;
      if (o.kind === 'aviao') {
        s.x += o.vx * dt;
      } else if (o.kind === 'passaro') {
        s.x += o.vx * dt;
        s.y = o.baseY + Math.sin(o.t * 3) * 12;
        const { left, right } = corridorAt(this.city.buildings, s.y);
        if ((s.x < left + 20 && o.vx < 0) || (s.x > right - 20 && o.vx > 0)) {
          o.vx = -o.vx;
          s.setFlipX(o.vx < 0);
        }
        s.setTexture(Math.floor(o.t / 0.14) % 2 === 0 ? 'bird0' : 'bird1');
      }
      if (!o.hit && this.collides(o, r)) {
        o.hit = this.invulnerable <= 0;
        this.takeHit();
      }
    }
    this.obstacles = this.obstacles.filter((o) => {
      const gone = o.sprite.y < top || o.sprite.x < -200 || o.sprite.x > GAME_W + 200;
      if (gone) {
        o.sprite.destroy();
        o.window?.destroy();
      }
      return !gone;
    });
  }

  private collides(o: Obstacle, r: number): boolean {
    const s = o.sprite;
    const x = this.dropX;
    const y = this.dropY;
    if (o.kind === 'aviao') return circleRect(x, y, r * 0.85, s.x - 52, s.y - 10, 104, 20);
    if (o.kind === 'passaro') return circleCircle(x, y, r * 0.85, s.x, s.y, 13);
    // pessoa: só a parte que já saiu da parede
    const wall = o.wallX!;
    if (o.side === 'esq') {
      const reach = s.x + 54 - wall;
      return reach > 14 && circleRect(x, y, r * 0.85, wall, s.y - 14, reach, 28);
    }
    const reach = wall - (s.x - 54);
    return reach > 14 && circleRect(x, y, r * 0.85, wall - reach, s.y - 14, reach, 28);
  }

  // ---------- fim ----------

  private finish(landed: boolean): void {
    this.phase = 'fim';
    sound.stopMusic();
    this.trail.stop();
    const result = landed ? computeScore(this.size, this.dropX - this.city.targetX) : null;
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
    const ring = this.add.ellipse(this.city.targetX, WORLD_H + 22, 40, 14).setStrokeStyle(4, 0xffffff).setDepth(24);
    this.tweens.add({ targets: ring, scaleX: 6, scaleY: 6, alpha: 0, duration: 700, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
    const t = this.add
      .text(this.dropX, WORLD_H - 30, `+${score}`, { fontFamily: FONT, fontSize: '30px', color: '#ffd23b', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(30)
      .setStroke('#3a2a00', 5);
    this.tweens.add({ targets: t, y: t.y - 90, alpha: 0, duration: 1100, ease: 'Quad.Out', onComplete: () => t.destroy() });
  }
}
