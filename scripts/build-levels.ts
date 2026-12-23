// 100 kampanya bölümünü üretir ve her birini yapay oyuncuyla ölçüp atış/yıldız dengesini kurar.
// Çalıştır: npx tsx scripts/build-levels.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { BOARD_CONFIG, BOSS_ATTACK_EVERY } from '../src/config/constants';
import { runBossTurn } from '../src/engine/boss';
import {
  countSpecial, countTargetBubbles, findColorMatchCluster, findFloatingBubbles, getAvailableColorsOnBoard,
  getLowestBubbleBottomY, getMaxColsForRow, getNeighbors, hexDistance, parseLevelLayout, type GridCoord,
} from '../src/engine/hexGrid';
import { resolveShotOnGrid } from '../src/engine/rules';
import { computeTrajectory } from '../src/engine/trajectory';
import type { BubbleColor, BubbleGrid } from '../src/types/game';

const CODES = 'RCEAVP';
const NAME: Record<string, BubbleColor> = { R: 'ruby', C: 'cyan', E: 'emerald', A: 'amber', V: 'violet', P: 'pearl' };
const rng = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const { sin, cos, abs, hypot, atan2, floor, PI, max, min } = Math;

// Motif: (x: -1.1..1.1, y: 0..h) -> ton (renk bandı) ya da -1 (boş). h: satır yüksekliği (x ile aynı ölçek)
type Motif = (x: number, y: number, h: number) => number;
const M: Record<string, Motif> = {
  rings: (x, y, h) => { const r = hypot(x, y - h / 2); return r > h / 2 + 0.06 ? -1 : floor(r / 0.21); },
  heart: (x, y, h) => { const u = x / 1.02, v = (h * 0.62 - y) / (h * 0.56); const f = (u * u + v * v - 0.42) ** 3 - u * u * v ** 3 * 0.9; return f > 0.02 ? -1 : floor((abs(u) + 1 - v) / 0.33); },
  butterfly: (x, y, h) => { const a = atan2(y - h / 2, abs(x) + 0.01), r = hypot(x, (y - h / 2)); const w = 1.12 * abs(cos(a * 2.1)) ** 0.6 * (a < 0 ? 1.05 : 0.9); return abs(x) < 0.12 ? 0 : r < w ? 1 + floor(r / 0.26) : -1; },
  spiral: (x, y, h) => { const r = hypot(x, y - h / 2), a = atan2(y - h / 2, x); const k = ((a / (2 * PI) + r * 1.55) % 1 + 1) % 1; return r > 1.12 || k > 0.66 ? -1 : floor(r * 1.55 - k + 1.2) + (k > 0.33 ? 1 : 0); },
  saturn: (x, y, h) => { const v = y - h / 2, r = hypot(x, v); const t = x * 0.42 + v; const q = hypot(x / 1.12, (v + x * 0.3) / 0.26); return r < 0.56 ? floor((t + 1) / 0.2) : abs(q - 0.9) < 0.22 ? 5 : -1; },
  lattice: (x, y) => { const a = floor((x + y * 0.58 + 9) / 0.52), b = floor((x - y * 0.58 + 9) / 0.52); return (a + b) % 3 === 0 && hypot(((x + y * 0.58 + 9) % 0.52) - 0.26, ((x - y * 0.58 + 9) % 0.52) - 0.26) < 0.15 ? -1 : a * 2 + b; },
  waves: (x, y) => floor((y + 0.16 * sin(x * 4.4)) / 0.36),
  chandelier: (x, y, h) => { const c = floor((x + 1.15) / 0.38); const L = h * [0.55, 0.85, 0.7, 1, 0.65, 0.9, 0.5][c % 7]; return y < 0.2 ? floor((x + 1.2) / 0.55) : ((x + 1.15) % 0.38) > 0.33 && y > 0.4 ? -1 : y < L ? c + floor(y / 0.5) : -1; },
  hourglass: (x, y, h) => (abs(x) > 0.24 + abs(y - h / 2) * 0.95 / (h / 2) ? -1 : floor(y / 0.34)),
  star: (x, y, h) => { const v = y - h * 0.52, r = hypot(x, v); let a = atan2(x, -v); const s = 2 * PI / 5; a = abs(a - s * Math.round(a / s)); return r * (0.55 + a * 0.98) > 0.62 ? -1 : floor(r / 0.24); },
  flower: (x, y, h) => { const v = y - h / 2, r = hypot(x, v), a = atan2(v, x); return r < 0.3 ? 0 : r < 0.78 + 0.32 * cos(6 * a) ? 1 + (floor((a + PI) / (PI / 3) + 0.5) % 6) : -1; },
  eye: (x, y, h) => { const v = (y - h / 2) / (h / 2), r = hypot(x, y - h / 2); return abs(v) > cos(x * 1.35) ? -1 : r < 0.22 ? 0 : r < 0.46 ? 1 : 2 + (abs(v) > cos(x * 1.35) - 0.35 ? 1 : 2); },
  patches: (x, y) => floor((x + 2 + 0.12 * sin(y * 5)) / 0.42) * 2 + floor(y / 0.36) * 3,
  helix: (x, y) => { const a = 0.72 * sin(y * 2.5), b = -a; return abs(x - a) < 0.27 ? floor(y / 0.52) : abs(x - b) < 0.27 ? 3 + floor(y / 0.52) : floor(y / 0.18) % 3 === 0 && abs(x) < abs(a) ? 2 : -1; },
  castle: (x, y, h) => { const t = h - y; return t > h * 0.72 && floor((x + 1.2) / 0.34) % 2 === 0 && y > 0.18 ? -1 : t < h * 0.34 && abs(x) < 0.26 ? -1 : floor(y / 0.35) + (floor((x + 2 + (floor(y / 0.35) % 2) * 0.2) / 0.55) % 2) * 2; },
  snowflake: (x, y, h) => { const v = y - h / 2, r = hypot(x, v); let a = atan2(v, x); const s = PI / 3; a = a - s * Math.round(a / s); const px = r * cos(a), py = abs(r * sin(a)); return r > 1.12 ? -1 : py < 0.13 ? floor(px / 0.3) : abs(px - 0.62 - py * 0.6) < 0.12 && py < 0.42 ? 4 : r < 0.36 ? 1 : -1; },
  flame: (x, y, h) => { const t = 1 - y / h; const w = 0.98 * sin(max(0.02, (1 - t) * 0.86 + 0.1) * PI) ** 0.8, c = 0.2 * sin(t * 5); const d = abs(x - c) / max(0.01, w); return d > 1 ? -1 : floor(d * 3) + (t > 0.6 ? 1 : 0); },
  mushroom: (x, y, h) => { const cap = h * 0.55; return y < cap ? (hypot(x / 1.1, (cap - y) / cap) < 1.02 ? (hypot(((x + 1.2) % 0.6) - 0.3, ((y + 0.1) % 0.5) - 0.25) < 0.15 ? 5 : floor(y / 0.42)) : -1) : abs(x) < 0.3 ? 3 : -1; },
  chevrons: (x, y) => { const k = (y + abs(x) * 0.62) / 0.36; return floor(k); },
  galaxy: (x, y, h) => { const v = y - h / 2, r = hypot(x, v), a = atan2(v, x); return r < 0.26 ? 0 : r > 1.12 ? -1 : cos(3 * a - r * 6.2) > -0.25 ? 1 + floor(r / 0.24) : -1; },
  shelves: (x, y) => { const k = floor(y / 0.52), f = (y % 0.52) / 0.52; return f < 0.66 ? (k % 2 ? (x < 0.62 ? k + floor((x + 2) / 0.7) : -1) : x > -0.62 ? k + 1 + floor((x + 2) / 0.7) : -1) : abs(x - (k % 2 ? -0.75 : 0.75)) < 0.24 ? k : -1; },
  islands: (x, y) => { const j = floor(y / 0.74), i = floor((x + 1.5 + (j % 2) * 0.36) / 0.74); const r = hypot(x + 1.5 + (j % 2) * 0.36 - i * 0.74 - 0.37, y - j * 0.74 - 0.37); return r < 0.35 ? i * 2 + j : r < 0.41 && (i + j) % 2 ? i : -1; },
  cross: (x, y, h) => { const v = y - h / 2; const a = abs(abs(x) - abs(v) * 1.0); return a < 0.34 ? floor((abs(x) + abs(v)) / 0.4) : -1; },
  stripes: (x, y) => floor((x + 1.3 + y * 0.34) / 0.37),
  arch: (x, y, h) => { const r = hypot(x, (h - y) * 0.98 / (h / 1.12)); return r < 0.52 ? -1 : floor((r - 0.52) / 0.2); },
};
const CLEAR = ['waves', 'rings', 'chevrons', 'heart', 'stripes', 'arch', 'flower', 'hourglass', 'patches', 'star', 'chandelier', 'eye', 'castle', 'butterfly', 'mushroom', 'saturn', 'flame', 'cross', 'galaxy', 'lattice', 'spiral', 'snowflake'];
const TALL = ['shelves', 'waves', 'lattice', 'chandelier', 'chevrons', 'helix', 'patches', 'galaxy', 'stripes', 'castle', 'rings', 'islands', 'butterfly', 'spiral', 'hourglass'];

