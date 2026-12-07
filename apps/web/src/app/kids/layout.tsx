// apps/web/src/app/kids/layout.tsx
import type { Metadata } from 'next'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'

export const metadata: Metadata = { title: 'Kids — 핍의 소리 섬', robots: { index: false, follow: false } }

export default function KidsLayout({ children }: { children: React.ReactNode }) {
  return <div className="kids-root">{children}</div>
}
