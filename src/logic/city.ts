import { GAME_W, WORLD_H } from '../config';
import { ZONES } from './difficulty';

export type Side = 'esq' | 'dir';

export interface Building {
  side: Side;
  /** Borda esquerda do prédio. */
  x: number;
  w: number;
  /** Y (mundo) do telhado. Abaixo disso o prédio é parede. */
  roofY: number;
  color: number;
}

export interface City {
  buildings: Building[];
  targetX: number;
}

const PALETTE = [0xd98e73, 0xc9b79c, 0x8fa3b8, 0xe0c27a, 0xa98bbd, 0x9cc4a4, 0xc47e7e];

/**
 * Prédios nas duas laterais em "escadinha": o mais alto fica na borda da tela e
 * os mais baixos vão avançando para o centro, afunilando a rua até o chão.
 */
export function generateCity(rnd: () => number = Math.random): City {
  const cityStart = WORLD_H * ZONES.cidade;
  const buildings: Building[] = [];
  const widths = [
    [40, 60],
    [32, 48],
    [28, 42],
  ];
  for (const side of ['esq', 'dir'] as Side[]) {
    let edge = side === 'esq' ? 0 : GAME_W;
    let roof = cityStart + 150 + rnd() * 400;
    for (let i = 0; i < widths.length; i++) {
      const [a, b] = widths[i];
      const w = Math.round(a + rnd() * (b - a));
      const x = side === 'esq' ? edge : edge - w;
      buildings.push({ side, x, w, roofY: Math.round(roof), color: PALETTE[Math.floor(rnd() * PALETTE.length)] });
      edge = side === 'esq' ? edge + w : edge - w;
      roof = Math.min(roof + 1300 + rnd() * 900, WORLD_H - 700);
    }
  }
  const { left, right } = corridorAt(buildings, WORLD_H);
  const mid = (left + right) / 2;
  const slack = Math.max(0, (right - left) / 2 - 70);
  const targetX = Math.round(mid + (rnd() * 2 - 1) * slack);
  return { buildings, targetX };
}

/** Limites livres da rua na altura y (considera só prédios cujo telhado já ficou acima). */
export function corridorAt(buildings: Building[], y: number): { left: number; right: number } {
  let left = 0;
  let right = GAME_W;
  for (const b of buildings) {
    if (b.roofY > y) continue;
    if (b.side === 'esq') left = Math.max(left, b.x + b.w);
    else right = Math.min(right, b.x);
  }
  return { left, right };
}

/** Prédio cujo telhado a gota cruzou entre prevY e y estando em cima dele. */
export function roofCrossed(buildings: Building[], x: number, prevY: number, y: number): Building | undefined {
  return buildings.find((b) => b.roofY > prevY && b.roofY <= y && x >= b.x && x <= b.x + b.w);
}
