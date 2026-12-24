import { CYCLE_H, LANES, LANE_W } from '../config';
import { BANDS } from './difficulty';

/** Um prédio por lane, visto de frente, com uma coluna de janelas no centro da lane. */
export interface Building {
  lane: number;
  x: number;
  w: number;
  roofY: number;
  bottomY: number;
  color: number;
}

/** O trecho de cidade de um ciclo. */
export interface CitySegment {
  cycle: number;
  startY: number;
  endY: number;
  buildings: Building[];
}

/** Distância vertical entre janelas. Todas seguem a mesma grade global. */
export const WINDOW_STEP = 125;

const PALETTE = [0xd98e73, 0xc9b79c, 0x8fa3b8, 0xe0c27a, 0xa98bbd, 0x9cc4a4, 0xc47e7e];

export function cityStartY(cycle: number): number {
  return cycle * CYCLE_H + BANDS.cidade * CYCLE_H;
}

export function generateCitySegment(cycle: number, rnd: () => number = Math.random, lanes = LANES): CitySegment {
  const startY = cityStartY(cycle);
  const endY = (cycle + 1) * CYCLE_H;
  const buildings: Building[] = [];
  let last = -1;
  for (let lane = 0; lane < lanes; lane++) {
    let c = Math.floor(rnd() * PALETTE.length);
    if (c === last) c = (c + 1) % PALETTE.length;
    last = c;
    buildings.push({ lane, x: lane * LANE_W, w: LANE_W, roofY: Math.round(startY + 60 + rnd() * 500), bottomY: endY, color: PALETTE[c] });
  }
  return { cycle, startY, endY, buildings };
}

/** Primeira fileira da grade em y ou abaixo. */
export function gridRowAtOrBelow(y: number): number {
  return Math.ceil(y / WINDOW_STEP) * WINDOW_STEP;
}

/** Ys das janelas de um prédio, do alto para baixo. */
export function windowRows(b: Building): number[] {
  const rows: number[] = [];
  for (let y = gridRowAtOrBelow(b.roofY + 80); y <= b.bottomY - 80; y += WINDOW_STEP) rows.push(y);
  return rows;
}

/** O prédio dessa lane tem janela na fileira y? */
export function hasWindow(seg: CitySegment, lane: number, y: number): boolean {
  const b = seg.buildings[lane];
  return !!b && y >= b.roofY + 80 && y <= b.bottomY - 80 && y % WINDOW_STEP === 0;
}
