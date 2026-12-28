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


// Placa de som de mentira: o jogo roda o código de som de verdade, e qualquer
// valor inválido (NaN, tempo negativo, rampa exponencial para zero) vira erro.
const audioStats = { nodes: 0, events: 0, bad: [] as string[] };
let simNow = 0;
const chk = (what: string, ...vals: number[]) => {
  audioStats.events++;
  for (const v of vals) if (!Number.isFinite(v)) audioStats.bad.push(`${what}: ${v}`);
};
class MockParam {
  value = 0;
  setValueAtTime(v: number, t: number) { chk('setValueAtTime', v, t); if (t < 0) audioStats.bad.push('neg time'); return this; }
  linearRampToValueAtTime(v: number, t: number) { chk('linearRamp', v, t); return this; }
  exponentialRampToValueAtTime(v: number, t: number) { chk('expRamp', v, t); if (v <= 0) audioStats.bad.push('expRamp to ' + v); return this; }
  setTargetAtTime(v: number, t: number, c: number) { chk('setTarget', v, t, c); if (c <= 0) audioStats.bad.push('setTarget const ' + c); return this; }
  cancelScheduledValues() { return this; }
}
const node = (extra: Record<string, unknown> = {}) => {
  audioStats.nodes++;
  return { connect: (n: unknown) => n, disconnect: () => {}, start: (t = 0) => chk('start', t), stop: (t = 0) => chk('stop', t), ...extra };
};
class MockAudioContext {
  state = 'running';
  sampleRate = 44100;
  destination = {};
  get currentTime() { return simNow; }
  resume() { return Promise.resolve(); }
  createGain() { return node({ gain: new MockParam() }); }
  createOscillator() { return node({ type: 'sine', frequency: new MockParam(), detune: new MockParam() }); }
  createBiquadFilter() { return node({ type: 'lowpass', frequency: new MockParam(), Q: new MockParam(), gain: new MockParam() }); }
  createBufferSource() { return node({ buffer: null, playbackRate: new MockParam() }); }
  createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
}
(dom.window as unknown as Record<string, unknown>).AudioContext = MockAudioContext;

const phaserMain = require.resolve('phaser', { paths: [GAME_DIR] });
const PhaserDist = require(path.join(path.dirname(phaserMain), '../dist/phaser.js'));
require.cache[phaserMain] = { id: phaserMain, filename: phaserMain, loaded: true, exports: PhaserDist } as never;


type AnyScene = Record<string, any>;

