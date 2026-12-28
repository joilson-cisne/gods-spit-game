# Arte gerada no Grok

As imagens dos temas ficam em `public/themes/<tema>/`. Os scripts aqui tiram o fundo branco
das folhas do Grok e salvam WebP com transparência (precisa de Python com Pillow, NumPy e SciPy).

- Personagens (folha 2x2, poses na ordem neutro, maroto, rindo, cuspir):
  `python3 tools/art/cast.py folha.jpg desenho`
  Para outras poses, passe os nomes na ordem da folha, por exemplo
  `python3 tools/art/cast.py folha2.jpg desenho cochicho falando cuspindo comemorando`
  e acrescente os nomes em `poses` do tema em `src/theme.ts`.
  As poses são alinhadas pelo halo de Deus, para o personagem não pular ao trocar.
- Obstáculos (folha 3x3): `python3 tools/art/sheet.py folha.jpg desenho aves` ou `... mundo`.
  A ordem esperada dos quadros está em `SPRITE_SLOTS` (`src/theme.ts`). Depois, acrescente
  os nomes em `sprites` do tema. Cada imagem entra no tamanho da textura que ela substitui.
