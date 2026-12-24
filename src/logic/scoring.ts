/** Pontuação ao chegar ao chão: tamanho final × acerto da lane do alvo. */
export type Ring = 'centro' | 'vizinha' | 'fora';

export interface ScoreResult {
  score: number;
  sizePoints: number;
  multiplier: number;
  ring: Ring;
  /** Quantas lanes de distância do alvo. */
  laneDistance: number;
}

export const MULTIPLIER: Record<Ring, number> = { centro: 3, vizinha: 1.5, fora: 1 };

export function ringFor(laneDistance: number): Ring {
  const d = Math.abs(laneDistance);
  if (d === 0) return 'centro';
  if (d === 1) return 'vizinha';
  return 'fora';
}

export const RING_LABEL: Record<Ring, string> = {
  centro: 'Na mosca!',
  vizinha: 'Na lane do lado',
  fora: 'Fora do alvo',
};

export function computeScore(size: number, laneDistance: number): ScoreResult {
  const ring = ringFor(laneDistance);
  const sizePoints = Math.round(Math.max(0, size) * 1000);
  const multiplier = MULTIPLIER[ring];
  return { score: Math.round(sizePoints * multiplier), sizePoints, multiplier, ring, laneDistance: Math.abs(laneDistance) };
}
