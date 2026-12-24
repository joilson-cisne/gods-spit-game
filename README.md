# Gods Spit

Runner vertical para navegador. Deus, lá em cima das nuvens, dá uma cusparada. Você é a gota: desvie de aviões, pássaros e das pessoas nas janelas, passe pelas nuvens para crescer e acerte o alvo lá no chão.

**Jogar agora:** https://joilson-cisne.github.io/gods-spit-game/

<p align="center"><img src="docs/media/gameplay-preview.gif" width="240" alt="Gota caindo, desviando de aviões"></p>

Vídeo de uma partida (abertura, começo da queda e a chegada no alvo): [docs/media/gameplay.mp4](docs/media/gameplay.mp4)

| Menu | Abertura | Céu alto | Pássaros |
| --- | --- | --- | --- |
| ![Menu](docs/media/1-menu.png) | ![Deus cospe](docs/media/2-abertura.png) | ![Aviões](docs/media/3-ceu-alto.png) | ![Pássaros](docs/media/4-passaros.png) |
| **Cidade** | **Aterrissagem** | **Fim** | **Ranking** |
| ![Cidade](docs/media/5-cidade.png) | ![Alvo](docs/media/6-aterrissagem.png) | ![Fim de partida](docs/media/7-fim.png) | ![Ranking](docs/media/8-ranking.png) |

## Como jogar

- A tela tem 3 lanes verticais (dá para mudar em `LANES`, no `src/config.ts`). Cada toque troca uma lane.
- **Celular:** toque na metade esquerda ou direita da tela.
- **Computador:** setas ← → ou A / D.
- A gota acelera com a gravidade até uma velocidade máxima. Nuvem faz a gota crescer e também freia um pouco. Batida faz encolher e dá um tranco.
- O tamanho da gota é a sua vida. Se secar, acabou.
- Na cidade, janela que acende é aviso: logo aparece alguém nela. Saia daquela lane.
- No chão, a pontuação é o tamanho final × 3 se cair na lane do alvo, × 1,5 na lane do lado e × 1 fora. A setinha amarela no pé da tela mostra a lane do alvo.
- **Esc** volta ao menu durante a partida.

## Menu, jogadores e ranking

- Jogadores são locais: só um nome, sem senha, guardado no navegador (localStorage). Se o navegador limpar os dados, os jogadores e o ranking somem.
- O ranking guarda os 10 melhores resultados deste navegador, com nome, pontuação e data.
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
npm test          # testes da lógica (lanes, física, fileiras, gota, pontuação, cidade, ranking)
npm run build     # checa os tipos e gera a versão final em dist/
npm run preview   # serve a versão final localmente
npm run playtest  # joga partidas automáticas e salva prints e vídeo em playtest-out/
```

O `npm run playtest` roda as telas de verdade fora do navegador (jsdom + canvas, com tempo simulado) e um piloto automático joga várias partidas com níveis de habilidade diferentes. Ele confere menu, criação de jogador, abertura, queda, aterrissagem, derrota, tela de fim e ranking, e falha se aparecer erro. O vídeo só é gerado se o `ffmpeg` estiver instalado. As imagens de `docs/media/` saíram dele.

## Publicação

Cada push na `main` roda os testes, gera a versão final e publica no GitHub Pages (`.github/workflows/pages.yml`).

## Estrutura

- `src/logic/`: regras do jogo sem Phaser (lanes, física da queda, fileiras de obstáculos sempre com saída, gota, pontuação, cidade, ranking). É o que os testes cobrem.
- `src/scenes/`: telas do jogo (Phaser 3).
- `src/art/`: toda a arte, desenhada no código.
- `src/audio/`: todo o som, sintetizado no código. Não há imagens nem sons de fora.
- `src/ui/`: botões, fundo das telas de menu e a caixa de nome.
- `tools/playtest.ts`: o teste automático com piloto.

## Direitos

Código, arte e som foram feitos para este projeto. Por enquanto, todos os direitos reservados.
