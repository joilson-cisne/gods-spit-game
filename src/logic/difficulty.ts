import { WORLD_H, START_ALTITUDE_M } from '../config';

export type Zone = 'alto' | 'meio' | 'cidade';
export type Kind = 'aviao' | 'passaro' | 'pessoa';

/** Onde começa cada faixa de altitude, em fração da queda. */
export const ZONES = { meio: 0.32, cidade: 0.72 };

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

/** Segundos entre uma fileira de obstáculos e a próxima. Diminui ao longo da queda. */
export function rowInterval(p: number): number {
  return lerp(1.3, 0.72, p);
}

/** Quantas lanes uma fileira bloqueia: nunca todas. */
export function blockedCount(p: number, lanes: number, rnd: number): number {
  const f = lerp(0.3, 0.6, p);
  return Math.max(1, Math.min(lanes - 1, Math.round(lanes * f + (rnd - 0.5))));
}

/** Chance de aparecer uma nuvem entre duas fileiras. */
export function cloudChance(p: number): number {
  const z = zoneAt(p);
  return z === 'alto' ? 0.7 : z === 'meio' ? 0.55 : 0.2;
}

/** Tipo da fileira em cada faixa (rnd em [0,1)). */
export function rowKind(p: number, rnd: number): Kind {
  const zone = zoneAt(p);
  if (zone === 'alto') return rnd < 0.55 ? 'aviao' : 'passaro';
  if (zone === 'meio') return rnd < 0.85 ? 'passaro' : 'aviao';
  return rnd < 0.7 ? 'pessoa' : 'passaro';
}
