import { BOARD_CONFIG } from '../config/constants';
import type { BubbleColor, BubbleGrid, GridCell, SpecialBubbleType } from '../types/game';

export interface PixelPoint {
  x: number;
  y: number;
}

export interface GridCoord {
  row: number;
  col: number;
}

export function getMaxColsForRow(row: number): number {
  return row % 2 === 0 ? BOARD_CONFIG.cols : BOARD_CONFIG.cols - 1;
}

export function isValidCoord(row: number, col: number): boolean {
  if (row < 0 || row >= BOARD_CONFIG.maxRows) return false;
  return col >= 0 && col < getMaxColsForRow(row);
}

export function hexToPixel(row: number, col: number): PixelPoint {
  const { radius, rowHeight, leftPadding } = BOARD_CONFIG;
  const xOffset = row % 2 === 1 ? radius : 0;
  return {
    x: leftPadding + radius + xOffset + col * (radius * 2),
    y: BOARD_CONFIG.topMargin + radius + row * rowHeight,
  };
}

export function rowNearY(y: number): number {
  return Math.round((y - BOARD_CONFIG.topMargin - BOARD_CONFIG.radius) / BOARD_CONFIG.rowHeight);
}

/** (x,y) noktasındaki topa değen ilk dolu hücre */
export function hitCellAt(grid: BubbleGrid, x: number, y: number, distSq: number): GridCoord | null {
  const near = rowNearY(y);
  for (let r = Math.max(0, near - 1); r <= Math.min(BOARD_CONFIG.maxRows - 1, near + 1); r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (!grid[r][c]) continue;
      const p = hexToPixel(r, c);
      if ((x - p.x) ** 2 + (y - p.y) ** 2 <= distSq) return { row: r, col: c };
    }
  }
  return null;
}

export function getNeighbors(row: number, col: number): GridCoord[] {
  const offsets =
    row % 2 === 0
      ? [
          [0, -1],
          [0, 1],
          [-1, -1],
          [-1, 0],
          [1, -1],
          [1, 0],
        ]
      : [
          [0, -1],
          [0, 1],
          [-1, 0],
          [-1, 1],
          [1, 0],
          [1, 1],
        ];

  const result: GridCoord[] = [];
  for (const [dr, dc] of offsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (isValidCoord(nr, nc)) {
      result.push({ row: nr, col: nc });
    }
  }
  return result;
}

export function createEmptyGrid(): BubbleGrid {
  const grid: BubbleGrid = [];
  for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
    const maxCols = getMaxColsForRow(r);
    grid.push(new Array<GridCell | null>(maxCols).fill(null));
  }
  return grid;
}

const CHAR_TO_COLOR: Record<string, BubbleColor> = {
  R: 'ruby',
  C: 'cyan',
  E: 'emerald',
  A: 'amber',
  V: 'violet',
  P: 'pearl',
};

let nextCellId = 1;

const ICE_COLORS = ['ruby', 'cyan', 'emerald', 'amber', 'violet', 'pearl'] as const;

/** Renk eşleşmesine katılmayan türler */
const INERT = new Set<SpecialBubbleType>(['stone', 'core', 'ice', 'boss']);
export const isInert = (cell: GridCell): boolean => INERT.has(cell.special);

export function parseLevelLayout(
  layout: string[],
  colors: BubbleColor[] = ['ruby', 'cyan', 'emerald'],
): BubbleGrid {
  const grid = createEmptyGrid();
  for (let r = 0; r < Math.min(layout.length, BOARD_CONFIG.maxRows); r++) {
    const rowStr = layout[r];
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < Math.min(rowStr.length, maxCols); c++) {
      const ch = rowStr[c];
      if (ch === '.' || ch === ' ') continue;

      let color: BubbleColor = 'cyan';
      let special: SpecialBubbleType = 'normal';
      let hp = 1;

      if (CHAR_TO_COLOR[ch]) {
        color = CHAR_TO_COLOR[ch];
      } else if (CHAR_TO_COLOR[ch.toUpperCase()]) {
        color = CHAR_TO_COLOR[ch.toUpperCase()];
        special = 'crystal';
        hp = 2;
      } else if (ch === 'S') {
        color = 'pearl';
        special = 'stone';
        hp = 99;
      } else if (ch === 'N') {
        color = 'ruby';
        special = 'nova';
        hp = 1;
      } else if (ch === 'L') {
        color = 'amber';
        special = 'lightning';
        hp = 1;
      } else if (ch === '*') {
        color = 'pearl';
        special = 'core';
        hp = 99;
      } else if (ch >= '1' && ch <= '6') {
        color = ICE_COLORS[Number(ch) - 1];
        special = 'ice';
      } else if (ch === '?') {
        color = colors[(r * 7 + c * 3) % colors.length];
        special = 'shift';
      } else if (ch === 'B') {
        for (const n of [{ row: r, col: c }, ...getNeighbors(r, c)]) {
          grid[n.row][n.col] = { ...n, color: 'pearl', special: 'boss', hp: 9999, id: nextCellId++ };
        }
        continue;
      } else {
        continue;
      }

      grid[r][c] = {
        row: r,
        col: c,
        color,
        special,
        hp,
        id: nextCellId++,
      };
    }
  }
  return grid;
}

