"""Tira a mancha cinza da manga na pose de cochicho do anime (defeito da folha do Grok).

Copia o pedaço da roupa logo abaixo da mancha por cima dela, com a borda suavizada.
Rodar da raiz do repositório, depois do cast.py do anime.
"""
import numpy as np
from PIL import Image, ImageFilter

p = 'public/themes/anime/cast-cochicho.webp'
a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
x0, x1, y0, y1 = 176, 216, 256, 304
dy = 46  # a roupa limpa fica 46 px abaixo
src = a[y0 + dy:y1 + dy, x0:x1].copy()
m = np.zeros(a.shape[:2], np.uint8)
m[y0 + 4:y1 - 4, x0 + 4:x1 - 4] = 255
m = np.asarray(Image.fromarray(m).filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255
k = m[y0:y1, x0:x1, None]
a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - k) + src * k
Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').save(p, 'WEBP', quality=86, method=6)
print('mancha coberta')
