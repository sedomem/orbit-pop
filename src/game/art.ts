import type { BubbleColor, BubbleStyleId, LauncherSkinId } from '../types/game';

const urls = import.meta.glob<string>('../assets/art/*.webp', { eager: true, query: '?url', import: 'default' });
export const artUrl = (name: string): string => urls[`../assets/art/${name}.webp`] ?? '';

const cache = new Map<string, HTMLImageElement>();
/** Görseli bir kez yükler; hazır değilse complete=false döner. */
export function img(name: string): HTMLImageElement {
  let el = cache.get(name);
  if (!el) {
    el = new Image();
    el.decoding = 'async';
    el.src = artUrl(name);
    cache.set(name, el);
  }
  return el;
}

export const COLOR_ORDER: BubbleColor[] = ['ruby', 'cyan', 'emerald', 'amber', 'violet', 'pearl'];
export const SPECIAL_ORDER = ['stone', 'prism', 'nova', 'lightning', 'fireball', 'core', 'precision'];
export const LAUNCHER_ORDER: LauncherSkinId[] = [
  'apex_pulse',
  'nebula_ring',
  'solar_forge',
  'cryo_prism',
  'void_sovereign',
];
export const TILE = 160;
/** Karodaki kürenin çapı / karo boyu */
export const ORB_FILL = 0.8;

export function preloadGameArt(worldId: number, style: BubbleStyleId): void {
  for (const n of [`orbs_${style}`, 'orbs_special', 'orbs_shift', 'shells', 'launchers', `boss${worldId}`]) img(n);
}

const LIGHT = 96;
const glows = new Map<string, HTMLCanvasElement>();
/** Renkli yumuşak ışıma karosu (her karede gradyan üretmemek için önbellekli) */
export function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = LIGHT;
    const g = c.getContext('2d')!;
    const h = LIGHT / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.18, color);
    grad.addColorStop(0.5, `${color}55`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, LIGHT, LIGHT);
    glows.set(color, c);
  }
  return c;
}
