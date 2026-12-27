import Phaser from 'phaser';
import { GAME_W, LANES, LANE_W, M_PER_PX } from '../config';
import { lerp } from '../logic/difficulty';
import { WORLDS, progressInWorld, worldAt } from '../logic/worlds';
import { drawFacade } from './facade';
import type { ModeDef } from './types';

const px = (m: number) => m / M_PER_PX;
const CITY = WORLDS.find((w) => w.id === 'cidade')!;
const TERRA = WORLDS.find((w) => w.id === 'terra')!;
const CAVE = WORLDS.find((w) => w.id === 'caverna')!;
const MAGMA = WORLDS.find((w) => w.id === 'magma')!;

function mix(a: number, b: number, t: number): number {
  const c = Phaser.Display.Color;
  const o = c.Interpolate.ColorWithColor(c.ValueToColor(a), c.ValueToColor(b), 100, Math.round(Math.max(0, Math.min(1, t)) * 100));
  return c.GetColor(o.r, o.g, o.b);
}

/** Número pseudoaleatório estável a partir de inteiros (mesmo pedaço, mesmo desenho). */
function hash(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawDirt(g: Phaser.GameObjects.Graphics, y0: number, y1: number, chunk: number): void {
  for (let i = 0; i < 70; i++) {
    const y = y0 + hash(chunk, i) * (y1 - y0);
    const x = hash(i, chunk + 3) * GAME_W;
    g.fillStyle(i % 3 === 0 ? 0x8f6640 : 0x5e3d22, 0.7);
    g.fillCircle(x, y, 3 + hash(chunk + 9, i) * 6);
  }
  // raízes e minhocas nas bordas
  g.lineStyle(3, 0x3f2916, 0.6);
  for (let i = 0; i < 8; i++) {
    const y = y0 + hash(chunk + 1, i) * (y1 - y0);
    const left = i % 2 === 0;
    const x = left ? 0 : GAME_W;
    g.lineBetween(x, y, x + (left ? 1 : -1) * (20 + hash(i, chunk) * 40), y + 30);
  }
}

function drawCave(g: Phaser.GameObjects.Graphics, y0: number, y1: number, chunk: number, wall: number): void {
  g.fillStyle(wall, 1);
  for (let y = y0; y < y1; y += 60) {
    const k = Math.floor(y / 60);
    const lw = 10 + hash(k, 1) * 26;
    const rw = 10 + hash(k, 2) * 26;
    g.fillRect(0, y, lw, 62);
    g.fillRect(GAME_W - rw, y, rw, 62);
  }
  for (let i = 0; i < 30; i++) {
    const y = y0 + hash(chunk, i + 50) * (y1 - y0);
    g.fillStyle(0xffffff, 0.06);
    g.fillCircle(hash(i, chunk + 7) * GAME_W, y, 2 + hash(i, chunk) * 4);
  }
}

function drawMagma(g: Phaser.GameObjects.Graphics, y0: number, y1: number, chunk: number): void {
  drawCave(g, y0, y1, chunk, 0x1a0503);
  g.lineStyle(3, 0xff5a14, 0.55);
  for (let i = 0; i < 12; i++) {
    const y = y0 + hash(chunk, i + 90) * (y1 - y0);
    const x = hash(i + 4, chunk) * GAME_W;
    g.lineBetween(x, y, x + 18, y + 26);
    g.lineBetween(x + 18, y + 26, x + 6, y + 50);
  }
}

/** Faixa de transição entre dois mundos. */
function drawEdge(g: Phaser.GameObjects.Graphics, y: number, color: number, top?: number): void {
  if (top !== undefined) {
    g.fillStyle(top, 1);
    g.fillRect(0, y - 12, GAME_W, 14);
  }
  g.fillStyle(color, 1);
  for (let x = 0; x < GAME_W; x += 24) g.fillTriangle(x, y, x + 24, y, x + 12, y + 16 + (x % 48 === 0 ? 8 : 0));
}

export const mundos: ModeDef = {
  id: 'mundos',
  name: 'Descida pelos mundos',
  tagline: 'Do céu para a cidade, a terra, a caverna e o magma.',
  icon: 'icon-mundos',
  regionAt: (m) => worldAt(m).name,
  skyColor: (m) => {
    const w = worldAt(m);
    return mix(w.colors[0], w.colors[1], progressInWorld(m));
  },
  rowKind: (m, r) => {
    const w = worldAt(m).id;
    if (w === 'ceu') return m < 150 || r < 0.25 ? 'balao' : r < 0.65 ? 'passaro' : 'aviao';
    if (w === 'cidade') return r < 0.62 ? 'janela' : 'passaro';
    if (w === 'terra') return 'pedra';
    if (w === 'caverna') return r < 0.62 ? 'estalactite' : 'morcego';
    return r < 0.8 ? 'lava' : 'morcego';
  },
  cloudChance: (m) => (worldAt(m).id === 'ceu' ? lerp(0.35, 0.2, m / 1200) : 0),
  windowsAt: (m) => m > CITY.from + 15 && m < TERRA.from - 15,
  drawChunk(g, y0, y1, chunk) {
    const cityY = px(CITY.from);
    const terraY = px(TERRA.from);
    const caveY = px(CAVE.from);
    const magmaY = px(MAGMA.from);
    const part = (a: number, b: number, fn: (a: number, b: number) => void) => {
      const s = Math.max(y0, a);
      const e = Math.min(y1, b);
      if (e > s) fn(s, e);
    };
    part(cityY - 80, terraY, (a, b) => drawFacade(g, a, b, chunk, cityY));
    part(terraY, caveY, (a, b) => drawDirt(g, a, b, chunk));
    part(caveY, magmaY, (a, b) => drawCave(g, a, b, chunk, 0x121019));
    part(magmaY, Infinity, (a, b) => drawMagma(g, a, b, chunk));
    if (terraY >= y0 && terraY < y1) drawEdge(g, terraY, 0x7a5230, 0x4f8f3a);
    if (caveY >= y0 && caveY < y1) drawEdge(g, caveY, 0x4f331d);
    if (magmaY >= y0 && magmaY < y1) drawEdge(g, magmaY, 0x1b1826, 0xff5a14);
    // lanes ainda visíveis no subsolo
    if (y1 > terraY) {
      g.fillStyle(0x000000, 0.08);
      for (let i = 0; i < LANES; i += 2) g.fillRect(i * LANE_W, Math.max(y0, terraY), LANE_W, y1 - Math.max(y0, terraY));
    }
  },
};
