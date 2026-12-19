import { BOARD_CONFIG, BUBBLE_PALETTE, WORLDS } from '../config/constants';
import {
  countTargetBubbles,
  findFloatingBubbles,
  getAvailableColorsOnBoard,
  getMaxColsForRow,
  hexToPixel,
  parseLevelLayout,
} from '../engine/hexGrid';
import { calculateMatchScore, calculateStars, resolveShotOnGrid } from '../engine/rules';
import { computeTrajectory, pointerToAimAngle } from '../engine/trajectory';
import { soundEngine } from '../audio/SoundEngine';
import { nativeBridge } from '../platform/nativeBridge';
import type {
  BubbleColor,
  BubbleGrid,
  BubbleStyleId,
  GameMode,
  HudSnapshot,
  LauncherSkinId,
  PowerUpId,
  RunOutcome,
  SpecialBubbleType,
} from '../types/game';
import { BubbleRenderer } from './BubbleRenderer';

interface ActiveProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
  special: SpecialBubbleType;
  pierceCount: number;
}

interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  color: BubbleColor;
  special: SpecialBubbleType;
  hp: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'orb' | 'spark' | 'shard';
  rot: number;
}

interface ImpactFlash {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface WallPulse {
  side: 'left' | 'right';
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface LightningBolt {
  y: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinished: (outcome: Omit<RunOutcome, 'leveledUp' | 'newPlayerLevel' | 'bestScore'>) => void;
  onTelemetryUpdate?: (data: {
    aimAngle: number;
    shotFired?: boolean;
    impactWeight?: number;
    combo: number;
  }) => void;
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
}

const PARTICLE_POOL_SIZE = 280;

export class OrbitGameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private renderer = new BubbleRenderer();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedSec = 0;
  private paused = false;
  private dirtyPausedRender = true;
  private gridVersion = 0;
  private cachedTrajectory: {
    aimAngle: number;
    maxBounces: number;
    gridVersion: number;
    result: ReturnType<typeof computeTrajectory>;
  } | null = null;

  // Config & visuals
  private launcherSkin: LauncherSkinId = 'apex_pulse';
  private bubbleStyle: BubbleStyleId = 'cosmic_gloss';
  private colorblindSymbols = false;
  private hapticsEnabled = true;

  // Level state
  private config: LevelStartConfig | null = null;
  private grid: BubbleGrid = [];
  private score = 0;
  private shotsRemaining = 0;
  private shotsUsed = 0;
  private combo = 0;
  private maxCombo = 0;
  private bubblesPoppedTotal = 0;
  private hitsConnected = 0;
  private extraShotAdUsed = false;

  // Queue & Aiming
  private aimAngle = Math.PI / 2;
  private isPointerDown = false;
  private currentBubble: { color: BubbleColor; special: SpecialBubbleType } = {
    color: 'cyan',
    special: 'normal',
  };
  private nextBubble: { color: BubbleColor; special: SpecialBubbleType } = {
    color: 'ruby',
    special: 'normal',
  };
  private activePrecision = false;

  // Active simulation objects
  private projectile: ActiveProjectile | null = null;
  private fallingBubbles: FallingBubble[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private flashes: ImpactFlash[] = [];
  private wallPulses: WallPulse[] = [];
  private bolts: LightningBolt[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 3,
    life: 0,
    maxLife: 1,
    color: '#FFFFFF',
    kind: 'orb',
    rot: 0,
  }));
  private particleCursor = 0;

