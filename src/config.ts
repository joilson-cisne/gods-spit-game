/** Resolução lógica do jogo (retrato). O Phaser escala para caber na tela. */
export const GAME_W = 480;
export const GAME_H = 854;

/** Quantidade de lanes verticais. Mude aqui para ter mais lanes. */
export const LANES = 3;

/** Largura de cada lane. */
export const LANE_W = GAME_W / LANES;

/** Distância em pixels do ponto de partida da queda até o chão. */
export const WORLD_H = 26000;

/** Altura visível do chão abaixo de WORLD_H. */
export const GROUND_H = 120;

/** Altitude "real" mostrada no HUD quando a gota está no topo. */
export const START_ALTITUDE_M = 3000;

/** Onde a gota fica na tela enquanto a câmera a acompanha (fração da altura). */
export const DROP_SCREEN_Y = 0.25;

export const COLORS = {
  skyHigh: 0x1d3b8f,
  skyMid: 0x4a90e2,
  skyLow: 0xa8dcf7,
  drop: 0x5ec8ff,
  dropDark: 0x2b8fd6,
  ground: 0x5b8c3a,
  street: 0x4a4a52,
  ui: 0xffffff,
};
