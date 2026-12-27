import { M_PER_PX } from '../config';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function distanceMeters(y: number): number {
  return Math.max(0, Math.round(y * M_PER_PX));
}

/** A velocidade sobe sem parar e sem teto: base + k · t^exp (px/s, t em segundos de queda). */
export const SPEED = { base: 230, k: 15, exp: 0.85 };

export function speedAt(t: number): number {
  return SPEED.base + SPEED.k * Math.pow(Math.max(0, t), SPEED.exp);
}

/** Dificuldade de 0 a 1 ao longo dos primeiros minutos. */
export function difficultyAt(t: number): number {
  return clamp01(t / 110);
}

/** Segundos entre uma fileira de obstáculos e a próxima. */
export function rowInterval(d: number): number {
  return lerp(1.2, 0.62, d);
}

/** Quantas lanes uma fileira bloqueia: nunca todas. */
export function blockedCount(d: number, lanes: number, rnd: number): number {
  const f = lerp(0.3, 0.62, d);
  return Math.max(1, Math.min(lanes - 1, Math.round(lanes * f + (rnd - 0.5))));
}

/** Velocidade horizontal de quem atravessa as lanes, em px/s. */
export function crossSpeed(kind: 'aviao' | 'passaro' | 'morcego', d: number): number {
  if (kind === 'aviao') return lerp(160, 240, d);
  if (kind === 'morcego') return lerp(130, 210, d);
  return lerp(100, 170, d);
}
