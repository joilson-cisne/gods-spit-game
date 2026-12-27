/** Céu sem fim: o mesmo céu passa por dia, pôr do sol, noite e amanhecer, em ciclo. */
export interface DayPhase {
  name: string;
  /** Até onde vai, em metros dentro do ciclo. */
  until: number;
  color: number;
  /** 0 = dia claro, 1 = noite fechada. */
  night: number;
}

export const DAY_CYCLE_M = 3600;

export const PHASES: DayPhase[] = [
  { name: 'Dia', until: 1100, color: 0x4a9be8, night: 0 },
  { name: 'Pôr do sol', until: 1700, color: 0xf08a4b, night: 0.35 },
  { name: 'Noite', until: 2900, color: 0x0d1433, night: 1 },
  { name: 'Amanhecer', until: 3600, color: 0xf2b6a0, night: 0.25 },
];

export function cyclePos(meters: number): number {
  return ((meters % DAY_CYCLE_M) + DAY_CYCLE_M) % DAY_CYCLE_M;
}

export function phaseAt(meters: number): DayPhase {
  const p = cyclePos(meters);
  return PHASES.find((ph) => p < ph.until) ?? PHASES[PHASES.length - 1];
}

/** Mistura suave entre a fase atual e a próxima nos últimos 300 m de cada fase. */
export function blendAt(meters: number): { from: DayPhase; to: DayPhase; t: number } {
  const p = cyclePos(meters);
  const i = PHASES.findIndex((ph) => p < ph.until);
  const from = PHASES[i < 0 ? PHASES.length - 1 : i];
  const to = PHASES[(PHASES.indexOf(from) + 1) % PHASES.length];
  const t = Math.max(0, Math.min(1, (p - (from.until - 300)) / 300));
  return { from, to, t };
}

export function nightAt(meters: number): number {
  const { from, to, t } = blendAt(meters);
  return from.night + (to.night - from.night) * t;
}
