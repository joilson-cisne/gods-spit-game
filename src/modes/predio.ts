import { M_PER_PX } from '../config';
import { drawFacade } from './facade';
import type { ModeDef } from './types';

/** Onde fica o telhado do prédio infinito (coordenada do mundo, aparece no preâmbulo). */
export const ROOF_Y = 40;

export const predio: ModeDef = {
  id: 'predio',
  name: 'Prédio infinito',
  tagline: 'Um prédio sem fim. Janelas, ar-condicionado e pombos.',
  icon: 'icon-predio',
  regionAt: (m) => (m < 1000 ? '' : `${Math.floor(m / 1000)} km de prédio!`),
  skyColor: (m) => (m < ROOF_Y * M_PER_PX + 20 ? 0x4a9be8 : 0x384055),
  rowKind: (m, r) => {
    if (m < 160) return r < 0.6 ? 'janela' : 'ar';
    return r < 0.48 ? 'janela' : r < 0.76 ? 'ar' : 'passaro';
  },
  cloudChance: () => 0,
  windowsAt: (m) => m > ROOF_Y * M_PER_PX + 12,
  drawChunk(g, y0, y1, chunk) {
    if (y1 <= ROOF_Y - 80) return;
    drawFacade(g, y0, y1, chunk, ROOF_Y);
  },
};
