/** Descida pelos mundos: cada mundo começa numa distância; o último não acaba. */
export type WorldId = 'ceu' | 'cidade' | 'terra' | 'caverna' | 'magma';

export interface World {
  id: WorldId;
  name: string;
  /** Metro em que o mundo começa. */
  from: number;
  /** Cores do fundo (topo e fim do mundo). */
  colors: [number, number];
}

export const WORLDS: World[] = [
  { id: 'ceu', name: 'Céu', from: 0, colors: [0x2a5bc4, 0x9fd3f5] },
  { id: 'cidade', name: 'Cidade', from: 1200, colors: [0xa8dcf7, 0xc9d9e6] },
  { id: 'terra', name: 'Debaixo da terra', from: 2600, colors: [0x7a5230, 0x4f331d] },
  { id: 'caverna', name: 'Caverna', from: 4000, colors: [0x2e2a3d, 0x1b1826] },
  { id: 'magma', name: 'Magma', from: 5500, colors: [0x4a1410, 0x2a0805] },
];

export function worldIndexAt(meters: number): number {
  let i = 0;
  for (let k = 0; k < WORLDS.length; k++) if (meters >= WORLDS[k].from) i = k;
  return i;
}

export function worldAt(meters: number): World {
  return WORLDS[worldIndexAt(meters)];
}

/** Progresso (0 a 1) dentro do mundo atual; o último mundo fica em 0. */
export function progressInWorld(meters: number): number {
  const i = worldIndexAt(meters);
  const next = WORLDS[i + 1];
  if (!next) return 0;
  return Math.max(0, Math.min(1, (meters - WORLDS[i].from) / (next.from - WORLDS[i].from)));
}
