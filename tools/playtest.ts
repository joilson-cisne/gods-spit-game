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
  const { radiusFor } = await import(`${GAME_DIR}/src/logic/drop.ts`);
  const { corridorAt } = await import(`${GAME_DIR}/src/logic/city.ts`);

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
  const tapKey = (code: number) => {
    key(code, true);
    step(2);
    key(code, false);
    step(2);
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

  /** Autopilot: dodge what's below, drink clouds when small, aim at target near the end. */
  let held = 0;
  const steer = (dir: number) => {
    if (dir === held) return;
    if (held === -1) key(KEYS.LEFT, false);
    if (held === 1) key(KEYS.RIGHT, false);
    if (dir === -1) key(KEYS.LEFT, true);
    if (dir === 1) key(KEYS.RIGHT, true);
    held = dir;
  };
  const pilot = (gs: AnyScene, skill: number, mode: 'full' | 'passive' = 'full') => {
    if (mode === 'passive') return steer(0);
    const x = gs.dropX as number;
    const y = gs.dropY as number;
    const r = radiusFor(gs.size);
    const target = gs.city.targetX as number;
    let desired = target;
    const remaining = WORLD_H - y;
    if (remaining > 2500) {
      // look for clouds when not full
      const cloud = (gs.clouds as AnyScene[])
        .filter((c) => c.water > 0.05 && c.sprite.y > y + 40 && c.sprite.y < y + 450)
        .sort((a, b) => a.sprite.y - b.sprite.y)[0];
      desired = cloud && gs.size < 2.3 ? cloud.sprite.x : GAME_W / 2;
    }
    // danger: obstacles predicted near our path in the next ~1.3s
    const vy = Math.max(gs.vy, 100);
    let danger: number | null = null;
    for (const o of gs.obstacles as AnyScene[]) {
      const dy = o.sprite.y - y;
      if (dy < -30 || dy > vy * 1.3) continue;
      const tt = Math.max(0, dy / vy);
      const ox = o.sprite.x + (o.vx ?? 0) * tt;
      const half = o.kind === 'aviao' ? 62 : o.kind === 'passaro' ? 22 : 50;
      if (Math.abs(ox - desired) < half + r + 10 || Math.abs(ox - x) < half + r + 10) {
        danger = ox;
        break;
      }
    }
    if (danger !== null && Math.random() < skill) {
      const { left, right } = corridorAt(gs.city.buildings, y + 200);
      const goLeft = danger > x ? x - left > 70 : !(right - x > 70);
      desired = goLeft ? danger - 140 : danger + 140;
    }
    if (desired < x - 8) steer(-1);
    else if (desired > x + 8) steer(1);
    else steer(0);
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
        want('5-cidade', p > 0.82 && gs.obstacles.some((o: AnyScene) => o.kind === 'pessoa' && o.sprite.y > gs.dropY && o.sprite.y < gs.dropY + 400));
      }
      if (frames > 60 * 200) throw new Error('run did not end in 200s');
    }
    steer(0);
    const stats: RunStats = {
      seconds: Math.round((frames / 60) * 10) / 10,
      hits,
      landed: gs.dropSprite.visible === false,
      size: Math.round(gs.size * 100) / 100,
      maxObstacles: maxObs,
      planes: seen.aviao.size,
      birds: seen.passaro.size,
      people: seen.pessoa.size,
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
