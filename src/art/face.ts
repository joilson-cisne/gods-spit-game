import Phaser from 'phaser';
import { mouthAt, type SpeechPlan } from '../audio/voice';

/**
 * Rosto desenhado a cada quadro, com expressões que mudam aos poucos:
 * sobrancelhas (altura, inclinação, uma mais alta que a outra), pálpebras,
 * olhar, piscadas, boca (largura, sorriso, abertura, de lado) e bochechas.
 * A boca segue o roteiro da fala, sílaba por sílaba.
 */
export interface FaceParams {
  browY: number;
  browTilt: number;
  browAsym: number;
  lid: number;
  happy: number;
  lookX: number;
  lookY: number;
  mouthW: number;
  smile: number;
  open: number;
  shift: number;
  puff: number;
}

export type Expression = 'neutro' | 'maroto' | 'surpreso' | 'pensando' | 'duvida' | 'malvado' | 'rindo' | 'bochecha' | 'cuspindo' | 'animado';

const BASE: FaceParams = { browY: 0, browTilt: 0, browAsym: 0, lid: 1, happy: 0, lookX: 0, lookY: 0, mouthW: 1, smile: 0.15, open: 0, shift: 0, puff: 0 };

export const EXPRESSIONS: Record<Expression, Partial<FaceParams>> = {
  neutro: {},
  maroto: { browY: -1, browTilt: 0.35, browAsym: -7, lid: 0.62, smile: 0.75, shift: 5, mouthW: 1.05 },
  surpreso: { browY: -9, browTilt: -0.25, lid: 1.2, smile: 0, open: 0.45, mouthW: 0.65 },
  pensando: { browY: -2, browTilt: -0.35, browAsym: 5, lid: 0.8, lookX: 0.6, lookY: -0.8, smile: -0.25, shift: -6, mouthW: 0.6 },
  duvida: { browY: -5, browAsym: -8, lid: 0.95, smile: -0.2, mouthW: 0.75 },
  malvado: { browY: 3, browTilt: 0.7, lid: 0.55, smile: 1, mouthW: 1.4, open: 0.12 },
  rindo: { browY: -5, browTilt: -0.2, happy: 1, smile: 1, open: 0.75, mouthW: 1.35 },
  bochecha: { browY: 2, browTilt: 0.45, lid: 0.85, puff: 1, mouthW: 0.45, smile: 0 },
  cuspindo: { browY: -6, lid: 1.15, puff: 0, open: 0.9, mouthW: 0.7, smile: 0 },
  animado: { browY: -6, browTilt: -0.1, lid: 1.1, smile: 0.9, open: 0.2, mouthW: 1.2 },
};

/** Geometria de cada personagem, no espaço do desenho original. */
interface Rig {
  eyeL: [number, number];
  eyeR: [number, number];
  eyeW: number;
  eyeH: number;
  pupil: number;
  pupilColor: number;
  brow: [number, number];
  browL: number;
  browT: number;
  browColor: number;
  mouth: [number, number];
  mouthW: number;
  mouthH: number;
  skin: number;
  cheekL: [number, number];
  cheekR: [number, number];
  cheekR0: number;
  teeth: boolean;
}

const GOD: Rig = {
  eyeL: [118, 120],
  eyeR: [182, 120],
  eyeW: 26,
  eyeH: 21,
  pupil: 7,
  pupilColor: 0x3a6ea5,
  brow: [-32, -27],
  browL: 40,
  browT: 12,
  browColor: 0xd8d8e2,
  mouth: [150, 186],
  mouthW: 30,
  mouthH: 26,
  skin: 0xf6c99b,
  cheekL: [96, 160],
  cheekR: [204, 160],
  cheekR0: 26,
  teeth: false,
};

const COMPARSA: Rig = {
  eyeL: [56, 60],
  eyeR: [86, 60],
  eyeW: 18,
  eyeH: 21,
  pupil: 5,
  pupilColor: 0x2b2b2b,
  brow: [-15, -17],
  browL: 20,
  browT: 5,
  browColor: 0x7a4a2a,
  mouth: [70, 91],
  mouthW: 30,
  mouthH: 22,
  skin: 0xf8d2a8,
  cheekL: [44, 82],
  cheekR: [96, 82],
  cheekR0: 10,
  teeth: true,
};

export class CharacterFace {
  readonly container: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private cur: FaceParams = { ...BASE };
  private target: FaceParams = { ...BASE };
  private speech: { plan: SpeechPlan; start: number } | null = null;
  private blinkT = 0;
  private nextBlink = 1.5;
  private time = 0;
  private bob = 0;
  /** Para onde o personagem olha quando não tem expressão própria de olhar (−1 a 1). */
  lookAt = 0;
  readonly rig: Rig;

  constructor(
    scene: Phaser.Scene,
    readonly who: 'deus' | 'comparsa',
    x: number,
    y: number,
  ) {
    this.rig = who === 'deus' ? GOD : COMPARSA;
    // origem: a boca de Deus (igual à imagem antiga) ou o centro da cabeça do comparsa
    const [ox, oy] = who === 'deus' ? [150, 184] : [70, 66];
    this.g = scene.add.graphics({ x: -ox, y: -oy });
    this.container = scene.add.container(x, y, [this.g]);
    this.draw();
  }

