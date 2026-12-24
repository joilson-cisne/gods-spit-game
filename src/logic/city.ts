import { LANES, LANE_W, WORLD_H } from '../config';
import { ZONES } from './difficulty';

/** Um prédio por lane, visto de frente, com uma coluna de janelas no centro da lane. */
export interface Building {
  lane: number;
  x: number;
  w: number;
  /** Y (mundo) do telhado. */
  roofY: number;
  color: number;
}

export interface City {
  buildings: Building[];
  targetLane: number;
}

/** Distância vertical entre janelas. */
export const WINDOW_STEP = 125;
export const WINDOW_H = 70;

const PALETTE = [0xd98e73, 0xc9b79c, 0x8fa3b8, 0xe0c27a, 0xa98bbd, 0x9cc4a4, 0xc47e7e];

export function generateCity(rnd: () => number = Math.random, lanes = LANES): City {
  const cityStart = WORLD_H * ZONES.cidade;
  const buildings: Building[] = [];
  let lastColor = -1;
  for (let lane = 0; lane < lanes; lane++) {
    let c = Math.floor(rnd() * PALETTE.length);
    if (c === lastColor) c = (c + 1) % PALETTE.length;
    lastColor = c;
    buildings.push({
      lane,
      x: lane * LANE_W,
      w: LANE_W,
      roofY: Math.round(cityStart + 120 + rnd() * 900),
      color: PALETTE[c],
    });
  }
  return { buildings, targetLane: Math.floor(rnd() * lanes) };
}

/** As janelas de todos os prédios seguem a mesma grade, alinhadas em fileiras. */
export const WINDOW_GRID_BOTTOM = WORLD_H - 140;

/** Primeira fileira da grade em y ou abaixo. */
export function gridRowAtOrBelow(y: number): number {
  const k = Math.floor((WINDOW_GRID_BOTTOM - y) / WINDOW_STEP);
  return WINDOW_GRID_BOTTOM - Math.max(0, k) * WINDOW_STEP;
}

/** Ys das janelas de um prédio, do alto para baixo. */
export function windowRows(b: Building): number[] {
  const rows: number[] = [];
  for (let y = gridRowAtOrBelow(b.roofY + 80); y <= WINDOW_GRID_BOTTOM; y += WINDOW_STEP) rows.push(y);
  return rows;
}

/** O prédio dessa lane tem janela na fileira y? */
export function hasWindow(city: City, lane: number, y: number): boolean {
  const b = city.buildings[lane];
  return !!b && y >= b.roofY + 80 && y <= WINDOW_GRID_BOTTOM && (WINDOW_GRID_BOTTOM - y) % WINDOW_STEP === 0;
}
