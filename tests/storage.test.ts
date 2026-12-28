import { describe, expect, it } from 'vitest';
import { type KV, LEGACY_KEYS, type RankEntry, Store, insertRanking, sanitizeName } from '../src/logic/storage';

function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const entry = (distance: number, name = 'a'): RankEntry => ({ playerId: name, name, distance, date: '2026-12-27' });

describe('ranking por distância', () => {
  it('ordena do mais longe e guarda só o top 10', () => {
    let list: RankEntry[] = [];
    for (let s = 1; s <= 12; s++) list = insertRanking(list, entry(s * 100)).list;
    expect(list).toHaveLength(10);
    expect(list[0].distance).toBe(1200);
    expect(list[9].distance).toBe(300);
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

describe('jogadores, modos e recordes', () => {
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

  it('cada modo tem seu ranking e seu recorde', () => {
    const store = new Store(memKV(), () => Date.UTC(2026, 11, 27));
    const p = store.addPlayer('Ana')!;
    expect(store.recordRun('predio', 800)).toEqual({ rankPosition: 1, best: 800, isPersonalRecord: true });
    expect(store.recordRun('predio', 500)).toEqual({ rankPosition: 2, best: 800, isPersonalRecord: false });
    expect(store.recordRun('ceu', 300).isPersonalRecord).toBe(true);
    expect(store.bestFor(p.id, 'predio')).toBe(800);
    expect(store.bestFor(p.id, 'ceu')).toBe(300);
    expect(store.bestFor(p.id, 'mundos')).toBe(0);
    expect(store.ranking('predio').map((e) => e.distance)).toEqual([800, 500]);
    expect(store.ranking('mundos')).toEqual([]);
    expect(store.ranking('ceu')[0]).toMatchObject({ name: 'Ana', distance: 300, date: '2026-12-27' });
  });

  it('apaga os rankings das versões anteriores ao abrir', () => {
    const kv = memKV();
    for (const k of LEGACY_KEYS) kv.setItem(k, '[]');
    new Store(kv);
    for (const k of LEGACY_KEYS) expect(kv.getItem(k)).toBeNull();
  });

  it('sobrevive a dados corrompidos', () => {
    const kv = memKV();
    kv.setItem('gods-spit:jogadores', '{quebrado');
    kv.setItem('gods-spit:ranking-v3-predio', '"texto"');
    kv.setItem('gods-spit:recordes-v3', 'null');
    const store = new Store(kv);
    expect(store.players()).toEqual([]);
    expect(store.ranking('predio')).toEqual([]);
    expect(store.bestFor('x', 'predio')).toBe(0);
    expect(store.addPlayer('Caio')?.name).toBe('Caio');
  });

  it('lembra o som, o último modo e o tema', () => {
    const store = new Store(memKV());
    expect(store.settings()).toEqual({ sound: true, lastMode: 'predio', theme: 'desenho' });
    store.setSound(false);
    store.setLastMode('ceu');
    store.setTheme('anime');
    expect(store.settings()).toEqual({ sound: false, lastMode: 'ceu', theme: 'anime' });
  });
});
