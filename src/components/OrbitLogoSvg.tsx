export function OrbitLogoSvg() {
  return (
    <svg
      viewBox="0 0 420 140"
      className="w-full max-w-[360px] sm:max-w-[420px] h-auto select-none drop-shadow-[0_12px_28px_rgba(6,182,212,0.28)]"
      role="img"
      aria-label="ORBIT POP"
    >
      <defs>
        <linearGradient id="orbitRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <radialGradient id="heroOrbGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="55%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#164E63" />
        </radialGradient>
        <radialGradient id="popOrbGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="55%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#881337" />
        </radialGradient>
        <linearGradient id="titleTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>

      {/* Tilted orbital ring behind emblem */}
      <ellipse
        cx="210"
        cy="68"
        rx="178"
        ry="34"
        transform="rotate(-9 210 68)"
        fill="none"
        stroke="url(#orbitRingGrad)"
        strokeWidth="3.5"
        strokeOpacity="0.85"
      />

      {/* Accent orbiting spheres */}
      <circle cx="48" cy="84" r="14" fill="url(#heroOrbGrad)" stroke="#070B19" strokeWidth="2.5" />
      <ellipse cx="43" cy="78" rx="4" ry="2.2" transform="rotate(-30 43 78)" fill="#FFFFFF" fillOpacity="0.8" />

      <circle cx="374" cy="48" r="16" fill="url(#popOrbGrad)" stroke="#070B19" strokeWidth="2.5" />
      <ellipse cx="368" cy="42" rx="5" ry="2.6" transform="rotate(-30 368 42)" fill="#FFFFFF" fillOpacity="0.8" />

      {/* Main Title Wordmark */}
      <text
        x="210"
        y="76"
        textAnchor="middle"
        fill="#070B19"
        stroke="#070B19"
        strokeWidth="12"
        strokeLinejoin="round"
        style={{
          fontFamily: 'Outfit, system-ui, sans-serif',
          fontWeight: 800,
          fontSize: '56px',
          letterSpacing: '0.06em',
        }}
      >
        ORBIT POP
      </text>
      <text
        x="210"
        y="76"
        textAnchor="middle"
        fill="url(#titleTextGrad)"
        style={{
          fontFamily: 'Outfit, system-ui, sans-serif',
          fontWeight: 800,
          fontSize: '56px',
          letterSpacing: '0.06em',
        }}
      >
        ORBIT POP
      </text>

      {/* Crisp Subtitle Tagline */}
      <text
        x="210"
        y="112"
        textAnchor="middle"
        fill="#94A3B8"
        style={{
          fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
          fontWeight: 600,
          fontSize: '13px',
          letterSpacing: '0.28em',
        }}
      >
        AIM · MATCH · EXPLODE · REPEAT
      </text>
    </svg>
  );
}
