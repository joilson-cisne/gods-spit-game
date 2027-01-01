# Arte gerada no Grok

As imagens dos temas ficam em `public/themes/<tema>/`. Os scripts aqui tiram o fundo branco
das folhas do Grok e salvam WebP com transparência (precisa de Python com Pillow, NumPy e SciPy).

- Personagens (folhas 2x2). Passe todas as folhas do tema de uma vez; a primeira tem as poses
  neutro, maroto, rindo e cuspir, e as outras levam os nomes depois de `:`:
  `python3 tools/art/cast.py desenho folha1.jpg folha2.jpg:cochicho,falando,cuspindo,comemorando`
  Acrescente os nomes novos em `poses` do tema em `src/theme.ts` e copie para lá o tamanho
  e os pontos (boca, cabeças) que o script imprime. As poses são alinhadas pelo topo do halo
  de Deus, para o personagem não pular ao trocar; a tela cobre todas as poses (nada é cortado
  pela caixa), só pontas de dedos que a folha corta no topo somem em poucos pixels, e no
  jogo nuvens opacas cobrem a base e o ombro que a folha corta à esquerda.
  No anime, rode depois `python3 tools/art/fix_anime_cochicho.py` para cobrir a mancha da manga.
- Obstáculos (folha 3x3): `python3 tools/art/sheet.py folha.jpg desenho aves` ou `... mundo`.
  A ordem esperada dos quadros está em `SPRITE_SLOTS` (`src/theme.ts`). Depois, acrescente
  os nomes em `sprites` do tema. Cada imagem entra no tamanho da textura que ela substitui.
  Com imagem no tema para dois ou mais itens de um grupo (pássaros, aviões, estalactites...),
  os desenhos do código daquele grupo saem do jogo, para não misturar traços.
