import type Phaser from 'phaser';

/**
 * Ajudantes de desenho para a arte feita no código: caminhos no formato do SVG
 * (M, L, Q, C, Z, também minúsculos), preenchidos e com contorno, e sombras
 * suaves feitas com camadas transparentes. Tudo vira pontos para o Phaser.
 */
export type Pt = { x: number; y: number };


/** Converte um caminho SVG simples em listas de pontos (uma por subcaminho). */
const cache = new Map<string, Pt[][]>();

export function pathPoints(d: string, steps = 10): Pt[][] {
  const key = steps + '|' + d;
  const hit = cache.get(key);
  if (hit) return hit;
  const res = parsePath(d, steps);
  if (cache.size < 500) cache.set(key, res);
  return res;
}

function parsePath(d: string, steps: number): Pt[][] {
  const tokens = d.match(/[MLQCZmlqcz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cmd = 'M';
  let i = 0;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    if (C === 'Z') {
      if (cur.length) out.push(cur);
      cur = [];
      x = sx;
      y = sy;
      continue;
    }
    if (C === 'M') {
      if (cur.length) out.push(cur);
      x = ox + num();
      y = oy + num();
      sx = x;
      sy = y;
      cur = [{ x, y }];
      cmd = rel ? 'l' : 'L';
    } else if (C === 'L') {
      x = ox + num();
      y = oy + num();
      cur.push({ x, y });
    } else if (C === 'Q') {
      const x1 = ox + num();
      const y1 = oy + num();
      const x2 = ox + num();
      const y2 = oy + num();
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const a = (1 - t) * (1 - t);
        const b = 2 * (1 - t) * t;
        const c = t * t;
        cur.push({ x: a * x + b * x1 + c * x2, y: a * y + b * y1 + c * y2 });
      }
      x = x2;
      y = y2;
    } else if (C === 'C') {
      const x1 = ox + num();
      const y1 = oy + num();
      const x2 = ox + num();
      const y2 = oy + num();
      const x3 = ox + num();
      const y3 = oy + num();
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const a = (1 - t) ** 3;
        const b = 3 * (1 - t) ** 2 * t;
        const c = 3 * (1 - t) * t * t;
        const e = t ** 3;
        cur.push({ x: a * x + b * x1 + c * x2 + e * x3, y: a * y + b * y1 + c * y2 + e * y3 });
      }
      x = x3;
      y = y3;
    } else {
      i++; // comando desconhecido: pula
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Move e escala pontos (para reaproveitar um mesmo caminho em outro lugar). */
export function transform(paths: Pt[][], dx: number, dy: number, sx = 1, sy = sx): Pt[][] {
  return paths.map((p) => p.map((q) => ({ x: q.x * sx + dx, y: q.y * sy + dy })));
}

export function fillPath(g: Phaser.GameObjects.Graphics, d: string | Pt[][], color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  for (const p of typeof d === 'string' ? pathPoints(d) : d) if (p.length > 2) g.fillPoints(p, true);
}

export function strokePath(g: Phaser.GameObjects.Graphics, d: string | Pt[][], width: number, color: number, alpha = 1, closed = false): void {
  g.lineStyle(width, color, alpha);
  for (const p of typeof d === 'string' ? pathPoints(d) : d) if (p.length > 1) g.strokePoints(p, closed);
}

let OUT = 0x3b2a20;
let WK = 1;
/** Cor e espessura padrão do traço (cada tema tem a sua). */
export function setInk(color: number, widthK: number): void {
  OUT = color;
  WK = widthK;
}

/** Forma com contorno escuro (o "traço" da arte). */
export function ink(g: Phaser.GameObjects.Graphics, d: string | Pt[][], color: number, outline = OUT, width = 3): void {
  width *= WK;
  const pts = typeof d === 'string' ? pathPoints(d) : d;
  fillPath(g, pts, color);
  strokePath(g, pts, width, outline, 1, true);
}

/** Sombra/luz suave em elipse: várias camadas transparentes, mais forte no centro. */
export function glow(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number, color: number, alpha = 0.35, layers = 6): void {
  for (let i = 0; i < layers; i++) {
    const k = 1 - i / layers;
    g.fillStyle(color, alpha / layers);
    g.fillEllipse(x, y, rx * 2 * k, ry * 2 * k);
  }
}

/** Elipse com contorno. */
export function inkEllipse(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, outline = OUT, width = 3): void {
  width *= WK;
  g.fillStyle(outline, 1);
  g.fillEllipse(x, y, w + width * 2, h + width * 2);
  g.fillStyle(color, 1);
  g.fillEllipse(x, y, w, h);
}

/** Polígono "bolha" irregular em volta de um centro (pedras, respingos). */
export function blob(cx: number, cy: number, rx: number, ry: number, seed: number, n = 10, rough = 0.22): Pt[] {
  let st = seed * 9301 + 49297;
  const rnd = () => {
    st = (st * 9301 + 49297) % 233280;
    return st / 233280;
  };
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const k = 1 - rough + rnd() * rough;
    pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
  }
  // suaviza com pontos médios curvos
  const sm: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = pts[(i + 2) % n];
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    for (let k = 0; k < 4; k++) {
      const t = k / 4;
      sm.push({
        x: (1 - t) * (1 - t) * m1.x + 2 * (1 - t) * t * b.x + t * t * m2.x,
        y: (1 - t) * (1 - t) * m1.y + 2 * (1 - t) * t * b.y + t * t * m2.y,
      });
    }
  }
  return sm;
}
