import type Phaser from 'phaser';
import type { ModeKey } from '../logic/storage';

export type StaticKind = 'janela' | 'ar' | 'pedra' | 'estalactite' | 'lava' | 'balao';
export type CrossKind = 'aviao' | 'passaro' | 'morcego';
export type RowKind = StaticKind | CrossKind;

/** Algo do modo que vive na tela (sol, lua, estrelas) e muda com a distância. */
export interface Decor {
  update(meters: number): void;
}

/** Tudo o que muda de um modo para outro. O resto do jogo é igual. */
export interface ModeDef {
  id: ModeKey;
  name: string;
  tagline: string;
  icon: string;
  /** Nome da região na distância (para avisar quando muda). */
  regionAt(meters: number): string;
  /** Cor do fundo. */
  skyColor(meters: number): number;
  /** Tipo da próxima fileira de obstáculos (rnd em [0,1)). */
  rowKind(meters: number, rnd: number): RowKind;
  /** Chance de uma nuvem (que só tapa a visão) entre duas fileiras. */
  cloudChance(meters: number): number;
  /** Há fachada com janelas nessa distância? */
  windowsAt(meters: number): boolean;
  /** Desenha o cenário do pedaço [y0, y1) em coordenadas do mundo. */
  drawChunk(g: Phaser.GameObjects.Graphics, y0: number, y1: number, chunk: number): void;
  /** Enfeites de tela (opcional). */
  createDecor?(scene: Phaser.Scene): Decor;
}
