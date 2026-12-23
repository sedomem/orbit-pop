import type { BubbleColor, BubbleGrid, GridCell } from '../types/game';
import { createGridCell, getNeighbors, hexDistance, rotateAround, type GridCoord } from './hexGrid';

/** Bekçinin sırası: çevresindeki küme 60° döner; attack ise yeni toplar çağırır. Düşenleri döndürür. */
export function runBossTurn(
  grid: BubbleGrid,
  boss: GridCoord,
  attack: boolean,
  colors: BubbleColor[],
  rnd: () => number = Math.random,
): GridCell[] {
  const moving: GridCell[] = [];
  for (const row of grid)
    for (const c of row) if (c && c.special !== 'boss' && hexDistance(c, boss) <= 5) moving.push(c);
  for (const c of moving) grid[c.row][c.col] = null;
  const lost: GridCell[] = [];
  for (const c of moving) {
    const to = rotateAround(c, boss);
    if (!to || grid[to.row][to.col]) {
      lost.push(c);
      continue;
    }
    c.row = to.row;
    c.col = to.col;
    grid[to.row][to.col] = c;
  }
  if (attack) {
    const spots: GridCoord[] = [];
    for (let row = 0; row < boss.row + 5; row++)
      for (let col = 0; col < grid[row].length; col++) {
        const d = hexDistance({ row, col }, boss);
        if (!grid[row][col] && d >= 2 && d <= 3 && getNeighbors(row, col).some((n) => grid[n.row][n.col])) spots.push({ row, col });
      }
    const any = () => colors[Math.floor(rnd() * colors.length)];
    const color = any();
    for (let i = 0; i < 4 && spots.length; i++) {
      const s = spots.splice(Math.floor(rnd() * spots.length), 1)[0];
      grid[s.row][s.col] = createGridCell(s.row, s.col, i < 2 ? color : any());
    }
  }
  return lost;
}
