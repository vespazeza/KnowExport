export default function PagePlaceholder({ title }: { title: string }) {
  return (
    <main
      className="pad"
      style={{
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: 1280,
        margin: '0 auto',
        padding: '40px 40px 56px',
        display: 'flex',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <svg width="440" height="440" viewBox="0 0 440 440" fill="none" aria-hidden="true" style={{ position: 'absolute', right: -30, top: -70 }}>
          <circle cx="220" cy="220" r="218" fill="#2446E8" />
          <g stroke="#ffffff" strokeOpacity=".24" strokeWidth="2">
            <ellipse cx="220" cy="220" rx="146" ry="218" />
            <ellipse cx="220" cy="220" rx="68" ry="218" />
            <path d="M220 2v436M2 220h436M32 112h376M32 328h376" />
          </g>
          <g className="route" stroke="#FFD45C" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 10">
            <path d="M70 210C130 80 280 70 360 160" />
            <path d="M70 210C150 160 210 180 250 240" />
          </g>
          <g fill="#FFD45C">
            <circle cx="70" cy="210" r="8" />
            <circle cx="360" cy="160" r="8" />
            <circle cx="250" cy="240" r="8" />
          </g>
        </svg>
        <h1 style={{ margin: 0, fontSize: 'clamp(36px, 4.2vw, 58px)', lineHeight: 1.3, fontWeight: 800 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: 'var(--color-ink-muted)' }}>จะพัฒนาในระยะถัดไป</p>
      </div>
    </main>
  )
}
