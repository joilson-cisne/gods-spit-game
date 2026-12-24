import { describe, expect, it } from 'vitest';
import { type KV, LEGACY_KEYS, type RankEntry, Store, insertRanking, sanitizeName } from '../src/logic/storage';

function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const entry = (score: number, name = 'a'): RankEntry => ({ playerId: name, name, score, distance: score / 2, date: '2026-12-24' });

describe('ranking', () => {
  it('ordena por pontos e guarda só o top 10', () => {
    let list: RankEntry[] = [];
    for (let s = 1; s <= 12; s++) list = insertRanking(list, entry(s * 100)).list;
    expect(list).toHaveLength(10);
    expect(list[0].score).toBe(1200);
    expect(list[9].score).toBe(300);
  });

  it('informa a posição ou null quando não entra', () => {
    const base = Array.from({ length: 10 }, (_, i) => entry(1000 - i * 50));
    expect(insertRanking(base, entry(2000)).position).toBe(1);
    expect(insertRanking(base, entry(10)).position).toBeNull();
    expect(insertRanking(base, entry(0)).position).toBeNull();
  });

  it('empate fica atrás de quem fez antes', () => {
    const r = insertRanking([entry(500, 'antigo')], entry(500, 'novo'));
    expect(r.list.map((e) => e.name)).toEqual(['antigo', 'novo']);
  });
});

describe('jogadores e recordes', () => {
  it('cria, seleciona e não duplica nome', () => {
    const store = new Store(memKV(), () => 1000);
    const a = store.addPlayer('  Joilson  ')!;
    expect(a.name).toBe('Joilson');
    expect(store.currentPlayer()?.id).toBe(a.id);
    expect(store.addPlayer('joilson')?.id).toBe(a.id);
    expect(store.players()).toHaveLength(1);
    expect(store.addPlayer('   ')).toBeNull();
  });

  it('limpa e corta nomes longos', () => {
    expect(sanitizeName('  um   nome\tcomprido demais pra caber ')).toBe('um nome comprido');
  });

  it('guarda recorde de pontos e de distância e entra no ranking com a distância', () => {
    const store = new Store(memKV(), () => Date.UTC(2026, 11, 24));
    const p = store.addPlayer('Ana')!;
    expect(store.recordScore(1500, 800)).toEqual({ rankPosition: 1, personalBest: 1500, bestDistance: 800, isPersonalRecord: true });
    const r2 = store.recordScore(900, 1200);
    expect(r2.isPersonalRecord).toBe(false);
    expect(r2.personalBest).toBe(1500);
    expect(r2.bestDistance).toBe(1200);
    expect(store.bestFor(p.id)).toEqual({ score: 1500, distance: 1200 });
    expect(store.ranking().map((e) => [e.score, e.distance])).toEqual([
      [1500, 800],
      [900, 1200],
    ]);
  });

  it('apaga o ranking da versão anterior ao abrir', () => {
    const kv = memKV();
    kv.setItem(LEGACY_KEYS[0], JSON.stringify([{ playerId: 'x', name: 'Velho', score: 9999, date: '2026-12-24' }]));
    const store = new Store(kv);
    expect(kv.getItem(LEGACY_KEYS[0])).toBeNull();
    expect(store.ranking()).toEqual([]);
  });

  it('sobrevive a dados corrompidos', () => {
    const kv = memKV();
    kv.setItem('gods-spit:jogadores', '{quebrado');
    kv.setItem('gods-spit:ranking-v2', '"texto"');
    kv.setItem('gods-spit:recordes-v2', 'null');
    const store = new Store(kv);
    expect(store.players()).toEqual([]);
    expect(store.ranking()).toEqual([]);
    expect(store.bestFor('x')).toEqual({ score: 0, distance: 0 });
    expect(store.addPlayer('Caio')?.name).toBe('Caio');
  });

  it('som começa ligado e lembra a escolha', () => {
    const store = new Store(memKV());
    expect(store.settings().sound).toBe(true);
    store.setSound(false);
    expect(store.settings().sound).toBe(false);
  });
});
