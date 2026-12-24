import { GAME_W, LANES } from '../config';
import { clampSize } from './drop';

/** Centro (x) da lane i. */
export function laneX(i: number, lanes = LANES): number {
  return ((i + 0.5) * GAME_W) / lanes;
}

/** Lane mais próxima de um x. */
export function laneAt(x: number, lanes = LANES): number {
  return clampLane(Math.floor((x / GAME_W) * lanes), lanes);
}

export function clampLane(i: number, lanes = LANES): number {
  return Math.max(0, Math.min(lanes - 1, i));
}

/**
 * Segundos para trocar de lane. Gota maior é mais pesada e troca um pouco mais
 * devagar; em velocidade alta a troca fica mais curta para continuar dando tempo.
 */
export function switchDuration(size: number, speed = 0): number {
  const fast = Math.max(0.55, Math.min(1, 420 / Math.max(1, speed)));
  return (0.09 + 0.03 * clampSize(size)) * fast;
}

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/**
 * Move a gota entre lanes: cada toque é uma lane. Um toque feito durante a
 * troca fica guardado e acontece logo em seguida (no máximo um guardado).
 */
export class LaneMover {
  lane: number;
  private fromX: number;
  private toX: number;
  private t = 0;
  private dur = 0;
  private queued: number | null = null;
  x: number;

  constructor(
    lane: number,
    private lanes = LANES,
  ) {
    this.lane = clampLane(lane, lanes);
    this.x = laneX(this.lane, lanes);
    this.fromX = this.x;
    this.toX = this.x;
  }

  get moving(): boolean {
    return this.dur > 0 && this.t < this.dur;
  }

  private speed = 0;

  press(dir: -1 | 1, size: number, speed = this.speed): void {
    this.speed = speed;
    if (this.moving) {
      this.queued = dir;
      return;
    }
    this.start(dir, size);
  }

  private start(dir: number, size: number): void {
    const target = clampLane(this.lane + dir, this.lanes);
    if (target === this.lane) return;
    this.lane = target;
    this.fromX = this.x;
    this.toX = laneX(target, this.lanes);
    this.t = 0;
    this.dur = switchDuration(size, this.speed);
  }

  update(dt: number, size: number, speed = this.speed): number {
    this.speed = speed;
    if (this.moving) {
      this.t = Math.min(this.dur, this.t + dt);
      this.x = this.fromX + (this.toX - this.fromX) * easeOut(this.t / this.dur);
      if (this.t >= this.dur && this.queued !== null) {
        const q = this.queued;
        this.queued = null;
        this.start(q, size);
      }
    } else if (this.queued !== null) {
      const q = this.queued;
      this.queued = null;
      this.start(q, size);
    }
    return this.x;
  }
}
