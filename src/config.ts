/** Resolução lógica do jogo (retrato). O Phaser escala para caber na tela. */
export const GAME_W = 480;
export const GAME_H = 854;

/** Quantidade de lanes verticais. Mude aqui para ter mais lanes. */
export const LANES = 3;

/** Largura de cada lane. */
export const LANE_W = GAME_W / LANES;

/** Altura de um ciclo de faixas (céu alto, pássaros, cidade). Depois recomeça. */
export const CYCLE_H = 9000;

/** Metros mostrados por pixel de queda. */
export const M_PER_PX = 0.1;

export const COLORS = {
  skyHigh: 0x1d3b8f,
  skyMid: 0x4a90e2,
  skyLow: 0xa8dcf7,
  drop: 0x5ec8ff,
  dropDark: 0x2b8fd6,
  gold: 0xffc83b,
  ui: 0xffffff,
};