  setExpression(e: Expression): this {
    this.target = { ...BASE, ...EXPRESSIONS[e] };
    return this;
  }

  /** Muda a expressão na hora, sem transição (para cortes, como a cusparada). */
  snap(e: Expression): this {
    this.setExpression(e);
    this.cur = { ...this.target };
    return this;
  }

  speak(plan: SpeechPlan): void {
    this.speech = { plan, start: this.time };
  }

  stopSpeaking(): void {
    this.speech = null;
  }

  get talking(): boolean {
    return !!this.speech && this.time - this.speech.start <= this.speech.plan.duration;
  }

  update(dt: number): void {
    this.time += dt;
    const k = 1 - Math.exp(-dt * 11);
    for (const key of Object.keys(this.cur) as (keyof FaceParams)[]) this.cur[key] += (this.target[key] - this.cur[key]) * k;
    // piscar de vez em quando
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkT = 0.13;
      this.nextBlink = 1.8 + Math.random() * 2.6;
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    this.draw();
  }

  private mouthNow(): { open: number; round: boolean } {
    if (!this.speech) return { open: 0, round: false };
    const t = this.time - this.speech.start;
    if (t > this.speech.plan.duration + 0.05) {
      this.speech = null;
      return { open: 0, round: false };
    }
    return mouthAt(this.speech.plan, t);
  }

  private draw(): void {
    const g = this.g;
    const p = this.cur;
    const talk = this.mouthNow();
    // cabeça acompanha a fala: sobe um pouco e estica nas vogais abertas
    this.bob += (talk.open - this.bob) * 0.35;
    this.g.y = (this.who === 'deus' ? -184 : -66) * (1 + this.bob * 0.025) - this.bob * 4;
    this.g.scaleY = 1 + this.bob * 0.025;
    g.clear();
    if (this.who === 'deus') this.drawGodBody(p);
    else this.drawComparsaBody(p);

    const open = Math.max(p.open, talk.open);
    const widthK = p.mouthW * (talk.open > 0.05 ? (talk.round ? 0.72 : 1.05) : 1);
    this.drawMouth(open, widthK);
    if (this.who === 'deus') {
      // bigode por cima da boca
      g.fillStyle(0xe6e6ee, 1);
      g.fillEllipse(128 + p.shift * 0.4, 172 - p.smile * 2, 44, 16);
      g.fillEllipse(172 + p.shift * 0.4, 172 - p.smile * 2, 44, 16);
    }
    this.drawEyes(p);
    this.drawBrows(p);
  }

  private drawGodBody(p: FaceParams): void {
    const g = this.g;
    g.lineStyle(8, 0xffd23b, 1);
    g.strokeEllipse(150, 26, 150, 34);
    g.fillStyle(0xf4f4f8, 1);
    g.fillCircle(150, 120, 98);
    g.fillStyle(this.rig.skin, 1);
    g.fillEllipse(150, 132, 140, 150);
    this.drawCheeks(p);
    g.fillStyle(0xf4f4f8, 1);
    g.fillEllipse(150, 214, 190, 110);
    g.fillCircle(92, 190, 34);
    g.fillCircle(208, 190, 34);
    g.fillStyle(0xeab084, 1);
    g.fillEllipse(150, 148, 22, 28);
  }

  private drawComparsaBody(p: FaceParams): void {
    const g = this.g;
    const flap = Math.sin(this.time * 14) * 5;
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(22, 70 - flap, 44, 30);
    g.fillEllipse(118, 70 - flap, 44, 30);
    g.fillStyle(0xe6eefa, 1);
    g.fillEllipse(22, 74 - flap, 30, 16);
    g.fillEllipse(118, 74 - flap, 30, 16);
    g.lineStyle(5, 0xffd23b, 1);
    g.strokeEllipse(70, 12, 60, 14);
    g.fillStyle(this.rig.skin, 1);
    g.fillCircle(70, 66, 44);
    this.drawCheeks(p);
    // mãozinha
    g.fillStyle(this.rig.skin, 1);
    g.fillCircle(30, 118, 10);
    g.fillRect(14, 116, 16, 6);
  }

  private drawCheeks(p: FaceParams): void {
    const g = this.g;
    const r = this.rig;
    const rr = r.cheekR0 * (1 + p.puff * 0.35);
    const up = p.happy * 4 + p.smile * 2;
    g.fillStyle(this.who === 'deus' ? 0xf2a07b : 0xf09c8a, 1);
    g.fillCircle(r.cheekL[0] - p.puff * 4, r.cheekL[1] - up, rr);
    g.fillCircle(r.cheekR[0] + p.puff * 4, r.cheekR[1] - up, rr);
  }

