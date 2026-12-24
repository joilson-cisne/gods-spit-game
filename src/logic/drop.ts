/** Regras do tamanho da gota (o tamanho é a vida). Tudo puro, sem Phaser. */
export const DROP = {
  startSize: 1,
  maxSize: 2.5,
  /** Quanto a gota cresce por segundo dentro de uma nuvem. */
  cloudGainPerSec: 1.2,
  /** Quanto encolhe ao bater num obstáculo. */
  hitDamage: 0.35,
  /** Evaporação contínua, para as nuvens importarem. */
  evaporationPerSec: 0.025,
  minRadius: 7,
  radiusPerSize: 11,
  /** Segundos sem levar dano depois de uma batida. */
  invulnerableSec: 0.9,
};

export function clampSize(size: number): number {
  return Math.max(0, Math.min(DROP.maxSize, size));
}

export function radiusFor(size: number): number {
  return DROP.minRadius + DROP.radiusPerSize * clampSize(size);
}

/** Gota maior é mais pesada e anda um pouco mais devagar para os lados. */
export function lateralSpeed(size: number): number {
  return 320 - 40 * clampSize(size);
}

export function applyHit(size: number, damage = DROP.hitDamage): number {
  return clampSize(size - damage);
}

export function evaporate(size: number, dt: number): number {
  return clampSize(size - DROP.evaporationPerSec * dt);
}

/** A gota absorve água da nuvem. Devolve o novo tamanho e a água que sobrou na nuvem. */
export function absorb(size: number, cloudWater: number, dt: number): { size: number; water: number } {
  const room = DROP.maxSize - clampSize(size);
  const amount = Math.max(0, Math.min(DROP.cloudGainPerSec * dt, cloudWater, room));
  return { size: clampSize(size + amount), water: cloudWater - amount };
}

export function isDry(size: number): boolean {
  return size <= 0.001;
}
