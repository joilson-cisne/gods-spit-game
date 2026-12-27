import { describe, expect, it } from 'vitest';
import { PHASES, blendAt, nightAt, phaseAt } from '../src/logic/daycycle';
import { WORLDS, progressInWorld, worldAt } from '../src/logic/worlds';

describe('descida pelos mundos', () => {
  it('os mundos vêm em ordem e o último não acaba', () => {
    expect(worldAt(0).id).toBe('ceu');
    expect(worldAt(1500).id).toBe('cidade');
    expect(worldAt(3000).id).toBe('terra');
    expect(worldAt(4500).id).toBe('caverna');
    expect(worldAt(99999).id).toBe('magma');
    for (let i = 1; i < WORLDS.length; i++) expect(WORLDS[i].from).toBeGreaterThan(WORLDS[i - 1].from);
    expect(progressInWorld(600)).toBeCloseTo(0.5);
    expect(progressInWorld(99999)).toBe(0);
  });
});

describe('céu sem fim', () => {
  it('passa por dia, pôr do sol, noite e amanhecer, e repete', () => {
    expect(phaseAt(0).name).toBe('Dia');
    expect(phaseAt(1300).name).toBe('Pôr do sol');
    expect(phaseAt(2000).name).toBe('Noite');
    expect(phaseAt(3200).name).toBe('Amanhecer');
    expect(phaseAt(3600).name).toBe('Dia');
    expect(PHASES.length).toBe(4);
  });

  it('a noite chega aos poucos', () => {
    expect(nightAt(100)).toBe(0);
    expect(nightAt(2200)).toBe(1);
    const mid = nightAt(1700 - 150);
    expect(mid).toBeGreaterThan(0.35);
    expect(mid).toBeLessThan(1);
    expect(blendAt(500).t).toBe(0);
  });
});
