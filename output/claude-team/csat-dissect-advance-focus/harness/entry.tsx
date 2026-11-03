// output/claude-team/csat-dissect-advance-focus/harness/entry.tsx
// 실제 SessionRunner(+ 실제 ItemScreen) — 합성 3문항 · 같은 유형 · 문항별 초안(마지막 단계)으로 시작해 키보드로 마친다.
import { createRoot } from 'react-dom/client'
import type { DissectionCatalog, DissectionItem, DissectionRecord } from '@/lib/csat/dissect'
import { REFLOW_VERSION } from '@/lib/csat/reflow/reflow'
import { SessionRunner } from '@/components/csat/session/SessionRunner'
const source = 'The reader met her neighbor.'
const base = (no: number, topic: string): DissectionItem => ({
  id: `H2603G1#${no}`, exam_id: 'H2603G1', no, type_id: 'X-REFER', points: 2, answer: 5, topic, format: '명사구 범위', formula: '역할과 범위를 확인한다',
  formulaTag: 'refer', wrapup: '전체 범위를 확인한다', intent: '지시 대상을 비교한다', intentOptions: ['지시 대상을 비교한다', '사건 시점을 비교한다', '수량 범위를 비교한다'],
  evidence: '소유격의 임자와 전체 명사구 대상을 구분한다', distractor: { n: 1, family: '범위 과대', line: '한 단어만 대입했다' },
  trapOptions: ['범위 과대', '주체 역전', '무관', '반대 진술'], history: [],
  skeleton: { sentences: [source.length], anchors: [{ id: 'answer', from: 'answer', sentences: [0], quotes: [] }, { id: 'reject:1', from: 'reject', sentences: [0], quotes: [] }] },
} as unknown as DissectionItem)
const items = [base(41, '두 인물의 관계'), base(42, '이웃의 하루'), base(43, '도서관 규칙')]
const catalog = { items, types: [{ id: 'X-REFER', name: '지칭' }], exams: { H2603G1: { label: '합성 시험' } }, families: ['범위 과대'], audit: { total: 3, fields: {}, excluded: [] } } as unknown as DissectionCatalog
const draft = (phase: string) => ({ phase, selection: null, answers: [{ step: 1, hit: true, selection: '0' }, { step: 2, hit: true, selection: '범위 과대' }, { step: 3, hit: true, selection: '지시 대상을 비교한다' }] })
window.__saves = 0; window.__events = []
window.__record = { version: 1, seed: 1, onboarded: true, predictions: [], formulas: [], queue: [], completed: [],
  drafts: { [items[0].id]: draft('formula'), [items[1].id]: draft('formula'), [items[2].id]: draft('blueprint') } } as unknown as DissectionRecord
const reflow = (no: number) => ({ no, stem: '다른 지시 대상을 고르시오.', passage: source, notes: [], choices: ['(a)', '(b)', '(c)', '(d)', '(e)'], inline: false, ok: true, needsOriginal: false, reason: null, boxes: [] })
window.__paper = { exam_id: 'H2603G1', sha256: 'synthetic', version: REFLOW_VERSION, saved_at: '2026-11-02T00:00:00Z', items: [reflow(41), reflow(42), reflow(43)] }
createRoot(document.getElementById('root')!).render(<main className="mx-auto max-w-[760px] px-6 py-6"><SessionRunner catalog={catalog} initial={items.map((i) => i.id)} /></main>)
