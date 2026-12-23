import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { artUrl } from '../game/art';

export function Icon({ name, className = 'w-6 h-6' }: { name: string; className?: string }) {
  return <img src={artUrl(`ic_${name}`)} alt="" aria-hidden="true" draggable={false} className={`${className} object-contain shrink-0`} />;
}

export function Stars({ n, className = 'w-4 h-4' }: { n: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n}/3`}>
      {[1, 2, 3].map((i) => (
        <Icon key={i} name={n >= i ? 'star' : 'star_off'} className={className} />
      ))}
    </span>
  );
}

export function CoinPill({ coins }: { coins: number }) {
  return (
    <span className="pill">
      <Icon name="coin" className="w-6 h-6 -ml-1" />
      {coins}
    </span>
  );
}

/** Bütün pencerelerin ortak kabuğu */
export function Sheet({
  title,
  subtitle,
  icon,
  closeLabel,
  onClose,
  header,
  strip,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  closeLabel: string;
  onClose: () => void;
  header?: ReactNode;
  strip?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center orbit-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-modal-pop panel orbit-modal-panel w-full max-w-lg flex flex-col">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          {icon && <Icon name={icon} className="w-11 h-11" />}
          <div className="min-w-0 flex-1">
            <h2 className="title-text text-2xl leading-tight">{title}</h2>
            {subtitle && <p className="text-[13px] text-violet-200/80 leading-snug">{subtitle}</p>}
          </div>
          {header}
          <button type="button" onClick={onClose} aria-label={closeLabel} className="btn btn-red btn-icon">
            <X className="w-5 h-5" strokeWidth={3.4} />
          </button>
        </div>
        {strip}
        <div className="flex-1 overflow-y-auto orbit-scroll px-4 pb-5 pt-1">{children}</div>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ value, items, onChange }: { value: T; items: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="mx-4 mb-3 p-1 rounded-2xl bg-black/35 flex gap-1">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`flex-1 min-h-[44px] px-2 rounded-xl text-sm font-extrabold transition-colors ${
            id === value ? 'bg-gradient-to-b from-[#7C5CFF] to-[#4A2BD6] text-white shadow-[inset_0_2px_0_rgba(255,255,255,.35)]' : 'text-violet-200/80'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
