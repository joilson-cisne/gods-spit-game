# Gods Spit

Runner vertical infinito para navegador. Lá em cima das nuvens, Deus e um anjinho comparsa tramam uma brincadeira e Deus dá uma cusparada. Você é a gota: desvie de tudo e vá o mais longe que der. Bateu, acabou. A queda fica cada vez mais rápida.

**Jogar agora:** https://joilson-cisne.github.io/gods-spit-game/

<p align="center"><img src="docs/media/gameplay-preview.gif" width="240" alt="Deus e o anjinho tramando e a cusparada"></p>

Vídeo com trechos dos 3 modos (preâmbulo, começo, troca de mundo, pôr do sol, noite e uma batida): [docs/media/gameplay.mp4](docs/media/gameplay.mp4)

## Modos

São três fundos para a mesma queda. Cada um tem o seu ranking.

| Prédio infinito | Descida pelos mundos | Céu sem fim |
| --- | --- | --- |
| ![Prédio](docs/media/predio-3-janelas.png) | ![Caverna](docs/media/mundos-5-caverna.png) | ![Noite](docs/media/ceu-4-noite.png) |
| Um prédio sem fim. Janela acesa é aviso de que alguém vai aparecer. Também tem ar-condicionado e pombos. | Céu, cidade, debaixo da terra, caverna e magma, nessa ordem. O último não acaba. | O mesmo céu passa por dia, pôr do sol, noite e amanhecer. Aviões, pássaros e balões. |

| Escolha do modo | Preâmbulo | Cidade | Magma | Pôr do sol | Fim |
| --- | --- | --- | --- | --- | --- |
| ![Modos](docs/media/2-modos.png) | ![Preâmbulo](docs/media/predio-1-preambulo.png) | ![Cidade](docs/media/mundos-3-cidade.png) | ![Magma](docs/media/mundos-6-magma.png) | ![Pôr do sol](docs/media/ceu-3-por-do-sol.png) | ![Fim](docs/media/predio-6-fim.png) |

## Como jogar

- A tela tem 3 lanes verticais (dá para mudar em `LANES`, no `src/config.ts`). Cada toque troca uma lane.
- **Celular:** toque na metade esquerda ou direita da tela.
- **Computador:** setas ← → ou A / D.
- Antes da cusparada, Deus e o comparsa tramam a brincadeira numa língua inventada, com caras e bocas que mudam a cada fala. Um toque pula essa parte.
- Uma batida em qualquer coisa acaba a partida. A pontuação é só a distância, em metros.
- A velocidade não para de subir, e a música acelera junto. Cada mundo, fase do dia ou quilômetro de prédio tem a sua música.
- Aviões, pássaros e morcegos atravessam as lanes; uma seta na borda da tela mostra de que lado vêm.
- Nuvem não mata: ela só tapa a visão por um instante.
- Cada mundo tem obstáculos variados: seis tipos de pássaro, morcegos, jato e teco-teco, pedras, fósseis, ossos, cristais, obsidiana, vasos, antenas, balões e pipas.
- Quando a gota bate, o cuspe estoura na tela e escorre, e Deus e o comparsa comemoram antes do placar.
- Sempre sobra pelo menos uma lane livre que dá para alcançar.
- **Esc** volta ao menu durante a partida.

## Menu, jogadores e ranking

- Jogadores são locais: só um nome, sem senha, guardado no navegador (localStorage). Se o navegador limpar os dados, os jogadores e o ranking somem.
- Cada modo tem um ranking com os 10 mais longe deste navegador, com data. Os rankings das versões antigas (com pontos) foram zerados.
- O som (efeitos, música e as vozes inventadas, tudo gerado no código com Web Audio) liga e desliga no menu. As vozes seguem a técnica de jogos como Animal Crossing: uma voz contínua que passa de vogal em vogal, com entonação de pergunta, exclamação e pausa, e a boca acompanha sílaba por sílaba. No celular, o som começa depois do primeiro toque.

## Temas

<p align="center"><img src="docs/media/1-menu.png" width="200" alt="Menu no tema desenho animado"> <img src="docs/media/1b-menu-anime.png" width="200" alt="Menu no tema anime"></p>

O menu tem um botão de tema, guardado no aparelho: **Desenho animado** (padrão) e **Anime**. O tema troca Deus e o anjinho (imagens geradas no Grok, com 8 poses: cochichando, falando, cuspindo e comemorando entre elas), os principais obstáculos (pombos, gaivota, tucano, corvo, aviões, balão, nuvem, ar-condicionado, vaso, janelas e pessoas nelas, pedra, estalactite, cristal e lava, também do Grok), o traço e a gota desenhados no código, as cores da interface e, no anime, um tom mais suave no mundo. Os outros obstáculos continuam desenhados no código. Cada tema só é baixado quando está em uso. As imagens ficam em `public/themes/<tema>/`, e `tools/art/README.md` explica como acrescentar novas poses e obstáculos.

## Rodar localmente

Precisa de Node.js 18 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173).

**Testar no celular:** com o celular na mesma rede Wi-Fi do computador, abra o endereço "Network" que o `npm run dev` mostra (algo como `http://192.168.0.10:5173`).

## Outros comandos

```bash
npm test          # testes da lógica (lanes, velocidade, fileiras, cidade, mundos, ciclo do dia, ranking, fala inventada)
npm run build     # checa os tipos e gera a versão final em dist/
npm run preview   # serve a versão final localmente
npm run playtest  # joga partidas automáticas e salva prints e vídeo em playtest-out/
```

O `npm run playtest` roda as telas de verdade fora do navegador (jsdom + canvas, com tempo simulado) e um piloto automático joga os 3 modos várias vezes, com níveis de habilidade diferentes. Ele confere menu, criação de jogador, escolha de modo, preâmbulo, queda, batida, tela de fim e ranking por modo, e falha se aparecer erro. Para filmar os mundos mais fundos, as partidas que geram prints não morrem até certa distância; as outras partidas são normais. O vídeo só é gerado se o `ffmpeg` estiver instalado. As imagens de `docs/media/` saíram dele.

## Publicação

Cada push na `main` roda os testes, gera a versão final e publica no GitHub Pages (`.github/workflows/pages.yml`).

## Estrutura

- `src/logic/`: regras do jogo sem Phaser (lanes, velocidade, fileiras de obstáculos sempre com saída, cidade, mundos, ciclo do dia, ranking). É o que os testes cobrem.
- `src/modes/`: o que muda de um modo para outro (fundo, obstáculos, nomes das regiões).
- `src/scenes/`: telas do jogo (Phaser 3).
- `src/theme.ts`: os temas e onde cada imagem gerada entra.
- `src/art/`: a arte desenhada no código (curvas com contorno e sombra em `draw.ts`, obstáculos em `art.ts`, rostos de reserva em `face.ts`) e os personagens em imagem (`cast.ts`).
- `public/themes/`: imagens geradas no Grok, sem fundo, em WebP.
- `src/audio/`: todo o som, sintetizado no código.
- `tools/art/`: scripts que tiram o fundo das folhas do Grok e alinham as poses.
- `src/ui/`: botões, fundo das telas de menu e a caixa de nome.
- `tools/playtest.ts`: o teste automático com piloto.

## Direitos

Código, arte e som foram feitos para este projeto; os personagens dos temas foram gerados no Grok. Por enquanto, todos os direitos reservados.
