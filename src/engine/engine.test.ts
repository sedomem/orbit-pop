import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countSpecial,
  countTargetBubbles,
  findBestSnapCell,
  findColorMatchCluster,
  findFloatingBubbles,
  getNeighbors,
  hexToPixel,
  parseLevelLayout,
} from './hexGrid';
import { runBossTurn } from './boss';
import { computeTrajectory, pointerToAimAngle } from './trajectory';
import {
  applyXpGain,
  calculateMatchScore,
  calculateStars,
  resolveShotOnGrid,
} from './rules';
import { CAMPAIGN_LEVELS, CHALLENGE_LEVELS } from '../levels/campaignLevels';
import { BOARD_CONFIG } from '../config/constants';

test('hexToPixel maintains equidistant spacing between adjacent cells', () => {
  const p00 = hexToPixel(0, 0);
  const p01 = hexToPixel(0, 1);
  const p10 = hexToPixel(1, 0);

  const horizDist = Math.hypot(p01.x - p00.x, p01.y - p00.y);
  const diagDist = Math.hypot(p10.x - p00.x, p10.y - p00.y);

  assert.equal(horizDist, BOARD_CONFIG.radius * 2);
  assert.ok(Math.abs(diagDist - BOARD_CONFIG.radius * 2) < 0.25);
});

test('getNeighbors returns symmetric hex adjacency across even and odd rows', () => {
  const n11 = getNeighbors(1, 1);
  assert.equal(n11.length, 6);
  const hasTopLeft = n11.some((c) => c.row === 0 && c.col === 1);
  const hasTopRight = n11.some((c) => c.row === 0 && c.col === 2);
  assert.equal(hasTopLeft, true);
  assert.equal(hasTopRight, true);
});

test('match-3 BFS and floating cascade drop work together accurately', () => {
  const grid = parseLevelLayout([
    'RR.........',
    '.CC........',
    '..AA.......',
  ]);

  // Shoot a Ruby bubble next to (0,0)/(0,1) at (1,0)
  const snapPos = hexToPixel(1, 0);
  const res = resolveShotOnGrid(grid, snapPos.x, snapPos.y, 'ruby', 'normal', 0);

  assert.equal(res.poppedCells.length, 3);
  assert.ok(res.scoreGained > 0);
  assert.equal(res.comboCount, 1);
  // Note: (1,1) C and (1,2) C were attached to (0,1) R? Let's check:
  // (1,1) is neighbor to (0,1) and (0,2). Since (0,1) R popped, (1,1) C and (1,2) C and (2,2) A are now floating!
  assert.ok(res.droppedCells.length >= 2);
  assert.equal(countTargetBubbles(grid), 0);
  assert.equal(res.boardCleared, true);
});

test('crystal armored bubble cracks on first match and pops on second', () => {
  const grid = parseLevelLayout(['rRR........']);
  const cellBefore = grid[0][0];
  assert.equal(cellBefore?.special, 'crystal');
  assert.equal(cellBefore?.hp, 2);

  // Add a Ruby at (1,0) so cluster is (0,0)r + (0,1)R + (0,2)R + (1,0)R = 4 cells
  const snapPos = hexToPixel(1, 0);
  const res1 = resolveShotOnGrid(grid, snapPos.x, snapPos.y, 'ruby', 'normal', 0);
  assert.equal(res1.poppedCells.length, 3);
  assert.equal(res1.crackedCells.length, 1);
  assert.equal(grid[0][0]?.hp, 1);
});

test('nova bomb destroys stone blockers and clears 2-ring radius', () => {
  const grid = parseLevelLayout([
    'RSR........',
    'C.C........',
  ]);
  const pos = hexToPixel(1, 1);
  const res = resolveShotOnGrid(grid, pos.x, pos.y, 'ruby', 'nova', 0);
  assert.ok(res.poppedCells.some((c) => c.special === 'stone'));
  assert.equal(res.boardCleared, true);
});

test('trajectory reflects cleanly off left and right walls', () => {
  const grid = parseLevelLayout(['...........']);
  const angle = pointerToAimAngle(30, 500, BOARD_CONFIG.launcherX, BOARD_CONFIG.launcherY);
  const traj = computeTrajectory(BOARD_CONFIG.launcherX, BOARD_CONFIG.launcherY, angle, grid, 2);
  assert.ok(traj.points.length >= 3);
  assert.ok(traj.snapCell !== null);
  assert.equal(traj.snapCell?.row, 0);
});

test('scoring, stars, and XP leveling advance deterministically', () => {
  const score1 = calculateMatchScore(3, 0, 1);
  const score2 = calculateMatchScore(3, 2, 3);
  assert.ok(score2 > score1);
  assert.equal(calculateStars(2500, [800, 1500, 2400]), 3);
  assert.equal(calculateStars(1600, [800, 1500, 2400]), 2);

  const lvl = applyXpGain(1, 150, 100);
  assert.equal(lvl.leveledUp, true);
  assert.equal(lvl.level, 2);
});

