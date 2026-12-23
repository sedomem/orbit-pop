import { BOARD_CONFIG } from '../config/constants';
import type { BubbleColor, BubbleGrid, GridCell, SpecialBubbleType } from '../types/game';
import {
  countTargetBubbles,
  createGridCell,
  findBestSnapCell,
  findColorMatchCluster,
  findFloatingBubbles,
  findHexRadiusCells,
  findRowCells,
  getNeighbors,
  isInert,
  type GridCoord,
} from './hexGrid';

export interface ShotResolution {
  placedCoord: GridCoord | null;
  poppedCells: GridCell[];
  crackedCells: GridCell[];
  droppedCells: GridCell[];
  triggeredBoardSpecials: Array<{ row: number; col: number; special: SpecialBubbleType }>;
  scoreGained: number;
  comboCount: number;
  boardCleared: boolean;
  /** Buzu çözülen hücreler */
  thawedCells: GridCell[];
  /** Bekçiye verilen hasar */
  bossDamage: number;
}

export function calculateMatchScore(
  poppedCount: number,
  droppedCount: number,
  comboMultiplier: number,
): number {
  const basePop = poppedCount * 25;
  const cascadeBonus = droppedCount * 45;
  const comboFactor = 1 + Math.min(comboMultiplier - 1, 8) * 0.25;
  return Math.round((basePop + cascadeBonus) * comboFactor);
}

export function calculateStars(
  score: number,
  thresholds: [number, number, number],
): number {
  if (score >= thresholds[2]) return 3;
  if (score >= thresholds[1]) return 2;
  if (score >= thresholds[0]) return 1;
  return 1; // Clearing a level always guarantees at least 1 star
}

export function xpRequiredForLevel(level: number): number {
  return 180 + (level - 1) * 90;
}

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  gainedXp: number,
): { level: number; xp: number; leveledUp: boolean } {
  let level = currentLevel;
  let xp = currentXp + gainedXp;
  let leveledUp = false;

  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level++;
    leveledUp = true;
  }

  return { level, xp, leveledUp };
}

/**
 * Resolves a bubble impact on the hex grid: places the bubble (or triggers special),
 * applies armor cracks, resolves chain board specials, removes disconnected islands,
 * and computes score & win/loss status.
 */
