"""Recorta folhas 2x2 do Grok, alinha as poses pelo halo e salva WebP com transparência.

Uso: python3 tools/art/cast.py <tema> <folha1.jpg> [folha2.jpg:pose,pose,pose,pose ...]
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

def fade_edges(im, n=22, bottom=False):
    # lados em que o desenho encosta na borda (corte da folha ou da caixa) somem aos poucos,
    # para não aparecer uma linha reta
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    al = a[..., 3]
    r = np.linspace(0, 1, n) ** 1.2
    if (al[:, :2] > 40).sum() > 4: al[:, :n] *= r[None, :]
    if (al[:, -2:] > 40).sum() > 4: al[:, -n:] *= r[::-1][None, :]
    if (al[:2] > 40).sum() > 4: al[:n] *= r[:, None][: n]
    # a base não some: no jogo, nuvens opacas cobrem o corte (corpo transparente parece defeito)
    if bottom and (al[-2:] > 40).sum() > 4: al[-n:] *= r[::-1][:, None]
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def anchor(im):
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    reg = a[: int(h * 0.3), : int(w * 0.6)]
    gold = ((reg[..., 1] - reg[..., 2]) > 55) & ((reg[..., 0] - reg[..., 2]) > 70) & (reg[..., 3] > 128)
    ys, xs = np.nonzero(gold)
    if len(xs) < 20: raise SystemExit('halo não encontrado')
    top = np.percentile(ys, 1)
    sel = ys < top + 14  # só o topo do halo, longe da gola e das mãos
    return float(xs[sel].mean()), float(top)

WHITE = {'anime': 246}  # o anime tem roupas quase brancas encostando na borda

def main():
    """Uso: cast.py <tema> <folha.jpg>[:pose,pose,pose,pose] ... (a 1ª folha começa por neutro)."""
    theme = sys.argv[1]
    specs = sys.argv[2:]
    cells, names = [], []
    for spec in specs:
        path, _, ns = spec.partition(':')
        pn = ns.split(',') if ns else ['neutro', 'maroto', 'rindo', 'cuspir']
        sh = Image.open(path).convert('RGB')
        S = sh.width // 2
        for (x, y), n in zip([(0, 0), (S, 0), (0, S), (S, S)], pn):
            cells.append(clean(cut_full(sh.crop((x, y, x + S, y + S)), gold_rule=False, white=WHITE.get(theme, 236))))
            names.append(n)
    anchors = [anchor(c) for c in cells]
    ax, ay = anchors[0]
    shifted = [(c, round(ax - x), round(ay - y)) for c, (x, y) in zip(cells, anchors)]
    boxes = []
    for c, dx, dy in shifted:
        bb = c.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        boxes.append((bb[0] + dx, bb[1] + dy, bb[2] + dx, bb[3] + dy))
    # a largura vem das poses comuns (braços para cima não encolhem todo mundo); a altura cobre todas
    base = [b for b, n in zip(boxes, names) if n != 'comemorando']
    L = min(b[0] for b in base); R = max(b[2] for b in base)
    T = min(b[1] for b in boxes); B = max(b[3] for b in boxes)
    W = 440  # largura máxima na tela do jogo
    k = W / (R - L)
    size = (W, round((B - T) * k))
    out = f'public/themes/{theme}'
    os.makedirs(out, exist_ok=True)
    meta_path = f'{out}/cast.json'
    old = json.load(open(meta_path)) if os.path.exists(meta_path) else None
    for (c, dx, dy), n in zip(shifted, names):
        canvas = Image.new('RGBA', (R - L, B - T), (0, 0, 0, 0))
        canvas.paste(c, (dx - L, dy - T), c)
        fade_edges(canvas.resize(size, Image.LANCZOS), bottom=False).save(f'{out}/cast-{n}.webp', 'WEBP', quality=86, method=6)
    meta = {'w': size[0], 'h': size[1], 'scale': k, 'box': [L, T, R, B], 'anchor': [ax, ay], 'poses': names}
    json.dump(meta, open(meta_path, 'w'), indent=1)
    print(theme, size, list(zip(names, [(dx, dy) for _, dx, dy in shifted])))
    if old:
        # converte um ponto da imagem antiga para a nova (para boca e cabeças em src/theme.ts)
        def conv(px, py):
            sx = px / old['scale'] + old['box'][0]
            sy = py / old['scale'] + old['box'][1]
            return round((sx - L) * k), round((sy - T) * k)
        print('converter pontos antigos com: old_scale', old['scale'], 'old_box', old['box'][:2], '-> new', k, (L, T))
        for a in sys.stdin.read().split() if not sys.stdin.isatty() else []:
            x, y = map(float, a.split(','))
            print(a, '->', conv(x, y))

if __name__ == '__main__':
    main()
