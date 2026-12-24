/*
 * Teste automático do jogo: roda as cenas de verdade em jsdom + canvas, com tempo
 * simulado, joga várias partidas com um piloto automático e salva prints, vídeo
 * (se o ffmpeg estiver instalado) e um resumo em playtest-out/results.json.
 *
 * Uso: npm run playtest   (RUNS=0.95,0.6,0,p escolhe as partidas extras; p = sem controle)
 */
import { createRequire } from 'node:module';
import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const GAME_DIR = process.cwd();
const OUT = process.env.OUT ?? path.join(GAME_DIR, 'playtest-out');
fs.mkdirSync(OUT, { recursive: true });

const dom = new JSDOM('<!doctype html><html><body><div id="game"></div></body></html>', {
  pretendToBeVisual: true,
  resources: 'usable',
  url: 'http://localhost/',
});
const w = dom.window as unknown as Record<string, unknown>;
{
  const ctx = dom.window.document.createElement('canvas').getContext('2d')!;
  w.CanvasRenderingContext2D ??= Object.getPrototypeOf(ctx).constructor;
}
const g = globalThis as unknown as Record<string, unknown>;
for (const k of ['window', 'document', 'navigator', 'Image', 'HTMLCanvasElement', 'HTMLVideoElement', 'HTMLElement', 'Element', 'Node', 'screen', 'localStorage', 'KeyboardEvent', 'MouseEvent', 'Event', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'CanvasRenderingContext2D', 'ImageData', 'Blob', 'URL', 'FileReader', 'XMLHttpRequest', 'HTMLImageElement']) {
  try {
    Object.defineProperty(g, k, { value: w[k], configurable: true, writable: true });
  } catch {
    /* ignore */
  }
}
g.self = w;
const errors: string[] = [];
const origError = console.error;
console.error = (...a: unknown[]) => {
  errors.push(a.map(String).join(' '));
  origError(...a);
};
(dom.window as unknown as Window).addEventListener('error', (e) => errors.push('window.onerror: ' + (e as ErrorEvent).message));
process.on('uncaughtException', (e) => {
  errors.push('uncaught: ' + e.stack);
  origError(e);
});

const phaserMain = require.resolve('phaser', { paths: [GAME_DIR] });
const PhaserDist = require(path.join(path.dirname(phaserMain), '../dist/phaser.js'));
require.cache[phaserMain] = { id: phaserMain, filename: phaserMain, loaded: true, exports: PhaserDist } as never;


type AnyScene = Record<string, any>;

