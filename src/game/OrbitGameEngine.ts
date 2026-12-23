import { BOARD_CONFIG, BOSS_ATTACK_EVERY, BUBBLE_PALETTE, WORLDS } from '../config/constants';
import {
  countSpecial,
  countTargetBubbles,
  findColorMatchCluster,
  findFloatingBubbles,
  getAvailableColorsOnBoard,
  getLowestBubbleBottomY,
  hexDistance,
  hexToPixel,
  hitCellAt,
  isInert,
  parseLevelLayout,
  type GridCoord,
} from '../engine/hexGrid';
import { runBossTurn } from '../engine/boss';
import { calculateMatchScore, calculateStars, resolveShotOnGrid, type ShotResolution } from '../engine/rules';
import { computeTrajectory, pointerToAimAngle, type TrajectoryResult } from '../engine/trajectory';
import { soundEngine } from '../audio/SoundEngine';
import { nativeBridge } from '../platform/nativeBridge';
import { t as tr } from '../i18n/translations';
import type {
  BubbleColor,
  BubbleGrid,
  BubbleStyleId,
  GameMode,
  GridCell,
  HudSnapshot,
  LanguageCode,
  LauncherSkinId,
  LevelGoal,
  PowerUpId,
  RunOutcome,
  SpecialBubbleType,
} from '../types/game';
import type { SceneSignal } from '../components/Backdrop';
import { img, preloadGameArt } from './art';
import { Painter } from './Painter';
import { Particles } from './Particles';

const { radius: R, width: W, leftPadding: PAD, launcherX: LX, topMargin } = BOARD_CONFIG;
const HIT_SQ = (R * 1.88) ** 2;
/** Fırlatıcı ile en alttaki top arasında korunan boşluk */
const GAP = 235;
const CHARGE_NEEDED = 42;

interface Orb {
  color: BubbleColor;
  special: SpecialBubbleType;
}
interface Projectile extends Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pierced: number;
}
interface Falling {
  x: number;
  y: number;
  vx: number;
  vy: number;
  cell: GridCell;
  delay: number;
  bounced: boolean;
}
interface Popping {
  x: number;
  y: number;
  cell: GridCell;
  delay: number;
  note: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  t: number;
  life: number;
  color: string;
  w: number;
}
interface Label {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  t: number;
  life: number;
  /** true: ekran sabit, büyük duyuru */
  banner: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (outcome: Omit<RunOutcome, 'leveledUp' | 'newPlayerLevel' | 'bestScore'>) => void;
}

export interface LevelStartConfig {
  mode: GameMode;
  levelId: number;
  challengeId: string | null;
  levelName: string;
  levelNameTr: string;
  worldId: number;
  shots: number;
  colors: BubbleColor[];
  starThresholds: [number, number, number];
  bestScore: number;
  layout: string[];
  rewardCoins: number;
  goal: LevelGoal;
  bossHp?: number;
}

const main = (c: BubbleColor) => BUBBLE_PALETTE[c].main;
const hot = (c: BubbleColor) => BUBBLE_PALETTE[c].highlight;
const specialGlow: Partial<Record<SpecialBubbleType, string>> = {
  fireball: '#FF8A1E',
  prism: '#E879F9',
  nova: '#FF4D2E',
  lightning: '#FFD21E',
  core: '#FFD21E',
};
const glowOf = (o: Orb) => specialGlow[o.special] ?? main(o.color);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const backOut = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

