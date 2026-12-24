/** Pontos: distância × multiplicador + gotas douradas × multiplicador. */
export const SCORE = {
  perMeter: 1,
  gold: 25,
  /** O multiplicador sobe 1 a cada tantos segundos sem bater. */
  multEverySec: 8,
  multMax: 8,
};

export function multiplierFor(secondsSinceHit: number): number {
  return Math.min(SCORE.multMax, 1 + Math.floor(Math.max(0, secondsSinceHit) / SCORE.multEverySec));
}

export class ScoreKeeper {
  score = 0;
  golds = 0;
  sinceHit = 0;
  private lastMeters = 0;

  get mult(): number {
    return multiplierFor(this.sinceHit);
  }

  /** Avança o tempo e soma a distância nova. */
  tick(dt: number, meters: number): void {
    this.sinceHit += dt;
    const dm = Math.max(0, meters - this.lastMeters);
    this.lastMeters = meters;
    this.score += dm * SCORE.perMeter * this.mult;
  }

  collectGold(): number {
    const pts = SCORE.gold * this.mult;
    this.score += pts;
    this.golds++;
    return pts;
  }

  hit(): void {
    this.sinceHit = 0;
  }

  get total(): number {
    return Math.round(this.score);
  }
}