type Cells = string[][];
const xy = (r: number, c: number) => ({ x: (c * 38 + (r % 2) * 19 - 190) / 190, y: (r * 33) / 190 });
const solid = (g: Cells, r: number, c: number) => g[r]?.[c] !== undefined && g[r][c] !== '.';

/** Boşta kalan parçaları tavana iplerle bağlar */
function tether(g: Cells, rnd: () => number): void {
  for (let guard = 0; guard < 60; guard++) {
    const f = findFloatingBubbles(parseLevelLayout(g.map((r) => r.join(''))));
    if (!f.length) return;
    let { row, col } = f.reduce((a, b) => (b.row < a.row || (b.row === a.row && abs(b.col - 5) < abs(a.col - 5)) ? b : a));
    const ch = g[row][col];
    while (row > 0) {
      const up = getNeighbors(row, col).filter((n) => n.row === row - 1);
      const hit = up.some((n) => solid(g, n.row, n.col));
      if (hit) break;
      const n = up[floor(rnd() * up.length)];
      row = n.row;
      col = n.col;
      g[row][col] = ch;
    }
  }
}

interface Raw { goal: 'c' | 's' | 'b'; colors: string; rows: string[]; hp: number }
function design(id: number, seed: number): Raw {
  const rnd = rng(id * 7919 + seed * 104729);
  const w = Math.ceil(id / 20);
  const k = ((id - 1) % 20) / 19; // dünyadaki ilerleme
  const nCol = id % 20 === 0 ? (w === 1 ? 4 : 5) : id <= 3 ? 3 : id <= 14 ? 4 : w === 1 ? 4 + (id % 2) : w === 2 ? 5 : id % 3 === 0 || w === 3 ? 5 : 6;
  const start = (id * 5 + w) % 6;
  const colors = [...CODES].map((_, i) => CODES[(i + start) % 6]).slice(0, nCol).join('');
  const pick = (t: number) => colors[((t % nCol) + nCol) % nCol];

  if (id % 20 === 0) {
    // Bekçi: merkez (6,5), çevresinde döner kalkanlar
    const g: Cells = Array.from({ length: 11 }, (_, r) => Array(getMaxColsForRow(r)).fill('.'));
    const b = { row: 6, col: 5 };
    const outer = w >= 3 ? 4 : 3;
    for (let r = 0; r < 11; r++) for (let c = 0; c < g[r].length; c++) {
      const d = hexDistance({ row: r, col: c }, b);
      if (d < 2 || d > outer) continue;
      const p = xy(r, c), o = xy(6, 5);
      const a = (atan2(p.y - o.y, p.x - o.x) + PI) / (2 * PI);
      if (d === 4 && floor(a * 12) % 2) continue;
      g[r][c] = pick(floor(a * (d === 2 ? nCol : nCol * 1.6) + d));
      if (w === 2 && d === 3 && rnd() < 0.3) g[r][c] = g[r][c].toLowerCase();
      if (w === 3 && d === 4 && rnd() < 0.3) g[r][c] = 'S';
      if (w === 4 && d === 3 && rnd() < 0.34) g[r][c] = String(CODES.indexOf(g[r][c]) + 1);
      if (w === 5 && d >= 3 && rnd() < 0.3) g[r][c] = '?';
    }
    g[6][5] = 'B';
    for (const n of getNeighbors(6, 5)) g[n.row][n.col] = '.';
    return { goal: 'b', colors, rows: g.map((r) => r.join('')), hp: [16, 20, 24, 22, 28][w - 1] };
  }

  const cores = id >= 3 && id % 3 === 0;
  const H = cores ? min(30, floor(9 + k * 9 + (w - 1) * 2.6 + rnd() * 2)) : min(12, floor(5 + k * 4 + (w - 1) * 0.9 + rnd() * 1.5));
  const g: Cells = [];
  if (cores) {
    // Uzun bölümler: 1-3 motif üst üste
    let y0 = 0;
    let n = floor(rnd() * TALL.length);
    while (y0 < H) {
      const part = min(H - y0, H - y0 < 16 ? H - y0 : floor(8 + rnd() * 4));
      const m = M[TALL[(id * 3 + n++) % TALL.length]];
      const shift = floor(rnd() * nCol);
      for (let i = 0; i < part; i++) {
        const r = y0 + i;
        g[r] = Array.from({ length: getMaxColsForRow(r) }, (_, c) => { const p = xy(r, c); const t = m(p.x, (i * 33) / 190, ((part - 1) * 33) / 190); return t < 0 ? '.' : pick(t + shift); });
      }
      y0 += part;
    }
  } else {
    const m = M[CLEAR[(id * 5 + floor(id / 7) + seed) % CLEAR.length]];
    for (let r = 0; r < H; r++) g[r] = Array.from({ length: getMaxColsForRow(r) }, (_, c) => { const p = xy(r, c); const t = m(p.x, p.y, ((H - 1) * 33) / 190); return t < 0 ? '.' : pick(t); });
  }
  // Renk karışıklığı zorlukla artar (2'li öbekler hâlinde)
  const mess = (0.02 + 0.05 * (w - 1) + 0.09 * k) * (cores ? 1.7 : 1);
  for (let r = 0; r < H; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] !== '.' && rnd() < mess) {
    const ch = pick(floor(rnd() * nCol));
    g[r][c] = ch;
    const n = getNeighbors(r, c).find((q) => solid(g, q.row, q.col));
    if (n && rnd() < 0.7) g[n.row][n.col] = ch;
  }
  if (id === 1) { g.length = 0; for (const s of ['RRR.CCC.EEE', 'RR.CCC.EEE', '.CCC.EEE.RR', '..EE.RRR.C']) g.push([...s]); return { goal: 'c', colors: 'RCE', rows: g.map((r) => r.join('')), hp: 0 }; }
  tether(g, rnd);

  const cells = () => g.flatMap((row, r) => row.map((ch, c) => ({ r, c, ch })).filter((q) => CODES.includes(q.ch)));
  const inner = (r: number, c: number) => getNeighbors(r, c).filter((n) => solid(g, n.row, n.col)).length;
  const place = (n: number, ch: string | ((o: string) => string), ok: (q: { r: number; c: number }) => boolean, apart = 0) => {
    const done: GridCoord[] = [];
    for (let t = 0; t < 400 && done.length < n; t++) {
      const l = cells();
      if (!l.length) break;
      const q = l[floor(rnd() * l.length)];
      if (!ok(q) || done.some((d) => hexDistance(d, { row: q.r, col: q.c }) < apart)) continue;
      g[q.r][q.c] = typeof ch === 'string' ? ch : ch(q.ch);
      done.push({ row: q.r, col: q.c });
    }
  };
  if (cores) {
    const n = min(8, 2 + floor(H / 6) + (w > 2 ? 1 : 0));
    // Çekirdekler derinliğe yayılır
    for (let i = 0; i < n; i++) { const lo = 2 + ((H - 3) * i) / n, hi = 2 + ((H - 3) * (i + 1)) / n; place(1, '*', (q) => q.r >= lo && q.r <= hi && inner(q.r, q.c) >= 3); }
  }
  const total = cells().length;
  if (w >= 2) place(floor(total * (w === 2 ? 0.08 + 0.1 * k : 0.07)), (o) => o.toLowerCase(), (q) => q.r > 0, 1);
  if (w === 3 || w === 5) place(floor(total * (w === 3 ? 0.05 + 0.05 * k : 0.04)), 'S', (q) => q.r > 1 && inner(q.r, q.c) >= 2, 2);
  if (w === 4) for (let i = 0; i < 2 + floor(k * 4); i++) {
    const l = cells().filter((q) => q.r > 0 && q.r < H - 1);
    const q = l[floor(rnd() * l.length)];
    if (q) for (const n of [{ row: q.r, col: q.c }, ...getNeighbors(q.r, q.c).slice(0, 3 + floor(rnd() * 3))]) { const ch = g[n.row]?.[n.col]; if (ch && CODES.includes(ch)) g[n.row][n.col] = String(CODES.indexOf(ch) + 1); }
  }
  if (w === 5) place(floor(total * (0.08 + 0.07 * k)), '?', () => true, 2);
  if (id >= 5) place(id % 2 ? 1 : 2, id % 4 < 2 ? 'N' : 'L', (q) => q.r > 1 && inner(q.r, q.c) >= 4, 4);
  return { goal: cores ? 's' : 'c', colors, rows: g.map((r) => r.join('')), hp: 0 };
}

