"""Recorta uma folha 3x3 do Grok (obstáculos) e salva cada quadro sem fundo.

Uso: python3 tools/art/sheet.py <folha.jpg> <tema> aves|mundo
Saída: public/themes/<tema>/<nome>.webp, nos nomes de SHEET_AVES ou SHEET_MUNDO (src/theme.ts).
Depois, ponha os nomes em `sprites` do tema em src/theme.ts.

- Tudo sai virado para a direita, como os desenhos do jogo (o jogo espelha quando precisa).
- Os dois pombos saem na mesma escala e alinhados pelo corpo, para bater asa sem pular.
- Nuvem, avião e gaivota têm o miolo branco preenchido (senão o recorte tira o branco de dentro).
"""
import os, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(__file__))
from cutlib import cut_full  # noqa: E402
from cast import clean, WHITE  # noqa: E402

NAMES = {
    'aves': ['pombo-cima', 'pombo-baixo', 'gaivota', 'tucano', 'corvo', 'aviao', 'aviao-helice', 'balao', 'nuvem'],
    'mundo': ['ar', 'vaso', 'senhora', 'bigode', 'janela-fechada', 'pedra-musgo', 'estalactite', 'cristais', 'pedra-lava'],
}
# quadros que vieram virados para a esquerda em cada tema
FLIP = {
    'desenho': {'pombo-baixo', 'gaivota', 'corvo', 'aviao', 'aviao-helice'},
    'anime': {'pombo-cima', 'pombo-baixo', 'gaivota', 'tucano', 'corvo', 'aviao', 'aviao-helice'},
}
FILL = {'nuvem', 'aviao', 'gaivota', 'balao', 'aviao-helice'}

def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    return im.crop(bb) if bb else im

def fill_holes(im, src, r=6):
    """Silhueta fechada (fecha frestas do contorno e preenche o miolo) com as cores da folha."""
    a = np.asarray(im).copy()
    s = np.asarray(src.convert('RGB'))
    m = a[..., 3] > 20
    k = np.ones((2 * r + 1, 2 * r + 1), bool)
    pad = r * 2
    mp = np.pad(m, pad)
    solid = nd.binary_erosion(nd.binary_fill_holes(nd.binary_dilation(mp, k)), k)[pad:-pad, pad:-pad]
    solid = nd.binary_fill_holes(solid | m)
    inner = nd.binary_erosion(solid, iterations=1)
    a[inner, :3] = s[inner]
    a[inner, 3] = 255
    return Image.fromarray(a, 'RGBA')

def biggest(im, frac=0.3):
    """Tira pedaços de quadros vizinhos que entraram no recorte (fica só o que é grande)."""
    a = np.asarray(im).copy()
    lab, n = nd.label(a[..., 3] > 20)
    if n > 1:
        sizes = nd.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
        for i, sz in enumerate(sizes, 1):
            if sz < sizes.max() * frac: a[..., 3][lab == i] = 0
    return Image.fromarray(a, 'RGBA')

def gray_on(im, bg=128):
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255
    return (a[..., :3] * al + bg * (1 - al)).mean(2).astype(np.uint8)

def align_pair(up, down):
    """Escala e posição do pombo de asa para baixo que encaixam o corpo dele no de asa para cima."""
    U = gray_on(up)
    best = (-2, 1, (0, 0))
    for s in np.arange(0.7, 1.9, 0.04):
        D = down.resize((max(1, round(down.width * s)), max(1, round(down.height * s))), Image.LANCZOS)
        g = gray_on(D)
        h, w = g.shape
        cy, cx = nd.center_of_mass(np.asarray(D)[..., 3] > 20)
        t = g[int(cy - h * 0.18): int(cy + h * 0.22), int(cx - w * 0.22): int(cx + w * 0.22)]
        if t.shape[0] < 8 or t.shape[1] < 8 or t.shape[0] >= U.shape[0] or t.shape[1] >= U.shape[1]: continue
        r = cv2.matchTemplate(U, t, cv2.TM_CCOEFF_NORMED)
        _, mv, _, ml = cv2.minMaxLoc(r)
        if mv > best[0]: best = (mv, s, (ml[0] - int(cx - w * 0.22), ml[1] - int(cy - h * 0.18)))
    score, s, (ox, oy) = best
    D = down.resize((round(down.width * s), round(down.height * s)), Image.LANCZOS)
    L, T = min(0, ox), min(0, oy)
    R, B = max(up.width, ox + D.width), max(up.height, oy + D.height)
    c1 = Image.new('RGBA', (R - L, B - T)); c1.paste(up, (-L, -T), up)
    c2 = Image.new('RGBA', (R - L, B - T)); c2.paste(D, (ox - L, oy - T), D)
    print(f'  pombos: escala {s:.2f}, encaixe {score:.2f}')
    return c1, c2

def main():
    sheet, theme, kind = sys.argv[1:4]
    sh = Image.open(sheet).convert('RGB')
    S = sh.width // 3
    out = f'public/themes/{theme}'
    os.makedirs(out, exist_ok=True)
    imgs = {}
    for i, name in enumerate(NAMES[kind]):
        x, y = (i % 3) * S, (i // 3) * S
        cell = sh.crop((x, y, x + S, y + S))
        im = clean(cut_full(cell, white=WHITE.get(theme, 236)), 400)
        if name != 'balao': im = biggest(im)
        if name in FILL: im = fill_holes(im, cell, 10 if name == 'nuvem' else 4)
        im = trim(im)
        if name in FLIP.get(theme, set()): im = im.transpose(Image.FLIP_LEFT_RIGHT)
        imgs[name] = im
    if 'pombo-cima' in imgs:
        imgs['pombo-cima'], imgs['pombo-baixo'] = align_pair(imgs['pombo-cima'], imgs['pombo-baixo'])
    for name, im in imgs.items():
        if name == 'janela-fechada' or name in ('senhora', 'bigode'): im.thumbnail((200, 200), Image.LANCZOS)
        else: im.thumbnail((256, 256), Image.LANCZOS)
        im.save(f'{out}/{name}.webp', 'WEBP', quality=86, method=6)
        print(name, im.size)

if __name__ == '__main__':
    main()
