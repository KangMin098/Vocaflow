// output/claude-team/reader-chapter-key-guard/harness/entry.tsx
// 실제 BookContentReader(admin-review — 여러 장 넘기기 가능) + 실제 WordLookupPopover. 합성 3장.
import { createRoot } from 'react-dom/client'
import { BookContentReader } from '@/components/library/reader/BookContentReader'
window.__chapterReads = []; window.__lookups = []
const chapters = [1, 2, 3].map((n) => ({ chapter_idx: n, chapter_title: `Chapter ${n}`, group_label: null, word_count: 16, paragraph_count: 1, source_href: null, chapter_v_level: 4 }))
createRoot(document.getElementById('root')!).render(
  <main className="mx-auto max-w-[1100px] p-6">
    <BookContentReader libraryBookId="book-synthetic" bookTitle="합성 도서" bookAuthor="Harness" cefrLevel="B1" totalWordCount={48} chapters={chapters} mode="admin-review" />
  </main>,
)
