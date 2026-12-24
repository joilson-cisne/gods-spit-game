import { WORLD_H, START_ALTITUDE_M } from '../config';

export type Zone = 'alto' | 'meio' | 'cidade';

/** Onde começa cada faixa de altitude, em fração da queda. */
export const ZONES = { meio: 0.32, cidade: 0.7 };

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/** Progresso da queda: 0 no topo, 1 no chão. */
export function progressAt(y: number): number {
  return clamp01(y / WORLD_H);
}

export function altitudeMeters(y: number): number {
  return Math.round(START_ALTITUDE_M * (1 - progressAt(y)));
}

export function zoneAt(p: number): Zone {
  if (p >= ZONES.cidade) return 'cidade';
  if (p >= ZONES.meio) return 'meio';
  return 'alto';
}

/** Velocidade de queda em px/s. Fica um pouco mais rápida perto do chão. */
export function fallSpeed(p: number): number {
  return lerp(240, 340, p);
}

/** Segundos entre um obstáculo e outro. Diminui ao longo da queda. */
export function obstacleInterval(p: number): number {
  return lerp(1.45, 0.5, p);
}

/** Segundos entre nuvens. Quase não há nuvem na cidade. */
export function cloudInterval(p: number): number {
  return zoneAt(p) === 'cidade' ? 6 : lerp(1.7, 3, p / ZONES.cidade);
}

/** Que obstáculo aparece em cada faixa (rnd em [0,1)). */
export function obstacleKind(p: number, rnd: number): 'aviao' | 'passaro' | 'pessoa' {
  const zone = zoneAt(p);
  if (zone === 'alto') return rnd < 0.85 ? 'aviao' : 'passaro';
  if (zone === 'meio') return rnd < 0.85 ? 'passaro' : 'aviao';
  return rnd < 0.7 ? 'pessoa' : 'passaro';
}