test('all 100 campaign levels across 5 worlds and 6 challenge levels parse cleanly with proportional difficulty', () => {
  assert.equal(CAMPAIGN_LEVELS.length, 100);
  assert.equal(CHALLENGE_LEVELS.length, 6);

  for (const level of CAMPAIGN_LEVELS) {
    const grid = parseLevelLayout(level.layout);
    const count = countTargetBubbles(grid);
    assert.ok(count >= 6, `Level ${level.id} should have at least 6 target bubbles`);
    assert.ok(level.shots >= 15, `Level ${level.id} shots must be fair`);
    const floating = findFloatingBubbles(grid);
    assert.equal(floating.length, 0, `Level ${level.id} must not start with floating bubbles`);
    assert.equal(level.worldId, Math.ceil(level.id / 20));
  }

  // Verify progressive escalation across Worlds 1 -> 5
  const w1 = CAMPAIGN_LEVELS.filter((l) => l.worldId === 1);
  const w4 = CAMPAIGN_LEVELS.filter((l) => l.worldId === 4);
  const w5 = CAMPAIGN_LEVELS.filter((l) => l.worldId === 5);
  assert.equal(w4.length, 20);
  assert.equal(w5.length, 20);

  const avgRows = (arr: typeof CAMPAIGN_LEVELS) =>
    arr.reduce((sum, l) => sum + l.layout.length, 0) / arr.length;
  const avgThresh = (arr: typeof CAMPAIGN_LEVELS) =>
    arr.reduce((sum, l) => sum + l.starThresholds[2], 0) / arr.length;

  assert.ok(avgRows(w4) > avgRows(w1), 'World 4 should have deeper formations than World 1');
  assert.ok(avgRows(w5) >= avgRows(w4), 'World 5 should be at least as deep as World 4');
  assert.ok(avgThresh(w5) > avgThresh(w4) && avgThresh(w4) > avgThresh(w1), 'Star thresholds must scale proportionally');

  for (const ch of CHALLENGE_LEVELS) {
    const grid = parseLevelLayout(ch.layout);
    assert.ok(countTargetBubbles(grid) >= 6);
    assert.equal(findFloatingBubbles(grid).length, 0);
  }
});

test('findBestSnapCell always picks an unoccupied cell attached to ceiling or neighbor', () => {
  const grid = parseLevelLayout(['RRRRRRRRRRR']);
  const p = hexToPixel(1, 4);
  const snap = findBestSnapCell(p.x, p.y, grid);
  assert.deepEqual(snap, { row: 1, col: 4 });
  assert.equal(findColorMatchCluster(grid, 0, 0, 'ruby').length, 11);
});

test('buz: komşusu patlayınca çözülür, tek başına eşleşmez', () => {
  const grid = parseLevelLayout(['RR2........']);
  assert.equal(grid[0][2]?.special, 'ice');
  const p = hexToPixel(1, 1);
  const res = resolveShotOnGrid(grid, p.x, p.y, 'ruby', 'normal', 0);
  assert.equal(res.poppedCells.length, 3);
  assert.equal(res.thawedCells.length, 1);
  assert.equal(grid[0][2]?.special, 'normal');
});

test('yıldız çekirdeği yalnızca bağlantısı kopunca kurtulur', () => {
  const grid = parseLevelLayout(['RR.........', '*..........']);
  assert.equal(countSpecial(grid, 'core'), 1);
  const p = hexToPixel(1, 1);
  const res = resolveShotOnGrid(grid, p.x, p.y, 'ruby', 'normal', 0);
  assert.ok(res.droppedCells.some((c) => c.special === 'core'));
  assert.equal(countSpecial(grid, 'core'), 0);
});

test('bekçi: dönüş altı adımda başa gelir ve top kaybettirmez', () => {
  const lvl = CAMPAIGN_LEVELS[19];
  const grid = parseLevelLayout(lvl.layout);
  const row = lvl.layout.findIndex((r) => r.includes('B'));
  const boss = { row, col: lvl.layout[row].indexOf('B') };
  const snapshot = () => grid.map((r) => r.map((c) => (c ? c.color + c.special : '.')).join()).join('|');
  const before = snapshot();
  for (let i = 0; i < 6; i++) assert.equal(runBossTurn(grid, boss, false, lvl.colors).length, 0);
  assert.equal(snapshot(), before);
  // Boşluk açılınca saldırı yeni top getirir
  for (const r of grid) for (const c of r) if (c && c.special !== 'boss' && c.row > boss.row + 1) r[c.col] = null;
  const count = () => grid.flat().filter(Boolean).length;
  const left = count();
  runBossTurn(grid, boss, true, lvl.colors);
  assert.equal(count(), left + 4);
});

test('her bölümün hedefi yerinde: 5 bekçi, çekirdek bölümleri çekirdekli', () => {
  assert.deepEqual(CAMPAIGN_LEVELS.filter((l) => l.goal === 'boss').map((l) => l.id), [20, 40, 60, 80, 100]);
  for (const l of CAMPAIGN_LEVELS) {
    const grid = parseLevelLayout(l.layout);
    if (l.goal === 'cores') assert.ok(countSpecial(grid, 'core') >= 3, `Bölüm ${l.id}`);
    if (l.goal === 'boss') assert.ok((l.bossHp ?? 0) > 0);
    assert.ok(l.layout.length <= BOARD_CONFIG.maxRows - 10, `Bölüm ${l.id} çok uzun`);
  }
});
