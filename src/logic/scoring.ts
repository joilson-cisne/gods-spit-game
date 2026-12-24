/** Pontuação ao chegar ao chão: tamanho final × precisão no alvo. */
export const TARGET_RADIUS = 96;

export type Ring = 'centro' | 'meio' | 'borda' | 'fora';

export interface ScoreResult {
  score: number;
  sizePoints: number;
  multiplier: number;
  ring: Ring;
  distance: number;
}

/** 1 no centro exato, 0 na borda do alvo ou fora. */
export function precision(distance: number, radius = TARGET_RADIUS): number {
  return Math.max(0, 1 - Math.abs(distance) / radius);
}

export function ringFor(distance: number, radius = TARGET_RADIUS): Ring {
  const d = Math.abs(distance);
  if (d <= radius * 0.2) return 'centro';
  if (d <= radius * 0.55) return 'meio';
  if (d <= radius) return 'borda';
  return 'fora';
}

export const RING_LABEL: Record<Ring, string> = {
  centro: 'Na mosca!',
  meio: 'Quase no centro',
  borda: 'Na borda do alvo',
  fora: 'Fora do alvo',
};

export function computeScore(size: number, distance: number): ScoreResult {
  const sizePoints = Math.round(Math.max(0, size) * 1000);
  const multiplier = Math.round((1 + 2 * precision(distance)) * 100) / 100;
  return {
    score: Math.round(sizePoints * multiplier),
    sizePoints,
    multiplier,
    ring: ringFor(distance),
    distance: Math.abs(distance),
  };
}
