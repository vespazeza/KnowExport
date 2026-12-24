import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 24,
        textAlign: 'center',
      }}
    >
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>ไม่พบหน้านี้</h1>
      <p style={{ margin: 0, color: '#4B5768' }}>ลองกลับไปที่เมนูหลัก</p>
      <Link href="/" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
        กลับหน้าคลังข้อมูล
      </Link>
    </div>
  )
}