  // Game feel & transitions
  private hitstopTimer = 0;
  private trauma = 0;
  private launcherRecoil = 0;
  private swapAnimTimer = 0;
  private endSequence: {
    active: boolean;
    victory: boolean;
    timer: number;
    shotsLeftToPop: number;
    popInterval: number;
  } | null = null;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resizeCanvas();
    if (this.rafId === null) {
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public detachCanvas(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas = null;
    this.ctx = null;
  }

  public resizeCanvas(): void {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = BOARD_CONFIG.width * dpr;
    this.canvas.height = BOARD_CONFIG.height * dpr;
    this.dirtyPausedRender = true;
  }

  public updateVisualSettings(opts: {
    launcherSkin: LauncherSkinId;
    bubbleStyle: BubbleStyleId;
    colorblindSymbols: boolean;
    hapticsEnabled: boolean;
  }): void {
    if (
      this.bubbleStyle !== opts.bubbleStyle ||
      this.colorblindSymbols !== opts.colorblindSymbols
    ) {
      this.renderer.clearCache();
    }
    this.launcherSkin = opts.launcherSkin;
    this.bubbleStyle = opts.bubbleStyle;
    this.colorblindSymbols = opts.colorblindSymbols;
    this.hapticsEnabled = opts.hapticsEnabled;
    this.dirtyPausedRender = true;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.dirtyPausedRender = true;
    if (paused) {
      this.isPointerDown = false;
    }
  }

  public startLevel(cfg: LevelStartConfig): void {
    this.config = cfg;
    this.grid = parseLevelLayout(cfg.layout);
    this.gridVersion++;
    this.cachedTrajectory = null;
    this.dirtyPausedRender = true;
    this.score = 0;
    this.shotsRemaining = cfg.shots;
    this.shotsUsed = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.bubblesPoppedTotal = 0;
    this.hitsConnected = 0;
    this.extraShotAdUsed = false;

    this.aimAngle = Math.PI / 2;
    this.isPointerDown = false;
    this.activePrecision = false;
    this.projectile = null;
    this.fallingBubbles = [];
    this.shockwaves = [];
    this.flashes = [];
    this.wallPulses = [];
    this.bolts = [];
    this.floatingTexts = [];
    this.endSequence = null;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.launcherRecoil = 0;
    this.swapAnimTimer = 0;
    for (const p of this.particles) p.active = false;
    this.callbacks.onTelemetryUpdate?.({
      aimAngle: this.aimAngle,
      combo: 0,
    });

    this.currentBubble = { color: this.pickAvailableColor(), special: 'normal' };
    this.nextBubble = { color: this.pickAvailableColor(), special: 'normal' };
    this.paused = false;

    this.emitHud();
  }

  public grantExtraShots(amount: number): void {
    if (!this.config) return;
    this.shotsRemaining += amount;
    this.extraShotAdUsed = true;
    this.endSequence = null;
    this.paused = false;
    this.spawnFloatingText(
      BOARD_CONFIG.launcherX,
      BOARD_CONFIG.launcherY - 56,
      `+${amount} SHOTS!`,
      '#34D399',
      1.25,
    );
    soundEngine.playPowerUp();
    this.emitHud();
  }

  public swapBubbles(): void {
    if (this.paused || this.projectile || this.endSequence?.active) return;
    if (this.currentBubble.special !== 'normal' && this.nextBubble.special !== 'normal') return;
    const tmp = this.currentBubble;
    this.currentBubble = this.nextBubble;
    this.nextBubble = tmp;
    this.swapAnimTimer = 0.18;
    soundEngine.playClick();
    this.emitHud();
  }

  public activatePowerUp(powerUp: Exclude<PowerUpId, 'switch'>): boolean {
    if (this.paused || this.projectile || this.endSequence?.active || !this.config) return false;
    if (powerUp === 'precision') {
      if (this.activePrecision) return false;
      this.activePrecision = true;
      soundEngine.playPowerUp();
      this.spawnFloatingText(
        BOARD_CONFIG.launcherX,
        BOARD_CONFIG.launcherY - 62,
        'PRECISION SIGHT',
        '#38BDF8',
        1.05,
      );
      this.emitHud();
      return true;
    }

    if (this.currentBubble.special !== 'normal') return false;
    this.currentBubble = {
      color: this.currentBubble.color,
      special: powerUp,
    };
    soundEngine.playPowerUp();
    nativeBridge.triggerHaptic('medium', this.hapticsEnabled);
    this.spawnShockwave(BOARD_CONFIG.launcherX, BOARD_CONFIG.launcherY, 55, '#FACC15');
    this.emitHud();
    return true;
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (this.paused || !this.canvas || this.endSequence?.active) return;
    const pt = this.clientToBoard(clientX, clientY);
    this.aimAngle = pointerToAimAngle(
      pt.x,
      pt.y,
      BOARD_CONFIG.launcherX,
      BOARD_CONFIG.launcherY,
    );
  }

  public handlePointerDown(clientX: number, clientY: number, button: number): void {
    soundEngine.unlock();
    if (this.paused || !this.canvas || this.endSequence?.active) return;
    if (button === 2) {
      this.swapBubbles();
      return;
    }
    const pt = this.clientToBoard(clientX, clientY);
    // Allow tapping the Next Bubble orbital pod on the lower-left to swap
    const swapDist = Math.hypot(pt.x - 134, pt.y - (BOARD_CONFIG.launcherY + 10));
    if (swapDist <= 30) {
      this.swapBubbles();
      return;
    }
    this.isPointerDown = true;
    this.aimAngle = pointerToAimAngle(
      pt.x,
      pt.y,
      BOARD_CONFIG.launcherX,
      BOARD_CONFIG.launcherY,
    );
  }

  public handlePointerUp(clientX: number, clientY: number, button: number): void {
    if (button === 2) return;
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    if (this.paused || !this.canvas || this.endSequence?.active) return;
    const pt = this.clientToBoard(clientX, clientY);
    if (pt.y < BOARD_CONFIG.launcherY - 12) {
      this.aimAngle = pointerToAimAngle(
        pt.x,
        pt.y,
        BOARD_CONFIG.launcherX,
        BOARD_CONFIG.launcherY,
      );
      this.fireShot();
    }
  }

  public cancelPointer(): void {
    this.isPointerDown = false;
  }

  public nudgeAim(deltaRad: number): void {
    if (this.paused || this.endSequence?.active) return;
    const minRad = (BOARD_CONFIG.minAimAngleDeg * Math.PI) / 180;
    const maxRad = (BOARD_CONFIG.maxAimAngleDeg * Math.PI) / 180;
    this.aimAngle = Math.max(minRad, Math.min(maxRad, this.aimAngle + deltaRad));
  }

  public fireShot(): void {
    soundEngine.unlock();
    if (
      this.paused ||
      !this.config ||
      this.projectile ||
      this.shotsRemaining <= 0 ||
      this.endSequence?.active
    ) {
      return;
    }

    const speed = BOARD_CONFIG.projectileSpeed;
    this.projectile = {
      x: BOARD_CONFIG.launcherX + Math.cos(this.aimAngle) * 26,
      y: BOARD_CONFIG.launcherY - Math.sin(this.aimAngle) * 26,
      vx: Math.cos(this.aimAngle) * speed,
      vy: -Math.sin(this.aimAngle) * speed,
      color: this.currentBubble.color,
      special: this.currentBubble.special,
      pierceCount: 0,
    };

    this.shotsRemaining--;
    this.shotsUsed++;
    this.launcherRecoil = 1;
    this.activePrecision = false;

    // Advance queue immediately
    this.currentBubble = this.nextBubble;
    this.nextBubble = { color: this.pickAvailableColor(), special: 'normal' };

    soundEngine.playShoot();
    nativeBridge.triggerHaptic('light', this.hapticsEnabled);
    this.spawnFlash(
      BOARD_CONFIG.launcherX + Math.cos(this.aimAngle) * 32,
      BOARD_CONFIG.launcherY - Math.sin(this.aimAngle) * 32,
      34,
      BUBBLE_PALETTE[this.projectile.color].highlight,
    );
    this.callbacks.onTelemetryUpdate?.({
      aimAngle: this.aimAngle,
      shotFired: true,
      combo: this.combo,
    });
    this.emitHud();
  }

  private clientToBoard(clientX: number, clientY: number): { x: number; y: number } {
    if (!this.canvas) return { x: BOARD_CONFIG.launcherX, y: BOARD_CONFIG.launcherY - 120 };
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = BOARD_CONFIG.width / Math.max(1, rect.width);
    const scaleY = BOARD_CONFIG.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private pickAvailableColor(): BubbleColor {
    const fallback = this.config?.colors ?? ['ruby', 'cyan', 'emerald'];
    const available = getAvailableColorsOnBoard(this.grid, fallback);
    return available[Math.floor(Math.random() * available.length)];
  }

  private ensureQueueColorsValid(): void {
    const fallback = this.config?.colors ?? ['ruby', 'cyan', 'emerald'];
    const available = getAvailableColorsOnBoard(this.grid, fallback);
    if (
      this.currentBubble.special === 'normal' &&
      !available.includes(this.currentBubble.color)
    ) {
      this.currentBubble.color = available[0];
    }
    if (
      this.nextBubble.special === 'normal' &&
      !available.includes(this.nextBubble.color)
    ) {
      this.nextBubble.color = available[Math.floor(Math.random() * available.length)];
    }
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this.paused) {
      this.update(dt);
      this.render();
      this.dirtyPausedRender = false;
    } else if (this.dirtyPausedRender) {
      this.render();
      this.dirtyPausedRender = false;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsedSec += dt;

    // Real-time decay for shake, recoil, swap animation, particles, and floating text
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.launcherRecoil = Math.max(0, this.launcherRecoil - dt * 6.5);
    this.swapAnimTimer = Math.max(0, this.swapAnimTimer - dt);

    this.updateParticles(dt);
    this.updateEffects(dt);

    // Hitstop pauses simulation step briefly for heavy tactile impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Cell animations
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[r].length; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        if (cell.spawnAnim && cell.spawnAnim > 0) {
          cell.spawnAnim = Math.max(0, cell.spawnAnim - dt);
        }
        if (cell.flashTimer && cell.flashTimer > 0) {
          cell.flashTimer = Math.max(0, cell.flashTimer - dt);
        }
      }
    }

    // Active projectile flight (sub-stepped for zero tunneling)
    if (this.projectile) {
      this.stepProjectile(dt);
    }

    // Victory / Defeat beat & fireworks cascade
    if (this.endSequence?.active) {
      this.endSequence.timer -= dt;
      if (this.endSequence.victory && this.endSequence.shotsLeftToPop > 0) {
        if (this.endSequence.timer <= 0) {
          this.endSequence.shotsLeftToPop--;
          this.shotsRemaining = this.endSequence.shotsLeftToPop;
          this.score += 150;
          const fxX = 70 + Math.random() * (BOARD_CONFIG.width - 140);
          const fxY = 140 + Math.random() * 240;
          const colors = ['#38BDF8', '#F43F5E', '#FACC15', '#10B981', '#C084FC'];
          const col = colors[this.endSequence.shotsLeftToPop % colors.length];
          this.spawnParticleBurst(fxX, fxY, col, 18);
          this.spawnShockwave(fxX, fxY, 64, col);
          this.spawnFloatingText(fxX, fxY - 12, '+150', '#FDE68A', 1.05);
          soundEngine.playPop(3, 0);
          this.endSequence.timer = this.endSequence.popInterval;
          this.emitHud();
        }
      } else if (this.endSequence.timer <= 0) {
        this.finalizeRun(this.endSequence.victory);
      }
    }
  }

