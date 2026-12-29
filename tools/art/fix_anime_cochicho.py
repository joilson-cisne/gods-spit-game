"""Limpa a mancha cinza da manga na pose de cochicho do anime (defeito da folha do Grok).

Preenche a mancha com os tons da roupa em volta (inpainting do OpenCV).
"""
import cv2
import numpy as np
from PIL import Image
p = 'public/themes/anime/cast-cochicho.webp'
im = Image.open(p).convert('RGBA')
a = np.asarray(im).copy()
rgb = np.ascontiguousarray(a[..., :3])
x0, y0, x1, y1 = 180, 262, 207, 302
reg = rgb[y0:y1, x0:x1].astype(np.int16)
lum = (reg[..., 0] * 3 + reg[..., 1] * 6 + reg[..., 2]) / 10
mask = np.zeros(rgb.shape[:2], np.uint8)
mask[y0:y1, x0:x1] = ((lum < 228) & (a[y0:y1, x0:x1, 3] > 0)).astype(np.uint8) * 255
mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))
fixed = cv2.inpaint(rgb, mask, 6, cv2.INPAINT_TELEA)
a[..., :3] = fixed
Image.fromarray(a, 'RGBA').save(p, 'WEBP', quality=86, method=6)
print('pixels trocados:', int((mask > 0).sum()))
