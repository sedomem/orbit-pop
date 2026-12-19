import { BUBBLE_PALETTE, BOARD_CONFIG } from '../config/constants';
import type {
  BubbleColor,
  BubbleStyleId,
  LauncherSkinId,
  SpecialBubbleType,
} from '../types/game';

const SPRITE_SIZE = 96; // 2x supersampled for 38px-44px bubbles
const HALF = SPRITE_SIZE / 2;

export class BubbleRenderer {
  private spriteCache = new Map<string, HTMLCanvasElement>();

  public clearCache(): void {
    this.spriteCache.clear();
  }

  public getBubbleSprite(
    color: BubbleColor,
    special: SpecialBubbleType,
    hp: number,
    style: BubbleStyleId,
    colorblind: boolean,
  ): HTMLCanvasElement {
    const key = `${color}|${special}|${hp > 1 ? 2 : 1}|${style}|${colorblind ? 1 : 0}`;
    const existing = this.spriteCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_SIZE;
    canvas.height = SPRITE_SIZE;
    const ctx = canvas.getContext('2d')!;
    this.drawBubbleToOffscreen(ctx, color, special, hp, style, colorblind);
    this.spriteCache.set(key, canvas);
    return canvas;
  }

  private drawBubbleToOffscreen(
    ctx: CanvasRenderingContext2D,
    color: BubbleColor,
    special: SpecialBubbleType,
    hp: number,
    style: BubbleStyleId,
    colorblind: boolean,
  ): void {
    const r = 38; // inside 96x96 canvas (10px outer glow padding)
    const pal = BUBBLE_PALETTE[color];

    ctx.save();
    ctx.translate(HALF, HALF);

    if (special === 'stone') {
      this.drawStoneMeteor(ctx, r);
      ctx.restore();
      return;
    }

    if (special === 'prism') {
      this.drawPrismOrb(ctx, r);
      ctx.restore();
      return;
    }

    // Outer subtle rim glow
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 10;

    // 3D Volumetric Spherical Base Gradient (key light upper-left, terminator, deep ambient shadow)
    const grad = ctx.createRadialGradient(-r * 0.36, -r * 0.38, r * 0.08, r * 0.08, r * 0.08, r * 1.06);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.18, pal.highlight);
    grad.addColorStop(0.56, pal.main);
    grad.addColorStop(0.88, pal.shadow);
    grad.addColorStop(1, '#070B19');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Subsurface Internal Scattering Core (gives 3D translucent glass/energy volume)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.clip();

    const sssGrad = ctx.createRadialGradient(r * 0.22, r * 0.28, r * 0.05, r * 0.22, r * 0.28, r * 0.72);
    sssGrad.addColorStop(0, pal.highlight);
    sssGrad.addColorStop(0.5, pal.glow);
    sssGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = sssGrad;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.globalAlpha = 1;

    // Style-specific 3D interior polish
    if (style === 'crystal_facet') {
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.72, -r * 0.15);
      ctx.lineTo(0, r * 0.68);
      ctx.lineTo(-r * 0.72, -r * 0.15);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();

