import { BOARD_CONFIG } from '../config/constants';
import type { BubbleGrid } from '../types/game';
import { findBestSnapCell, getMaxColsForRow, hexToPixel } from './hexGrid';

export interface TrajectoryPoint {
  x: number;
  y: number;
}

export interface TrajectoryResult {
  points: TrajectoryPoint[];
  impactPoint: TrajectoryPoint;
  snapCell: { row: number; col: number } | null;
}

/**
 * Clamps launch angle in radians so the player cannot shoot nearly horizontally or downward.
 */
export function clampAimAngle(angleRad: number): number {
  const minRad = (BOARD_CONFIG.minAimAngleDeg * Math.PI) / 180;
  const maxRad = (BOARD_CONFIG.maxAimAngleDeg * Math.PI) / 180;
  // Aim angle is measured upward from +X axis: 90 deg (PI/2) is straight up.
  if (angleRad < minRad) return minRad;
  if (angleRad > maxRad) return maxRad;
  return angleRad;
}

export function pointerToAimAngle(
  targetX: number,
  targetY: number,
  originX: number = BOARD_CONFIG.launcherX,
  originY: number = BOARD_CONFIG.launcherY,
): number {
  const dx = targetX - originX;
  const dy = originY - targetY; // Upward is positive
  if (dy <= 12) {
    return dx >= 0
      ? (BOARD_CONFIG.minAimAngleDeg * Math.PI) / 180
      : (BOARD_CONFIG.maxAimAngleDeg * Math.PI) / 180;
  }
  const raw = Math.atan2(dy, dx);
  return clampAimAngle(raw);
}

/**
 * Simulates the projectile path with exact wall bounces and circle collision checks
 * so the visual aim guide matches actual shot landing coordinates.
 */
export function computeTrajectory(
  originX: number,
  originY: number,
  angleRad: number,
  grid: BubbleGrid,
  maxBounces: number = 1,
): TrajectoryResult {
  const clampedAngle = clampAimAngle(angleRad);
  let vx = Math.cos(clampedAngle);
  let vy = -Math.sin(clampedAngle);

  const stepSize = 5;
  const maxSteps = 420;
  const leftWall = BOARD_CONFIG.leftPadding + BOARD_CONFIG.radius;
  const rightWall = BOARD_CONFIG.width - BOARD_CONFIG.leftPadding - BOARD_CONFIG.radius;
  const ceilingY = BOARD_CONFIG.topMargin + BOARD_CONFIG.radius;
  const hitDistSq = (BOARD_CONFIG.radius * 1.88) ** 2;

  let x = originX;
  let y = originY;
  let bounces = 0;

  const points: TrajectoryPoint[] = [{ x, y }];

  for (let i = 0; i < maxSteps; i++) {
    const prevX = x;
    const prevY = y;
    x += vx * stepSize;
    y += vy * stepSize;

    // Wall ricochet
    if (x <= leftWall) {
      x = leftWall + (leftWall - x);
      vx = Math.abs(vx);
      bounces++;
      points.push({ x: leftWall, y });
      if (bounces > maxBounces) break;
    } else if (x >= rightWall) {
      x = rightWall - (x - rightWall);
      vx = -Math.abs(vx);
      bounces++;
      points.push({ x: rightWall, y });
      if (bounces > maxBounces) break;
    }

    // Ceiling hit
    if (y <= ceilingY) {
      y = ceilingY;
      points.push({ x, y });
      const snapCell = findBestSnapCell(x, y, grid);
      return { points, impactPoint: { x, y }, snapCell };
    }

    // Bubble collision check
    let hit = false;
    for (let r = 0; r < BOARD_CONFIG.maxRows; r++) {
      const maxCols = getMaxColsForRow(r);
      for (let c = 0; c < maxCols; c++) {
        if (!grid[r][c]) continue;
        const pos = hexToPixel(r, c);
        const dx = x - pos.x;
        const dy = y - pos.y;
        if (dx * dx + dy * dy <= hitDistSq) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }

    if (hit) {
      // Back up slightly to pre-penetration point for accurate snapping
      const impactX = (prevX + x) * 0.5;
      const impactY = (prevY + y) * 0.5;
      points.push({ x: impactX, y: impactY });
      const snapCell = findBestSnapCell(impactX, impactY, grid);
      return {
        points,
        impactPoint: { x: impactX, y: impactY },
        snapCell,
      };
    }
  }

  points.push({ x, y });
  return {
    points,
    impactPoint: { x, y },
    snapCell: null,
  };
}