export class OrbitGameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private readonly painter = new Painter();
  private readonly fx = new Particles();
  private raf: number | null = null;
  private last = 0;
  private time = 0;
  private paused = false;
  private dirty = true;
  private quality = 2.6;
  private slowFrames = 0;
  private haptics = true;
  private lang: LanguageCode = 'en';

  // Görünüm: tahta birimi cinsinden tuval yüksekliği ve HUD payları
  private viewH = 956;
  private topInset = 90;
  private bottomInset = 74;
  private cam = 0;
  private intro = 0;
  private introFrom = 0;

  private cfg: LevelStartConfig | null = null;
  private grid: BubbleGrid = [];
  private version = 0;
  private score = 0;
  private shotsLeft = 0;
  private shotsUsed = 0;
  private combo = 0;
  private maxCombo = 0;
  private popped = 0;
  private dropped = 0;
  private hits = 0;
  private charge = 0;
  private coresTotal = 0;
  private bossHp = 0;
  private bossMax = 0;
  private bossCell: GridCoord | null = null;
  private bossHurt = 0;
  private spin = 0;
  private adUsed = false;

  private aim = Math.PI / 2;
  private down = false;
  private current: Orb = { color: 'cyan', special: 'normal' };
  private next: Orb = { color: 'ruby', special: 'normal' };
  private precision = false;
  private path: { key: string; res: TrajectoryResult; match: GridCoord[] } | null = null;

  private shot: Projectile | null = null;
  private falling: Falling[] = [];
  private popping: Popping[] = [];
  private rings: Ring[] = [];
  private labels: Label[] = [];
  private bolts: Array<{ y: number; t: number }> = [];
  private walls: Array<{ x: number; y: number; t: number; color: string }> = [];
  private flashes: Array<{ x: number; y: number; r: number; t: number; life: number; color: string }> = [];

  private hitstop = 0;
  private slowmo = 0;
  private trauma = 0;
  private recoil = 0;
  private reload = 0;
  private swapT = 0;
  private ending: { victory: boolean; timer: number; bonus: number; step: number } | null = null;

  constructor(
    private cb: EngineCallbacks,
    private signal: SceneSignal,
  ) {}

  // ───────────── yaşam döngüsü ─────────────
  attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resizeCanvas();
    if (this.raf === null) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  detachCanvas(): void {
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.canvas = this.ctx = null;
  }

  resizeCanvas(): void {
    const c = this.canvas;
    if (!c) return;
    const cssW = Math.max(1, c.clientWidth);
    const cssH = Math.max(1, c.clientHeight);
    this.viewH = (cssH / cssW) * W;
    const px = Math.min(window.devicePixelRatio || 1, this.quality) * cssW;
    c.width = Math.round(px);
    c.height = Math.round((px * cssH) / cssW);
    this.path = null;
    this.dirty = true;
  }

  /** HUD ve alt çubuğun piksel yükseklikleri */
  setInsets(topPx: number, bottomPx: number): void {
    const k = W / Math.max(1, this.canvas?.clientWidth ?? W);
    this.topInset = topPx * k;
    this.bottomInset = bottomPx * k;
    this.path = null;
    this.dirty = true;
  }

  updateVisualSettings(o: {
    launcherSkin: LauncherSkinId;
    bubbleStyle: BubbleStyleId;
    colorblindSymbols: boolean;
    hapticsEnabled: boolean;
    language: LanguageCode;
  }): void {
    this.painter.skin = o.launcherSkin;
    this.painter.style = o.bubbleStyle;
    this.painter.symbols = o.colorblindSymbols;
    this.haptics = o.hapticsEnabled;
    this.lang = o.language;
    preloadGameArt(this.cfg?.worldId ?? 1, o.bubbleStyle);
    this.dirty = true;
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.dirty = true;
    if (p) this.down = false;
  }

  startLevel(cfg: LevelStartConfig): void {
    this.cfg = cfg;
    preloadGameArt(cfg.worldId, this.painter.style);
    this.grid = parseLevelLayout(cfg.layout, cfg.colors);
    this.version++;
    this.score = this.shotsUsed = this.combo = this.maxCombo = this.popped = this.dropped = this.hits = 0;
    this.charge = 0;
    this.shotsLeft = cfg.shots;
    this.coresTotal = countSpecial(this.grid, 'core');
    this.bossMax = this.bossHp = cfg.bossHp ?? 0;
    this.bossCell = null;
    cfg.layout.forEach((row, r) => {
      const c = row.indexOf('B');
      if (c >= 0) this.bossCell = { row: r, col: c };
    });
    this.bossHurt = this.spin = 0;
    this.adUsed = false;
    this.aim = Math.PI / 2;
    this.down = this.precision = false;
    this.shot = this.path = this.ending = null;
    this.falling = [];
    this.popping = [];
    this.rings = [];
    this.labels = [];
    this.bolts = [];
    this.walls = [];
    this.flashes = [];
    this.signal.waves.length = 0;
    this.fx.clear();
    this.hitstop = this.slowmo = this.trauma = this.recoil = this.swapT = 0;
    this.current = { color: this.pick(), special: 'normal' };
    this.next = { color: this.pick(), special: 'normal' };
    this.paused = false;
    // Giriş: tavandan oyun alanına süzülen kamera
    this.cam = this.camGoal();
    this.introFrom = Math.min(0, this.cam - 60) - (this.cam > 40 ? 0 : 130);
    this.intro = this.cam > 40 ? 1.5 : 0.8;
    if (cfg.goal !== 'clear') {
      this.banner(tr(this.lang, cfg.goal === 'boss' ? 'goalBoss' : 'goalCores'), '#FFE27A', 30, 1.7);
    }
    if (this.bossCell) soundEngine.play('boss_hit', 0.8);
    this.emit();
  }

  grantExtraShots(n: number): void {
    if (!this.cfg) return;
    this.shotsLeft += n;
    this.adUsed = true;
    this.ending = null;
    this.paused = false;
    this.banner(`+${n} ${tr(this.lang, 'shots')}`, '#7DFFA8', 34, 1.2);
    soundEngine.play('power');
    this.emit();
  }

  // ───────────── girdi ─────────────
  private get busy(): boolean {
    return this.paused || !!this.shot || !!this.ending || !this.cfg || this.spin > 0;
  }

  swapBubbles(): void {
    if (this.busy) return;
    [this.current, this.next] = [this.next, this.current];
    this.swapT = 0.22;
    this.path = null;
    soundEngine.play('whoosh', 0.5, 1.3);
    this.emit();
  }

  activatePowerUp(id: Exclude<PowerUpId, 'switch'>): boolean {
    if (this.busy) return false;
    if (id === 'precision') {
      if (this.precision) return false;
      this.precision = true;
      this.banner(tr(this.lang, 'precisionOn'), '#7CD8FF', 26, 1);
    } else {
      if (this.current.special !== 'normal') return false;
      this.current = { color: this.current.color, special: id };
      const y = this.launcherWorldY();
      this.ring(LX, y, 90, glowOf(this.current), 5);
      this.fx.burst('dot', LX, y, 22, 230, 9, 0.6, glowOf(this.current), 0);
    }
    this.path = null;
    soundEngine.play('power');
    nativeBridge.triggerHaptic('medium', this.haptics);
    this.emit();
    return true;
  }

  handlePointerMove(cx: number, cy: number): void {
    if (this.paused || this.ending) return;
    this.pointAt(cx, cy);
  }

  handlePointerDown(cx: number, cy: number, button: number): void {
    soundEngine.unlock();
    if (this.paused || this.ending) return;
    const p = this.toView(cx, cy);
    if (button === 2 || Math.hypot(p.x - LX, p.y - this.launcherY()) < 44 || Math.hypot(p.x - this.podX, p.y - this.podY()) < 38) {
      this.swapBubbles();
      return;
    }
    this.down = true;
    this.pointAt(cx, cy);
  }

  handlePointerUp(cx: number, cy: number, button: number): void {
    if (button === 2 || !this.down) return;
    this.down = false;
    if (this.paused || this.ending) return;
    // Fırlatıcının altına sürüklemek atışı iptal eder
    if (this.toView(cx, cy).y < this.launcherY() - 20) {
      this.pointAt(cx, cy);
      this.fireShot();
    }
  }

  cancelPointer(): void {
    this.down = false;
  }

  nudgeAim(d: number): void {
    if (this.paused || this.ending) return;
    const k = Math.PI / 180;
    this.aim = Math.max(BOARD_CONFIG.minAimAngleDeg * k, Math.min(BOARD_CONFIG.maxAimAngleDeg * k, this.aim + d));
  }

  fireShot(): void {
    soundEngine.unlock();
    if (this.busy || this.shotsLeft <= 0) return;
    if (this.intro > 0) this.intro = 0;
    const v = BOARD_CONFIG.projectileSpeed;
    const c = Math.cos(this.aim);
    const s = Math.sin(this.aim);
    const ly = this.launcherWorldY();
    this.shot = { ...this.current, x: LX + c * 30, y: ly - s * 30, vx: c * v, vy: -s * v, pierced: 0 };
    this.shotsLeft--;
    this.shotsUsed++;
    this.recoil = 1;
    this.reload = 1;
    this.precision = false;
    this.current = this.next;
    this.next = { color: this.pick(), special: 'normal' };
    if (this.charge >= 1 && this.current.special === 'normal') {
      this.charge = 0;
      this.current = { color: this.current.color, special: 'fireball' };
      this.banner(tr(this.lang, 'supernova'), '#FFB03A', 34, 1.2);
      soundEngine.play('power', 1, 0.8);
    }
    this.path = null;
    const col = glowOf(this.shot);
    this.flash(LX + c * 50, ly - s * 50, 58, col, 0.18);
    for (let i = 0; i < 9; i++) {
      const a = this.aim + (Math.random() - 0.5) * 0.9;
      const sp = 160 + Math.random() * 260;
      this.fx.emit('streak', LX + c * 44, ly - s * 44, Math.cos(a) * sp, -Math.sin(a) * sp, 4, 0.3, col, 0);
    }
    soundEngine.play(this.shot.special === 'fireball' ? 'fire' : 'shoot');
    nativeBridge.triggerHaptic('light', this.haptics);
    this.emit();
  }

  private toView(cx: number, cy: number) {
    const b = this.canvas!.getBoundingClientRect();
    const k = W / Math.max(1, b.width);
    return { x: (cx - b.left) * k, y: (cy - b.top) * k };
  }

  private pointAt(cx: number, cy: number): void {
    if (!this.canvas) return;
    const p = this.toView(cx, cy);
    this.aim = pointerToAimAngle(p.x, p.y, LX, this.launcherY());
  }

  // ───────────── geometri ─────────────
  private launcherY(): number {
    return this.viewH - this.bottomInset - 66;
  }
  private readonly podX = 88;
  private podY(): number {
    return this.launcherY() + 26;
  }
  /** Dünya -> ekran kayması */
  private offY(): number {
    return this.topInset - topMargin + 14 - this.cam;
  }
  private launcherWorldY(): number {
    return this.launcherY() - this.offY();
  }
  private camGoal(): number {
    const low = this.bossCell ? 0 : getLowestBubbleBottomY(this.grid);
    return Math.max(0, low - (this.launcherY() - GAP - (this.topInset - topMargin + 14)));
  }

  private pick(): BubbleColor {
    const list = getAvailableColorsOnBoard(this.grid, this.cfg?.colors ?? ['ruby', 'cyan', 'emerald']);
    return list[Math.floor(Math.random() * list.length)];
  }

  private fixQueue(): void {
    const ok = getAvailableColorsOnBoard(this.grid, this.cfg?.colors ?? ['ruby']);
    for (const o of [this.current, this.next]) {
      if (o.special === 'normal' && !ok.includes(o.color)) o.color = ok[Math.floor(Math.random() * ok.length)];
    }
  }

  // ───────────── simülasyon ─────────────
  private loop = (now: number): void => {
    const raw = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) {
      // Uzun süre yavaş kalan cihazlarda çözünürlüğü düşür
      this.slowFrames = raw > 0.024 && raw < 0.2 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
      if (this.slowFrames > 70 && this.quality > 1.3) {
        this.quality -= 0.5;
        this.slowFrames = 0;
        this.resizeCanvas();
      }
      this.update(Math.min(raw, 0.05));
      this.render();
      this.dirty = false;
    } else if (this.dirty) {
      this.render();
      this.dirty = false;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(real: number): void {
    this.slowmo = Math.max(0, this.slowmo - real);
    let dt = real * (this.slowmo > 0 ? 0.35 : 1);
    this.time += real;
    const dec = (v: number, k: number) => Math.max(0, v - real * k);
    this.trauma = dec(this.trauma, 1.9);
    this.recoil = dec(this.recoil, 6);
    this.reload = dec(this.reload, 5);
    this.swapT = dec(this.swapT, 1);
    this.bossHurt = dec(this.bossHurt, 2.4);
    this.spin = dec(this.spin, 2.3);

    const s = this.signal;
    s.sway = (Math.PI / 2 - this.aim) / 1.3;
    s.flash = this.trauma ** 2;
    s.scroll = this.cam;
    for (const w of s.waves) {
      w.age += real;
      w.amp *= Math.exp(-real * 2.4);
    }
    while (s.waves.length && s.waves[0].age > 1.3) s.waves.shift();

    this.fx.update(dt);
    this.updateFx(dt);
    if (this.hitstop > 0) {
      this.hitstop -= real;
      return;
    }
    if (this.intro > 0) this.intro = Math.max(0, this.intro - real / 1);
    this.cam += (this.camGoal() - this.cam) * Math.min(1, real * 3.2);
    this.updateCells(dt);
    if (this.shot) this.stepShot(dt);
    if (this.ending && !this.popping.length) this.stepEnding(real);
  }

  private updateCells(dt: number): void {
    for (const row of this.grid)
      for (const c of row) {
        if (!c) continue;
        if (c.spawnAnim) c.spawnAnim = Math.max(0, c.spawnAnim - dt);
        if (c.flashTimer) c.flashTimer = Math.max(0, c.flashTimer - dt);
        if (c.vx || c.vy || c.ox || c.oy) {
          c.vx = ((c.vx ?? 0) - (c.ox ?? 0) * 620 * dt) * Math.exp(-dt * 9);
          c.vy = ((c.vy ?? 0) - (c.oy ?? 0) * 620 * dt) * Math.exp(-dt * 9);
          c.ox = (c.ox ?? 0) + c.vx * dt;
          c.oy = (c.oy ?? 0) + c.vy * dt;
          if (Math.abs(c.ox) + Math.abs(c.oy) < 0.05 && Math.abs(c.vx) + Math.abs(c.vy) < 1) c.ox = c.oy = c.vx = c.vy = 0;
        }
      }
  }

  /** Çarpma noktasından çevreye yayılan itme */
  private shove(x: number, y: number, radius: number, force: number): void {
    for (const row of this.grid)
      for (const c of row) {
        if (!c || c.special === 'boss') continue;
        const p = hexToPixel(c.row, c.col);
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > radius) continue;
        const k = (1 - d / radius) * force;
        c.vx = (c.vx ?? 0) + (dx / d) * k;
        c.vy = (c.vy ?? 0) + (dy / d) * k;
      }
  }

  private stepShot(dt: number): void {
    const p = this.shot!;
    const col = glowOf(p);
    this.fx.emit('dot', p.x, p.y, -p.vx * 0.05, -p.vy * 0.05, p.special === 'fireball' ? 17 : 10, 0.24, col, 0);
    if (p.special === 'fireball') this.fx.burst('dot', p.x, p.y, 2, 90, 11, 0.4, Math.random() > 0.5 ? '#FFD21E' : '#FF5A10', -120);
    const n = 6;
    const h = dt / n;
    const lo = PAD + R;
    const hi = W - PAD - R;
    for (let i = 0; i < n; i++) {
      const px = p.x;
      const py = p.y;
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (p.x < lo || p.x > hi) {
        const left = p.x < lo;
        p.x = left ? 2 * lo - p.x : 2 * hi - p.x;
        p.vx = -p.vx;
        const wx = left ? PAD : W - PAD;
        this.walls.push({ x: wx, y: p.y, t: 0.35, color: col });
        this.fx.burst('streak', wx, p.y, 8, 200, 4, 0.35, col, 0);
        soundEngine.play('bounce');
      }
      if (p.special === 'fireball') {
        const c = hitCellAt(this.grid, p.x, p.y, HIT_SQ);
        if (c && this.pierce(c)) return;
        if (p.y < topMargin) {
          this.endPierce();
          return;
        }
        continue;
      }
      if (p.y <= topMargin + R || hitCellAt(this.grid, p.x, p.y, HIT_SQ)) {
        this.impact((px + p.x) / 2, Math.max(topMargin + R, (py + p.y) / 2), p);
        return;
      }
    }
  }

  /** Alev topu bir hücreyi deler; bekçiye çarparsa durur (true) */
  private pierce(at: GridCoord): boolean {
    const p = this.shot!;
    const cell = this.grid[at.row][at.col]!;
    if (cell.special === 'boss') {
      this.hurtBoss(5, p.x, p.y);
      this.boom(p.x, p.y, '#FF8A1E', 130);
      this.endPierce();
      return true;
    }
    this.grid[at.row][at.col] = null;
    this.version++;
    p.pierced++;
    this.popped++;
    this.score += 65;
    const pos = hexToPixel(at.row, at.col);
    this.popFx(cell, pos.x, pos.y, p.pierced);
    this.shove(pos.x, pos.y, 95, 190);
    this.trauma = Math.min(1, this.trauma + 0.14);
    return false;
  }

  private endPierce(): void {
    const p = this.shot!;
    this.shot = null;
    if (p.pierced) this.hits++;
    const drop = findFloatingBubbles(this.grid).map((f) => {
      const c = this.grid[f.row][f.col]!;
      this.grid[f.row][f.col] = null;
      return c;
    });
    if (drop.length) {
      this.score += calculateMatchScore(0, drop.length, 1);
      this.popped += drop.length;
      this.dropCells(drop, 0);
    }
    this.version++;
    this.afterShot();
  }

  private impact(x: number, y: number, p: Projectile): void {
    this.shot = null;
    const before = this.combo;
    const res = resolveShotOnGrid(this.grid, x, y, p.color, p.special, this.combo);
    this.version++;
    this.combo = res.comboCount;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += res.scoreGained;
    const total = res.poppedCells.length + res.droppedCells.length;
    this.popped += total;
    if (total || res.crackedCells.length) this.hits++;
    const o = res.placedCoord ? hexToPixel(res.placedCoord.row, res.placedCoord.col) : { x, y };
    const placed = res.placedCoord && this.grid[res.placedCoord.row][res.placedCoord.col];
    if (placed) {
      placed.ox = x - o.x;
      placed.oy = y - o.y;
    }
    this.shove(o.x, o.y, 105, 150);
    this.impactFx(res, p, o, before);
    this.afterShot(res.boardCleared);
  }

  private impactFx(res: ShotResolution, p: Projectile, o: { x: number; y: number }, before: number): void {
    const has = (s: SpecialBubbleType) => p.special === s || res.triggeredBoardSpecials.some((x) => x.special === s);
    if (has('nova')) {
      const n = res.triggeredBoardSpecials.find((x) => x.special === 'nova');
      const c = n && p.special !== 'nova' ? hexToPixel(n.row, n.col) : o;
      this.boom(c.x, c.y, '#FF5A2E', 190);
    }
    if (has('lightning')) {
      const l = res.triggeredBoardSpecials.find((x) => x.special === 'lightning');
      const y = l && p.special !== 'lightning' ? hexToPixel(l.row, 0).y : o.y;
      this.bolts.push({ y, t: 0.45 });
      for (let x = 30; x < W; x += 26) this.fx.burst('streak', x, y, 3, 210, 4, 0.4, '#FFE94A', 0);
      this.trauma = Math.min(1, this.trauma + 0.5);
      this.hitstop = 0.05;
      soundEngine.play('zap');
      nativeBridge.triggerHaptic('heavy', this.haptics);
    }
    if (res.crackedCells.length) {
      soundEngine.play('crack');
      for (const c of res.crackedCells) {
        const q = hexToPixel(c.row, c.col);
        this.fx.burst('shard', q.x, q.y, 6, 170, 6, 0.6, '#BFE8FF');
      }
    }
    for (const c of res.thawedCells) {
      const q = hexToPixel(c.row, c.col);
      this.fx.burst('shard', q.x, q.y, 8, 150, 6, 0.7, '#8FDCFF');
      this.fx.burst('dot', q.x, q.y, 5, 90, 8, 0.5, '#5CC4FF', -40);
    }
    if (res.thawedCells.length) soundEngine.play('crack', 0.8, 1.25);
    if (!res.poppedCells.length) {
      soundEngine.play('snap');
      if (before >= 2) this.label(o.x, o.y - 26, tr(this.lang, 'comboLost'), '#AAB4D8', 15);
      return;
    }

    // Patlama dalgası çarpma noktasından dışarı yayılır
    let maxDelay = 0;
    const at = res.placedCoord ?? { row: 0, col: 0 };
    [...res.poppedCells]
      .sort((a, b) => hexDistance(a, at) - hexDistance(b, at))
      .forEach((cell, i) => {
        const q = hexToPixel(cell.row, cell.col);
        const delay = Math.min(0.5, hexDistance(cell, at) * 0.045 + i * 0.008);
        maxDelay = Math.max(maxDelay, delay);
        this.popping.push({ x: q.x, y: q.y, cell, delay, note: this.combo + i });
      });
    if (res.droppedCells.length) this.dropCells(res.droppedCells, maxDelay + 0.05);
    this.charge = Math.min(1, this.charge + (res.poppedCells.length + res.droppedCells.length * 1.5) / CHARGE_NEEDED);

    const n = res.poppedCells.length + res.droppedCells.length;
    this.label(o.x, o.y - 14, `+${res.scoreGained}`, '#FFFFFF', 20 + Math.min(16, n));
    const word = n >= 26 ? 'praise4' : n >= 17 ? 'praise3' : n >= 11 ? 'praise2' : n >= 7 ? 'praise1' : '';
    if (word) {
      this.banner(tr(this.lang, word), ['#7DFFA8', '#7CD8FF', '#FF9BF2', '#FFD23A'][Number(word[6]) - 1], 34 + Number(word[6]) * 5, 1);
    } else if (this.combo >= 3) {
      this.banner(`${tr(this.lang, 'combo')} x${this.combo}`, '#FFD23A', 32, 0.9);
    }
    if (n >= 7 || this.combo >= 3) {
      this.hitstop = Math.max(this.hitstop, 0.045);
      this.trauma = Math.min(1, this.trauma + 0.25 + n * 0.012);
      this.wave(o.x, o.y, Math.min(1, 0.3 + n * 0.03));
    }
    nativeBridge.triggerHaptic(n >= 7 ? 'medium' : 'light', this.haptics);
    if (res.bossDamage) this.hurtBoss(res.bossDamage, o.x, o.y);
  }

  private hurtBoss(dmg: number, x: number, y: number): void {
    if (!this.bossCell || this.bossHp <= 0) return;
    this.bossHp = Math.max(0, this.bossHp - dmg);
    this.bossHurt = 1;
    this.score += dmg * 60;
    const c = hexToPixel(this.bossCell.row, this.bossCell.col);
    this.label(c.x, c.y - 66, `-${dmg}`, '#FF6A6A', 30);
    this.fx.burst('streak', (x + c.x) / 2, (y + c.y) / 2, 16, 300, 5, 0.5, '#FFFFFF', 0);
    soundEngine.play('boss_hit');
    this.trauma = Math.min(1, this.trauma + 0.35);
    nativeBridge.triggerHaptic('heavy', this.haptics);
  }

  /** Bekçinin sırası: çevresindeki küme döner, belirli aralıkla yeni top çağırır */
  private bossTurn(): void {
    const b = this.bossCell;
    if (!b || this.bossHp <= 0) return;
    const attack = this.shotsUsed % BOSS_ATTACK_EVERY === 0;
    const lost = runBossTurn(this.grid, b, attack, this.cfg!.colors);
    if (lost.length) this.dropCells(lost, 0);
    if (attack) soundEngine.play('whoosh', 0.8, 0.7);
    this.dropFloating();
    this.spin = 1;
    this.version++;
  }

  private dropFloating(): void {
    const cells = findFloatingBubbles(this.grid).map((f) => {
      const c = this.grid[f.row][f.col]!;
      this.grid[f.row][f.col] = null;
      return c;
    });
    if (cells.length) this.dropCells(cells, 0);
  }

  private goalLeft(): number {
    if (this.cfg?.goal === 'boss') return this.bossHp;
    if (this.cfg?.goal === 'cores') return countSpecial(this.grid, 'core');
    return countTargetBubbles(this.grid);
  }

  private afterShot(cleared = false): void {
    const goal = this.cfg!.goal;
    const done = (cleared && goal !== 'boss') || this.goalLeft() === 0;
    if (done) {
      this.win();
      return;
    }
    for (const row of this.grid)
      for (const c of row) {
        if (c?.special === 'shift') {
          const list = this.cfg!.colors;
          c.color = list[(list.indexOf(c.color) + 1) % list.length];
          c.spawnAnim = 0.12;
        }
      }
    this.bossTurn();
    this.fixQueue();
    this.path = null;
    if (this.shotsLeft <= 0) {
      soundEngine.play('lose');
      nativeBridge.triggerHaptic('heavy', this.haptics);
      this.ending = { victory: false, timer: 0.7, bonus: 0, step: 0 };
    }
    this.emit();
  }

  private win(): void {
    this.slowmo = 0.45;
    if (this.bossCell) {
      const c = hexToPixel(this.bossCell.row, this.bossCell.col);
      for (let i = 0; i < 5; i++) this.boom(c.x + (Math.random() - 0.5) * 90, c.y + (Math.random() - 0.5) * 90, ['#FFD21E', '#FF5A2E', '#FFFFFF'][i % 3], 230);
      this.fx.burst('star', c.x, c.y, 16, 420, 13, 1.4, '#fff');
      this.bossCell = null;
    }
    // Kalan her şey düşer
    const rest: GridCell[] = [];
    for (const row of this.grid)
      for (let c = 0; c < row.length; c++) {
        if (row[c]) {
          if (row[c]!.special !== 'boss') rest.push(row[c]!);
          row[c] = null;
        }
      }
    if (rest.length) {
      this.score += rest.length * 30;
      this.popped += rest.length;
      this.dropCells(rest, 0.1, true);
    }
    this.version++;
    soundEngine.play('win');
    nativeBridge.triggerHaptic('heavy', this.haptics);
    this.banner(tr(this.lang, this.cfg!.goal === 'boss' ? 'bossDown' : 'levelDone'), '#FFE27A', 40, 1.5);
    this.ending = {
      victory: true,
      timer: 0.75,
      bonus: this.shotsLeft,
      step: Math.max(0.035, Math.min(0.13, 1.5 / Math.max(1, this.shotsLeft))),
    };
    this.emit();
  }

  private stepEnding(dt: number): void {
    const e = this.ending!;
    e.timer -= dt;
    if (e.timer > 0) return;
    if (e.victory && e.bonus > 0) {
      e.bonus--;
      this.shotsLeft = e.bonus;
      this.score += 150;
      // Kalan atışlar havai fişek olur
      const x = 50 + Math.random() * (W - 100);
      const y = this.launcherWorldY() - 180 - Math.random() * (this.launcherY() - this.topInset - 260);
      const col = ['#FF2A3D', '#1E90FF', '#22D34A', '#FFB300', '#A233FF'][e.bonus % 5];
      this.ring(x, y, 70, col, 4);
      this.flash(x, y, 80, col, 0.3);
      this.fx.burst('streak', x, y, 18, 330, 5, 0.75, col, 160);
      this.fx.burst('star', x, y, 2, 180, 9, 0.9, '#fff');
      this.label(x, y - 8, '+150', '#FFF3B0', 19);
      soundEngine.play('pop', 0.8, 1 + (e.bonus % 8) * 0.08);
      e.timer = e.step;
      if (e.bonus === 0) e.timer = 0.75;
      this.emit();
      return;
    }
    this.finish(e.victory);
  }

  private finish(victory: boolean): void {
    const c = this.cfg!;
    this.ending = null;
    this.paused = true;
    const stars = victory ? calculateStars(this.score, c.starThresholds) : 0;
    this.cb.onRunFinished({
      victory,
      mode: c.mode,
      levelId: c.levelId,
      challengeId: c.challengeId,
      levelName: c.levelName,
      levelNameTr: c.levelNameTr,
      score: this.score,
      stars,
      coinsEarned: victory
        ? 35 + stars * 20 + (c.goal === 'boss' ? 100 : 0) + (c.mode === 'challenge' ? c.rewardCoins : 0)
        : Math.min(20, Math.floor(this.popped * 0.5)),
      xpEarned: victory ? 80 + stars * 35 : 25,
      maxCombo: this.maxCombo,
      shotsUsed: this.shotsUsed,
      shotsBonus: 0,
      bubblesPopped: this.popped,
      bubblesDropped: this.dropped,
      accuracyPercent: this.shotsUsed ? Math.min(100, Math.round((this.hits / this.shotsUsed) * 100)) : 100,
      extraShotAdUsed: this.adUsed,
    });
  }

  // ───────────── efektler ─────────────
  private ring(x: number, y: number, r: number, color: string, w: number, life = 0.42) {
    this.rings.push({ x, y, r, t: 0, life, color, w });
  }
  private flash(x: number, y: number, r: number, color: string, life: number) {
    this.flashes.push({ x, y, r, t: 0, life, color });
  }
  private label(x: number, y: number, text: string, color: string, size: number) {
    this.labels.push({ x: Math.max(56, Math.min(W - 56, x)), y, text, color, size, t: 0, life: 0.95, banner: false });
  }
  private banner(text: string, color: string, size: number, life: number) {
    this.labels = this.labels.filter((l) => !l.banner);
    this.labels.push({ x: W / 2, y: 0, text, color, size, t: 0, life, banner: true });
  }
  private wave(x: number, y: number, amp: number) {
    this.signal.waves.push({ x: x / W, y: (y + this.offY()) / this.viewH, age: 0, amp });
  }

  private boom(x: number, y: number, color: string, r: number): void {
    this.flash(x, y, r, '#FFF2C0', 0.22);
    this.flash(x, y, r * 1.3, color, 0.4);
    this.ring(x, y, r, '#FFFFFF', 7);
    this.ring(x, y, r * 0.7, color, 12, 0.55);
    this.fx.burst('streak', x, y, 26, 480, 6, 0.6, '#FFD23A', 120);
    this.fx.burst('dot', x, y, 16, 200, 20, 0.7, color, -60);
    this.shove(x, y, 190, 420);
    this.wave(x, y, 1);
    this.trauma = Math.min(1, this.trauma + 0.6);
    this.hitstop = 0.06;
    soundEngine.play('boom');
    nativeBridge.triggerHaptic('heavy', this.haptics);
  }

  private popFx(cell: GridCell, x: number, y: number, note: number): void {
    if (cell.special === 'core') {
      this.freeCore(x, y);
      return;
    }
    const c = cell.special === 'stone' ? '#94A3B8' : main(cell.color);
    this.flash(x, y, 40, hot(cell.color), 0.18);
    this.ring(x, y, 34, c, 4, 0.3);
    this.fx.burst('shard', x, y, 5, 190, 7, 0.65, c, 620);
    this.fx.burst('dot', x, y, 6, 170, 8, 0.5, c, 120);
    this.fx.burst('streak', x, y, 4, 260, 3.4, 0.35, hot(cell.color), 0);
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    soundEngine.play('pop', 0.75, 2 ** (scale[Math.min(scale.length - 1, Math.max(0, note - 1))] / 12) * 0.9);
  }

  private freeCore(x: number, y: number): void {
    this.ring(x, y, 80, '#FFD23A', 6, 0.6);
    this.flash(x, y, 90, '#FFE27A', 0.4);
    this.fx.burst('star', x, y, 7, 240, 10, 1, '#fff', 200);
    this.fx.burst('streak', x, y, 14, 280, 4, 0.6, '#FFE27A', 0);
    this.label(x, y - 20, '+500', '#FFE27A', 26);
    this.score += 500;
    soundEngine.play('core');
    nativeBridge.triggerHaptic('medium', this.haptics);
  }

  private dropCells(cells: GridCell[], delay: number, spread = false): void {
    this.dropped += cells.length;
    for (const cell of cells) {
      const p = hexToPixel(cell.row, cell.col);
      this.falling.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * (spread ? 360 : 150),
        vy: -60 - Math.random() * (spread ? 300 : 90),
        cell,
        delay: delay + Math.random() * 0.09 + (spread ? 0 : (cell.row % 6) * 0.012),
        bounced: false,
      });
    }
  }

  private updateFx(dt: number): void {
    const live = <T extends { t: number; life: number }>(a: T[]) => a.filter((e) => (e.t += dt) < e.life);
    this.rings = live(this.rings);
    this.flashes = live(this.flashes);
    this.labels = live(this.labels);
    this.bolts = this.bolts.filter((b) => (b.t -= dt) > 0);
    this.walls = this.walls.filter((w) => (w.t -= dt) > 0);

    this.popping = this.popping.filter((p) => {
      p.delay -= dt;
      if (p.delay > 0) return true;
      this.popFx(p.cell, p.x, p.y, p.note);
      return false;
    });

    const floor = this.launcherWorldY() + 6;
    this.falling = this.falling.filter((f) => {
      f.delay -= dt;
      if (f.delay > 0) return true;
      f.vy += 1350 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < PAD + R || f.x > W - PAD - R) f.vx *= -0.8;
      f.x = Math.max(PAD + R, Math.min(W - PAD - R, f.x));
      if (f.y < floor) return true;
      if (f.cell.special === 'core') {
        this.freeCore(f.x, floor - 10);
        return false;
      }
      const c = main(f.cell.color);
      this.flash(f.x, floor, 34, c, 0.22);
      this.fx.burst('dot', f.x, floor, 5, 190, 8, 0.5, c, 300);
      this.fx.burst('streak', f.x, floor, 3, 260, 3.5, 0.4, hot(f.cell.color), 200);
      soundEngine.play('pop', 0.35, 0.7 + Math.random() * 0.5);
      return false;
    });
  }

  // ───────────── çizim ─────────────
  private render(): void {
    const { canvas, ctx } = this;
    if (!canvas || !ctx || !this.cfg) return;
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, this.viewH);
    const mag = this.trauma ** 2 * 11;
    const sx = mag * Math.sin(this.time * 71);
    const sy = mag * Math.cos(this.time * 83);
    const zoom = 1 + this.trauma ** 2 * 0.02;
    ctx.translate(W / 2 + sx, this.viewH / 2 + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -this.viewH / 2);

    let cam = this.cam;
    if (this.intro > 0) {
      const total = this.cam > 40 ? 1.5 : 0.8;
      const e = easeOut(1 - this.intro / total);
      cam = this.introFrom + (this.cam - this.introFrom) * e;
    }
    const off = this.topInset - topMargin + 14 - cam;
    ctx.save();
    ctx.translate(0, off);
    this.drawArena(ctx, off);
    if (!this.shot && !this.ending && this.intro <= 0 && this.spin <= 0) this.drawAim(ctx);
    this.drawGrid(ctx, off);
    if (this.bossCell) this.drawBoss(ctx);
    for (const p of this.popping) {
      const s = 1 + Math.max(0, 0.08 - p.delay) * 2.2;
      this.painter.orb(ctx, p.cell.color, p.cell.special === 'boss' ? 'normal' : p.cell.special, 1, p.x, p.y, s);
    }
    this.drawEffects(ctx);
    ctx.restore();
    this.drawLauncher(ctx);
    ctx.save();
    ctx.translate(0, off);
    // Düşen toplar fırlatıcının önünden geçer
    for (const f of this.falling) this.painter.orb(ctx, f.cell.color, f.cell.special, f.cell.hp, f.x, f.y);
    this.fx.draw(ctx);
    this.drawLabels(ctx, false);
    ctx.restore();
    this.drawLabels(ctx, true);
    this.drawVignette(ctx);
  }

  private drawArena(ctx: CanvasRenderingContext2D, off: number): void {
    const w = WORLDS.find((x) => x.id === this.cfg!.worldId) ?? WORLDS[0];
    const y0 = -off;
    const y1 = this.launcherWorldY() + 30;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [PAD - 5, W - PAD + 5]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, `${w.accentHex}00`);
      g.addColorStop(0.3, `${w.accentHex}66`);
      g.addColorStop(1, `${w.secondaryHex}00`);
      ctx.fillStyle = g;
      ctx.fillRect(x - 1, y0, 2, y1 - y0);
    }
    for (const p of this.walls) this.painter.light(ctx, p.color, p.x, p.y, 74, p.t * 2.4);
    ctx.restore();
    // Tavan kirişi
    const cy = topMargin - 9;
    if (cy + off > -30) {
      const g = ctx.createLinearGradient(0, cy - 9, 0, cy + 9);
      g.addColorStop(0, '#5B6BA8');
      g.addColorStop(0.45, '#2A3468');
      g.addColorStop(1, '#0E1233');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(3, cy - 9, W - 6, 17, 8);
      ctx.fill();
      ctx.fillStyle = w.accentHex;
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(this.time * 3);
      for (let x = 24; x < W - 10; x += 36) {
        ctx.beginPath();
        ctx.roundRect(x, cy + 1, 20, 3.4, 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  private trajectory() {
    const key = `${this.aim.toFixed(4)}|${this.version}|${this.precision}|${this.current.color}${this.current.special}|${this.launcherWorldY().toFixed(0)}`;
    if (this.path?.key !== key) {
      const res = computeTrajectory(LX, this.launcherWorldY(), this.aim, this.grid, this.precision ? 4 : 1);
      let match: GridCoord[] = [];
      if (res.snapCell && this.current.special === 'normal') {
        const { row, col } = res.snapCell;
        this.grid[row][col] = { row, col, color: this.current.color, special: 'normal', hp: 1, id: 0 };
        match = findColorMatchCluster(this.grid, row, col, this.current.color);
        this.grid[row][col] = null;
        match = match.length >= 3 ? match.filter((m) => m.row !== row || m.col !== col) : [];
      }
      this.path = { key, res, match };
    }
    return this.path;
  }

  private drawAim(ctx: CanvasRenderingContext2D): void {
    const { res, match } = this.trajectory();
    const color = this.precision ? '#7CD8FF' : glowOf(this.current);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gap = 17;
    let carry = 58 - ((this.time * 46) % gap);
    let dist = 0;
    for (let i = 1; i < res.points.length; i++) {
      const a = res.points[i - 1];
      const b = res.points[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = carry; d < len; d += gap) {
        const fade = this.precision ? 1 : Math.max(0.28, 1 - (dist + d) / 1000);
        const x = a.x + ((b.x - a.x) * d) / len;
        const y = a.y + ((b.y - a.y) * d) / len;
        this.painter.light(ctx, color, x, y, 10, fade * 0.9);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, 7);
        ctx.fill();
      }
      carry = len < carry ? carry - len : gap - ((len - carry) % gap);
      dist += len;
    }
    ctx.restore();
    if (res.snapCell && this.current.special !== 'fireball') {
      const p = hexToPixel(res.snapCell.row, res.snapCell.col);
      ctx.save();
      ctx.globalAlpha = 0.42;
      this.painter.orb(ctx, this.current.color, this.current.special, 1, p.x, p.y, 0.96);
      ctx.restore();
      ctx.strokeStyle = '#fff';
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, R - 0.5 + Math.sin(this.time * 8), 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Patlayacak grubu önceden ışıldat
      const a = 0.45 + 0.25 * Math.sin(this.time * 9);
      for (const m of match) {
        const q = hexToPixel(m.row, m.col);
        this.painter.light(ctx, '#ffffff', q.x, q.y, 32, a);
      }
    }
  }

  private cellPos(c: GridCell): { x: number; y: number } {
    const p = hexToPixel(c.row, c.col);
    if (this.spin > 0 && this.bossCell && hexDistance(c, this.bossCell) <= 5) {
      const b = hexToPixel(this.bossCell.row, this.bossCell.col);
      const a = (-Math.PI / 3) * (1 - easeOut(1 - this.spin));
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      return { x: b.x + dx * Math.cos(a) - dy * Math.sin(a), y: b.y + dx * Math.sin(a) + dy * Math.cos(a) };
    }
    return p;
  }

  private drawGrid(ctx: CanvasRenderingContext2D, off: number): void {
    const vis: Array<{ c: GridCell; x: number; y: number }> = [];
    for (const row of this.grid)
      for (const c of row) {
        if (!c || c.special === 'boss') continue;
        const p = this.cellPos(c);
        const y = p.y + (c.oy ?? 0);
        if (y + off < -30 || y + off > this.viewH) continue;
        vis.push({ c, x: p.x + (c.ox ?? 0), y });
      }
    // Temas gölgesi: küme arka plandan ayrılsın
    ctx.fillStyle = 'rgba(4,3,24,.34)';
    ctx.beginPath();
    for (const v of vis) {
      ctx.moveTo(v.x + R + 4, v.y + 6);
      ctx.arc(v.x, v.y + 6, R + 3, 0, 7);
    }
    ctx.fill();
    const glint = ((this.time * 0.28) % 1.9) * 900 - 200;
    for (const { c, x, y } of vis) {
      const sc = c.spawnAnim ? backOut(1 - c.spawnAnim / 0.22) : 1;
      if (c.special === 'core') this.painter.light(ctx, '#FFD23A', x, y, 40, 0.5 + 0.2 * Math.sin(this.time * 4 + c.col));
      this.painter.orb(ctx, c.color, c.special, c.hp, x, y, Math.max(0.1, sc));
      if (c.flashTimer) this.painter.light(ctx, '#ffffff', x, y, 34, c.flashTimer * 4);
      // Kümeyi tarayan ışık
      const g = 1 - Math.abs(x + (y + off) * 0.6 - glint) / 46;
      if (g > 0 && !isInert(c)) this.painter.light(ctx, '#ffffff', x - 4, y - 5, 20, g * 0.55);
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D): void {
    const b = this.bossCell!;
    const p = hexToPixel(b.row, b.col);
    const im = img(`boss${this.cfg!.worldId}`);
    const w = WORLDS.find((x) => x.id === this.cfg!.worldId) ?? WORLDS[0];
    const look = (this.aim - Math.PI / 2) * -5;
    const hurt = this.bossHurt;
    const pulse = 1 + 0.025 * Math.sin(this.time * 3) + hurt * 0.12 * Math.sin(hurt * 20);
    const x = p.x + look + hurt * Math.sin(this.time * 60) * 4;
    const y = p.y + Math.sin(this.time * 2) * 2;
    this.painter.light(ctx, w.accentHex, x, y, 120, 0.55 + hurt * 0.4);
    if (im.complete && im.naturalWidth) {
      const s = 134 * pulse;
      ctx.drawImage(im, x - s / 2, y - s / 2, s, s);
      if (hurt > 0.5) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (hurt - 0.5) * 1.6;
        ctx.drawImage(im, x - s / 2, y - s / 2, s, s);
        ctx.restore();
      }
    }
    // Can yayı
    const f = this.bossHp / Math.max(1, this.bossMax);
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(6,4,30,.8)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 72, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = f > 0.5 ? '#5CFF8F' : f > 0.25 ? '#FFC23A' : '#FF4A5A';
    if (f > 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 72, Math.PI * 1.18, Math.PI * (1.18 + 0.64 * f));
      ctx.stroke();
    }
  }

  private drawEffects(ctx: CanvasRenderingContext2D): void {
    if (this.shot) {
      const p = this.shot;
      this.painter.light(ctx, glowOf(p), p.x, p.y, p.special === 'fireball' ? 64 : 40, 0.8);
      const a = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      ctx.scale(1.1, 0.92);
      ctx.rotate(-a);
      this.painter.orb(ctx, p.color, p.special, 1, 0, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of this.flashes) {
      const q = f.t / f.life;
      this.painter.light(ctx, f.color, f.x, f.y, f.r * (0.7 + q * 0.5), (1 - q) ** 1.5);
    }
    for (const r of this.rings) {
      const q = easeOut(r.t / r.life);
      ctx.globalAlpha = 1 - q;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.w * (1 - q) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8 + (r.r - 8) * q, 0, 7);
      ctx.stroke();
    }
    for (const b of this.bolts) {
      for (const [lw, c, a] of [
        [22, '#FFB300', 0.25],
        [9, '#FFE94A', 0.6],
        [3.5, '#FFFFFF', 1],
      ] as const) {
        ctx.globalAlpha = a * Math.min(1, b.t * 3.5);
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(0, b.y);
        for (let x = 16; x <= W; x += 16) ctx.lineTo(x, b.y + (Math.random() - 0.5) * 26);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawLauncher(ctx: CanvasRenderingContext2D): void {
    const y = this.launcherY();
    const cur = this.current;
    const col = this.shotsLeft > 0 ? glowOf(cur) : '#4A5B9A';
    this.painter.launcher(ctx, LX, y, this.aim, this.recoil, this.charge, this.time, col);
    // Sıradaki top yuvası ve kalan atış
    const px = this.podX;
    const py = this.podY();
    this.pod(ctx, px, py, 24);
    const sw = this.swapT > 0 ? Math.sin((this.swapT / 0.22) * Math.PI) : 0;
    if (this.shotsLeft > 1) this.painter.orb(ctx, this.next.color, this.next.special, 1, px + sw * 50, py - sw * 26, 0.8);
    const cx = W - this.podX;
    this.pod(ctx, cx, py, 27);
    const low = this.shotsLeft <= 5;
    this.text(ctx, String(this.shotsLeft), cx, py + 1, 25 * (low ? 1 + 0.06 * Math.sin(this.time * 9) : 1), low ? '#FF7A7A' : '#FFFFFF');
    if (this.shotsLeft > 0 && !this.ending) {
      const e = this.reload;
      const bx = LX - sw * 50 - (LX - px) * e;
      const by = y + sw * 14 + (py - y) * e - Math.sin(e * Math.PI) * 22;
      this.painter.orb(ctx, cur.color, cur.special, 1, bx, by, 0.8 + 0.28 * (1 - e));
    }
  }

  private pod(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, 'rgba(70,84,160,.9)');
    g.addColorStop(1, 'rgba(16,18,58,.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,8,36,.9)';
    ctx.beginPath();
    ctx.arc(x, y + 1, r - 1, 0, 7);
    ctx.fill();
  }

  private text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string): void {
    ctx.font = `${size}px "Orbit Display", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.26;
    ctx.strokeStyle = '#1B0B52';
    ctx.strokeText(s, x, y + size * 0.06);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  private drawLabels(ctx: CanvasRenderingContext2D, banner: boolean): void {
    for (const l of this.labels) {
      if (l.banner !== banner) continue;
      const q = l.t / l.life;
      const inn = Math.min(1, l.t / 0.22);
      const s = Math.max(0.01, backOut(inn));
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - q) * 3.5);
      if (banner) {
        const y = this.topInset + (this.launcherY() - this.topInset) * 0.52;
        this.painter.light(ctx, l.color, l.x, y, 190, 0.35 * (1 - q));
        ctx.globalAlpha = Math.min(1, (1 - q) * 4);
        ctx.translate(l.x, y - q * 26);
        ctx.rotate(-0.045);
        // Uzun metin ekrana sığsın
        ctx.font = `${l.size}px "Orbit Display", sans-serif`;
        const fit = Math.min(1, (W - 40) / Math.max(1, ctx.measureText(l.text).width));
        ctx.scale(s * fit, s * fit);
        const g = ctx.createLinearGradient(0, -l.size / 2, 0, l.size / 2);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.55, l.color);
        ctx.lineJoin = 'round';
        this.text(ctx, l.text, 0, 0, l.size, l.color);
        ctx.fillStyle = g;
        ctx.fillText(l.text, 0, 0);
      } else {
        ctx.translate(l.x, l.y - easeOut(q) * 38);
        ctx.scale(s, s);
        this.text(ctx, l.text, 0, 0, l.size, l.color);
      }
      ctx.restore();
    }
  }

  private drawVignette(ctx: CanvasRenderingContext2D): void {
    // Son 3 atışta kenarlarda kırmızı uyarı
    if (this.shotsLeft > 3 || this.shotsLeft === 0 || this.ending) return;
    const a = 0.22 + 0.12 * Math.sin(this.time * 6);
    const g = ctx.createRadialGradient(W / 2, this.viewH / 2, W * 0.55, W / 2, this.viewH / 2, this.viewH * 0.62);
    g.addColorStop(0, 'rgba(255,30,60,0)');
    g.addColorStop(1, `rgba(255,30,60,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, this.viewH);
  }

  private emit(): void {
    const c = this.cfg;
    if (!c) return;
    this.cb.onHudUpdate({
      mode: c.mode,
      levelId: c.levelId,
      challengeId: c.challengeId,
      levelName: c.levelName,
      levelNameTr: c.levelNameTr,
      worldId: c.worldId,
      score: this.score,
      bestScore: Math.max(c.bestScore, this.score),
      shotsRemaining: this.shotsLeft,
      maxShots: c.shots,
      combo: this.combo,
      maxCombo: this.maxCombo,
      bubblesRemaining: countTargetBubbles(this.grid),
      starThresholds: c.starThresholds,
      currentBubble: { ...this.current },
      nextBubble: { ...this.next },
      activePrecision: this.precision,
      goal: c.goal,
      goalLeft: this.goalLeft(),
      goalTotal: c.goal === 'boss' ? this.bossMax : c.goal === 'cores' ? this.coresTotal : 0,
      charge: this.charge,
      canSwap: !this.shot && !this.ending,
    });
  }
}
