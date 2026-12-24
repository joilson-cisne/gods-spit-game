/**
 * Jogadores locais, ranking e configurações, guardados no localStorage.
 * Sem senha e sem servidor: se o navegador limpar os dados, tudo some.
 */
export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface Player {
  id: string;
  name: string;
  /** Campo da versão anterior; os recordes agora ficam em bestFor(). */
  best: number;
  createdAt: number;
}

export interface RankEntry {
  playerId: string;
  name: string;
  score: number;
  /** Distância percorrida, em metros. */
  distance: number;
  /** Data ISO (aaaa-mm-dd). */
  date: string;
}

export interface Settings {
  sound: boolean;
}

export interface ScoreRecord {
  /** Posição no ranking (1 a 10) ou null se não entrou. */
  rankPosition: number | null;
  personalBest: number;
  bestDistance: number;
  isPersonalRecord: boolean;
}

export interface PersonalBest {
  score: number;
  distance: number;
}

export const RANKING_SIZE = 10;
export const NAME_MAX = 16;

const KEYS = {
  players: 'gods-spit:jogadores',
  current: 'gods-spit:jogador-atual',
  /** v2: a pontuação mudou (runner infinito), então o ranking antigo foi descartado. */
  ranking: 'gods-spit:ranking-v2',
  bests: 'gods-spit:recordes-v2',
  settings: 'gods-spit:config',
};

/** Chaves da versão anterior, apagadas ao abrir o jogo. */
export const LEGACY_KEYS = ['gods-spit:ranking'];

export function sanitizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

/** Insere mantendo do maior para o menor; empate fica atrás de quem fez antes. */
export function insertRanking(
  list: RankEntry[],
  entry: RankEntry,
  max = RANKING_SIZE,
): { list: RankEntry[]; position: number | null } {
  if (entry.score <= 0) return { list: list.slice(0, max), position: null };
  const next = [...list];
  let i = next.findIndex((e) => e.score < entry.score);
  if (i === -1) i = next.length;
  next.splice(i, 0, entry);
  const trimmed = next.slice(0, max);
  return { list: trimmed, position: i < max ? i + 1 : null };
}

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
    const player: Player = { id: `${t.toString(36)}-${list.length}`, name, best: 0, createdAt: t };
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

  ranking(): RankEntry[] {
    const list = this.read<RankEntry[]>(KEYS.ranking, []);
    return Array.isArray(list)
      ? list
          .filter((e) => e && typeof e.score === 'number')
          .map((e) => ({ ...e, distance: Number(e.distance) || 0 }))
          .slice(0, RANKING_SIZE)
      : [];
  }

  bestFor(playerId: string): PersonalBest {
    const all = this.read<Record<string, PersonalBest>>(KEYS.bests, {});
    const b = all && typeof all === 'object' ? all[playerId] : undefined;
    return { score: Number(b?.score) || 0, distance: Number(b?.distance) || 0 };
  }

  /** Registra o resultado da partida do jogador atual. */
  recordScore(score: number, distance: number): ScoreRecord {
    const player = this.currentPlayer();
    const id = player?.id ?? 'convidado';
    const prev = this.bestFor(id);
    const isPersonalRecord = score > prev.score && score > 0;
    const best: PersonalBest = { score: Math.max(prev.score, score), distance: Math.max(prev.distance, distance) };
    if (best.score !== prev.score || best.distance !== prev.distance) {
      const all = this.read<Record<string, PersonalBest>>(KEYS.bests, {});
      this.write(KEYS.bests, { ...(all && typeof all === 'object' ? all : {}), [id]: best });
    }
    const entry: RankEntry = {
      playerId: id,
      name: player?.name ?? 'Convidado',
      score,
      distance,
      date: new Date(this.now()).toISOString().slice(0, 10),
    };
    const { list, position } = insertRanking(this.ranking(), entry);
    if (position !== null) this.write(KEYS.ranking, list);
    return { rankPosition: position, personalBest: best.score, bestDistance: best.distance, isPersonalRecord };
  }

  settings(): Settings {
    const s = this.read<Partial<Settings>>(KEYS.settings, {});
    return { sound: s.sound !== false };
  }

  setSound(on: boolean): void {
    this.write(KEYS.settings, { ...this.settings(), sound: on });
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
    return { getItem: (key) => mem.get(key) ?? null, setItem: (key, v) => void mem.set(key, v) };
  }
}
