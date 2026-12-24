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
        <h1 style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 36px)', lineHeight: 1.35, fontWeight: 700 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: 'var(--color-ink-muted)' }}>จะพัฒนาในระยะถัดไป</p>
      </div>
    </main>
  )
}
