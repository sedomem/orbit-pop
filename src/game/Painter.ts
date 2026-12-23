import { BOARD_CONFIG, BUBBLE_PALETTE } from '../config/constants';
import type { BubbleColor, BubbleStyleId, LauncherSkinId, SpecialBubbleType } from '../types/game';
import { COLOR_ORDER, glow, img, LAUNCHER_ORDER, ORB_FILL, SPECIAL_ORDER, TILE } from './art';

type Ctx = CanvasRenderingContext2D;
const R = BOARD_CONFIG.radius;
/** Komşu toplar birbirine değsin diye küre çapı = 2R */
const ORB_SIZE = (R * 2 * 1.02) / ORB_FILL;

const ready = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

export class Painter {
  style: BubbleStyleId = 'cosmic_gloss';
  skin: LauncherSkinId = 'apex_pulse';
  symbols = false;

  private tile(ctx: Ctx, sheet: string, idx: number, x: number, y: number, s: number, src = TILE) {
    const im = img(sheet);
    if (ready(im)) ctx.drawImage(im, idx * src, 0, src, src, x - s / 2, y - s / 2, s, s);
  }

  light(ctx: Ctx, color: string, x: number, y: number, r: number, a: number) {
    if (a <= 0.003) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  orb(ctx: Ctx, color: BubbleColor, special: SpecialBubbleType, hp: number, x: number, y: number, scale = 1) {
    const s = ORB_SIZE * scale;
    const sp = SPECIAL_ORDER.indexOf(special);
    if (sp >= 0) {
      this.tile(ctx, 'orbs_special', sp, x, y, s);
      return;
    }
    const c = COLOR_ORDER.indexOf(color);
    this.tile(ctx, special === 'shift' ? 'orbs_shift' : `orbs_${this.style}`, c, x, y, s);
    if (this.symbols) this.symbol(ctx, color, x, y, R * 0.42 * scale);
    if (special === 'crystal') this.tile(ctx, 'shells', hp > 1 ? 0 : 1, x, y, s * 1.12);
    else if (special === 'ice') this.tile(ctx, 'shells', 2, x, y, s * 1.12);
  }

  private symbol(ctx: Ctx, color: BubbleColor, x: number, y: number, s: number) {
    const n = { triangle: 3, circle: 0, diamond: 4, star: 5, hex: 6, crescent: -1 }[BUBBLE_PALETTE[color].symbol];
    ctx.beginPath();
    if (n === 0) ctx.arc(x, y, s * 0.8, 0, 7);
    else if (n === -1) {
      ctx.arc(x, y, s, 0.6, Math.PI * 2 - 0.6);
      ctx.arc(x + s * 0.45, y, s * 0.72, Math.PI * 2 - 0.9, 0.9, true);
    } else {
      const k = n === 5 ? 10 : n;
      for (let i = 0; i < k; i++) {
        const a = (i / k) * Math.PI * 2 - Math.PI / 2;
        const r = n === 5 && i % 2 ? s * 0.48 : s * 1.08;
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    }
    ctx.closePath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(10,8,40,.85)';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  launcher(ctx: Ctx, x: number, y: number, angle: number, recoil: number, charge: number, time: number, color: string) {
    const i = LAUNCHER_ORDER.indexOf(this.skin);
    this.light(ctx, color, x, y, 92, 0.35 + recoil * 0.5);
    const base = img('launchers');
    if (!ready(base)) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(time * 0.12);
    ctx.drawImage(base, i * 256, 0, 256, 256, -58, -58, 116, 116);
    ctx.restore();
    // Süpernova şarj halkası
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,6,40,.7)';
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, 7);
    ctx.stroke();
    if (charge > 0.01) {
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = charge >= 1 ? (Math.sin(time * 14) > 0 ? '#FFF6C0' : '#FF8A1E') : '#FFC23A';
      ctx.beginPath();
      ctx.arc(0, 0, 60, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, charge));
      ctx.stroke();
    }
    ctx.rotate(-angle);
    ctx.translate(-recoil * 9, 0);
    ctx.drawImage(base, (i + 5) * 256, 0, 256, 256, -50, -50, 100, 100);
    ctx.restore();
  }
}
