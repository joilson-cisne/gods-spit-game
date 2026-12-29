import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
def cut(cell, interior_min=300, gold_rule=False, white=236):
    a = np.asarray(cell.convert('RGB')).astype(np.float32)
    mn = a.min(2); mx = a.max(2)
    cand = (mn > white) & ((mx - mn) < 22)
    gold = ((a[..., 0] - a[..., 2]) > 12) & (mn > 90)
    lab, n = nd.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # big enclosed white pockets (inside halo ring, between arms) that are very white
    sizes = nd.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    means = nd.mean(mn, lab, index=np.arange(1, n + 1))
    for i, (s, m) in enumerate(zip(sizes, means), 1):
        if i in border: continue
        if gold_rule:
            if s > 150:
                reg = lab == i
                ring = nd.binary_dilation(reg, iterations=3) & ~reg
                if (gold[ring]).sum() > 8: bg |= reg
        elif s > interior_min and m > 246: bg |= reg if False else (lab == i)
    fg = ~bg
    # soft edge: pixels near the boundary get alpha from darkness
    near = nd.binary_dilation(fg, iterations=2) & ~nd.binary_erosion(fg, iterations=1)
    alpha = fg.astype(np.float32)
    soft = np.clip((255 - mn) / 40.0, 0, 1)
    alpha[near] = np.maximum(soft[near], 0) * (alpha[near] * 0.5 + 0.5)
    alpha[bg & ~near] = 0
    # remove white fringe
    A = alpha[..., None]
    rgb = np.where(A > 0.02, (a - (1 - A) * 255) / np.maximum(A, 0.02), 0)
    rgb = np.clip(rgb, 0, 255)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

def cut_full(cell, **kw):
    return cut(cell, **kw)
