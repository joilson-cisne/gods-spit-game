import type { ModeKey } from '../logic/storage';
import { ceu } from './ceu';
import { mundos } from './mundos';
import { predio } from './predio';
import type { ModeDef } from './types';

export const MODES: Record<ModeKey, ModeDef> = { predio, mundos, ceu };
export const MODE_LIST: ModeDef[] = [predio, mundos, ceu];
export type { ModeDef } from './types';
