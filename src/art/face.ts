import Phaser from 'phaser';
import { mouthAt, type SpeechPlan } from '../audio/voice';
import { glow, ink, inkEllipse, strokePath } from './draw';

const LINE = 0x2b2230;
const WHITE_HAIR = 0xf1f2f7;
const HAIR_SHADE = 0xc5cad6;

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
  brow: [-32, -24],
  browL: 50,
  browT: 15,
  browColor: WHITE_HAIR,
  mouth: [150, 194],
  mouthW: 32,
  mouthH: 26,
  skin: 0xf3c094,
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
    if (this.who === 'deus') this.drawMoustache(p, open);
    this.drawEyes(p);
    this.drawBrows(p);
  }

  /** Deus no estilo das referências: cabeleira e barba em mechas, nariz grande e redondo, rugas na testa. */
  private drawGodBody(p: FaceParams): void {
    const g = this.g;
    // auréola dourada com brilho
    g.lineStyle(12, 0xb8860b, 1);
    g.strokeEllipse(150, 22, 156, 36);
    g.lineStyle(7, 0xffd23b, 1);
    g.strokeEllipse(150, 22, 156, 36);
    // cabeleira atrás, em ondas que descem até os ombros
    const hair =
      'M150 24 C92 22 54 52 52 100 C50 130 42 150 28 176 C44 172 52 182 48 202 C62 190 72 198 72 214 L228 214 C228 198 238 190 252 202 C248 182 256 172 272 176 C258 150 250 130 248 100 C246 52 208 22 150 24 Z';
    ink(g, hair, WHITE_HAIR, LINE, 3);
    strokePath(g, 'M70 70 C60 100 62 140 46 170 M88 50 C70 90 76 150 62 196 M230 70 C240 100 238 140 254 170 M212 50 C230 90 224 150 238 196', 2.5, HAIR_SHADE, 1);
    // rosto com sombra nas laterais e luz na testa
    const face = 'M150 58 C196 58 220 92 220 134 C220 178 192 208 150 208 C108 208 80 178 80 134 C80 92 104 58 150 58 Z';
    ink(g, face, this.rig.skin, LINE, 3);
    glow(g, 150, 168, 70, 42, 0xd98f62, 0.45, 6);
    glow(g, 150, 86, 46, 22, 0xffe2c2, 0.7, 5);
    // rugas na testa (mais fundas quando franze)
    const wr = 0.6 + Math.max(0, p.browTilt) * 0.6 + Math.max(0, -p.browY) * 0.04;
    strokePath(g, 'M118 80 Q150 72 182 80 M124 90 Q150 84 176 90', 2.2, 0xb9774f, Math.min(1, wr));
    // franja em mechas por cima da testa
    const fringe = 'M84 96 C86 60 116 38 150 40 C184 38 214 60 216 96 C204 78 192 72 178 76 C170 62 158 60 150 66 C142 60 130 62 122 76 C108 72 96 78 84 96 Z';
    ink(g, fringe, WHITE_HAIR, LINE, 3);
    strokePath(g, 'M112 52 Q120 62 122 74 M150 44 Q152 54 150 64 M188 52 Q180 62 178 74', 2, HAIR_SHADE, 1);
    this.drawCheeks(p);
    // barba longa em mechas pontudas
    const beard =
      'M70 168 C64 214 84 254 110 282 C116 300 130 318 150 334 C170 318 184 300 190 282 C216 254 236 214 230 168 C214 194 188 206 150 206 C112 206 86 194 70 168 Z';
    ink(g, beard, WHITE_HAIR, LINE, 3);
    glow(g, 150, 220, 48, 18, HAIR_SHADE, 0.5, 5);
    strokePath(g, 'M104 222 C108 252 122 280 140 306 M128 226 C130 256 138 286 148 318 M172 226 C170 256 162 286 152 318 M196 222 C192 252 178 280 160 306', 2.3, HAIR_SHADE, 1);
    strokePath(g, 'M86 200 C88 228 96 248 112 268 M214 200 C212 228 204 248 188 268', 2.3, HAIR_SHADE, 1);
    // nariz grande e redondo
    ink(g, 'M150 128 C164 128 172 142 170 156 C168 168 160 172 150 172 C140 172 132 168 130 156 C128 142 136 128 150 128 Z', 0xeeae80, LINE, 2.5);
    glow(g, 152, 162, 16, 8, 0xc77a52, 0.55, 4);
    g.fillStyle(0xfff0dc, 0.9);
    g.fillEllipse(144, 142, 8, 10);
    g.fillStyle(0x8a4a32, 0.7);
    g.fillEllipse(142, 166, 6, 3);
    g.fillEllipse(158, 166, 6, 3);
  }

  /** Bigode em duas mechas caídas, por cima da boca. */
  private drawMoustache(p: FaceParams, open: number): void {
    const g = this.g;
    const dx = p.shift * 0.4;
    const up = p.smile * 4 - open * 3;
    const left = `M150 ${174 - up} C136 ${164 - up} 112 ${166 - up} 100 ${180 - up} C92 ${190 - up} 92 ${204 - up * 0.5} 82 ${214 - up * 0.5} C100 ${208 - up * 0.5} 110 ${198 - up} 118 ${192 - up} C130 ${186 - up} 140 ${186 - up} 150 ${184 - up} Z`;
    const right = `M150 ${174 - up} C164 ${164 - up} 188 ${166 - up} 200 ${180 - up} C208 ${190 - up} 208 ${204 - up * 0.5} 218 ${214 - up * 0.5} C200 ${208 - up * 0.5} 190 ${198 - up} 182 ${192 - up} C170 ${186 - up} 160 ${186 - up} 150 ${184 - up} Z`;
    g.save();
    g.translateCanvas(dx, 0);
    ink(g, left, WHITE_HAIR, LINE, 2.5);
    ink(g, right, WHITE_HAIR, LINE, 2.5);
    strokePath(g, `M140 ${178 - up} Q118 ${178 - up} 106 ${192 - up} M160 ${178 - up} Q182 ${178 - up} 194 ${192 - up}`, 2, HAIR_SHADE, 1);
    g.restore();
  }

  private drawComparsaBody(p: FaceParams): void {
    const g = this.g;
    const flap = Math.sin(this.time * 14) * 5;
    // asas com penas
    for (const side of [-1, 1]) {
      const x0 = 70 + side * 34;
      const wing = `M${x0} 62 C${x0 + side * 30} ${40 - flap} ${x0 + side * 58} ${48 - flap} ${x0 + side * 54} ${66 - flap} C${x0 + side * 50} ${76 - flap} ${x0 + side * 42} ${76 - flap} ${x0 + side * 40} ${84 - flap} C${x0 + side * 30} ${88 - flap} ${x0 + side * 20} ${84 - flap} ${x0} 78 Z`;
      ink(g, wing, 0xffffff, LINE, 2.5);
      strokePath(g, `M${x0 + side * 16} ${70 - flap * 0.5} Q${x0 + side * 30} ${64 - flap} ${x0 + side * 44} ${70 - flap} M${x0 + side * 12} ${76 - flap * 0.4} Q${x0 + side * 26} ${74 - flap} ${x0 + side * 36} ${80 - flap}`, 2, 0xc8d6ea, 1);
    }
    // auréola torta
    g.lineStyle(8, 0xb8860b, 1);
    g.strokeEllipse(74, 12, 62, 14);
    g.lineStyle(4.5, 0xffd23b, 1);
    g.strokeEllipse(74, 12, 62, 14);
    // cabeça redondinha com sombra
    inkEllipse(g, 70, 66, 88, 86, this.rig.skin, LINE, 3);
    glow(g, 76, 84, 38, 26, 0xe0a07a, 0.45, 5);
    glow(g, 60, 44, 24, 14, 0xffeedd, 0.7, 4);
    // topete de um cachinho só
    ink(g, 'M64 26 C60 14 72 8 80 14 C86 20 80 28 74 26 C78 22 74 18 70 20 C68 22 68 26 64 26 Z', 0xf5c86a, LINE, 2);
    this.drawCheeks(p);
    // mãozinha
    inkEllipse(g, 28, 118, 18, 16, this.rig.skin, LINE, 2.5);
    ink(g, 'M20 114 L6 112 Q2 116 6 120 L20 120 Z', this.rig.skin, LINE, 2);
  }

  private drawCheeks(p: FaceParams): void {
    const g = this.g;
    const r = this.rig;
    const up = p.happy * 4 + p.smile * 2;
    const blush = this.who === 'deus' ? 0xf08a6a : 0xf09c8a;
    for (const [cx0, cy0, side] of [
      [r.cheekL[0], r.cheekL[1], -1],
      [r.cheekR[0], r.cheekR[1], 1],
    ] as const) {
      const cx = cx0 + side * p.puff * 5;
      const cy = cy0 - up;
      if (p.puff > 0.1) {
        // bochecha cheia de cuspe: estufa para fora, com contorno
        const rr = r.cheekR0 * (0.75 + p.puff * 0.45);
        inkEllipse(this.g, cx, cy, rr * 2, rr * 1.8, r.skin, LINE, 2.5);
        glow(g, cx, cy, rr * 0.8, rr * 0.6, blush, 0.8, 5);
      } else {
        glow(g, cx, cy, r.cheekR0 * 0.8, r.cheekR0 * 0.6, blush, this.who === 'deus' ? 0.55 : 0.8, 6);
      }
    }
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
      g.fillStyle(LINE, 1);
      g.fillEllipse(cx, cy + (1 - Math.min(1, lid)) * r.eyeH * 0.25, w + 4, h + 4);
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
        g.fillRect(cx - r.eyeW / 2 - 4, cy - r.eyeH / 2 - 4, r.eyeW + 8, (1 - lid) * r.eyeH * 0.75 + 4);
        g.lineStyle(2, 0x8a5a3a, 0.6);
        g.lineBetween(cx - r.eyeW / 2, cy - r.eyeH / 2 + (1 - lid) * r.eyeH * 0.75, cx + r.eyeW / 2, cy - r.eyeH / 2 + (1 - lid) * r.eyeH * 0.75);
      }
    }
  }

  private drawBrows(p: FaceParams): void {
    const g = this.g;
    const r = this.rig;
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
      const sn = Math.sin(a);
      const pt = (x: number, y: number) => ({ x: cx + (x * side) * c - y * sn, y: cy + (x * side) * sn + y * c });
      // x positivo = para fora do rosto
      const shape =
        this.who === 'deus'
          ? [pt(-hl, ht * 0.2), pt(-hl * 0.8, -ht), pt(-hl * 0.2, -ht * 1.3), pt(hl * 0.3, -ht * 1.2), pt(hl * 0.7, -ht * 1.4), pt(hl * 1.15, -ht * 0.4), pt(hl * 1.05, ht * 0.4), pt(hl * 1.25, ht * 1.2), pt(hl * 0.6, ht * 0.9), pt(0, ht), pt(-hl * 0.7, ht * 0.9)]
          : [pt(-hl, ht * 0.6), pt(-hl * 0.6, -ht), pt(hl * 0.6, -ht * 1.1), pt(hl, ht * 0.2), pt(hl * 0.5, ht), pt(-hl * 0.6, ht)];
      g.fillStyle(r.browColor, 1);
      g.fillPoints(shape, true);
      g.lineStyle(this.who === 'deus' ? 2.5 : 1.5, LINE, 1);
      g.strokePoints(shape, true);
      if (this.who === 'deus') {
        g.lineStyle(1.8, HAIR_SHADE, 1);
        for (const k of [-0.5, 0, 0.5]) {
          const p1 = pt(hl * k - hl * 0.2, ht * 0.3);
          const p2 = pt(hl * k + hl * 0.3, -ht * 0.6);
          g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        }
      }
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
