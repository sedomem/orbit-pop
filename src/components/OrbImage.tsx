import { artUrl, COLOR_ORDER, LAUNCHER_ORDER, SPECIAL_ORDER } from '../game/art';
import type { BubbleColor, BubbleStyleId, LauncherSkinId, PowerUpId } from '../types/game';

function Tile({ sheet, index, count, className }: { sheet: string; index: number; count: number; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url(${artUrl(sheet)})`,
        backgroundSize: `${count * 100}% 100%`,
        backgroundPosition: `${(index / (count - 1)) * 100}% 0`,
      }}
    />
  );
}

export const PowerUpOrb = ({ id, className = 'w-10 h-10' }: { id: Exclude<PowerUpId, 'switch'>; className?: string }) => (
  <Tile sheet="orbs_special" index={SPECIAL_ORDER.indexOf(id)} count={SPECIAL_ORDER.length} className={className} />
);
export const SpecialOrb = ({ id, className = 'w-10 h-10' }: { id: string; className?: string }) => (
  <Tile sheet="orbs_special" index={SPECIAL_ORDER.indexOf(id)} count={SPECIAL_ORDER.length} className={className} />
);
export const ColorOrb = ({ color, style, className = 'w-10 h-10' }: { color: BubbleColor; style: BubbleStyleId; className?: string }) => (
  <Tile sheet={`orbs_${style}`} index={COLOR_ORDER.indexOf(color)} count={6} className={className} />
);
export const LauncherImage = ({ id, className = 'w-16 h-16' }: { id: LauncherSkinId; className?: string }) => (
  <span className={`relative inline-block shrink-0 ${className}`}>
    <Tile sheet="launchers" index={LAUNCHER_ORDER.indexOf(id)} count={10} className="absolute inset-0" />
    <span className="absolute inset-[7%] -rotate-90">
      <Tile sheet="launchers" index={5 + LAUNCHER_ORDER.indexOf(id)} count={10} className="absolute inset-0" />
    </span>
  </span>
);
