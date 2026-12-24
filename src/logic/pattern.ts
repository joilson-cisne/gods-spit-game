import { blockedCount } from './difficulty';
import { switchDuration } from './lanes';
import { DROP } from './drop';

/** Tempo mínimo para perceber uma fileira e começar a trocar de lane. */
export const REACTION = 0.3;

/** Quantas trocas de lane cabem no intervalo entre duas fileiras (pior caso: gota cheia). */
export function switchesAllowed(interval: number, switchDur = switchDuration(DROP.maxSize)): number {
  return Math.max(0, Math.floor((interval - REACTION) / switchDur));
}

/** Dá para sair de uma lane livre da fileira anterior e chegar a uma livre desta? */
export function reachable(prevFree: number[], free: number[], interval: number, switchDur?: number): boolean {
  const k = switchesAllowed(interval, switchDur);
  return free.some((f) => prevFree.some((p) => Math.abs(f - p) <= k));
}

export interface RowPattern {
  blocked: number[];
  free: number[];
}

/**
 * Sorteia as lanes bloqueadas de uma fileira garantindo que sempre sobra uma
 * lane livre alcançável a partir da fileira anterior.
 */
export function makeRow(
  d: number,
  lanes: number,
  rnd: () => number,
  prevFree: number[],
  interval: number,
  switchDur?: number,
): RowPattern {
  const all = Array.from({ length: lanes }, (_, i) => i);
  for (let want = blockedCount(d, lanes, rnd()); want >= 1; want--) {
    for (let tries = 0; tries < 12; tries++) {
      const shuffled = [...all].sort(() => rnd() - 0.5);
      const blocked = shuffled.slice(0, want).sort((a, b) => a - b);
      const free = all.filter((l) => !blocked.includes(l));
      if (reachable(prevFree, free, interval, switchDur)) return { blocked, free };
    }
  }
  // último recurso: deixa livre uma lane que já estava livre
  const keep = prevFree[0] ?? 0;
  const blocked = all.filter((l) => l !== keep).slice(0, 1);
  return { blocked, free: all.filter((l) => !blocked.includes(l)) };
}