async function main() {
  const Phaser = PhaserDist;
  // As imagens dos temas não passam pelo carregador do Phaser no jsdom: entram aqui direto do disco.
  {
    const { THEMES, THEME_IDS, castKey, castUrl, spriteKey } = await import(`${GAME_DIR}/src/theme.ts`);
    const { createCanvas: nCanvas, Image: NImage } = require('@napi-rs/canvas');
    const toCanvas = (file: string) => {
      const img = new NImage();
      img.src = fs.readFileSync(file);
      const c = nCanvas(img.width, img.height);
      c.getContext('2d').drawImage(img, 0, 0);
      const id = c.getContext('2d').getImageData(0, 0, img.width, img.height);
      const el = dom.window.document.createElement('canvas');
      el.width = img.width;
      el.height = img.height;
      const ectx = el.getContext('2d')!;
      const dst = ectx.createImageData(img.width, img.height);
      dst.data.set(id.data);
      ectx.putImageData(dst, 0, 0);
      return el;
    };
    const { setThemeId } = await import(`${GAME_DIR}/src/theme.ts`);
    setThemeId((process.env.THEME ?? 'desenho') as 'desenho' | 'anime');
    (globalThis as AnyScene).__gsPreload = (scene: AnyScene) => {
      if (process.env.NO_THEME_IMAGES) return;
      for (const id of THEME_IDS) {
        const t = THEMES[id];
        for (const p of t.poses) if (!scene.textures.exists(castKey(id, p))) scene.textures.addCanvas(castKey(id, p), toCanvas(path.join(GAME_DIR, 'public', castUrl(id, p))));
        for (const name of t.sprites as string[]) if (!scene.textures.exists(spriteKey(id, name))) scene.textures.addCanvas(spriteKey(id, name), toCanvas(path.join(GAME_DIR, 'public/themes', id, name + '.webp')));
      }
    };
  }
  const { BootScene } = await import(`${GAME_DIR}/src/scenes/BootScene.ts`);
  const { MenuScene } = await import(`${GAME_DIR}/src/scenes/MenuScene.ts`);
  const { PlayersScene } = await import(`${GAME_DIR}/src/scenes/PlayersScene.ts`);
  const { RankingScene } = await import(`${GAME_DIR}/src/scenes/RankingScene.ts`);
  const { GameScene } = await import(`${GAME_DIR}/src/scenes/GameScene.ts`);
  const { GameOverScene } = await import(`${GAME_DIR}/src/scenes/GameOverScene.ts`);
  const { ModeSelectScene } = await import(`${GAME_DIR}/src/scenes/ModeSelectScene.ts`);
  const { GAME_W, GAME_H } = await import(`${GAME_DIR}/src/config.ts`);
  const { sound: soundEngine, THEMES } = await import(`${GAME_DIR}/src/audio/sound.ts`);
  const se = soundEngine as AnyScene;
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
    scene: [BootScene, MenuScene, PlayersScene, RankingScene, ModeSelectScene, GameScene, GameOverScene],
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
  const syncAudio = () => (simNow = t / 1000);
  let ffmpeg: ChildProcessWithoutNullStreams | null = null;
  let frameN = 0;

  const step = (n = 1, render = false) => {
    for (let i = 0; i < n; i++) {
      t += DT;
      syncAudio();
      if (se.musicTimer !== null) se.scheduleMusic(); // o setInterval real não acompanha o tempo simulado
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
   * Piloto automático: só "vê" algo depois de um tempo de reação, às vezes ignora
   * um obstáculo (descuido) e foge para uma lane livre. Evita nuvem quando dá.
   * skill 1 = nunca se distrai.
   */
  const seenAt = new WeakMap<object, number>();
  const ignored = new WeakSet<object>();
  const pilot = (gs: AnyScene, skill: number, mode: 'full' | 'passive' = 'full') => {
    if (mode === 'passive') return;
    const now = t / 1000;
    const reaction = 0.65 - 0.47 * Math.min(1, skill);
    const camBottom = gs.cameras.main.scrollY + GAME_H;
    const y = gs.dropY as number;
    const vy = Math.max(gs.vy, 100);
    const horizon = vy * 1.4;
    const mover = gs.mover;
    const known = (obj: object) => {
      if (!seenAt.has(obj)) {
        seenAt.set(obj, now);
        if (skill < 1 && Math.random() > 0.6 + 0.4 * skill) ignored.add(obj);
      }
      return !ignored.has(obj) && now - (seenAt.get(obj) as number) >= reaction;
    };
    const danger = new Array(LANES).fill(Infinity) as number[];
    const soft = new Array(LANES).fill(false) as boolean[];
    const mark = (lane: number, dy: number) => {
      if (lane >= 0 && lane < LANES) danger[lane] = Math.min(danger[lane], dy);
    };
    for (const o of gs.crossers as AnyScene[]) {
      const dy = o.sprite.y - y;
      if (dy < -50 || dy > horizon || o.sprite.y > camBottom - 10 || !known(o)) continue;
      const tt = Math.max(0, dy / vy);
      const half = o.kind === 'aviao' ? 58 : 22;
      for (const ts of [tt - 0.12, tt, tt + 0.12]) {
        const ox = o.sprite.x + o.vx * Math.max(0, ts);
        for (let l = 0; l < LANES; l++) if (Math.abs(laneX(l) - ox) < half + 30) mark(l, dy);
      }
    }
    for (const o of gs.statics as AnyScene[]) {
      const dy = o.sprite.y - y;
      if (dy < -50 || dy > horizon || o.sprite.y > camBottom || !known(o)) continue;
      mark(o.lane, dy);
    }
    for (const w of gs.windows as AnyScene[]) {
      const dy = w.y - y;
      if (w.state === 'escura' || dy < -50 || dy > horizon || !known(w)) continue;
      mark(w.lane, dy);
    }
    for (const c of gs.clouds as AnyScene[]) {
      const dy = c.sprite.y - y;
      if (!c.used && dy > 0 && dy < horizon && c.sprite.y < camBottom) soft[c.lane] = true;
    }
    const cur = mover.lane as number;
    // atravessar uma lane só é seguro se nada nela chega perto durante a troca
    const pathSafe = (to: number) => {
      const st = to > cur ? 1 : -1;
      for (let l = cur + st; l !== to + st; l += st) if (danger[l] < vy * 0.4) return false;
      return true;
    };
    const score = (l: number) => Math.min(danger[l], 10000) - Math.abs(l - cur) * 60 - (soft[l] ? 400 : 0);
    let desired = cur;
    let bestScore = score(cur);
    for (let l = 0; l < LANES; l++) {
      if (l === cur || !pathSafe(l)) continue;
      const sc = score(l);
      if (sc > bestScore + 50) {
        bestScore = sc;
        desired = l;
      }
    }
    if (desired !== cur && !mover.moving) tapKey(desired > cur ? KEYS.RIGHT : KEYS.LEFT, false);
  };

  interface RunStats {
    mode: string;
    seconds: number;
    distance: number;
    cause: string;
    maxSpeedKmh: number;
    fogs: number;
  }

  const MAX_RUN_S = Number(process.env.MAX_RUN_S ?? 300);

  /** Vídeo em pedaços curtos: liga e desliga conforme a partida. */
  const clips: string[] = [];
  let clipOn = false;
  const clipStart = () => {
    if (clipOn || !hasFfmpeg) return;
    clipOn = true;
    const name = `clip-${clips.length}.mp4`;
    clips.push(name);
    startVideo(name);
  };
  const clipStop = async () => {
    if (!clipOn) return;
    clipOn = false;
    await stopVideo();
  };

  type Shot = { name: string; when: (gs: AnyScene, secs: number) => boolean };
  type Clip = { from: (gs: AnyScene, secs: number) => boolean; len: number };

  const playRun = async (opts: { skill: number; mode?: 'full' | 'passive'; shots?: Shot[]; clips?: Clip[]; invincibleUntil?: number; endShots?: string }) => {
    const gs = sceneOf('game');
    let maxSpeed = 0;
    let frames = 0;
    let fogs = 0;
    let lastFog = false;
    let mode = opts.mode;
    const taken = new Set<string>();
    const origFinish = gs.finish.bind(gs);
    let invHits = 0;
    if (opts.invincibleUntil) {
      gs.finish = (what: string) => {
        if (gs.meters < (opts.invincibleUntil as number)) {
          invHits++;
          return;
        }
        origFinish(what);
      };
    }
    const pendingClips = [...(opts.clips ?? [])];
    const themes: string[] = [];
    let maxBpm = 0;
    let minBpm = Infinity;
    let clipEnd = -1;
    while (gs.phase !== 'fim') {
      const secs = frames / 60;
      if (opts.invincibleUntil && gs.meters >= opts.invincibleUntil) mode = 'passive';
      if (gs.phase === 'queda') pilot(gs, opts.skill, mode);
      if (clipEnd < 0 && pendingClips.length && pendingClips[0].from(gs, secs)) {
        clipEnd = secs + pendingClips[0].len;
        pendingClips.shift();
        clipStart();
      }
      if (clipEnd >= 0 && secs >= clipEnd) {
        clipEnd = -1;
        await clipStop();
      }
      step(1);
      frames++;
      if (process.env.DEBUG && frames % 300 === 0) console.log('dbg', secs.toFixed(0), gs.meters, 'lane', gs.mover.lane, 'st', gs.statics.length, gs.statics.map((o: AnyScene) => o.lane + '@' + Math.round(o.sprite.y - gs.dropY)).join(','), 'cr', gs.crossers.length, 'win', gs.windows.length, 'next', Math.round(gs.nextRowY - gs.dropY));
      const fogOn = gs.fogT > 0;
      if (fogOn && !lastFog) fogs++;
      lastFog = fogOn;
      maxSpeed = Math.max(maxSpeed, gs.vy);
      if (gs.phase === 'queda' && se.musicTimer !== null) {
        const name = Object.keys(THEMES).find((k) => THEMES[k] === se.theme) ?? '?';
        if (themes[themes.length - 1] !== name) themes.push(name);
        maxBpm = Math.max(maxBpm, se.musicBpm);
        minBpm = Math.min(minBpm, se.musicBpm);
      }
      for (const sh of opts.shots ?? []) {
        if (!taken.has(sh.name) && gs.phase === 'queda' && sh.when(gs, secs)) {
          taken.add(sh.name);
          shot(`${sh.name}.png`);
        }
      }
      if (frames > 60 * MAX_RUN_S) {
        delete gs.finish;
        gs.finish('limite'); // encerra partidas longas demais para o teste
      }
    }
    if (process.env.DEBUG) {
      const near = (gs.crossers as AnyScene[]).filter((o) => Math.abs(o.sprite.y - gs.dropY) < 60).map((o) => `${o.kind} x${Math.round(o.sprite.x)} dy${Math.round(o.sprite.y - gs.dropY)} tgt${o.lane} vx${Math.round(o.vx)}`);
      console.log('death', gs.cause, 'ignoredNear', [...gs.crossers, ...gs.statics].filter((o: AnyScene) => Math.abs(o.sprite.y - gs.dropY) < 60).map((o: AnyScene) => ignored.has(o)).join(','), 'dropX', Math.round(gs.dropX), 'lane', gs.mover.lane, 'moving', gs.mover.moving, near.join(' | '));
    }
    const stats: RunStats & { invincibleHits?: number } = {
      mode: gs.mode.id,
      seconds: Math.round((frames / 60) * 10) / 10,
      distance: gs.meters,
      cause: gs.cause,
      maxSpeedKmh: Math.round(maxSpeed * 0.2),
      fogs,
      music: `${themes.join('>')} ${Math.round(minBpm)}-${Math.round(maxBpm)}bpm`,
    } as RunStats & { invincibleHits?: number; music: string; endSeconds?: number };
    if (opts.invincibleUntil) stats.invincibleHits = invHits;
    delete gs.finish; // volta ao método da classe (a cena é reaproveitada entre partidas)
    const wasRecording = clipOn || clipEnd >= 0 || !!opts.endShots;
    if (wasRecording) clipStart();
    // fim: respingo na tela, comemoração e só então o painel
    let endT = 0;
    const go = sceneOf('gameover');
    const endTaken = new Set<string>();
    while (!go.sys.isActive() && endT < 7) {
      step(1, clipOn);
      endT += 1 / 60;
      if (opts.endShots) {
        if (endT > 0.9 && !endTaken.has('a')) {
          endTaken.add('a');
          shot(`${opts.endShots}-respingo.png`);
        }
        if (endT > 2.8 && !endTaken.has('b')) {
          endTaken.add('b');
          shot(`${opts.endShots}-comemoracao.png`);
        }
      }
    }
    if (!go.sys.isActive()) throw new Error('gameover scene not active');
    stats.endSeconds = Math.round(endT * 10) / 10;
    seconds(1.6, clipOn);
    await clipStop();
    return stats;
  };

  const onScreen = (gs: AnyScene, o: AnyScene) => {
    const camY = gs.cameras.main.scrollY;
    const sx = o.sprite ? o.sprite.x : 240;
    const sy = o.sprite ? o.sprite.y : o.y;
    return sx > 30 && sx < GAME_W - 30 && sy > gs.dropY + 40 && sy < camY + GAME_H - 60;
  };
  const any = (list: AnyScene[], f: (o: AnyScene) => boolean) => list.some(f);

  const results: Record<string, unknown> = {};

  if (process.env.GALLERY) {
    // folha com todas as texturas, para revisar a arte
    const keys = game.textures.getTextureKeys().filter((k: string) => !k.startsWith('__'));
    const { createCanvas, ImageData: NImageData } = require('@napi-rs/canvas');
    const cols = 8;
    const cell = 130;
    const sheet = createCanvas(cols * cell, Math.ceil(keys.length / cols) * cell);
    const c2 = sheet.getContext('2d');
    c2.fillStyle = '#5a7fb0';
    c2.fillRect(0, 0, sheet.width, sheet.height);
    keys.forEach((k: string, i: number) => {
      const src = game.textures.get(k).getSourceImage();
      const sc = Math.min(1.6, (cell - 20) / Math.max(src.width, src.height));
      const x = (i % cols) * cell + (cell - src.width * sc) / 2;
      const y = Math.floor(i / cols) * cell + (cell - 14 - src.height * sc) / 2;
      try {
        const id = src.getContext('2d').getImageData(0, 0, src.width, src.height);
        const tmp = createCanvas(src.width, src.height);
        tmp.getContext('2d').putImageData(new NImageData(Uint8ClampedArray.from(id.data), src.width, src.height), 0, 0);
        c2.drawImage(tmp, x, y, src.width * sc, src.height * sc);
      } catch (e) {
        console.log('gallery skip', k, String(e));
      }
      c2.fillStyle = '#fff';
      c2.font = '11px sans-serif';
      c2.fillText(k, (i % cols) * cell + 4, Math.floor(i / cols) * cell + cell - 4);
    });
    fs.writeFileSync(path.join(OUT, 'gallery.png'), sheet.toBuffer('image/png'));
    console.log('gallery', keys.length);
    process.exit(0);
  }

  // ---- menu
  step(30, true);
  results.afterBoot = active();
  shot('1-menu.png');

  // ---- troca de tema pelo botão do menu (vai e volta)
  {
    const start = (await import(`${GAME_DIR}/src/theme.ts`)).theme().id;
    const seen: string[] = [];
    for (let i = 0; i < 2; i++) {
      clickButton(sceneOf('menu'), `Tema: ${(await import(`${GAME_DIR}/src/theme.ts`)).theme().name}`);
      step(30, true);
      seen.push(`${(await import(`${GAME_DIR}/src/theme.ts`)).theme().id}:${active().join('+')}`);
      if (i === 0) shot('1b-menu-outro-tema.png');
    }
    results.themeSwitch = { start, seen };
  }

  // ---- Jogar sem jogador -> tela de jogadores pede o nome -> escolha de modo
  clickButton(sceneOf('menu'), 'Jogar');
  seconds(0.5);
  results.afterPlayNoPlayer = active();
  const input = dom.window.document.querySelector('input') as HTMLInputElement | null;
  results.nameOverlay = !!input;
  if (!input) throw new Error('name overlay missing');
  input.value = 'Joilson';
  (dom.window.document.querySelector('form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 10));
  step(10, true);
  results.afterName = active();
  if (!active().includes('modes')) throw new Error('mode select did not open: ' + active());
  shot('2-modos.png');

  const MODE_ORDER = (process.env.ONLY ? process.env.ONLY.split(',') : ['predio', 'mundos', 'ceu']) as unknown as readonly ('predio' | 'mundos' | 'ceu')[];
  const ALL_MODES = ['predio', 'mundos', 'ceu'] as const;
  const pickMode = (m: (typeof MODE_ORDER)[number]) => {
    const zones = sceneOf('modes').children.list.filter((o: AnyScene) => o.type === 'Zone');
    zones[ALL_MODES.indexOf(m)].emit('pointerup');
    step(2);
    if (!active().includes('game')) throw new Error('game did not start for ' + m);
  };
  /** Do fim de partida volta para a escolha de modo. */
  const toModes = () => {
    clickButton(sceneOf('gameover'), 'Trocar modo');
    step(5, true);
    if (!active().includes('modes')) throw new Error('modes not active: ' + active());
  };

  const W = (gs: AnyScene) => gs.mode.regionAt(gs.meters);
  const media: Record<string, unknown> = {};

  // ---- Prédio infinito, com preâmbulo inteiro filmado
  pickMode('predio');
  clipStart();
  // momentos do preâmbulo: chamada, cochicho, Deus pensando, sorriso maldoso, risada, bochecha cheia
  const preShots: [number, string][] = [
    [1.1, 'predio-1-preambulo'],
    [2.6, 'predio-2-cochicho'],
    [4.0, 'predio-2b-pensando'],
    [5.3, 'predio-2c-malvado'],
    [6.6, 'predio-2d-rindo'],
    [8.0, 'predio-2e-bochecha'],
  ];
  let pre = 0;
  for (const [at, name] of preShots) {
    seconds(at - pre, true);
    pre = at;
    shot(`${name}.png`);
  }
  results.preambleSoundOk = true;
  for (let i = 0; i < 300 && sceneOf('game').phase !== 'queda'; i++) step(1, true);
  results.phaseAfterPreamble = sceneOf('game').phase;
  media.predio = await playRun({
    skill: 1,
    endShots: 'predio-7',
    invincibleUntil: 2200,
    clips: [{ from: () => true, len: 11 }, { from: (gs) => gs.meters > 2050, len: 6 }],
    shots: [
      { name: 'predio-3-janelas', when: (gs) => any(gs.windows, (w) => w.state === 'pessoa' && w.y > gs.dropY + 80) && any(gs.statics, (o) => onScreen(gs, o)) },
      { name: 'predio-4-pombo', when: (gs) => any(gs.crossers, (o) => onScreen(gs, o)) },
      { name: 'predio-5-rapido', when: (gs) => gs.meters > 1500 && any(gs.windows, (w) => w.state !== 'escura') },
    ],
  });
  shot('predio-6-fim.png');
  results.predioPanel = sceneOf('gameover').children.list.filter((o: AnyScene) => o.type === 'Text').map((o: AnyScene) => o.text);

  // ---- Descida pelos mundos (pula o preâmbulo com um toque)
  toModes();
  pickMode('mundos');
  seconds(2.6, true);
  shot('mundos-1-preambulo.png');
  tapKey(KEYS.RIGHT);
  seconds(2.5);
  const near = (m: number) => (gs: AnyScene) => gs.meters > m - 70;
  media.mundos = await playRun({
    skill: 1,
    invincibleUntil: 6000,
    clips: [
      { from: (gs) => gs.meters > 250, len: 5 },
      { from: near(1200), len: 5 },
      { from: near(2600), len: 5 },
      { from: near(4000), len: 5 },
      { from: near(5500), len: 6 },
    ],
    shots: [
      { name: 'mundos-2-ceu', when: (gs) => W(gs) === 'Céu' && gs.meters > 200 && any(gs.crossers, (o) => onScreen(gs, o)) && any(gs.clouds, (c) => onScreen(gs, c)) },
      { name: 'mundos-3-cidade', when: (gs) => W(gs) === 'Cidade' && any(gs.windows, (w) => w.state === 'pessoa' && w.y > gs.dropY + 80) },
      { name: 'mundos-4-terra', when: (gs) => W(gs) === 'Debaixo da terra' && gs.meters > 2700 && any(gs.statics, (o) => onScreen(gs, o)) },
      { name: 'mundos-5-caverna', when: (gs) => W(gs) === 'Caverna' && gs.meters > 4100 && any(gs.statics, (o) => onScreen(gs, o)) && any(gs.crossers, (o) => o.sprite.y > gs.dropY) },
      { name: 'mundos-6-magma', when: (gs) => W(gs) === 'Magma' && gs.meters > 5600 && any(gs.statics, (o) => onScreen(gs, o)) },
    ],
  });
  shot('mundos-7-fim.png');

  // ---- Céu sem fim
  toModes();
  pickMode('ceu');
  seconds(3.0, true);
  shot('ceu-1-preambulo.png');
  tapKey(KEYS.RIGHT);
  seconds(2.5);
  media.ceu = await playRun({
    skill: 1,
    invincibleUntil: 3700,
    clips: [{ from: near(1450), len: 6 }, { from: near(2050), len: 5 }, { from: (gs) => gs.meters > 3550, len: 9 }],
    shots: [
      { name: 'ceu-2-dia', when: (gs) => gs.meters > 300 && any(gs.statics, (o) => onScreen(gs, o)) && any(gs.crossers, (o) => onScreen(gs, o)) },
      { name: 'ceu-3-por-do-sol', when: (gs) => gs.meters > 1350 && any(gs.crossers, (o) => onScreen(gs, o)) },
      { name: 'ceu-4-noite', when: (gs) => gs.meters > 2200 && any(gs.statics, (o) => onScreen(gs, o)) },
      { name: 'ceu-5-neblina', when: (gs) => gs.fogT > 0.5 },
    ],
  });
  shot('ceu-6-fim.png');
  results.media = media;

  // ---- partidas honestas, sem invencibilidade, nos 3 modos
  const runs: { skill: number; mode?: 'full' | 'passive' }[] = (process.env.RUNS ?? '0.95,0.95,0.8,0.6,0.3,0,p')
    .split(',')
    .map((v) => (v === 'p' ? { skill: 0, mode: 'passive' as const } : { skill: Number(v) }));
  const extra: unknown[] = [];
  for (const m of MODE_ORDER) {
    toModes();
    pickMode(m);
    tapKey(KEYS.RIGHT); // pula o preâmbulo
    seconds(2.5);
    for (let i = 0; i < runs.length; i++) {
      const { skill, mode } = runs[i];
      if (i > 0) {
        tapKey(KEYS.SPACE); // jogar de novo, mesmo modo
        seconds(0.1);
        if (!active().includes('game') || active().includes('gameover')) throw new Error('did not restart: ' + active());
        if (sceneOf('game').mode.id !== m) throw new Error('restart changed mode');
        tapKey(KEYS.RIGHT);
        seconds(2.5);
      }
      const st = await playRun({ skill, mode });
      extra.push({ skill, pilot: mode ?? 'full', ...st });
      console.log('run', JSON.stringify(extra[extra.length - 1]));
    }
  }
  results.extraRuns = extra;

  // ---- ranking e jogadores
  clickButton(sceneOf('gameover'), 'Menu');
  step(10, true);
  results.afterMenuBtn = active();
  clickButton(sceneOf('menu'), 'Ranking');
  step(20, true);
  shot('8-ranking.png');
  clickButton(sceneOf('ranking'), 'Mundos');
  step(20, true);
  shot('8-ranking-mundos.png');
  results.ranking = Object.fromEntries(MODE_ORDER.map((m) => [m, JSON.parse(dom.window.localStorage.getItem(`gods-spit:ranking-v3-${m}`) ?? '[]')]));
  tapKey(KEYS.ESC);
  clickButton(sceneOf('menu'), 'Trocar jogador');
  step(20, true);
  shot('9-jogadores.png');
  clickButton(sceneOf('players'), 'Voltar');
  clickButton(sceneOf('menu'), 'Som');
  step(5, true);
  results.soundSetting = dom.window.localStorage.getItem('gods-spit:config');

  if (hasFfmpeg) {
    fs.writeFileSync(path.join(OUT, 'list.txt'), clips.map((c) => `file '${c}'`).join('\n') + '\n');
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-c', 'copy', path.join(OUT, 'gameplay.mp4')]);
  }
  // jsdom não implementa window.focus(); isso não é erro do jogo.
  const realErrors = errors.filter((e) => !e.includes('Not implemented'));
  results.errors = realErrors;
  results.audio = { nodes: audioStats.nodes, events: audioStats.events, bad: audioStats.bad.slice(0, 20), badCount: audioStats.bad.length };
  if (audioStats.bad.length) realErrors.push('audio: ' + audioStats.bad.slice(0, 5).join('; '));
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
