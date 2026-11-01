// output/claude-team/teacher-worksheet-pages/harness-entry.tsx
// T-0333 PC 하네스 — 실제 ClassWorksheet(신) 또는 171f97d73 기준본(구)을 이중 자료로 마운트한다.
// ?v=new|base · ?n=낱말 수. DB·네트워크·과제 전송 없음 — window.print 는 이중으로 바꿔 횟수만 센다.
import { createRoot } from 'react-dom/client'
import { ClassWorksheet as NewSheet } from '../../../apps/web/src/components/teacher/ClassWorksheet'
import { ClassWorksheet as BaseSheet } from './baseline/ClassWorksheet'
import { PrintSheet as NewPrint } from '../../../apps/web/src/components/worksheet/PrintSheet'
import { PrintSheet as BasePrint } from './baseline/PrintSheet'

const q = new URLSearchParams(location.search)
const n = Number(q.get('n') ?? '49')
const words = Object.freeze(
  Array.from({ length: n }, (_, i) => Object.freeze({ w: `word${String(i + 1).padStart(2, '0')}`, m: i % 7 === 3 ? null : `뜻 ${i + 1}` })),
)
const classes = [
  { id: 'c1', name: '1반', invite_code: 'AAA111' },
  { id: 'c2', name: '2반', invite_code: 'BBB222' },
]
;(window as unknown as { __prints: number }).__prints = 0
window.print = () => {
  ;(window as unknown as { __prints: number }).__prints += 1
}
const v = q.get('v')
// eq-*: 기본 호출자(paginate 없음)의 인쇄 마크업이 기준본과 같은지 — 같은 props 로 둘을 따로 그린다.
const Print = v === 'eq-base' ? BasePrint : NewPrint
const mode = (q.get('mode') ?? 'both') as 'list' | 'quiz' | 'both'
const Sheet = v === 'base' ? BaseSheet : NewSheet
createRoot(document.getElementById('root')!).render(
  v?.startsWith('eq-') ? (
    <Print
      heading={{ list: '목록', quiz: '확인' }}
      meta="기준"
      rows={words.map((w, i) => ({ word: w.w, meaning: w.m, mark: i % 2 ? '중' : '' }))}
      mode={mode}
      legend="중 = 중학"
      qr={{ url: 'https://vocaflow.app/fit', caption: '찍기' }}
      prelude={q.get('prelude') ? <div className="pre">지문</div> : undefined}
    />
  ) :
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  <main style={{ maxWidth: 720, margin: '40px auto' }}><Sheet classes={classes as any} words={words as any} title="7과 본문" /></main>,
)
