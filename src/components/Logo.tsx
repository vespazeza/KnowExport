// Server Component only (reads a server-only env var) — render it from a
// server layout, never import it into a "use client" module's own tree.
export default function Logo() {
  const agencyName = process.env.AGENCY_NAME

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true">
        <rect width="38" height="38" rx="12" fill="var(--color-primary)" />
        <path d="M11 27V13h11M11 20h9" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M21 27l8-8M23 18.5h6.5V25"
          stroke="#ffffff"
          strokeOpacity=".7"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 18, lineHeight: 1.3, fontWeight: 700 }}>
          คลังความรู้
          <br />
          ส่งออก{' '}
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              verticalAlign: 'middle',
              padding: '1px 6px',
              borderRadius: 6,
              background: 'rgba(255,255,255,.18)',
            }}
          >
            V1
          </span>
        </span>
        {agencyName ? (
          <span className="muted" style={{ fontSize: 13 }}>{agencyName}</span>
        ) : null}
      </div>
    </div>
  )
}
