import type Phaser from 'phaser';
import { castKey, castUrl, spriteKey, SPRITE_SLOTS, THEMES, THEME_IDS, theme } from '../theme';
import { makeArtTextures } from './art';
import { makeTextures } from './textures';

/** Carrega as imagens dos dois temas (personagens e obstáculos que já existirem). */
export function preloadThemeImages(scene: Phaser.Scene): void {
  const hook = (globalThis as unknown as { __gsPreload?: (s: Phaser.Scene) => void }).__gsPreload;
  if (hook) return hook(scene);
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  for (const id of THEME_IDS) {
    const t = THEMES[id];
    for (const p of t.poses) scene.load.image(castKey(id, p), base + castUrl(id, p));
    for (const name of t.sprites) scene.load.image(spriteKey(id, name), `${base}themes/${id}/${name}.webp`);
  }
}

/**
 * Gera de novo todas as texturas no estilo do tema atual e troca as que o tema
 * tem em imagem. A imagem entra no mesmo tamanho da textura desenhada, para a
 * colisão continuar igual.
 */
let generated: string[] = [];

export function buildThemeTextures(scene: Phaser.Scene): void {
  // na troca de tema, apaga as texturas feitas no código para desenhar de novo do zero
  for (const k of generated) if (scene.textures.exists(k)) scene.textures.remove(k);
  const before = new Set(scene.textures.getTextureKeys());
  makeTextures(scene);
  makeArtTextures(scene);
  generated = scene.textures.getTextureKeys().filter((k) => !before.has(k) || generated.includes(k));
  const t = theme();
  for (const slot of t.sprites) {
    const sk = spriteKey(t.id, slot);
    if (!scene.textures.exists(sk)) continue;
    for (const name of SPRITE_SLOTS[slot]?.keys ?? []) replaceTexture(scene, name, sk);
  }
}

function replaceTexture(scene: Phaser.Scene, name: string, sk: string): void {
  {
    if (!scene.textures.exists(name)) return;
    const f = scene.textures.getFrame(name);
    const w = f.width;
    const h = f.height;
    const src = scene.textures.get(sk).getSourceImage() as CanvasImageSource & { width: number; height: number };
    scene.textures.remove(name);
    const ct = scene.textures.createCanvas(name, w, h);
    if (!ct) return;
    const k = Math.min(w / src.width, h / src.height);
    const dw = src.width * k;
    const dh = src.height * k;
    ct.context.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ct.refresh();
  }
}
