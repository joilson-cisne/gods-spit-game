"""Recorta uma folha 2x2 do Grok, alinha as poses pelo halo e salva WebP com transparência.

Uso: python3 tools/art/cast.py <folha.jpg> <tema> [nomes das poses na ordem da folha]
Saída: public/themes/<tema>/cast-<pose>.webp e cast.json com o tamanho comum.
"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cutlib import cut_full  # noqa: E402
from scipy import ndimage as nd

def clean(im, min_px=1500):
    a = np.asarray(im).copy()
    lab, n = nd.label(a[..., 3] > 20)
    if n:
        sizes = nd.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
        for i, sz in enumerate(sizes, 1):
            if sz < min_px: a[..., 3][lab == i] = 0
    return Image.fromarray(a, 'RGBA')

def fade_bottom(im, frac=0.12):
    a = np.asarray(im).astype(np.float32)
    h = a.shape[0]; n = int(h * frac)
    ramp = np.ones(h); ramp[h - n:] = np.linspace(1, 0, n) ** 1.4
    a[..., 3] *= ramp[:, None]
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def anchor(im):
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    reg = a[: int(h * 0.3), : int(w * 0.6)]
    gold = ((reg[..., 0] - reg[..., 2]) > 30) & (reg[..., 3] > 128) & (reg[..., 1] > 90)
    ys, xs = np.nonzero(gold)
    if len(xs) < 20: raise SystemExit('halo não encontrado')
    return float(xs.mean()), float(np.percentile(ys, 2))

def main():
    sheet, theme = sys.argv[1], sys.argv[2]
    names = sys.argv[3:] or ['neutro', 'maroto', 'rindo', 'cuspir']
    sh = Image.open(sheet).convert('RGB')
    S = sh.width // 2
    cells = [clean(cut_full(sh.crop((x, y, x + S, y + S)), gold_rule=False)) for (x, y) in [(0, 0), (S, 0), (0, S), (S, S)]][: len(names)]
    anchors = [anchor(c) for c in cells]
    out = f'public/themes/{theme}'
    meta_path = f'{out}/cast.json'
    prev = json.load(open(meta_path)) if names[0] != 'neutro' and os.path.exists(meta_path) else None
    # folhas seguintes alinham pelo halo da primeira e usam a mesma caixa e escala
    ax, ay = prev['anchor'] if prev else anchors[0]
    shifted = []
    for c, (x, y) in zip(cells, anchors):
        dx, dy = round(ax - x), round(ay - y)
        shifted.append((c, dx, dy))
    # caixa comum de tudo o que é visível depois do deslocamento
    boxes = []
    for c, dx, dy in shifted:
        bb = c.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        boxes.append((bb[0] + dx, bb[1] + dy, bb[2] + dx, bb[3] + dy))
    if prev:
        L, T, R, B = prev['box']
        k = prev['scale']
        size = (prev['w'], prev['h'])
    else:
        L = min(b[0] for b in boxes); T = min(b[1] for b in boxes); R = max(b[2] for b in boxes); B = max(b[3] for b in boxes)
        W = 440  # largura máxima na tela do jogo
        k = W / (R - L)
        size = (W, round((B - T) * k))
    os.makedirs(out, exist_ok=True)
    for (c, dx, dy), n in zip(shifted, names):
        canvas = Image.new('RGBA', (R - L, B - T), (0, 0, 0, 0))
        canvas.paste(c, (dx - L, dy - T), c)
        fade_bottom(canvas.resize(size, Image.LANCZOS)).save(f'{out}/cast-{n}.webp', 'WEBP', quality=86, method=6)
    if not prev:
        meta = {'w': size[0], 'h': size[1], 'scale': k, 'box': [L, T, R, B], 'anchor': [ax, ay], 'poses': names}
        json.dump(meta, open(meta_path, 'w'), indent=1)
    else:
        prev['poses'] = sorted(set(prev['poses']) | set(names))
        json.dump(prev, open(meta_path, 'w'), indent=1)
    print(theme, size, [(dx, dy) for _, dx, dy in shifted])

if __name__ == '__main__':
    main()
