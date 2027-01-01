import type Phaser from 'phaser';
import { castKey, castUrl, spriteKey, SPRITE_SLOTS, THEMES, theme } from '../theme';
import { makeArtTextures } from './art';
import { makeTextures } from './textures';

/**
 * Carrega as imagens do tema atual (personagens e obstáculos). O outro tema só
 * é baixado quando o jogador troca, para o celular baixar menos de uma vez.
 */
export function preloadThemeImages(scene: Phaser.Scene): void {
  const hook = (globalThis as unknown as { __gsPreload?: (s: Phaser.Scene) => void }).__gsPreload;
  if (hook) return hook(scene);
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const t = THEMES[theme().id];
  for (const p of t.poses) if (!scene.textures.exists(castKey(t.id, p))) scene.load.image(castKey(t.id, p), base + castUrl(t.id, p));
  for (const name of t.sprites) if (!scene.textures.exists(spriteKey(t.id, name))) scene.load.image(spriteKey(t.id, name), `${base}themes/${t.id}/${name}.webp`);
}

let generated: string[] = [];

/**
 * Gera de novo todas as texturas no estilo do tema atual e troca as que o tema
 * tem em imagem. A imagem entra no mesmo tamanho da textura desenhada, para a
 * colisão continuar igual.
 */
/** Texturas que vieram de imagem do tema atual (não do desenho no código). */
const themedKeys = new Set<string>();

/**
 * Tira da lista os desenhos do código quando o tema tem imagem para pelo menos dois
 * deles (ou quando `force`), para não misturar traços diferentes na mesma tela.
 */
export function themedVariants(list: readonly string[], force = false): string[] {
  const own = list.filter((k) => themedKeys.has(k));
  return own.length >= 2 || (force && own.length > 0) ? own : [...list];
}

export function buildThemeTextures(scene: Phaser.Scene): void {
  themedKeys.clear();
  // na troca de tema, apaga as texturas feitas aqui para desenhar de novo do zero
  for (const k of generated) if (scene.textures.exists(k)) scene.textures.remove(k);
  const before = new Set(scene.textures.getTextureKeys());
  makeTextures(scene);
  makeArtTextures(scene);
  const t = theme();
  for (const slot of t.sprites) {
    const sk = spriteKey(t.id, slot);
    const def = SPRITE_SLOTS[slot];
    if (!def || !scene.textures.exists(sk)) continue;
    for (const name of def.keys) {
      replaceTexture(scene, name, sk, def.size);
      themedKeys.add(name);
    }
  }
  generated = scene.textures.getTextureKeys().filter((k) => !before.has(k) || generated.includes(k));
}

type Src = CanvasImageSource & { width: number; height: number };

function replaceTexture(scene: Phaser.Scene, name: string, sk: string, size?: [number, number]): void {
  if (!size && !scene.textures.exists(name)) return;
  const src = scene.textures.get(sk).getSourceImage() as Src;
  let w: number;
  let h: number;
  if (size) [w, h] = size;
  else {
    // mesma área da textura desenhada, mas no formato da imagem: a área de batida
    // (que vem do tamanho da textura) segue o desenho visível
    const f = scene.textures.getFrame(name);
    const k0 = Math.sqrt((f.width * f.height) / (src.width * src.height));
    w = Math.max(8, Math.round(src.width * k0));
    h = Math.max(8, Math.round(src.height * k0));
  }
  if (scene.textures.exists(name)) scene.textures.remove(name);
  const ct = scene.textures.createCanvas(name, w, h);
  if (!ct) return;
  const k = Math.min(w / src.width, h / src.height);
  const dw = src.width * k;
  const dh = src.height * k;
  const x = (w - dw) / 2;
  const y = (h - dh) / 2;
  const ctx = ct.context;
  ctx.drawImage(src, x, y, dw, dh);
  // bicho escuro (corvo, tucano) ganha uma borda clara para não sumir em janela escura ou à noite
  if (isDark(ctx, w, h)) {
    const sil = document.createElement('canvas');
    sil.width = w;
    sil.height = h;
    const sc = sil.getContext('2d');
    if (sc) {
      sc.drawImage(src, x, y, dw, dh);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = '#eef6ff';
      sc.fillRect(0, 0, w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.drawImage(sil, Math.cos(a) * 1.6, Math.sin(a) * 1.6);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(src, x, y, dw, dh);
    }
  }
  ct.refresh();
}

function isDark(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const d = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    n++;
  }
  return n > 0 && sum / n < 80;
}