      // Upper 3D facet bevel
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.72, -r * 0.15);
      ctx.lineTo(0, -r * 0.18);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
    } else if (style === 'neon_core') {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fill();
    } else if (style === 'solar_ember') {
      ctx.beginPath();
      ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.restore();

    // Crisp ambient-occluded outer rim for clean board separation
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(7, 11, 25, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Lower Fresnel sky/nebula bounce rim light
    ctx.beginPath();
    ctx.arc(0, 0, r - 3.5, 0.32, Math.PI - 0.32);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Secondary cool rim catchlight (right edge)
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, -0.45, 0.35);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Primary 3D glossy lens specular + crisp secondary pinpoint
    ctx.save();
    ctx.translate(-r * 0.34, -r * 0.38);
    ctx.rotate(-0.62);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.3, r * 0.145, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.arc(-r * 0.54, -r * 0.14, r * 0.085, 0, Math.PI * 2);
    ctx.fill();

    // Special overlays
    if (special === 'crystal') {
      this.drawCrystalOverlay(ctx, r, hp);
    } else if (special === 'nova') {
      this.drawNovaSymbol(ctx, r);
    } else if (special === 'lightning') {
      this.drawLightningSymbol(ctx, r);
    } else if (special === 'fireball') {
      this.drawFireballOverlay(ctx, r);
    } else if (colorblind) {
      this.drawColorblindGlyph(ctx, pal.symbol, r * 0.44);
    }

    ctx.restore();
  }

  private drawStoneMeteor(ctx: CanvasRenderingContext2D, r: number): void {
    const grad = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, r * 0.08, r * 0.08, r * 1.05);
    grad.addColorStop(0, '#CBD5E1');
    grad.addColorStop(0.38, '#64748B');
    grad.addColorStop(0.8, '#334155');
    grad.addColorStop(1, '#0F172A');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Outer armor bevel ring
    ctx.strokeStyle = '#070B19';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, -Math.PI * 0.85, Math.PI * 0.1);
    ctx.stroke();

    // Deep 3D-lit craters with upper shadow & lower specular lip
    const craters = [
      [-11, -9, 7.5],
      [12, 6, 8.5],
      [-5, 15, 5.5],
    ];
    for (const [cx, cy, cr] of craters) {
      const cGrad = ctx.createRadialGradient(cx + 2, cy + 2, 1, cx, cy, cr);
      cGrad.addColorStop(0, 'rgba(15, 23, 42, 0.82)');
      cGrad.addColorStop(1, 'rgba(51, 65, 85, 0.48)');
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fillStyle = cGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
  }

  private drawPrismOrb(ctx: CanvasRenderingContext2D, r: number): void {
    const grad = ctx.createConicGradient(0, 0, 0);
    grad.addColorStop(0, '#F43F5E');
    grad.addColorStop(0.18, '#F59E0B');
    grad.addColorStop(0.36, '#10B981');
    grad.addColorStop(0.55, '#06B6D4');
    grad.addColorStop(0.75, '#A855F7');
    grad.addColorStop(1, '#F43F5E');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Spherical vignette overlay for 3D depth on the conic rainbow
    const sphereShade = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r);
    sphereShade.addColorStop(0, 'rgba(255,255,255,0.45)');
    sphereShade.addColorStop(0.65, 'rgba(255,255,255,0.0)');
    sphereShade.addColorStop(1, 'rgba(7,11,25,0.52)');
    ctx.fillStyle = sphereShade;
    ctx.fill();

    // Frosted center 3D diamond facet
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.44);
    ctx.lineTo(r * 0.38, 0);
    ctx.lineTo(0, r * 0.44);
    ctx.lineTo(-r * 0.38, 0);
    ctx.closePath();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  private drawCrystalOverlay(ctx: CanvasRenderingContext2D, r: number, hp: number): void {
    // 3D beveled hexagonal crystal armor shell
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(ang) * (r - 2);
      const py = Math.sin(ang) * (r - 2);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Inner bevel facet highlight
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(ang) * (r * 0.68);
      const py = Math.sin(ang) * (r * 0.68);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    if (hp <= 1) {
      // Dramatic fracture lines when armor is cracked!
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.4);
      ctx.lineTo(-r * 0.1, -r * 0.05);
      ctx.lineTo(r * 0.45, -r * 0.55);
      ctx.moveTo(-r * 0.1, -r * 0.05);
      ctx.lineTo(r * 0.12, r * 0.55);
      ctx.moveTo(-r * 0.1, -r * 0.05);
      ctx.lineTo(-r * 0.55, r * 0.35);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  private drawNovaSymbol(ctx: CanvasRenderingContext2D, r: number): void {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 8-point burst star
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? r * 0.48 : r * 0.2;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
  }

  private drawLightningSymbol(ctx: CanvasRenderingContext2D, r: number): void {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, -r * 0.46);
    ctx.lineTo(-r * 0.24, 2);
    ctx.lineTo(2, 2);
    ctx.lineTo(-5, r * 0.46);
    ctx.lineTo(r * 0.26, -4);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
  }

  private drawFireballOverlay(ctx: CanvasRenderingContext2D, r: number): void {
    const flame = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 4, 0, 0, r);
    flame.addColorStop(0, '#FEF9C3');
    flame.addColorStop(0.5, '#F97316');
    flame.addColorStop(1, '#9A3412');
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.fillStyle = flame;
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner flame icon
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);
    ctx.quadraticCurveTo(r * 0.45, 0, 0, r * 0.45);
    ctx.quadraticCurveTo(-r * 0.45, 0, 0, -r * 0.5);
    ctx.fillStyle = '#FFFBEB';
    ctx.fill();
  }

  private drawColorblindGlyph(
    ctx: CanvasRenderingContext2D,
    symbol: 'triangle' | 'circle' | 'diamond' | 'star' | 'hex' | 'crescent',
    size: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3;

    ctx.beginPath();
    if (symbol === 'circle') {
      ctx.arc(0, 0, size * 0.68, 0, Math.PI * 2);
    } else if (symbol === 'triangle') {
      ctx.moveTo(0, -size * 0.8);
      ctx.lineTo(size * 0.75, size * 0.62);
      ctx.lineTo(-size * 0.75, size * 0.62);
      ctx.closePath();
    } else if (symbol === 'diamond') {
      ctx.moveTo(0, -size * 0.85);
      ctx.lineTo(size * 0.75, 0);
      ctx.lineTo(0, size * 0.85);
      ctx.lineTo(-size * 0.75, 0);
      ctx.closePath();
    } else if (symbol === 'hex') {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const x = Math.cos(a) * size * 0.78;
        const y = Math.sin(a) * size * 0.78;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else if (symbol === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? size * 0.85 : size * 0.4;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      // crescent
      ctx.arc(0, 0, size * 0.74, 0.4, Math.PI * 2 - 0.4);
      ctx.arc(size * 0.28, 0, size * 0.56, Math.PI * 2 - 0.55, 0.55, true);
      ctx.closePath();
    }
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  public drawLauncher(
    ctx: CanvasRenderingContext2D,
    angleRad: number,
    recoil: number,
    skin: LauncherSkinId,
    timeSec: number,
  ): void {
    const cx = BOARD_CONFIG.launcherX;
    const cy = BOARD_CONFIG.launcherY;

    const skinColors: Record<LauncherSkinId, [string, string]> = {
      apex_pulse: ['#38BDF8', '#0284C7'],
      nebula_ring: ['#C084FC', '#7E22CE'],
      solar_forge: ['#FBBF24', '#EA580C'],
      cryo_prism: ['#67E8F9', '#4F46E5'],
      void_sovereign: ['#FB7185', '#D97706'],
    };
    const [primary, secondary] = skinColors[skin];

    ctx.save();
    ctx.translate(cx, cy);

    // Outer counter-rotating orbital gyro ring
    ctx.save();
    ctx.rotate(timeSec * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, 41, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating energy arc
    ctx.save();
    ctx.rotate(-timeSec * 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0.2, Math.PI * 0.75);
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 35, Math.PI + 0.2, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();

    // 3D-shaded metallic base turret ring
    const baseGrad = ctx.createRadialGradient(-10, -10, 4, 0, 0, 32);
    baseGrad.addColorStop(0, '#334155');
    baseGrad.addColorStop(0.55, '#0F172A');
    baseGrad.addColorStop(1, '#050814');

    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Rotating 3D cannon barrel assembly
    ctx.save();
    ctx.rotate(-angleRad);
    ctx.translate(-recoil * 9, 0);

    // Cylindrical 3D-lit barrel housing
    const barrelGrad = ctx.createLinearGradient(0, -14, 0, 14);
    barrelGrad.addColorStop(0, '#475569');
    barrelGrad.addColorStop(0.35, '#1E293B');
    barrelGrad.addColorStop(1, '#090D1D');

    ctx.fillStyle = barrelGrad;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(8, -14, 37, 28, 8);
    ctx.fill();
    ctx.stroke();

    // Energy coils along barrel
    ctx.fillStyle = secondary;
    for (let x = 16; x <= 30; x += 7) {
      ctx.fillRect(x, -9, 3, 18);
    }

    // Glowing muzzle tip
    const tipGrad = ctx.createLinearGradient(28, 0, 48, 0);
    tipGrad.addColorStop(0, secondary);
    tipGrad.addColorStop(1, primary);
    ctx.fillStyle = tipGrad;
    ctx.beginPath();
    ctx.roundRect(37, -10, 11, 20, 4);
    ctx.fill();

    // Muzzle recoil flare when fired
    if (recoil > 0.2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = recoil * 0.75;
      const flare = ctx.createRadialGradient(48, 0, 2, 48, 0, 26 * recoil);
      flare.addColorStop(0, '#FFFFFF');
      flare.addColorStop(0.45, primary);
      flare.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(48, 0, 26 * recoil, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }
}
