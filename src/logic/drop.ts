/** Regras do tamanho da gota (o tamanho é a vida). Tudo puro, sem Phaser. */
export const DROP = {
  startSize: 1.3,
  maxSize: 2.5,
  /** Quanto a gota cresce por segundo dentro de uma nuvem. */
  cloudGainPerSec: 1.2,
  /** Quanto encolhe ao bater num obstáculo. */
  hitDamage: 0.45,
  /** Evaporação contínua, para as nuvens importarem. */
  evaporationPerSec: 0.02,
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

export function applyHit(size: number, damage = DROP.hitDamage): number {
  return clampSize(size - damage);
}

/** Evapora; quanto mais rápido a gota cai, mais evapora (fator = velocidade relativa). */
export function evaporate(size: number, dt: number, speedFactor = 1): number {
  return clampSize(size - DROP.evaporationPerSec * Math.max(0.5, speedFactor) * dt);
}

/** Velocidade (px/s) em que a evaporação é a de referência. */
export const EVAP_REF_SPEED = 400;

/** A gota absorve água da nuvem. Devolve o novo tamanho e a água que sobrou na nuvem. */
export function absorb(size: number, cloudWater: number, dt: number): { size: number; water: number } {
  const room = DROP.maxSize - clampSize(size);
  const amount = Math.max(0, Math.min(DROP.cloudGainPerSec * dt, cloudWater, room));
  return { size: clampSize(size + amount), water: cloudWater - amount };
}

export function isDry(size: number): boolean {
  return size <= 0.001;
}
