// output/claude-team/reader-keyboard-wordpicker/harness/entry.tsx
// T-0331 하네스 — 실제 Reader 페이지(text/[id]/page.tsx) + 실제 ReadingUniverse · WordLookupPopover 를 마운트한다.
// 대역: 인증 · Supabase(사전 RPC 포함) · 라우터 · next/link. 자료(글 id · 문단)는 window.__setMaterial 로 바꾼다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import { ToastProvider } from '@/components/ui/Toast'
import WorkspacePage from '@/app/(main)/text/[id]/page'
import { TextContentProvider, type TextContentData } from '@/app/(main)/text/[id]/text-content-context'
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import type { Word } from '@/types/library'

const tracked: Word = { id: 'w-tracked', text: 'lantern', meaning: '등불', pronunciation: '', pos: 'noun', status: 'shaky', exampleSentence: '' } as Word
const LONG = 'antidisestablishmentarianism-inspired'

export const MATERIAL_A: TextParagraph[] = [
  {
    id: 0,
    sentences: [
      { id: 0, parts: [{ text: 'The well-known keeper didn’t lose the ' }, { text: 'lantern', word: tracked }, { text: ' at night. ' }] },
      { id: 1, parts: [{ text: "Monsieur Gatsby said the keeper's door was open. " }] },
    ],
  },
  { id: 1, sentences: [{ id: 2, parts: [{ text: `Then the ${LONG} keeper walked home.` }] }] },
]
export const MATERIAL_B: TextParagraph[] = [
  { id: 0, sentences: [{ id: 0, parts: [{ text: 'A quiet river runs north.' }] }] },
]
export const MATERIAL_ONLY_TRACKED: TextParagraph[] = [
  { id: 0, sentences: [{ id: 0, parts: [{ text: 'lantern', word: tracked }, { text: ' — Monsieur ' }] }] },
]

const ctx = (textId: string, paragraphs: TextParagraph[]): TextContentData => ({
  textId,
  ownerId: null,
  libraryBookId: null,
  chapterIdx: null,
  chapters: [],
  book: null,
  currentChapterStatus: 'not_started',
  bookWordSetStats: null,
  currentChapterWordSet: null,
  articlePractice: null,
  articleSourceHref: null,
  allChapterWordSets: [],
  chapterAudio: null,
  illustrations: null,
  text: { id: textId, title: 'Harness text', wordCount: 40, totalPages: 1 },
  paragraphs,
  evidenceAnchor: null,
})

const mats: Record<string, TextParagraph[]> = { A: MATERIAL_A, B: MATERIAL_B, T: MATERIAL_ONLY_TRACKED }
const w = window as unknown as { __setMaterial: (id: string, mat: string) => void; __unmount: () => void }

function App() {
  const [m, setM] = useState<{ id: string; mat: string }>({ id: 'T1', mat: 'A' })
  w.__setMaterial = (id, mat) => setM({ id, mat })
  return (
    <ToastProvider>
      <TextContentProvider value={ctx(m.id, mats[m.mat])}>
        <WorkspacePage params={{ id: m.id }} />
      </TextContentProvider>
    </ToastProvider>
  )
}
const root = createRoot(document.getElementById('root')!)
root.render(<App />)
w.__unmount = () => root.unmount()
