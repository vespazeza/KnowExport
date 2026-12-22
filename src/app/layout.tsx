import type { Metadata } from 'next'
import { Anuphan } from 'next/font/google'
import './globals.css'

const anuphan = Anuphan({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'คลังความรู้ส่งออก',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className={anuphan.className}>{children}</body>
    </html>
  )
}