export function createGridCell(
  row: number,
  col: number,
  color: BubbleColor,
  special: SpecialBubbleType = 'normal',
): GridCell {
  return {
    row,
    col,
    color,
    special,
    hp: special === 'crystal' ? 2 : special === 'stone' || special === 'core' ? 99 : 1,
    id: nextCellId++,
    spawnAnim: 0.22,
  };
}

/**
 * Finds the nearest valid unoccupied cell attached to the ceiling (row 0)
 * or adjacent to at least one existing bubble.
 */
export function findBestSnapCell(
  x: number,
  y: number,
  grid: BubbleGrid,
): GridCoord | null {
  let bestCoord: GridCoord | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;

  const near = rowNearY(y);
  for (let r = Math.max(0, near - 3); r <= Math.min(BOARD_CONFIG.maxRows - 1, near + 3); r++) {
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < maxCols; c++) {
      if (grid[r][c] !== null) continue;

      const isCeiling = r === 0;
      const hasOccupiedNeighbor =
        isCeiling ||
        getNeighbors(r, c).some(({ row, col }) => grid[row][col] !== null);

      if (!hasOccupiedNeighbor) continue;

      const pos = hexToPixel(r, c);
      const dx = pos.x - x;
      const dy = pos.y - y;
      const distSq = dx * dx + dy * dy;

      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestCoord = { row: r, col: c };
      }
    }
  }

  return bestCoord;
}

/**
 * BFS to find all connected matchable bubbles of `targetColor` starting from `(startRow, startCol)`.
 * Inert cells (stone, core, ice, boss) never match by color.
 */
export function findColorMatchCluster(
  grid: BubbleGrid,
  startRow: number,
  startCol: number,
  targetColor: BubbleColor,
): GridCoord[] {
  const startCell = grid[startRow]?.[startCol];
  if (!startCell || isInert(startCell)) return [];

  const visited = new Set<string>();
  const queue: GridCoord[] = [{ row: startRow, col: startCol }];
  const cluster: GridCoord[] = [];

  visited.add(`${startRow},${startCol}`);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    cluster.push(curr);

    for (const n of getNeighbors(curr.row, curr.col)) {
      const key = `${n.row},${n.col}`;
      if (visited.has(key)) continue;

      const cell = grid[n.row][n.col];
      if (!cell || isInert(cell)) continue;

      if (cell.color === targetColor || cell.special === 'prism') {
        visited.add(key);
        queue.push(n);
      }
    }
  }

  return cluster;
}

/**
 * Finds all bubbles within `hexRadius` steps of `(centerRow, centerCol)` (e.g., Nova Bomb radius 2).
 */
export function findHexRadiusCells(
  grid: BubbleGrid,
  centerRow: number,
  centerCol: number,
  hexRadius: number,
): GridCoord[] {
  const visited = new Set<string>([`${centerRow},${centerCol}`]);
  const queue: Array<{ row: number; col: number; dist: number }> = [
    { row: centerRow, col: centerCol, dist: 0 },
  ];
  const result: GridCoord[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (grid[curr.row]?.[curr.col]) {
      result.push({ row: curr.row, col: curr.col });
    }
    if (curr.dist >= hexRadius) continue;

    for (const n of getNeighbors(curr.row, curr.col)) {
      const key = `${n.row},${n.col}`;
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ row: n.row, col: n.col, dist: curr.dist + 1 });
    }
  }

  return result;
}