// ───────────── yapay oyuncu ─────────────
const clone = (g: BubbleGrid): BubbleGrid => g.map((r) => r.map((c) => (c ? { ...c } : null)));
export function play(l: { goal: string; colors: BubbleColor[]; rows: string[]; hp: number }, seed: number, cap: number) {
  const rnd = rng(seed);
  let g = parseLevelLayout(l.rows, l.colors);
  let hp = l.hp, shots = 0, score = 0, combo = 0;
  const bossRow = l.rows.findIndex((r) => r.includes('B'));
  const boss = bossRow >= 0 ? { row: bossRow, col: l.rows[bossRow].indexOf('B') } : null;
  const rand = () => { const a = getAvailableColorsOnBoard(g, l.colors); return a[floor(rnd() * a.length)]; };
  let cur = rand(), nxt = rand();
  while (shots < cap) {
    const oy = max(690, getLowestBubbleBottomY(g) + 235);
    const spots = new Map<string, { x: number; y: number }>();
    for (let d = 15; d <= 165; d += 2.5) {
      const t = computeTrajectory(BOARD_CONFIG.launcherX, oy, (d * PI) / 180, g, 3);
      if (t.snapCell) spots.set(`${t.snapCell.row},${t.snapCell.col}`, t.impactPoint);
    }
    let best = -1e9, move: { p: { x: number; y: number }; swap: boolean } | null = null;
    for (const swap of [false, true]) for (const [key, p] of spots) {
      const color = swap ? nxt : cur;
      const [row, col] = key.split(',').map(Number);
      g[row][col] = { row, col, color, special: 'normal', hp: 1, id: 0 };
      const n = findColorMatchCluster(g, row, col, color).length;
      g[row][col] = null;
      let v = n === 2 ? 0.6 - row * 0.02 : -0.5 - row * 0.05;
      if (n >= 3) {
        const c = clone(g);
        const r = resolveShotOnGrid(c, p.x, p.y, color, 'normal', combo);
        const freed = [...r.droppedCells, ...r.poppedCells].filter((q) => q.special === 'core').length;
        v = r.poppedCells.length + r.droppedCells.length * 1.6 + freed * 12 + r.bossDamage * 5 + r.crackedCells.length + r.thawedCells.length;
      }
      if (v > best) { best = v; move = { p, swap }; }
    }
    if (!move) break;
    const color = move.swap ? nxt : cur;
    if (!move.swap) cur = nxt;
    const r = resolveShotOnGrid(g, move.p.x, move.p.y, color, 'normal', combo);
    shots++;
    combo = r.comboCount;
    score += r.scoreGained + r.bossDamage * 60 + [...r.droppedCells, ...r.poppedCells].filter((q) => q.special === 'core').length * 500;
    hp -= r.bossDamage;
    const done = l.goal === 'b' ? hp <= 0 : l.goal === 's' ? countSpecial(g, 'core') === 0 : r.boardCleared || countTargetBubbles(g) === 0;
    if (done) return { shots, score, ok: true };
    for (const row of g) for (const c of row) if (c?.special === 'shift') c.color = l.colors[(l.colors.indexOf(c.color) + 1) % l.colors.length];
    if (boss) { runBossTurn(g, boss, shots % BOSS_ATTACK_EVERY === 0, l.colors, rnd); for (const f of findFloatingBubbles(g)) g[f.row][f.col] = null; }
    const ok = getAvailableColorsOnBoard(g, l.colors);
    if (!ok.includes(cur)) cur = rand();
    nxt = rand();
  }
  return { shots, score, ok: false };
}

