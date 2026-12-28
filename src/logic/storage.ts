/**
 * Jogadores locais, ranking e configurações, guardados no localStorage.
 * Sem senha e sem servidor: se o navegador limpar os dados, tudo some.
 */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type ModeKey = 'predio' | 'mundos' | 'ceu';
export const MODE_KEYS: ModeKey[] = ['predio', 'mundos', 'ceu'];

export interface Player {
  id: string;
  name: string;
  createdAt: number;
}

export interface RankEntry {
  playerId: string;
  name: string;
  /** Distância percorrida, em metros. */
  distance: number;
  /** Data ISO (aaaa-mm-dd). */
  date: string;
}

export interface Settings {
  sound: boolean;
  lastMode: ModeKey;
  /** Tema visual escolhido no menu. */
  theme: 'desenho' | 'anime';
}

export interface RunRecord {
  /** Posição no ranking do modo (1 a 10) ou null se não entrou. */
  rankPosition: number | null;
  best: number;
  isPersonalRecord: boolean;
}

export const RANKING_SIZE = 10;
export const NAME_MAX = 16;

const KEYS = {
  players: 'gods-spit:jogadores',
  current: 'gods-spit:jogador-atual',
  /** v3: um ranking por modo, por distância. */
  ranking: (mode: ModeKey) => `gods-spit:ranking-v3-${mode}`,
  bests: 'gods-spit:recordes-v3',
  settings: 'gods-spit:config',
};

/** Chaves de versões anteriores (pontuação diferente), apagadas ao abrir o jogo. */
export const LEGACY_KEYS = ['gods-spit:ranking', 'gods-spit:ranking-v2', 'gods-spit:recordes-v2'];

export function sanitizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

/** Insere mantendo do mais longe para o mais perto; empate fica atrás de quem fez antes. */
export function insertRanking(
  list: RankEntry[],
  entry: RankEntry,
  max = RANKING_SIZE,
): { list: RankEntry[]; position: number | null } {
  if (entry.distance <= 0) return { list: list.slice(0, max), position: null };
  const next = [...list];
  let i = next.findIndex((e) => e.distance < entry.distance);
  if (i === -1) i = next.length;
  next.splice(i, 0, entry);
  return { list: next.slice(0, max), position: i < max ? i + 1 : null };
}

const isMode = (m: unknown): m is ModeKey => MODE_KEYS.includes(m as ModeKey);

export class Store {
  constructor(
    private kv: KV,
    private now: () => number = () => Date.now(),
  ) {
    for (const k of LEGACY_KEYS) {
      try {
        this.kv.removeItem?.(k);
      } catch {
        /* sem problema */
      }
    }
  }

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = this.kv.getItem(key);
      if (raw == null) return fallback;
      const v = JSON.parse(raw) as T;
      return v ?? fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.kv.setItem(key, JSON.stringify(value));
    } catch {
      // sem espaço ou bloqueado: o jogo segue sem salvar
    }
  }

  players(): Player[] {
    const list = this.read<Player[]>(KEYS.players, []);
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === 'string') : [];
  }

  /** Cria o jogador (ou devolve o que já tem esse nome) e já o seleciona. */
  addPlayer(rawName: string): Player | null {
    const name = sanitizeName(rawName);
    if (!name) return null;
    const list = this.players();
    const existing = list.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      this.selectPlayer(existing.id);
      return existing;
    }
    const t = this.now();
    const player: Player = { id: `${t.toString(36)}-${list.length}`, name, createdAt: t };
    this.write(KEYS.players, [...list, player]);
    this.selectPlayer(player.id);
    return player;
  }

  selectPlayer(id: string): void {
    this.write(KEYS.current, id);
  }

  currentPlayer(): Player | null {
    const id = this.read<string | null>(KEYS.current, null);
    return this.players().find((p) => p.id === id) ?? null;
  }

  ranking(mode: ModeKey): RankEntry[] {
    const list = this.read<RankEntry[]>(KEYS.ranking(mode), []);
    return Array.isArray(list) ? list.filter((e) => e && typeof e.distance === 'number').slice(0, RANKING_SIZE) : [];
  }

  /** Melhor distância de um jogador num modo. */
  bestFor(playerId: string, mode: ModeKey): number {
    const all = this.read<Record<string, Partial<Record<ModeKey, number>>>>(KEYS.bests, {});
    const v = all && typeof all === 'object' ? all[playerId]?.[mode] : 0;
    return Number(v) || 0;
  }

  /** Registra a distância da partida do jogador atual no modo. */
  recordRun(mode: ModeKey, distance: number): RunRecord {
    const player = this.currentPlayer();
    const id = player?.id ?? 'convidado';
    const prev = this.bestFor(id, mode);
    const isPersonalRecord = distance > prev && distance > 0;
    if (isPersonalRecord) {
      const all = this.read<Record<string, Partial<Record<ModeKey, number>>>>(KEYS.bests, {});
      const safe = all && typeof all === 'object' ? all : {};
      this.write(KEYS.bests, { ...safe, [id]: { ...(safe[id] ?? {}), [mode]: distance } });
    }
    const entry: RankEntry = {
      playerId: id,
      name: player?.name ?? 'Convidado',
      distance,
      date: new Date(this.now()).toISOString().slice(0, 10),
    };
    const { list, position } = insertRanking(this.ranking(mode), entry);
    if (position !== null) this.write(KEYS.ranking(mode), list);
    return { rankPosition: position, best: Math.max(prev, distance), isPersonalRecord };
  }

  settings(): Settings {
    const s = this.read<Partial<Settings>>(KEYS.settings, {});
    return { sound: s.sound !== false, lastMode: isMode(s.lastMode) ? s.lastMode : 'predio', theme: s.theme === 'anime' ? 'anime' : 'desenho' };
  }

  setSound(on: boolean): void {
    this.write(KEYS.settings, { ...this.settings(), sound: on });
  }

  setTheme(theme: Settings['theme']): void {
    this.write(KEYS.settings, { ...this.settings(), theme });
  }

  setLastMode(mode: ModeKey): void {
    this.write(KEYS.settings, { ...this.settings(), lastMode: mode });
  }
}

/** localStorage quando dá; memória quando o navegador bloqueia (ex.: aba anônima). */
export function browserKV(): KV {
  try {
    const k = '__gods_spit_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (key) => mem.get(key) ?? null, setItem: (key, v) => void mem.set(key, v), removeItem: (key) => void mem.delete(key) };
  }
}
