import { LANES, LANE_W } from '../config';

/** Distância vertical entre janelas. Todas seguem a mesma grade global. */
export const WINDOW_STEP = 125;

/** Primeira fileira da grade em y ou abaixo. */
export function gridRowAtOrBelow(y: number): number {
  return Math.ceil(y / WINDOW_STEP) * WINDOW_STEP;
}

/** Fileiras da grade de janelas entre y0 e y1. */
export function gridRowsBetween(y0: number, y1: number): number[] {
  const rows: number[] = [];
  for (let y = gridRowAtOrBelow(y0); y <= y1; y += WINDOW_STEP) rows.push(y);
  return rows;
}

const PALETTE = [0xd98e73, 0xc9b79c, 0x8fa3b8, 0xe0c27a, 0xa98bbd, 0x9cc4a4, 0xc47e7e];

/** Cor de fachada estável para um pedaço e uma lane (mesmo pedaço, mesma cor). */
export function facadeColor(chunk: number, lane: number, lanes = LANES): number {
  const i = Math.abs((chunk * 7 + lane * 3 + (chunk % 3) * lanes) % PALETTE.length);
  return PALETTE[i];
}

export function laneLeft(lane: number): number {
  return lane * LANE_W;
}