/**
 * Finds all occupied cells on row `targetRow` (for Arc Lightning).
 */
export function findRowCells(grid: BubbleGrid, targetRow: number): GridCoord[] {
  const result: GridCoord[] = [];
  if (targetRow < 0 || targetRow >= BOARD_CONFIG.maxRows) return result;
  const maxCols = getMaxColsForRow(targetRow);
  for (let c = 0; c < maxCols; c++) {
    if (grid[targetRow][c]) {
      result.push({ row: targetRow, col: c });
    }
  }
  return result;
}

/**
 * BFS from ceiling row 0 to find all bubbles still anchored; returns disconnected floating cells.
 */
export function findFloatingBubbles(grid: BubbleGrid): GridCoord[] {
  const anchored = new Set<string>();
  const queue: GridCoord[] = [];

  const topCols = getMaxColsForRow(0);
  for (let c = 0; c < topCols; c++) {
    if (grid[0][c] !== null) {
      anchored.add(`0,${c}`);
      queue.push({ row: 0, col: c });
    }
  }

  // Bekçi de bir tutunma noktasıdır
  for (const row of grid) {
    for (const cell of row) {
      if (cell?.special === 'boss') {
        anchored.add(`${cell.row},${cell.col}`);
        queue.push({ row: cell.row, col: cell.col });
      }
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const n of getNeighbors(curr.row, curr.col)) {
      const key = `${n.row},${n.col}`;
      if (!anchored.has(key) && grid[n.row][n.col] !== null) {
        anchored.add(key);
        queue.push(n);
      }
    }
  }

  const floating: GridCoord[] = [];
  for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < maxCols; c++) {
      if (grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
        floating.push({ row: r, col: c });
      }
    }
  }

  return floating;
}

/**
 * Counts remaining bubbles to clear (stones and the guardian body are excluded).
 */
export function countTargetBubbles(grid: BubbleGrid): number {
  let count = 0;
  for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < maxCols; c++) {
      const cell = grid[r][c];
      if (cell && cell.special !== 'stone' && cell.special !== 'boss') {
        count++;
      }
    }
  }
  return count;
}

export function getLowestBubbleBottomY(grid: BubbleGrid): number {
  let maxY = 0;
  for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < maxCols; c++) {
      if (grid[r][c]) {
        const pos = hexToPixel(r, c);
        if (pos.y + BOARD_CONFIG.radius > maxY) {
          maxY = pos.y + BOARD_CONFIG.radius;
        }
      }
    }
  }
  return maxY;
}

export function getAvailableColorsOnBoard(
  grid: BubbleGrid,
  fallbackColors: BubbleColor[],
): BubbleColor[] {
  const present = new Set<BubbleColor>();
  for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
    const maxCols = getMaxColsForRow(r);
    for (let c = 0; c < maxCols; c++) {
      const cell = grid[r][c];
      if (cell && (!isInert(cell) || cell.special === 'ice')) {
        present.add(cell.color);
      }
    }
  }
  return present.size > 0 ? Array.from(present) : fallbackColors;
}

export function countSpecial(grid: BubbleGrid, special: SpecialBubbleType): number {
  let n = 0;
  for (const row of grid) for (const cell of row) if (cell?.special === special) n++;
  return n;
}

const toCube = (row: number, col: number) => {
  const q = col - (row - (row & 1)) / 2;
  return { q, r: row, s: -q - row };
};

export function hexDistance(a: GridCoord, b: GridCoord): number {
  const p = toCube(a.row, a.col);
  const t = toCube(b.row, b.col);
  return Math.max(Math.abs(p.q - t.q), Math.abs(p.r - t.r), Math.abs(p.s - t.s));
}

/** Bir hücreyi merkez etrafında 60° saat yönünde döndürür; tahta dışına çıkarsa null. */
export function rotateAround(cell: GridCoord, center: GridCoord): GridCoord | null {
  const p = toCube(cell.row, cell.col);
  const o = toCube(center.row, center.col);
  const r = -(p.s - o.s) === 0 ? 0 : -(p.s - o.s);
  // (q,r,s) -> (-r,-s,-q)
  const q2 = -(p.r - o.r) + o.q;
  const row = r + o.r;
  const col = q2 + (row - (row & 1)) / 2;
  return isValidCoord(row, col) ? { row, col } : null;
}