  private drawEyes(p: FaceParams): void {
    const g = this.g;
    const r = this.rig;
    const blink = this.blinkT > 0 ? 0.08 : 1;
    const lid = Math.max(0.05, Math.min(1.25, p.lid * blink));
    const look = { x: p.lookX !== 0 ? p.lookX : this.lookAt, y: p.lookY };
    for (const [cx, cy] of [r.eyeL, r.eyeR]) {
      if (p.happy > 0.5) {
        // olhos fechados de riso: ^ ^
        g.lineStyle(r.browT * 0.45 + 2, 0x2b2b2b, 1);
        g.beginPath();
        g.arc(cx, cy + 4, r.eyeW * 0.42, Math.PI * 1.1, Math.PI * 1.9);
        g.strokePath();
        continue;
      }
      const h = r.eyeH * Math.min(lid, 1.25);
      const w = r.eyeW * (lid > 1 ? 1 + (lid - 1) * 0.5 : 1);
      g.fillStyle(0xffffff, 1);
      g.fillEllipse(cx, cy + (1 - Math.min(1, lid)) * r.eyeH * 0.25, w, h);
      if (lid > 0.2) {
        const pr = r.pupil * (lid > 1 ? 0.85 : 1);
        const px = cx + look.x * (w / 2 - pr - 1);
        const py = cy + look.y * Math.max(0, h / 2 - pr - 1) + (1 - Math.min(1, lid)) * r.eyeH * 0.2;
        g.fillStyle(r.pupilColor, 1);
        g.fillCircle(px, py, pr);
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(px - pr * 0.35, py - pr * 0.4, pr * 0.3);
      }
      // pálpebra de cima (cor da pele) quando o olho está meio fechado
      if (lid < 1) {
        g.fillStyle(r.skin, 1);
        g.fillRect(cx - r.eyeW / 2 - 2, cy - r.eyeH / 2 - 3, r.eyeW + 4, (1 - lid) * r.eyeH * 0.75 + 3);
        g.lineStyle(2, 0x8a5a3a, 0.6);
        g.lineBetween(cx - r.eyeW / 2, cy - r.eyeH / 2 + (1 - lid) * r.eyeH * 0.75, cx + r.eyeW / 2, cy - r.eyeH / 2 + (1 - lid) * r.eyeH * 0.75);
      }
    }
  }

  private drawBrows(p: FaceParams): void {
    const g = this.g;
    const r = this.rig;
    g.fillStyle(r.browColor, 1);
    const sides: [number, number, number][] = [
      [r.eyeL[0], -1, 0],
      [r.eyeR[0], 1, p.browAsym],
    ];
    for (const [cx, side, extra] of sides) {
      const cy = r.eyeL[1] + r.brow[1] + p.browY + extra - p.happy * 2;
      // inclinação: positiva = ponta de dentro para baixo (bravo/malvado)
      const a = side * -p.browTilt * 0.55;
      const hl = r.browL / 2;
      const ht = r.browT / 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const pt = (x: number, y: number) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c });
      g.fillPoints([pt(-hl, -ht), pt(hl, -ht), pt(hl, ht), pt(-hl, ht)], true);
      g.fillCircle(pt(-hl, 0).x, pt(-hl, 0).y, ht);
      g.fillCircle(pt(hl, 0).x, pt(hl, 0).y, ht);
    }
  }

  /** Boca: uma curva (sorriso ou bico) que abre em formato de "D" quando fala. */
  private drawMouth(open: number, widthK: number): void {
    const g = this.g;
    const r = this.rig;
    const p = this.cur;
    const cx = r.mouth[0] + p.shift;
    const cy = r.mouth[1];
    const hw = (r.mouthW * widthK) / 2;
    const n = 12;
    const curve = (x: number) => -p.smile * 6 * (x * x); // cantos sobem no sorriso
    if (open < 0.06) {
      g.lineStyle(this.who === 'deus' ? 4 : 3.5, 0x7a2e2e, 1);
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = -1 + (2 * i) / n;
        const x = cx + u * hw;
        const y = cy + curve(u) + p.smile * 3;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
      return;
    }
    const top: Phaser.Types.Math.Vector2Like[] = [];
    const bot: Phaser.Types.Math.Vector2Like[] = [];
    const h = r.mouthH * open;
    for (let i = 0; i <= n; i++) {
      const u = -1 + (2 * i) / n;
      const bulge = 1 - u * u;
      const base = cy + curve(u) + p.smile * 3;
      top.push({ x: cx + u * hw, y: base - h * 0.25 * bulge });
      bot.push({ x: cx + u * hw, y: base + h * 0.85 * bulge });
    }
    g.fillStyle(0x7a2e2e, 1);
    g.fillPoints([...top, ...bot.reverse()], true);
    if (open > 0.35) {
      g.fillStyle(0xe8737a, 1); // língua
      g.fillEllipse(cx, cy + h * 0.55, hw * 0.9, h * 0.35);
    }
    if (r.teeth && open > 0.2) {
      g.fillStyle(0xffffff, 1);
      g.fillRect(cx - hw * 0.45, top[n / 2].y, hw * 0.9, Math.min(4, h * 0.25));
    }
  }
}
