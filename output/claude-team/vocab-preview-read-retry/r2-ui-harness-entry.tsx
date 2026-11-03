// T-0490 R2 UI proof — the REAL VocabSetPreviewModal kept mounted (like the list page) while `set` goes A → null → B → null → same A object.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { VocabSetPreviewModal } from '@/components/library/vocab/VocabSetPreviewModal'
import type { PublishedVocabSet } from '@/lib/library/vocab/queries'
const mk = (id: string, title: string) => ({ id, title, description: '하네스 전용 합성 세트', category: 'theme', categoryNode: null, additionalCategoryIds: [], cefrLevel: 'A2', coverEmoji: '📘', sortOrder: 1, wordCount: 3, subscriberCount: 0, createdAt: '2026-11-02T00:00:00Z', kind: null, coverImageUrl: null }) as unknown as PublishedVocabSet
const A = mk('set-a', '세트 A · 항구 단어')
const B = mk('set-b', '세트 B · 숲 단어')
declare global { interface Window { __open: (k: 'A' | 'B' | null) => void } }
function App() {
  const [open, setOpen] = useState<PublishedVocabSet | null>(null)
  window.__open = (k) => setOpen(k === 'A' ? A : k === 'B' ? B : null)
  return <main className="p-6"><VocabSetPreviewModal set={open} isSubscribed={false} isPending={false} onToggle={() => {}} onClose={() => setOpen(null)} /></main>
}
createRoot(document.getElementById('root')!).render(<App />)
