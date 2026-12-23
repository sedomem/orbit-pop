import { glow, img } from './art';

type Kind = 'dot' | 'streak' | 'shard' | 'star';
interface P {
  x: number; y: number; vx: number; vy: number; g: number; drag: number;
  size: number; life: number; max: number; rot: number; vr: number; color: string; kind: Kind;
}
const MAX = 420;

/** Sabit havuzlu parçacıklar; çizim önbellekli ışıma karolarıyla */
export class Particles {
  private pool: P[] = Array.from({ length: MAX }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, size: 0, life: 0, max: 1, rot: 0, vr: 0, color: '#fff', kind: 'dot' as Kind,
  }));
  private at = 0;

  clear() {
    for (const p of this.pool) p.life = 0;
  }

  emit(kind: Kind, x: number, y: number, vx: number, vy: number, size: number, life: number, color: string, g = 420, drag = 1.6) {
    const p = this.pool[this.at];
    this.at = (this.at + 1) % MAX;
    Object.assign(p, { kind, x, y, vx, vy, size, life, max: life, color, g, drag, rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 14 });
  }

  burst(kind: Kind, x: number, y: number, n: number, speed: number, size: number, life: number, color: string, g = 420) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      this.emit(kind, x + Math.cos(a) * 8, y + Math.sin(a) * 8, Math.cos(a) * s, Math.sin(a) * s - 40, size * (0.6 + Math.random() * 0.7), life * (0.6 + Math.random() * 0.6), color, g);
    }
  }

  update(dt: number) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.pool) {
      if (p.life <= 0 || p.kind === 'shard' || p.kind === 'star') continue;
      const a = p.life / p.max;
      ctx.globalAlpha = Math.min(1, a * 1.6);
      if (p.kind === 'streak') {
        const s = Math.hypot(p.vx, p.vy) * 0.035 + p.size * 1.6;
        const an = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(an);
        ctx.drawImage(glow(p.color), -s, -p.size * 0.9, s * 2, p.size * 1.8);
        ctx.restore();
      } else {
        const s = p.size * (0.6 + a * 0.9);
        ctx.drawImage(glow(p.color), p.x - s, p.y - s, s * 2, s * 2);
      }
    }
    ctx.restore();
    const star = img('ic_star');
    for (const p of this.pool) {
      if (p.life <= 0 || (p.kind !== 'shard' && p.kind !== 'star')) continue;
      const a = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'star') {
        if (star.complete) ctx.drawImage(star, -p.size, -p.size, p.size * 2, p.size * 2);
      } else {
        // cam kabuk kırığı: parlak kenarlı yay
        ctx.scale(1, 0.55 + 0.45 * Math.cos(p.rot * 2));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, -0.9, 0.9);
        ctx.arc(-p.size * 0.35, 0, p.size * 0.8, 0.7, -0.7, true);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillRect(p.size * 0.62, -p.size * 0.42, p.size * 0.14, p.size * 0.7);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
