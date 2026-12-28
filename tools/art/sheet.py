"""Recorta uma folha 3x3 do Grok (obstáculos) e salva cada quadro sem fundo.

Uso: python3 tools/art/sheet.py <folha.jpg> <tema> aves|mundo
Saída: public/themes/<tema>/<nome>.webp, nos nomes de SHEET_AVES ou SHEET_MUNDO (src/theme.ts).
Depois, ponha os nomes em `sprites` do tema em src/theme.ts.
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cutlib import cut_full  # noqa: E402
from cast import clean  # noqa: E402

NAMES = {
    'aves': ['pombo-cima', 'pombo-baixo', 'gaivota', 'tucano', 'corvo', 'aviao', 'aviao-helice', 'balao', 'nuvem'],
    'mundo': ['ar', 'vaso', 'senhora', 'bigode', 'janela-fechada', 'pedra-musgo', 'estalactite', 'cristais', 'pedra-lava'],
}

def main():
    sheet, theme, kind = sys.argv[1:4]
    sh = Image.open(sheet).convert('RGB')
    S = sh.width // 3
    out = f'public/themes/{theme}'
    os.makedirs(out, exist_ok=True)
    for i, name in enumerate(NAMES[kind]):
        x, y = (i % 3) * S, (i // 3) * S
        im = clean(cut_full(sh.crop((x, y, x + S, y + S))), 400)
        bb = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        if not bb: continue
        im = im.crop(bb)
        im.thumbnail((256, 256), Image.LANCZOS)
        im.save(f'{out}/{name}.webp', 'WEBP', quality=86, method=6)
        print(name, im.size)

if __name__ == '__main__':
    main()
