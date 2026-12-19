import type { PowerUpId } from '../types/game';

interface Props {
  id: PowerUpId;
  className?: string;
}

export function PowerUpIconSvg({ id, className = 'w-5 h-5' }: Props) {
  if (id === 'switch') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M7 7h10l-2.5-2.5M17 17H7l2.5 2.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'precision') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7" stroke="#38BDF8" strokeWidth="2.2" />
        <circle cx="12" cy="12" r="2.2" fill="#E0F2FE" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'nova') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <circle cx="12" cy="13" r="7" fill="#F43F5E" stroke="#881337" strokeWidth="2" />
        <path d="M12 8l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4L12 8z" fill="#FDE047" />
        <path d="M15.5 6.5L18 4" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'prism') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <polygon
          points="12,3 20,12 12,21 4,12"
          fill="#E879F9"
          fillOpacity="0.28"
          stroke="#F0ABFC"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (id === 'lightning') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M13 2L5 13h6l-1 9 9-12h-6l0-8z"
          fill="#FACC15"
          stroke="#713F12"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2c3.5 4.2 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.8 6-11z"
        fill="#FB923C"
        stroke="#7C2D12"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="14" r="2.6" fill="#FEF3C7" />
    </svg>
  );
}
