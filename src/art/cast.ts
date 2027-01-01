import Phaser from 'phaser';
import { type SpeechPlan, type VoiceId } from '../audio/voice';
import { castKey, theme, type Pose } from '../theme';
import { CharacterFace, type Expression } from './face';

/** O que as cenas usam de um personagem, seja desenhado no código ou em imagem. */
export interface Actor {
  readonly who: VoiceId;
  container: Phaser.GameObjects.Container;
  lookAt: number;
  setExpression(e: Expression): void;
  snap(e: Expression): void;
  speak(plan: SpeechPlan): void;
  stopSpeaking(): void;
  update(dt: number): void;
}

const GOD_POSE: Record<Expression, Pose> = {
  neutro: 'neutro',
  duvida: 'neutro',
  pensando: 'neutro',
  surpreso: 'neutro',
  maroto: 'maroto',
  malvado: 'maroto',
  animado: 'maroto',
  rindo: 'rindo',
  bochecha: 'cuspir',
  cuspindo: 'cuspindo',
};

/**
 * Deus e o anjinho na mesma imagem (como vieram do Grok). A troca de pose é um corte
 * seco, como no stop motion (esmaecer duas imagens diferentes deixa um fantasma).
 * Enquanto Deus fala a linha toda, segura a pose "falando"; o corpo não pula.
 * Uma faixa de nuvens presa à imagem esconde o corte da base em qualquer tela.
 * A origem do container é a boca de Deus.
 */
export class ImageDuo {
  readonly container: Phaser.GameObjects.Container;
  readonly god: Actor;
  readonly pal: Actor;
  /** No fim, "rindo" vira "comemorando" quando essa pose existe. */
  celebrate = false;
  private base: Phaser.GameObjects.Image;
  private over: Phaser.GameObjects.Image;
  private shown: Pose = 'neutro';
  private godExpr: Expression = 'neutro';
  private palExpr: Expression = 'neutro';
  private plan: SpeechPlan | null = null;
  private planT = 0;
  private speaker: VoiceId = 'deus';
  private fade?: Phaser.Tweens.Tween;
  private readonly t = theme();

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    scale = 1,
  ) {
    const L = this.t.cast;
    const ox = -L.mouth[0];
    const oy = -L.mouth[1];
    this.base = scene.add.image(ox, oy, this.key('neutro')).setOrigin(0);
    this.over = scene.add.image(ox, oy, this.key('neutro')).setOrigin(0).setAlpha(0);
    this.container = scene.add.container(x, y, [this.base, this.over, ...cloudSkirt(scene, L.w, L.h, ox, oy)]).setScale(scale);
    const duo = this;
    const dummy = scene.add.container(x, y).setVisible(false);
    this.god = {
      who: 'deus',
      container: this.container,
      lookAt: 0,
      setExpression: (e) => duo.setExpr('deus', e, false),
      snap: (e) => duo.setExpr('deus', e, true),
      speak: (p) => duo.speak('deus', p),
      stopSpeaking: () => duo.stop(),
      update: (dt) => duo.update(dt),
    };
    this.pal = {
      who: 'comparsa',
      container: dummy,
      lookAt: 0,
      setExpression: (e) => duo.setExpr('comparsa', e, false),
      snap: (e) => duo.setExpr('comparsa', e, true),
      speak: (p) => duo.speak('comparsa', p),
      stopSpeaking: () => duo.stop(),
      update: () => {},
    };
  }

  static available(scene: Phaser.Scene): boolean {
    return scene.textures.exists(castKey(theme().id, 'neutro'));
  }

  private key(p: Pose): string {
    return castKey(this.t.id, p);
  }

  has(p: Pose): boolean {
    return this.scene.textures.exists(this.key(p));
  }

  /** Posição na tela de um ponto da imagem (cabeça de Deus, do anjinho...). */
  point(which: 'godHead' | 'palHead' | 'mouth'): { x: number; y: number } {
    const L = this.t.cast;
    const [px, py] = L[which];
    const s = this.container.scaleX;
    return { x: this.container.x + (px - L.mouth[0]) * s, y: this.container.y + (py - L.mouth[1]) * s };
  }

  /** Posição do container para a imagem ficar centrada em x, com o topo em y, na escala s. */
  static placeTop(cx: number, top: number, s: number): { x: number; y: number } {
    const L = theme().cast;
    return { x: cx + (L.mouth[0] - L.w / 2) * s, y: top + L.mouth[1] * s };
  }

  private wanted(): Pose {
    let p = GOD_POSE[this.godExpr];
    if (p === 'cuspindo' && !this.has('cuspindo')) p = 'cuspir';
    if (p === 'neutro' && (this.palExpr === 'maroto' || this.palExpr === 'malvado') && this.has('cochicho')) p = 'cochicho';
    if (p === 'neutro' && this.palExpr === 'rindo') p = 'rindo';
    if (p === 'rindo' && this.celebrate && this.has('comemorando')) p = 'comemorando';
    return p;
  }

  private setExpr(who: VoiceId, e: Expression, instant: boolean): void {
    if (who === 'deus') this.godExpr = e;
    else this.palExpr = e;
    this.show(this.wanted(), instant);
  }

  private show(p: Pose, _instant: boolean): void {
    if (p === this.shown) return;
    this.shown = p;
    this.fade?.stop();
    this.base.setTexture(this.key(p));
    this.over.setAlpha(0);
  }

  private speak(who: VoiceId, plan: SpeechPlan): void {
    this.plan = plan;
    this.planT = 0;
    this.speaker = who;
  }

  private stop(): void {
    this.plan = null;
    this.show(this.wanted(), true);
  }

  update(dt: number): void {
    if (this.plan) {
      this.planT += dt;
      if (this.planT > this.plan.duration + 0.15) this.plan = null;
    }
    // Deus falando segura a boca aberta pela linha inteira; sem trocar a cada sílaba
    const base = this.wanted();
    const talking = this.plan && this.speaker === 'deus' && this.has('falando') && (base === 'neutro' || base === 'maroto');
    const p: Pose = talking ? 'falando' : base;
    if (p !== this.shown) this.show(p, true);
  }
}

