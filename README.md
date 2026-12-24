# Gods Spit

Runner vertical infinito para navegador. Deus, lá em cima das nuvens, dá uma cusparada. Você é a gota: desvie de aviões, pássaros e das pessoas nas janelas, passe pelas nuvens para não secar, pegue gotas douradas e vá o mais longe que der. A queda fica cada vez mais rápida.

**Jogar agora:** https://joilson-cisne.github.io/gods-spit-game/

<p align="center"><img src="docs/media/gameplay-preview.gif" width="240" alt="Gota caindo, desviando de aviões"></p>

Vídeo de uma partida (abertura, começo da queda e o fim, já rápido): [docs/media/gameplay.mp4](docs/media/gameplay.mp4)

| Menu | Abertura | Céu alto | Pássaros |
| --- | --- | --- | --- |
| ![Menu](docs/media/1-menu.png) | ![Deus cospe](docs/media/2-abertura.png) | ![Aviões](docs/media/3-ceu-alto.png) | ![Pássaros](docs/media/4-passaros.png) |
| **Cidade** | **Rápido** | **Fim** | **Ranking** |
| ![Cidade](docs/media/5-cidade.png) | ![Rápido](docs/media/6-rapido.png) | ![Fim de partida](docs/media/7-fim.png) | ![Ranking](docs/media/8-ranking.png) |

## Como jogar

- A tela tem 3 lanes verticais (dá para mudar em `LANES`, no `src/config.ts`). Cada toque troca uma lane.
- **Celular:** toque na metade esquerda ou direita da tela.
- **Computador:** setas ← → ou A / D.
- A queda não tem fim: céu com aviões, pássaros e cidade se repetem, e a velocidade não para de subir.
- O tamanho da gota é a sua vida. Ela evapora com o tempo, e mais rápido quanto mais rápido cai. Nuvem devolve água. Batida tira um pedaço. Secou, acabou.
- Aviões e pássaros atravessam as lanes; uma seta na borda da tela mostra de que lado vêm.
- Na cidade, janela que acende é aviso: logo aparece alguém nela. Saia daquela lane.
- Pontos: cada metro vale 1, cada gota dourada vale 25, e tudo é multiplicado pelo multiplicador. Ele sobe 1 a cada 8 s sem bater (até x8) e volta a x1 na batida.
- **Esc** volta ao menu durante a partida.

## Menu, jogadores e ranking

- Jogadores são locais: só um nome, sem senha, guardado no navegador (localStorage). Se o navegador limpar os dados, os jogadores e o ranking somem.
- O ranking guarda os 10 melhores resultados deste navegador por pontos, com distância e data. O ranking da versão antiga (com alvo no chão) foi zerado, porque a pontuação mudou.
- O som (efeitos e música, gerados no código com Web Audio) liga e desliga no menu. No celular, o som começa depois do primeiro toque.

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
npm test          # testes da lógica (lanes, velocidade, ciclos, fileiras, gota, pontos, cidade, ranking)
npm run build     # checa os tipos e gera a versão final em dist/
npm run preview   # serve a versão final localmente
npm run playtest  # joga partidas automáticas e salva prints e vídeo em playtest-out/
```

O `npm run playtest` roda as telas de verdade fora do navegador (jsdom + canvas, com tempo simulado) e um piloto automático joga várias partidas com níveis de habilidade diferentes. Ele confere menu, criação de jogador, abertura, queda, derrota, tela de fim e ranking, e falha se aparecer erro. O vídeo só é gerado se o `ffmpeg` estiver instalado. As imagens de `docs/media/` saíram dele.

## Publicação

Cada push na `main` roda os testes, gera a versão final e publica no GitHub Pages (`.github/workflows/pages.yml`).

## Estrutura

- `src/logic/`: regras do jogo sem Phaser (lanes, velocidade e ciclos de faixas, fileiras de obstáculos sempre com saída, gota, pontos e multiplicador, cidade, ranking). É o que os testes cobrem.
- `src/scenes/`: telas do jogo (Phaser 3).
- `src/art/`: toda a arte, desenhada no código.
- `src/audio/`: todo o som, sintetizado no código. Não há imagens nem sons de fora.
- `src/ui/`: botões, fundo das telas de menu e a caixa de nome.
- `tools/playtest.ts`: o teste automático com piloto.

## Direitos

Código, arte e som foram feitos para este projeto. Por enquanto, todos os direitos reservados.