const med = (a: number[]) => [...a].sort((x, y) => x - y)[floor(a.length / 2)];
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
const out: unknown[] = [];
const RUNS = 7;
for (let id = 1; id <= 100; id++) {
  if (only && !only.includes(id)) continue;
  for (let seed = 0; ; seed++) {
    const d = design(id, seed);
    const cols = [...d.colors].map((c) => NAME[c]);
    const res = Array.from({ length: RUNS }, (_, i) => play({ goal: d.goal, colors: cols, rows: d.rows, hp: d.hp }, id * 100 + i, 75));
    const wins = res.filter((r) => r.ok);
    const m = med(res.map((r) => r.shots));
    const bubbles = d.rows.join('').replace(/\./g, '').length;
    const kk = ((id - 1) % 20) / 19, ww = Math.ceil(id / 20);
    // Hedef uzunluk: kısa biten bölümler elenir, sınır denemeler ilerledikçe gevşer
    const want = (d.goal === 'b' ? 8 : 7 + ww * 2 + kk * (d.goal === 's' ? 5 : 7)) * (id < 6 ? 0.6 : 1) - seed * 0.09;
    const limit = id < 10 ? 18 : 30;
    if ((wins.length < RUNS - 1 || m > limit || m < want || bubbles < 18) && seed < 70) continue;
    // Ustalık payı: başlarda bol, dünyanın sonuna doğru daralır; her 5. bölüm zor
    const k = ((id - 1) % 20) / 19, w = Math.ceil(id / 20);
    const slack = 1.62 - 0.06 * (w - 1) - 0.14 * k - (id % 5 === 0 && id % 20 ? 0.08 : 0);
    const shots = max(id <= 5 ? 18 : 14, Math.ceil(m * slack) + 3);
    const s3 = med(res.map((r) => r.score)) * 0.85 + 150 * (shots - m) * 0.55;
    const rd = (x: number) => Math.round(x / 50) * 50;
    out.push([d.goal, shots, d.colors, [rd(s3 * 0.42), rd(s3 * 0.72), rd(s3)], d.hp, d.rows.join('/')]);
    console.log(id, d.goal, `seed ${seed} rows ${d.rows.length} cells ${bubbles} bot ${m} (${wins.length}/${RUNS}) shots ${shots} s3 ${rd(s3)}`);
    if (only) console.log(d.rows.map((r, i) => (i % 2 ? ' ' : '') + [...r].join(' ')).join('\n'));
    break;
  }
}
// Yalnız seçilen bölümler üretildiyse mevcut dosyaya yerleştir
if (only) {
  const old = JSON.parse(readFileSync('src/levels/levels.json', 'utf8')) as unknown[];
  only.forEach((id, i) => (old[id - 1] = out[i]));
  out.splice(0, out.length, ...old);
}
writeFileSync('src/levels/levels.json', `[\n${out.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