async function main() {
  const Phaser = PhaserDist;
  const { BootScene } = await import(`${GAME_DIR}/src/scenes/BootScene.ts`);
  const { MenuScene } = await import(`${GAME_DIR}/src/scenes/MenuScene.ts`);
  const { PlayersScene } = await import(`${GAME_DIR}/src/scenes/PlayersScene.ts`);
  const { RankingScene } = await import(`${GAME_DIR}/src/scenes/RankingScene.ts`);
  const { GameScene } = await import(`${GAME_DIR}/src/scenes/GameScene.ts`);
  const { GameOverScene } = await import(`${GAME_DIR}/src/scenes/GameOverScene.ts`);
  const { GAME_W, GAME_H, WORLD_H } = await import(`${GAME_DIR}/src/config.ts`);
  const { laneX } = await import(`${GAME_DIR}/src/logic/lanes.ts`);
  const { LANES } = await import(`${GAME_DIR}/src/config.ts`);

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'game',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#1d3b8f',
    audio: { noAudio: true },
    banner: false,
    scale: { mode: Phaser.Scale.NONE },
    scene: [BootScene, MenuScene, PlayersScene, RankingScene, GameScene, GameOverScene],
  });
  await new Promise<void>((res) => game.events.once('ready', () => res()));
  game.loop.sleep();

  const ctx2d = () => (game.canvas as HTMLCanvasElement).getContext('2d')!;
  const rawFrame = () => {
    const img = ctx2d().getImageData(0, 0, GAME_W, GAME_H);
    return Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  };
  let t = 1000;
  const DT = 1000 / 60;
  // Phaser's TweenManager uses Date.now(): drive it with the simulated clock.
  const simBase = Date.now();
  Date.now = () => simBase + t;
  let ffmpeg: ChildProcessWithoutNullStreams | null = null;
  let frameN = 0;

  const step = (n = 1, render = false) => {
    for (let i = 0; i < n; i++) {
      t += DT;
      if (render || ffmpeg) {
        game.step(t, DT);
        if (ffmpeg && frameN++ % 2 === 0) ffmpeg.stdin.write(rawFrame());
      } else game.headlessStep(t, DT);
    }
  };
  const seconds = (s: number, render = false) => step(Math.round(s * 60), render);
  const shot = (name: string) => {
    game.step(t, 0.0001);
    fs.writeFileSync(path.join(OUT, name), Buffer.from((game.canvas as HTMLCanvasElement).toDataURL('image/png').split(',')[1], 'base64'));
    console.log('shot', name);
  };
  const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  const startVideo = (name: string) => {
    if (!hasFfmpeg) return;
    ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${GAME_W}x${GAME_H}`, '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', path.join(OUT, name)]);
    ffmpeg.stderr.on('data', (d) => process.stderr.write(d));
  };
  const stopVideo = () =>
    new Promise<void>((res) => {
      if (!ffmpeg) return res();
      const f = ffmpeg;
      ffmpeg = null;
      f.on('close', () => res());
      f.stdin.end();
    });

  const active = () => game.scene.getScenes(true).map((s: AnyScene) => s.scene.key);
  const sceneOf = (key: string) => game.scene.getScene(key) as AnyScene;
  const key = (code: number, down: boolean) => {
    const ev = new dom.window.KeyboardEvent(down ? 'keydown' : 'keyup', { bubbles: true });
    Object.defineProperty(ev, 'keyCode', { value: code });
    Object.defineProperty(ev, 'which', { value: code });
    dom.window.dispatchEvent(ev);
  };
  const tapKey = (code: number, advance = true) => {
    key(code, true);
    if (advance) step(2);
    key(code, false);
    if (advance) step(2);
  };
  const clickButton = (scene: AnyScene, label: string) => {
    const btn = scene.children.list.find(
      (o: AnyScene) => o.type === 'Container' && o.getData?.('label')?.text?.includes(label),
    );
    if (!btn) throw new Error(`button "${label}" not found in ${scene.scene.key}`);
    btn.emit('pointerdown');
    btn.emit('pointerup');
    step(2);
  };
  const KEYS = { LEFT: 37, RIGHT: 39, SPACE: 32, ENTER: 13, ESC: 27 };

  /**
   * Piloto automático com lanes: só "vê" um obstáculo depois de um tempo de reação,
   * às vezes ignora um (descuido), foge para uma lane livre, busca nuvens quando
   * a gota não está cheia e mira a lane do alvo perto do chão.
   */
  const seenAt = new WeakMap<object, number>();
  const ignored = new WeakSet<object>();
  const pilot = (gs: AnyScene, skill: number, mode: 'full' | 'passive' = 'full') => {
    if (mode === 'passive') return;
    const now = t / 1000;
    const reaction = 0.65 - 0.47 * skill; // 0,65 s (descuidado) a 0,18 s (bom)
    const camBottom = gs.cameras.main.scrollY + GAME_H;
    const y = gs.dropY as number;
    const vy = Math.max(gs.vy, 100);
    const horizon = vy * 1.25;
    const mover = gs.mover;
    const known = (obj: object, objY: number) => {
      if (objY > camBottom) return false;
      if (!seenAt.has(obj)) {
        seenAt.set(obj, now);
        if (Math.random() > 0.55 + 0.45 * skill) ignored.add(obj);
      }
      return !ignored.has(obj) && now - (seenAt.get(obj) as number) >= reaction;
    };
    const danger = new Array(LANES).fill(Infinity) as number[];
    const mark = (lane: number, dy: number) => {
      if (lane >= 0 && lane < LANES) danger[lane] = Math.min(danger[lane], dy);
    };
    for (const o of gs.obstacles as AnyScene[]) {
      const dy = o.sprite.y - y;
      if (dy < -20 || dy > horizon || !known(o, o.sprite.y)) continue;
      if (o.kind === 'aviao') {
        const tt = Math.max(0, dy / vy);
        const ox = o.sprite.x + o.vx * tt;
        for (let l = 0; l < LANES; l++) if (Math.abs(laneX(l) - ox) < 60 + 30) mark(l, dy);
      } else mark(o.lane, dy);
    }
    for (const w of gs.windows as AnyScene[]) {
      const dy = w.y - y;
      if (w.state === 'escura' || dy < -20 || dy > horizon || !known(w, w.y)) continue;
      mark(w.lane, dy);
    }
    const cur = mover.lane as number;
    let desired = cur;
    const remaining = WORLD_H - y;
    if (remaining < 2200) desired = gs.city.targetLane;
    else if (gs.size < 2.2) {
      const cloud = (gs.clouds as AnyScene[])
        .filter((c) => c.water > 0.05 && c.sprite.y > y + 30 && c.sprite.y < y + horizon && known(c, c.sprite.y))
        .sort((a, b) => a.sprite.y - b.sprite.y)[0];
      if (cloud) desired = cloud.lane;
    }
    // se a lane desejada (ou o caminho até ela) está perigosa, vá para a lane livre mais próxima
    const pathSafe = (to: number) => {
      const step = to > cur ? 1 : -1;
      for (let l = cur; l !== to + step; l += step) if (danger[l] < Infinity && (l === to || danger[l] < vy * 0.35)) return false;
      return true;
    };
    if (!pathSafe(desired)) {
      let best = cur;
      let bestScore = -Infinity;
      for (let l = 0; l < LANES; l++) {
        const sc = (danger[l] === Infinity ? 10000 : danger[l]) - Math.abs(l - cur) * 50 + (pathSafe(l) ? 5000 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          best = l;
        }
      }
      desired = best;
    }
    if (desired !== cur && !mover.moving) tapKey(desired > cur ? KEYS.RIGHT : KEYS.LEFT, false);
  };

  interface RunStats {
    seconds: number;
    hits: number;
    landed: boolean;
    size: number;
    score?: number;
    ring?: string;
    maxObstacles: number;
    planes: number;
    birds: number;
    people: number;
    maxSpeed: number;
    hitBy: string;
  }

  const playRun = async (opts: { skill: number; mode?: 'full' | 'passive'; shotsPrefix?: string; video?: { start: [number, number]; end?: number } }) => {
    const gs = sceneOf('game');
    const origHit = gs.takeHit.bind(gs);
    let hits = 0;
    gs.takeHit = () => {
      if (gs.invulnerable <= 0) hits++;
      origHit();
    };
    const seen = { aviao: new Set(), passaro: new Set(), pessoa: new Set() } as Record<string, Set<unknown>>;
    let maxSpeed = 0;
    const hitBy: Record<string, Set<unknown>> = { aviao: new Set(), passaro: new Set(), pessoa: new Set() };
    let maxObs = 0;
    let frames = 0;
    const shots = new Set<string>();
    let lastSecondsLeft = Infinity;
    let segAStopped = false;
    while (gs.phase !== 'fim') {
      const secs = frames / 60;
      if (opts.video && secs >= opts.video.start[0] && !ffmpeg && secs < opts.video.start[1]) startVideo('gameplay-a.mp4');
      if (opts.video && secs >= opts.video.start[1] && ffmpeg && !segAStopped) {
        segAStopped = true;
        await stopVideo();
      }
      // end segment: start when ~12s from ground
      const secondsLeft = (WORLD_H - gs.dropY) / Math.max(gs.vy, 1);
      if (opts.video?.end && secondsLeft <= opts.video.end && lastSecondsLeft > opts.video.end && gs.phase === 'queda') startVideo('gameplay-b.mp4');
      lastSecondsLeft = secondsLeft;
      if (gs.phase === 'queda') pilot(gs, opts.skill, opts.mode);
      step(1);
      frames++;
      for (const o of gs.obstacles as AnyScene[]) seen[o.kind].add(o);
      for (const w of gs.windows as AnyScene[]) seen.pessoa.add(w);
      maxSpeed = Math.max(maxSpeed, gs.vy);
      for (const o of gs.obstacles as AnyScene[]) if (o.hit) hitBy[o.kind].add(o);
      for (const w of gs.windows as AnyScene[]) if (w.hit) hitBy.pessoa.add(w);
      maxObs = Math.max(maxObs, gs.obstacles.length);
      if (opts.shotsPrefix !== undefined && gs.phase === 'queda') {
        const p = gs.dropY / WORLD_H;
        const want = (name: string, cond: boolean) => {
          if (cond && !shots.has(name)) {
            shots.add(name);
            shot(`${opts.shotsPrefix}${name}.png`);
          }
        };
        want('3-ceu-alto', p > 0.12 && gs.obstacles.some((o: AnyScene) => o.kind === 'aviao' && o.sprite.x > 60 && o.sprite.x < GAME_W - 60 && Math.abs(o.sprite.y - gs.dropY) < 380));
        want('4-passaros', p > 0.45 && gs.obstacles.filter((o: AnyScene) => o.kind === 'passaro').length >= 2);
        want('5-cidade', p > 0.82 && (gs.windows as AnyScene[]).filter((w) => w.state === 'pessoa' && w.y > gs.dropY && w.y < gs.dropY + 450).length >= 1 && (gs.windows as AnyScene[]).some((w) => w.state === 'acesa'));
      }
      if (frames > 60 * 200) throw new Error('run did not end in 200s');
    }
    const stats: RunStats = {
      seconds: Math.round((frames / 60) * 10) / 10,
      hits,
      landed: gs.dropSprite.visible === false,
      size: Math.round(gs.size * 100) / 100,
      maxObstacles: maxObs,
      planes: seen.aviao.size,
      birds: seen.passaro.size,
      people: seen.pessoa.size,
      maxSpeed: Math.round(maxSpeed),
      hitBy: `a${hitBy.aviao.size} p${hitBy.passaro.size} j${hitBy.pessoa.size}`,
    };
    if (opts.shotsPrefix !== undefined) {
      step(12, true);
      shot(`${opts.shotsPrefix}6-aterrissagem.png`);
    }
    // wait for game over overlay
    seconds(2, !!ffmpeg);
    const go = sceneOf('gameover');
    if (!go.sys.isActive()) throw new Error('gameover scene not active');
    seconds(1.5, !!ffmpeg);
    await stopVideo();
    return stats;
  };

  const results: Record<string, unknown> = {};

  // ---- menu
  step(30, true);
  results.afterBoot = active();
  shot('1-menu.png');

  // ---- Jogar sem jogador -> tela de jogadores pede o nome
  clickButton(sceneOf('menu'), 'Jogar');
  seconds(0.5);
  results.afterPlayNoPlayer = active();
  const input = dom.window.document.querySelector('input') as HTMLInputElement | null;
  results.nameOverlay = !!input;
  if (!input) throw new Error('name overlay missing');
  input.value = 'Joilson';
  (dom.window.document.querySelector('form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 10));
  step(2);
  results.afterName = active();

  // ---- abertura
  seconds(1.15, true);
  shot('2-abertura.png');
  results.phaseAfterOpening = (seconds(1.5), sceneOf('game').phase);

  // ---- partida 1 (boa, com prints e vídeo)
  // Reiniciar com vídeo desde o começo da abertura: volta ao menu e joga de novo.
  tapKey(KEYS.ESC);
  step(5);
  startVideo('gameplay-a.mp4');
  seconds(1.2, true);
  clickButton(sceneOf('menu'), 'Jogar');
  results.run1 = await playRun({ skill: 0.95, shotsPrefix: '', video: { start: [0, 22], end: 11 } });
  shot('7-fim.png');
  results.run1Panel = sceneOf('gameover').children.list.filter((o: AnyScene) => o.type === 'Text').map((o: AnyScene) => o.text);

  // ---- partidas extras sem render: várias habilidades
  const extra: unknown[] = [];
  const runs: { skill: number; mode?: 'full' | 'passive' }[] = (process.env.RUNS ?? '0.95,0.95,0.8,0.6,0.6,0.3,0.3,0,0,p,p').split(',').map((v) => (v === 'p' ? { skill: 0, mode: 'passive' as const } : { skill: Number(v) }));
  for (const { skill, mode } of runs) {
    tapKey(KEYS.SPACE); // jogar de novo
    seconds(0.1);
    if (!active().includes('game') || active().includes('gameover')) throw new Error('did not restart: ' + active());
    seconds(2.5); // abertura
    const st = await playRun({ skill, mode });
    const panel = sceneOf('gameover').children.list.filter((o: AnyScene) => o.type === 'Text').map((o: AnyScene) => o.text);
    extra.push({ skill, mode, ...st, title: panel[0], score: panel[2] });
  }
  results.extraRuns = extra;

  // ---- partida sem controle: deve dar para secar? (só para registrar)
  // ---- ranking
  clickButton(sceneOf('gameover'), 'Menu');
  step(10, true);
  results.afterMenuBtn = active();
  clickButton(sceneOf('menu'), 'Ranking');
  step(20, true);
  shot('8-ranking.png');
  results.ranking = JSON.parse(dom.window.localStorage.getItem('gods-spit:ranking') ?? '[]');
  tapKey(KEYS.ESC);
  clickButton(sceneOf('menu'), 'Trocar jogador');
  step(20, true);
  shot('9-jogadores.png');
  clickButton(sceneOf('players'), 'Voltar');
  clickButton(sceneOf('menu'), 'Som');
  step(5, true);
  results.soundSetting = dom.window.localStorage.getItem('gods-spit:config');

  if (hasFfmpeg) {
    fs.writeFileSync(path.join(OUT, 'list.txt'), "file 'gameplay-a.mp4'\nfile 'gameplay-b.mp4'\n");
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-c', 'copy', path.join(OUT, 'gameplay.mp4')]);
  }
  // jsdom não implementa window.focus(); isso não é erro do jogo.
  const realErrors = errors.filter((e) => !e.includes('Not implemented'));
  results.errors = realErrors;
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  game.destroy(true);
  process.exit(realErrors.length ? 1 : 0);
}

main().catch((e) => {
  console.log('HARNESS FAILURE', e?.stack ?? e);
  console.log('errors so far', errors);
  process.exit(1);
});