export function resolveShotOnGrid(
  grid: BubbleGrid,
  impactX: number,
  impactY: number,
  shotColor: BubbleColor,
  shotSpecial: SpecialBubbleType,
  currentCombo: number,
): ShotResolution {
  const snap = findBestSnapCell(impactX, impactY, grid);
  if (!snap) {
    return {
      placedCoord: null,
      poppedCells: [],
      crackedCells: [],
      droppedCells: [],
      triggeredBoardSpecials: [],
      scoreGained: 0,
      comboCount: 0,
      boardCleared: countTargetBubbles(grid) === 0,
      thawedCells: [],
      bossDamage: 0,
    };
  }

  const placedCell = createGridCell(snap.row, snap.col, shotColor, shotSpecial);
  grid[snap.row][snap.col] = placedCell;

  const poppedCells: GridCell[] = [];
  const crackedCells: GridCell[] = [];
  const poppedKeys = new Set<string>();
  const triggeredBoardSpecials: Array<{ row: number; col: number; special: SpecialBubbleType }> = [];

  const thawedCells: GridCell[] = [];
  let bossDamage = 0;
  let bossBlasted = false;

  const damageCell = (row: number, col: number, damage: number) => {
    const key = `${row},${col}`;
    if (poppedKeys.has(key)) return;
    const cell = grid[row]?.[col];
    if (!cell) return;

    if (cell.special === 'boss') {
      if (damage >= 2 && !bossBlasted) {
        bossBlasted = true;
        bossDamage += 4;
      }
      return;
    }
    if ((cell.special === 'stone' || cell.special === 'core') && damage < 2) return;

    cell.hp -= damage;
    if (cell.hp <= 0) {
      poppedKeys.add(key);
      grid[row][col] = null;
      poppedCells.push(cell);
      if (cell.special === 'nova' || cell.special === 'lightning') {
        triggeredBoardSpecials.push({ row, col, special: cell.special });
      }
    } else {
      cell.flashTimer = 0.25;
      crackedCells.push(cell);
    }
  };

  if (shotSpecial === 'nova') {
    const blastCells = findHexRadiusCells(grid, snap.row, snap.col, 2);
    for (const c of blastCells) {
      damageCell(c.row, c.col, 99);
    }
  } else if (shotSpecial === 'lightning') {
    const rowCells = findRowCells(grid, snap.row);
    for (const c of rowCells) {
      damageCell(c.row, c.col, 99);
    }
    // Also remove the lightning cell itself if out of row bounds somehow
    damageCell(snap.row, snap.col, 99);
  } else if (shotSpecial === 'prism') {
    const neighbors = getNeighbors(snap.row, snap.col);
    const matchedColors = new Set<BubbleColor>();
    for (const n of neighbors) {
      const nc = grid[n.row][n.col];
      if (nc && !isInert(nc)) {
        matchedColors.add(nc.color);
      }
    }
    damageCell(snap.row, snap.col, 99);
    for (const color of matchedColors) {
      // Find connected cells of this color touching any neighbor of the prism
      for (const n of neighbors) {
        const nc = grid[n.row][n.col];
        if (nc && nc.color === color && !isInert(nc)) {
          const cluster = findColorMatchCluster(grid, n.row, n.col, color);
          for (const item of cluster) {
            damageCell(item.row, item.col, 1);
          }
        }
      }
    }
  } else {
    // Standard match-3+
    const cluster = findColorMatchCluster(grid, snap.row, snap.col, shotColor);
    if (cluster.length >= 3) {
      for (const c of cluster) {
        damageCell(c.row, c.col, 1);
      }
    }
  }

  // Chain reaction for any board Nova or Lightning cells that got popped!
  const processedSpecials = new Set<string>();
  let idx = 0;
  while (idx < triggeredBoardSpecials.length) {
    const sp = triggeredBoardSpecials[idx++];
    const key = `${sp.row},${sp.col}`;
    if (processedSpecials.has(key)) continue;
    processedSpecials.add(key);

    if (sp.special === 'nova') {
      const blast = findHexRadiusCells(grid, sp.row, sp.col, 2);
      for (const c of blast) {
        damageCell(c.row, c.col, 99);
      }
    } else if (sp.special === 'lightning') {
      const rowCells = findRowCells(grid, sp.row);
      for (const c of rowCells) {
        damageCell(c.row, c.col, 99);
      }
    }
  }

  // Patlayanların komşuları: buz çözülür, bekçi hasar alır
  for (const p of poppedCells) {
    let touchesBoss = false;
    for (const n of getNeighbors(p.row, p.col)) {
      const cell = grid[n.row][n.col];
      if (cell?.special === 'ice') {
        cell.special = 'normal';
        cell.flashTimer = 0.25;
        thawedCells.push(cell);
      } else if (cell?.special === 'boss') touchesBoss = true;
    }
    if (touchesBoss) bossDamage++;
  }

  // Drop disconnected floating islands
  const droppedCells: GridCell[] = [];
  if (poppedCells.length > 0) {
    const floatingCoords = findFloatingBubbles(grid);
    for (const fc of floatingCoords) {
      const cell = grid[fc.row][fc.col];
      if (cell) {
        grid[fc.row][fc.col] = null;
        droppedCells.push(cell);
      }
    }
  }

  const didPop = poppedCells.length > 0;
  const nextCombo = didPop ? currentCombo + 1 : 0;
  const scoreGained = didPop
    ? calculateMatchScore(poppedCells.length, droppedCells.length, nextCombo)
    : crackedCells.length * 15;

  // Check if all non-stone target bubbles are cleared; if so, clear leftover stones too
  const targetRemaining = countTargetBubbles(grid);
  const boardCleared = targetRemaining === 0;
  if (boardCleared) {
    for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        const cell = grid[r][c];
        if (cell && cell.special !== 'boss') {
          grid[r][c] = null;
          droppedCells.push(cell);
        }
      }
    }
  }

  return {
    placedCoord: snap,
    poppedCells,
    crackedCells,
    droppedCells,
    triggeredBoardSpecials,
    scoreGained,
    comboCount: nextCombo,
    boardCleared,
    thawedCells,
    bossDamage,
  };
}
