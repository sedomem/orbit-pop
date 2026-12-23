import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { WORLDS } from '../config/constants';
import { artUrl } from '../game/art';
import { t } from '../i18n/translations';
import { getTotalStars } from '../persistence/saveManager';
import type { SaveDataV2 } from '../types/game';
import { Icon, Stars } from './Sheet';

interface WorldMapModalProps {
  save: SaveDataV2;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

const STEP = 92;
const HEAD = 150;
const H = HEAD + STEP * 20 + 40;
/** Düğümün yatay konumu (%) ve dünya bölümü içindeki dikey konumu */
const nodeX = (i: number) => 50 + 31 * Math.sin(i * 0.95 + 0.4);
const nodeY = (i: number) => H - 60 - STEP * i;
const PATH = Array.from({ length: 77 }, (_, k) => k / 4)
  .map((i, k) => `${k ? 'L' : 'M'}${nodeX(i).toFixed(2)} ${nodeY(i).toFixed(1)}`)
  .join('');

/** Aşağıdan yukarı tırmanan yolculuk haritası */
export function WorldMapModal({ save, onSelectLevel, onClose }: WorldMapModalProps) {
  const lang = save.settings.language;
  const top = save.highestUnlockedLevel;
  const currentRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0630]" role="dialog" aria-modal="true" aria-label={t(lang, 'levelMap')}>
      <div className="h-full overflow-y-auto orbit-scroll">
        {[...WORLDS].reverse().map((w) => {
          const first = w.levelRange[0];
          const stars = Array.from({ length: 20 }, (_, i) => save.levelProgress[first + i]?.stars ?? 0).reduce((a, b) => a + b, 0);
          const open = top >= first;
          return (
            <section key={w.id} className="relative mx-auto max-w-[560px]" style={{ height: H }}>
              <img src={artUrl(`bg${w.id}`)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,#0B0630 0,transparent 9%,transparent 91%,#0B0630 100%)' }} />
              <div className={`absolute inset-0 ${open ? 'bg-[#0B0630]/25' : 'bg-[#0B0630]/72'}`} />
              <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
                <path d={PATH} fill="none" stroke="#0B0630" strokeOpacity=".55" strokeWidth="16" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
                <path d={PATH} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="6" strokeDasharray="1 15" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
              </svg>
              <div className="absolute inset-x-0 flex justify-center" style={{ top: 58 }}>
                <div className="hud-plaque px-6 py-2 text-center">
                  <div className="title-text text-2xl leading-tight">{lang === 'tr' ? w.nameTr : w.name}</div>
                  <div className="flex items-center justify-center gap-1.5 num text-base">
                    <Icon name="star" className="w-5 h-5" />
                    {stars}/60
                  </div>
                </div>
              </div>
              {Array.from({ length: 20 }, (_, i) => {
                const id = first + i;
                const unlocked = id <= top;
                const now = id === top;
                const boss = i === 19;
                return (
                  <button
                    key={id}
                    ref={now ? currentRef : undefined}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectLevel(id)}
                    aria-label={`${t(lang, 'level')} ${id}${unlocked ? '' : ` (${t(lang, 'locked')})`}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center active:scale-90 transition-transform"
                    style={{ left: `${nodeX(i)}%`, top: nodeY(i) }}
                  >
                    {boss ? (
                      <img src={artUrl(`boss${w.id}`)} alt="" className={`w-[104px] h-[104px] ${unlocked ? 'drop-shadow-[0_0_18px_rgba(255,220,120,.8)]' : 'brightness-[.35] saturate-50'}`} />
                    ) : (
                      <span className={`map-node ${now ? 'map-node-now' : unlocked ? '' : 'map-node-off'}`}>
                        {unlocked ? id : <Icon name="lock" className="w-7 h-7 opacity-80" />}
                      </span>
                    )}
                    {boss && <span className="num text-lg -mt-3">{id}</span>}
                    {unlocked && !now && <span className="-mt-1.5"><Stars n={save.levelProgress[id]?.stars ?? 0} className="w-[22px] h-[22px]" /></span>}
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between hud-top pointer-events-none">
        <span className="pill">
          <Icon name="star" className="w-6 h-6 -ml-1" />
          {getTotalStars(save)}
          <span className="text-white/60 text-sm">/300</span>
        </span>
        <button type="button" onClick={onClose} aria-label={t(lang, 'close')} className="btn btn-red btn-icon pointer-events-auto">
          <X className="w-5 h-5" strokeWidth={3.4} />
        </button>
      </div>
    </div>
  );
}