  private stepProjectile(dt: number): void {
    const proj = this.projectile;
    if (!proj) return;

    const subSteps = 4;
    const subDt = dt / subSteps;
    const leftWall = BOARD_CONFIG.leftPadding + BOARD_CONFIG.radius;
    const rightWall = BOARD_CONFIG.width - BOARD_CONFIG.leftPadding - BOARD_CONFIG.radius;
    const ceilingY = BOARD_CONFIG.topMargin + BOARD_CONFIG.radius;
    const hitDistSq = (BOARD_CONFIG.radius * 1.88) ** 2;

    // Emit faint energy trail particles
    if (Math.random() < 0.7) {
      const col =
        proj.special === 'fireball'
          ? '#FB923C'
          : proj.special === 'prism'
            ? '#E879F9'
            : BUBBLE_PALETTE[proj.color].highlight;
      this.spawnParticle(
        proj.x + (Math.random() - 0.5) * 6,
        proj.y + (Math.random() - 0.5) * 6,
        -proj.vx * 0.06,
        -proj.vy * 0.06,
        proj.special === 'fireball' ? 5 : 3.2,
        0.22,
        col,
      );
    }

    for (let s = 0; s < subSteps; s++) {
      const prevX = proj.x;
      const prevY = proj.y;
      proj.x += proj.vx * subDt;
      proj.y += proj.vy * subDt;

      if (proj.x <= leftWall) {
        proj.x = leftWall + (leftWall - proj.x);
        proj.vx = Math.abs(proj.vx);
        soundEngine.playBounce();
        const col = BUBBLE_PALETTE[proj.color].highlight;
        this.spawnParticleBurst(leftWall, proj.y, col, 7, 'spark');
        this.wallPulses.push({ side: 'left', y: proj.y, life: 0.28, maxLife: 0.28, color: col });
      } else if (proj.x >= rightWall) {
        proj.x = rightWall - (proj.x - rightWall);
        proj.vx = -Math.abs(proj.vx);
        soundEngine.playBounce();
        const col = BUBBLE_PALETTE[proj.color].highlight;
        this.spawnParticleBurst(rightWall, proj.y, col, 7, 'spark');
        this.wallPulses.push({ side: 'right', y: proj.y, life: 0.28, maxLife: 0.28, color: col });
      }

      // Fireball pierces through bubbles until exiting ceiling!
      if (proj.special === 'fireball') {
        for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
          const maxCols = getMaxColsForRow(r);
          for (let c = 0; c < maxCols; c++) {
            const cell = this.grid[r][c];
            if (!cell) continue;
            const pos = hexToPixel(r, c);
            const dx = proj.x - pos.x;
            const dy = proj.y - pos.y;
            if (dx * dx + dy * dy <= hitDistSq) {
              this.grid[r][c] = null;
              this.gridVersion++;
              proj.pierceCount++;
              this.bubblesPoppedTotal++;
              this.score += 65;
              this.spawnParticleBurst(pos.x, pos.y, '#FB923C', 14);
              this.spawnShockwave(pos.x, pos.y, 44, '#FDE047');
              soundEngine.playExplosion();
              this.trauma = Math.min(1, this.trauma + 0.28);
            }
          }
        }

        if (proj.y <= ceilingY - 10) {
          // Drop any floating bubbles created by fireball tunnel
          const floating = findFloatingBubbles(this.grid);
          for (const fc of floating) {
            const fcell = this.grid[fc.row][fc.col];
            if (fcell) {
              this.grid[fc.row][fc.col] = null;
              this.spawnFallingBubble(fcell);
            }
          }
          if (floating.length > 0) {
            this.score += calculateMatchScore(0, floating.length, 1);
            soundEngine.playCascadeDrop(floating.length);
          }
          if (proj.pierceCount > 0) this.hitsConnected++;
          this.projectile = null;
          this.checkPostShotOutcome();
          return;
        }
        continue;
      }

      // Normal / Nova / Prism / Lightning collision
      if (proj.y <= ceilingY) {
        this.onProjectileImpact(proj.x, ceilingY, proj);
        return;
      }

      for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
        const maxCols = getMaxColsForRow(r);
        for (let c = 0; c < maxCols; c++) {
          if (!this.grid[r][c]) continue;
          const pos = hexToPixel(r, c);
          const dx = proj.x - pos.x;
          const dy = proj.y - pos.y;
          if (dx * dx + dy * dy <= hitDistSq) {
            this.onProjectileImpact((prevX + proj.x) * 0.5, (prevY + proj.y) * 0.5, proj);
            return;
          }
        }
      }
    }
  }

  private onProjectileImpact(impactX: number, impactY: number, proj: ActiveProjectile): void {
    this.projectile = null;
    const res = resolveShotOnGrid(
      this.grid,
      impactX,
      impactY,
      proj.color,
      proj.special,
      this.combo,
    );
    this.gridVersion++;

    if (res.poppedCells.length > 0 || res.crackedCells.length > 0) {
      this.hitsConnected++;
    }

    this.combo = res.comboCount;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += res.scoreGained;
    this.bubblesPoppedTotal += res.poppedCells.length + res.droppedCells.length;

    // Visual & Audio juice scaled to impact weight
    if (proj.special === 'nova' || res.triggeredBoardSpecials.some((s) => s.special === 'nova')) {
      const center = res.placedCoord
        ? hexToPixel(res.placedCoord.row, res.placedCoord.col)
        : { x: impactX, y: impactY };
      this.spawnShockwave(center.x, center.y, 138, '#F43F5E');
      this.spawnShockwave(center.x, center.y, 88, '#FACC15');
      this.spawnFlash(center.x, center.y, 92, '#FDE047');
      this.spawnParticleBurst(center.x, center.y, '#FACC15', 22, 'spark');
      this.spawnParticleBurst(center.x, center.y, '#F43F5E', 14, 'orb');
      soundEngine.playExplosion();
      this.hitstopTimer = 0.055;
      this.trauma = Math.min(1, this.trauma + 0.62);
      this.callbacks.onTelemetryUpdate?.({
        aimAngle: this.aimAngle,
        impactWeight: 0.9,
        combo: this.combo,
      });
      nativeBridge.triggerHaptic('heavy', this.hapticsEnabled);
    }

    if (
      proj.special === 'lightning' ||
      res.triggeredBoardSpecials.some((s) => s.special === 'lightning')
    ) {
      const rowY = res.placedCoord ? hexToPixel(res.placedCoord.row, 0).y : impactY;
      this.bolts.push({ y: rowY, life: 0.28, maxLife: 0.28 });
      this.spawnFlash(BOARD_CONFIG.width / 2, rowY, 76, '#FEF08A');
      soundEngine.playLightning();
      this.hitstopTimer = 0.045;
      this.trauma = Math.min(1, this.trauma + 0.5);
      this.callbacks.onTelemetryUpdate?.({
        aimAngle: this.aimAngle,
        impactWeight: 0.75,
        combo: this.combo,
      });
      nativeBridge.triggerHaptic('heavy', this.hapticsEnabled);
    }

    if (res.poppedCells.length > 0) {
      res.poppedCells.forEach((cell, idx) => {
        const pos = hexToPixel(cell.row, cell.col);
        const colHex =
          cell.special === 'stone' ? '#94A3B8' : BUBBLE_PALETTE[cell.color].main;
        const kind = cell.special === 'stone' || cell.special === 'crystal' ? 'shard' : 'spark';
        this.spawnParticleBurst(pos.x, pos.y, colHex, 8, kind);
        this.spawnParticleBurst(pos.x, pos.y, BUBBLE_PALETTE[cell.color].highlight, 4, 'orb');
        this.spawnShockwave(pos.x, pos.y, 38, colHex);
        if (idx < 3) {
          this.spawnFlash(pos.x, pos.y, 34, BUBBLE_PALETTE[cell.color].highlight);
        }
        if (idx < 5) {
          soundEngine.playPop(Math.max(1, this.combo), idx);
        }
      });

      if (res.poppedCells.length >= 5 || this.combo >= 3) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.038);
        this.trauma = Math.min(1, this.trauma + 0.35);
      }

      this.callbacks.onTelemetryUpdate?.({
        aimAngle: this.aimAngle,
        impactWeight: Math.min(1, 0.28 + res.poppedCells.length * 0.08 + this.combo * 0.1),
        combo: this.combo,
      });

      const anchor = res.placedCoord
        ? hexToPixel(res.placedCoord.row, res.placedCoord.col)
        : { x: impactX, y: impactY };

      if (this.combo >= 2) {
        this.spawnShockwave(anchor.x, anchor.y, 92, '#FDE047');
        this.spawnFloatingText(
          anchor.x,
          Math.max(80, anchor.y - 24),
          `COMBO x${this.combo}!  +${res.scoreGained}`,
          '#FDE047',
          1.15,
        );
      } else {
        this.spawnFloatingText(
          anchor.x,
          Math.max(80, anchor.y - 18),
          `+${res.scoreGained}`,
          '#F8FAFC',
          0.95,
        );
      }
      nativeBridge.triggerHaptic(res.poppedCells.length >= 5 ? 'medium' : 'light', this.hapticsEnabled);
    } else {
      soundEngine.playSnap();
    }

    if (res.crackedCells.length > 0) {
      soundEngine.playCrack();
      for (const cc of res.crackedCells) {
        const pos = hexToPixel(cc.row, cc.col);
        this.spawnParticleBurst(pos.x, pos.y, '#E0F2FE', 10, 'shard');
        this.spawnFlash(pos.x, pos.y, 28, '#FFFFFF');
      }
    }

    if (res.droppedCells.length > 0) {
      for (const dc of res.droppedCells) {
        this.spawnFallingBubble(dc);
      }
      soundEngine.playCascadeDrop(res.droppedCells.length);
    }

    this.ensureQueueColorsValid();
    this.checkPostShotOutcome(res.boardCleared, res.dangerBreached);
  }

  private checkPostShotOutcome(
    knownBoardCleared?: boolean,
    knownDangerBreached?: boolean,
  ): void {
    const boardCleared = knownBoardCleared ?? countTargetBubbles(this.grid) === 0;
    if (boardCleared) {
      soundEngine.playVictory();
      nativeBridge.triggerHaptic('heavy', this.hapticsEnabled);
      const popInterval =
        this.shotsRemaining > 0
          ? Math.min(0.11, 0.72 / Math.max(1, this.shotsRemaining))
          : 0.11;
      this.endSequence = {
        active: true,
        victory: true,
        timer: 0.2,
        shotsLeftToPop: this.shotsRemaining,
        popInterval,
      };
      this.emitHud();
      return;
    }

    if (knownDangerBreached || this.shotsRemaining <= 0) {
      soundEngine.playDefeat();
      nativeBridge.triggerHaptic('heavy', this.hapticsEnabled);
      this.endSequence = {
        active: true,
        victory: false,
        timer: 0.42,
        shotsLeftToPop: 0,
        popInterval: 0.11,
      };
      this.emitHud();
      return;
    }

    this.emitHud();
  }

  private finalizeRun(victory: boolean): void {
    if (!this.config) return;
    this.endSequence = null;

    const stars = victory
      ? calculateStars(this.score, this.config.starThresholds)
      : 0;
    const coinsEarned = victory
      ? 35 + stars * 20 + (this.config.mode === 'challenge' ? this.config.rewardCoins : 0)
      : Math.min(20, Math.floor(this.bubblesPoppedTotal * 0.5));
    const xpEarned = victory ? 80 + stars * 35 : 25;
    const accuracyPercent =
      this.shotsUsed > 0
        ? Math.min(100, Math.round((this.hitsConnected / this.shotsUsed) * 100))
        : 100;

    this.callbacks.onRunFinished({
      victory,
      mode: this.config.mode,
      levelId: this.config.levelId,
      challengeId: this.config.challengeId,
      levelName: this.config.levelName,
      levelNameTr: this.config.levelNameTr,
      score: this.score,
      stars,
      coinsEarned,
      xpEarned,
      maxCombo: this.maxCombo,
      shotsUsed: this.shotsUsed,
      shotsBonus: this.shotsRemaining * 150,
      bubblesPopped: this.bubblesPoppedTotal,
      accuracyPercent,
      extraShotAdUsed: this.extraShotAdUsed,
    });
  }

  private spawnFallingBubble(cell: {
    row: number;
    col: number;
    color: BubbleColor;
    special: SpecialBubbleType;
    hp: number;
  }): void {
    const pos = hexToPixel(cell.row, cell.col);
    this.fallingBubbles.push({
      x: pos.x,
      y: pos.y,
      vx: (Math.random() - 0.5) * 150,
      vy: -65 - Math.random() * 60,
      rot: 0,
      vRot: (Math.random() - 0.5) * 8,
      color: cell.color,
      special: cell.special,
      hp: cell.hp,
    });
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    kind: 'orb' | 'spark' | 'shard' = 'orb',
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.kind = kind;
    p.rot = Math.atan2(vy, vx);
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: 'orb' | 'spark' | 'shard' = 'orb',
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 230;
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        2.8 + Math.random() * 3.6,
        0.32 + Math.random() * 0.28,
        color,
        kind,
      );
    }
  }

  private spawnFlash(x: number, y: number, radius: number, color: string): void {
    this.flashes.push({
      x,
      y,
      radius,
      life: 0.16,
      maxLife: 0.16,
      color,
    });
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string): void {
    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius,
      life: 0.3,
      maxLife: 0.3,
      color,
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
  ): void {
    this.floatingTexts.push({
      x: Math.max(70, Math.min(BOARD_CONFIG.width - 70, x)),
      y,
      vy: -42,
      text,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.rot += dt * 5;
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.fallingBubbles.length - 1; i >= 0; i--) {
      const fb = this.fallingBubbles[i];
      fb.vy += 880 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.rot += fb.vRot * dt;

      if (Math.random() < 0.45) {
        this.spawnParticle(
          fb.x + (Math.random() - 0.5) * 10,
          fb.y,
          -fb.vx * 0.12,
          -fb.vy * 0.08,
          2.4,
          0.26,
          BUBBLE_PALETTE[fb.color].highlight,
          'orb',
        );
      }

      if (fb.y >= BOARD_CONFIG.launcherY - 14) {
        const colHex = BUBBLE_PALETTE[fb.color].main;
        this.spawnParticleBurst(fb.x, BOARD_CONFIG.launcherY - 14, colHex, 10, 'spark');
        this.spawnFlash(fb.x, BOARD_CONFIG.launcherY - 14, 26, colHex);
        this.fallingBubbles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.radius = 12 + (sw.maxRadius - 12) * (1 - (1 - t) * (1 - t));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
    }

    for (let i = this.wallPulses.length - 1; i >= 0; i--) {
      this.wallPulses[i].life -= dt;
      if (this.wallPulses[i].life <= 0) this.wallPulses.splice(i, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.callbacks.onTelemetryUpdate?.({
      aimAngle: this.aimAngle,
      combo: this.combo,
    });
  }

  private render(): void {
    if (!this.canvas || !this.ctx || !this.config) return;
    const ctx = this.ctx;
    const dpr = this.canvas.width / BOARD_CONFIG.width;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, BOARD_CONFIG.width, BOARD_CONFIG.height);

    // Camera shake (trauma^2)
    if (this.trauma > 0.01) {
      const mag = this.trauma * this.trauma * 10;
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    // Playfield side rails & top ceiling laser barrier
    this.drawArenaFrame(ctx);

    // Danger line indicator (glows softly when bubbles approach threshold)
    this.drawDangerLine(ctx);

    // Aim trajectory preview (when not actively shooting)
    if (!this.projectile && !this.endSequence?.active) {
      this.drawAimGuide(ctx);
    }

    // Grid bubbles
    const r = BOARD_CONFIG.radius;
    for (let row = 0; row < BOARD_CONFIG.maxRows; row++) {
      const maxCols = getMaxColsForRow(row);
      for (let col = 0; col < maxCols; col++) {
        const cell = this.grid[row]?.[col];
        if (!cell) continue;
        const pos = hexToPixel(row, col);
        const sprite = this.renderer.getBubbleSprite(
          cell.color,
          cell.special,
          cell.hp,
          this.bubbleStyle,
          this.colorblindSymbols,
        );

        let scale = 1;
        if (cell.spawnAnim && cell.spawnAnim > 0) {
          const p = 1 - cell.spawnAnim / 0.16;
          scale = 0.72 + 0.28 * p;
        }
        const drawSize = (r + 4) * 2 * scale;
        ctx.drawImage(
          sprite,
          pos.x - drawSize / 2,
          pos.y - drawSize / 2,
          drawSize,
          drawSize,
        );

        if (cell.flashTimer && cell.flashTimer > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.75, cell.flashTimer * 3);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Falling cascade bubbles
    for (const fb of this.fallingBubbles) {
      const sprite = this.renderer.getBubbleSprite(
        fb.color,
        fb.special,
        fb.hp,
        this.bubbleStyle,
        this.colorblindSymbols,
      );
      const drawSize = (r + 4) * 2;
      ctx.save();
      ctx.translate(fb.x, fb.y);
      ctx.rotate(fb.rot);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    }

    // Active projectile
    if (this.projectile) {
      const sprite = this.renderer.getBubbleSprite(
        this.projectile.color,
        this.projectile.special,
        2,
        this.bubbleStyle,
        this.colorblindSymbols,
      );
      const drawSize = (r + 4) * 2;
      ctx.drawImage(
        sprite,
        this.projectile.x - drawSize / 2,
        this.projectile.y - drawSize / 2,
        drawSize,
        drawSize,
      );
    }

    // Lightning bolts (fast double-stroke glow without expensive shadowBlur)
    for (const bolt of this.bolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(14, bolt.y);
      for (let x = 36; x <= BOARD_CONFIG.width - 14; x += 28) {
        ctx.lineTo(x, bolt.y + (Math.random() - 0.5) * 18);
      }
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    // Additive radial impact flashes
    if (this.flashes.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fl of this.flashes) {
        const alpha = Math.max(0, fl.life / fl.maxLife);
        const rad = fl.radius * (1.2 - alpha * 0.35);
        const grad = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, rad);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.35, fl.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Shockwave rings
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.85;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Multi-shape particles (orbs, velocity-streaked sparks, crystal diamond shards)
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.9, -p.size * 0.38, p.size * 3.8, p.size * 0.76);
      } else if (p.kind === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.35);
        ctx.lineTo(p.size * 0.9, 0);
        ctx.lineTo(0, p.size * 1.35);
        ctx.lineTo(-p.size * 0.9, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Launcher + Loaded Bubble + Next Bubble Orbital Pod
    this.drawLauncherAssembly(ctx);

    // Floating score / combo callouts
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `700 ${Math.round(16 * ft.scale)}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 11, 25, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawArenaFrame(ctx: CanvasRenderingContext2D): void {
    const leftX = BOARD_CONFIG.leftPadding;
    const rightX = BOARD_CONFIG.width - BOARD_CONFIG.leftPadding;
    const topY = BOARD_CONFIG.topMargin;
    const world = WORLDS.find((w) => w.id === this.config?.worldId) ?? WORLDS[0];

    // Subtle translucent arena glass backing letting the 3D scene shine through with high contrast
    ctx.fillStyle = 'rgba(7, 11, 25, 0.54)';
    ctx.beginPath();
    ctx.roundRect(leftX - 4, topY - 4, rightX - leftX + 8, BOARD_CONFIG.height - topY - 10, 16);
    ctx.fill();

    // Side ricochet wall rails tinted by active World theme
    const railGrad = ctx.createLinearGradient(0, topY, 0, BOARD_CONFIG.launcherY);
    railGrad.addColorStop(0, world.accentHex);
    railGrad.addColorStop(0.5, world.secondaryHex);
    railGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');

    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(leftX, BOARD_CONFIG.launcherY - 18);
    ctx.lineTo(leftX, topY);
    ctx.lineTo(rightX, topY);
    ctx.lineTo(rightX, BOARD_CONFIG.launcherY - 18);
    ctx.stroke();
    ctx.restore();

    // Wall ricochet glow pulses
    for (const wp of this.wallPulses) {
      const wx = wp.side === 'left' ? leftX : rightX;
      const alpha = Math.max(0, wp.life / wp.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(0, wp.y - 46, 0, wp.y + 46);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, wp.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(wx, wp.y - 46);
      ctx.lineTo(wx, wp.y + 46);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDangerLine(ctx: CanvasRenderingContext2D): void {
    let closestRowY = 0;
    for (let r = BOARD_CONFIG.maxRows - 1; r >= 0; r--) {
      if (this.grid[r]?.some((c) => c !== null)) {
        closestRowY = hexToPixel(r, 0).y + BOARD_CONFIG.radius;
        break;
      }
    }
    const nearDanger = closestRowY >= BOARD_CONFIG.dangerLineY - 82;
    const pulse = nearDanger ? 0.45 + 0.35 * Math.sin(this.elapsedSec * 7) : 0.16;

    ctx.save();
    ctx.strokeStyle = nearDanger
      ? `rgba(244, 63, 94, ${pulse})`
      : `rgba(148, 163, 184, ${pulse})`;
    ctx.lineWidth = nearDanger ? 2 : 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(BOARD_CONFIG.leftPadding + 6, BOARD_CONFIG.dangerLineY);
    ctx.lineTo(BOARD_CONFIG.width - BOARD_CONFIG.leftPadding - 6, BOARD_CONFIG.dangerLineY);
    ctx.stroke();
    ctx.restore();
  }

  private drawAimGuide(ctx: CanvasRenderingContext2D): void {
    const maxBounces = this.activePrecision ? 2 : 1;
    let traj: ReturnType<typeof computeTrajectory>;
    if (
      this.cachedTrajectory &&
      Math.abs(this.cachedTrajectory.aimAngle - this.aimAngle) < 0.0002 &&
      this.cachedTrajectory.maxBounces === maxBounces &&
      this.cachedTrajectory.gridVersion === this.gridVersion
    ) {
      traj = this.cachedTrajectory.result;
    } else {
      traj = computeTrajectory(
        BOARD_CONFIG.launcherX,
        BOARD_CONFIG.launcherY,
        this.aimAngle,
        this.grid,
        maxBounces,
      );
      this.cachedTrajectory = {
        aimAngle: this.aimAngle,
        maxBounces,
        gridVersion: this.gridVersion,
        result: traj,
      };
    }

    const guideColor =
      this.currentBubble.special === 'fireball'
        ? '#FB923C'
        : this.currentBubble.special === 'prism'
          ? '#E879F9'
          : this.activePrecision
            ? '#38BDF8'
            : BUBBLE_PALETTE[this.currentBubble.color].highlight;

    ctx.save();
    ctx.strokeStyle = guideColor;
    ctx.lineWidth = this.activePrecision ? 3 : 2.2;
    ctx.globalAlpha = this.activePrecision ? 0.85 : 0.52;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -(this.elapsedSec * 44) % 16;

    ctx.beginPath();
    traj.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Target ghost ring at exact snap cell
    if (traj.snapCell && this.currentBubble.special !== 'fireball') {
      const targetPos = hexToPixel(traj.snapCell.row, traj.snapCell.col);
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(targetPos.x, targetPos.y, BOARD_CONFIG.radius - 2, 0, Math.PI * 2);
      ctx.strokeStyle = guideColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLauncherAssembly(ctx: CanvasRenderingContext2D): void {
    this.renderer.drawLauncher(
      ctx,
      this.aimAngle,
      this.launcherRecoil,
      this.launcherSkin,
      this.elapsedSec,
    );

    const r = BOARD_CONFIG.radius;
    const drawSize = (r + 4) * 2;

    // Next Bubble pod at lower-left
    const nextX = 134;
    const nextY = BOARD_CONFIG.launcherY + 10;
    ctx.save();
    ctx.beginPath();
    ctx.arc(nextX, nextY, 21, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const nextSprite = this.renderer.getBubbleSprite(
      this.nextBubble.color,
      this.nextBubble.special,
      2,
      this.bubbleStyle,
      this.colorblindSymbols,
    );
    const nextSize = drawSize * 0.74;
    ctx.drawImage(nextSprite, nextX - nextSize / 2, nextY - nextSize / 2, nextSize, nextSize);
    ctx.restore();

    // Active loaded bubble on launcher
    if (!this.projectile && this.shotsRemaining > 0 && !this.endSequence?.active) {
      const curSprite = this.renderer.getBubbleSprite(
        this.currentBubble.color,
        this.currentBubble.special,
        2,
        this.bubbleStyle,
        this.colorblindSymbols,
      );
      const swapT = this.swapAnimTimer > 0 ? Math.sin((this.swapAnimTimer / 0.18) * Math.PI) : 0;
      const bx = BOARD_CONFIG.launcherX - swapT * 36;
      const by = BOARD_CONFIG.launcherY - swapT * 14;
      ctx.drawImage(curSprite, bx - drawSize / 2, by - drawSize / 2, drawSize, drawSize);
    }
  }

  private emitHud(): void {
    if (!this.config) return;
    this.callbacks.onHudUpdate({
      mode: this.config.mode,
      levelId: this.config.levelId,
      challengeId: this.config.challengeId,
      levelName: this.config.levelName,
      levelNameTr: this.config.levelNameTr,
      worldId: this.config.worldId,
      score: this.score,
      bestScore: Math.max(this.config.bestScore, this.score),
      shotsRemaining: this.shotsRemaining,
      maxShots: this.config.shots,
      combo: this.combo,
      maxCombo: this.maxCombo,
      bubblesRemaining: countTargetBubbles(this.grid),
      starThresholds: this.config.starThresholds,
      currentBubble: { ...this.currentBubble },
      nextBubble: { ...this.nextBubble },
      activePrecision: this.activePrecision,
      canSwap: !this.projectile && !this.endSequence?.active,
    });
  }
}