/**
 * Nuvens opacas do tema na frente da base da imagem, em duas fileiras que se sobrepõem,
 * para o corte reto da base nunca aparecer (nem entre os gomos das nuvens).
 */
function cloudSkirt(scene: Phaser.Scene, w: number, h: number, ox: number, oy: number): Phaser.GameObjects.Image[] {
  if (!scene.textures.exists('cloud')) return [];
  const src = scene.textures.get('cloud').getSourceImage() as { width: number; height: number };
  const out: Phaser.GameObjects.Image[] = [];
  const row = (n: number, span: number, widthK: number, dy: number, shift: number) => {
    const cw = span / (n - 1);
    const sc = (cw * widthK) / src.width;
    for (let i = 0; i < n; i++) {
      const x = ox + (w - span) / 2 + shift + i * cw;
      const y = oy + h + dy + (i % 2) * 8;
      out.push(scene.add.image(x, y, 'cloud').setScale(sc).setFlipX(i % 2 === 1));
    }
  };
  row(7, w * 1.2, 1.9, -44, 0); // fileira de trás: cobre a linha da base
  row(6, w * 1.2, 2.1, -4, (w * 1.2) / 12); // fileira da frente, nos vãos da de trás
  return out;
}

/** Personagens do tema atual; sem as imagens, volta aos desenhos feitos no código. */
export function makeCast(
  scene: Phaser.Scene,
  x: number,
  y: number,
  palAt: { x: number; y: number },
  scale = 1,
): { god: Actor; pal: Actor; duo: ImageDuo | null } {
  if (ImageDuo.available(scene)) {
    const duo = new ImageDuo(scene, x, y, scale * theme().cast.scale);
    return { god: duo.god, pal: duo.pal, duo };
  }
  const god = new CharacterFace(scene, 'deus', x, y);
  const pal = new CharacterFace(scene, 'comparsa', palAt.x, palAt.y);
  return { god, pal, duo: null };
}
