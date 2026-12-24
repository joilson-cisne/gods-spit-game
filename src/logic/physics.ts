/** Física da queda: gravidade até uma velocidade máxima, nuvem freia, batida dá um tranco. */
export const PHYS = {
  /** Velocidade logo depois da cusparada, em px/s. */
  startSpeed: 170,
  /** Aceleração da gravidade, em px/s². */
  gravity: 14,
  /** Velocidade máxima (terminal), em px/s. */
  terminal: 540,
  /** Quanto a nuvem freia, em px/s², enquanto a gota está dentro dela. */
  cloudDrag: 180,
  /** A nuvem não freia abaixo disso. */
  minSpeed: 220,
  /** A batida multiplica a velocidade por isto (tranco). */
  hitKnock: 0.9,
};

export function stepFall(vy: number, dt: number, inCloud = false): number {
  let v = vy + PHYS.gravity * dt;
  if (inCloud) v = Math.max(PHYS.minSpeed, v - PHYS.cloudDrag * dt);
  return Math.min(PHYS.terminal, v);
}

export function knock(vy: number): number {
  return Math.max(PHYS.minSpeed, vy * PHYS.hitKnock);
}
