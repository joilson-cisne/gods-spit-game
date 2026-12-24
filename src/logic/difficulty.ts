import { CYCLE_H, M_PER_PX } from '../config';

export type Zone = 'alto' | 'meio' | 'cidade';
export type Kind = 'aviao' | 'passaro' | 'pessoa';

/** Onde começa cada faixa dentro de um ciclo (fração do ciclo). */
export const BANDS = { meio: 0.35, cidade: 0.68 };

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/** Número do ciclo (0, 1, 2...) em que y está. */
export function cycleOf(y: number): number {
  return Math.floor(Math.max(0, y) / CYCLE_H);
}

/** Posição dentro do ciclo, de 0 a 1. */
export function bandPos(y: number): number {
  return (((y % CYCLE_H) + CYCLE_H) % CYCLE_H) / CYCLE_H;
}

export function zoneAt(y: number): Zone {
  const p = bandPos(y);
  if (p >= BANDS.cidade) return 'cidade';
  if (p >= BANDS.meio) return 'meio';
  return 'alto';
}

export function distanceMeters(y: number): number {
  return Math.max(0, Math.round(y * M_PER_PX));
}

/** A velocidade sobe sem parar e sem teto: base + k · t^exp (px/s, t em segundos de queda). */
export const SPEED = { base: 210, k: 9, exp: 0.85 };

export function speedAt(t: number): number {
  return SPEED.base + SPEED.k * Math.pow(Math.max(0, t), SPEED.exp);
}

/** Dificuldade de 0 a 1 ao longo dos primeiros minutos. */
export function difficultyAt(t: number): number {
  return clamp01(t / 180);
}

/** Segundos entre uma fileira de obstáculos e a próxima. */
export function rowInterval(d: number): number {
  return lerp(1.25, 0.62, d);
}

/** Quantas lanes uma fileira de janelas bloqueia: nunca todas. */
export function blockedCount(d: number, lanes: number, rnd: number): number {
  const f = lerp(0.3, 0.62, d);
  return Math.max(1, Math.min(lanes - 1, Math.round(lanes * f + (rnd - 0.5))));
}

/** Chance de aparecer uma nuvem (vida) entre duas fileiras. */
export function cloudChance(zone: Zone, d: number): number {
  const base = zone === 'alto' ? 0.65 : zone === 'meio' ? 0.55 : 0.35;
  return base * lerp(1, 0.8, d);
}

/** Chance de gotas douradas (pontos) entre duas fileiras, quando não há nuvem. */
export const GOLD_CHANCE = 0.6;

/** Tipo da fileira em cada faixa (rnd em [0,1)). */
export function rowKind(zone: Zone, rnd: number): Kind {
  if (zone === 'alto') return rnd < 0.5 ? 'aviao' : 'passaro';
  if (zone === 'meio') return rnd < 0.85 ? 'passaro' : 'aviao';
  return rnd < 0.75 ? 'pessoa' : 'passaro';
}

/** Velocidade horizontal de quem atravessa as lanes, em px/s. */
export function crossSpeed(kind: 'aviao' | 'passaro', d: number): number {
  return kind === 'aviao' ? lerp(170, 260, d) : lerp(110, 190, d);
}
