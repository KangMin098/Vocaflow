// apps/web/src/components/worksheet/__tests__/print-sheet-pages.test.tsx
//
// 인쇄 학습지의 장 나누기(T-0333). `paginate` 를 켜면 고른 낱말이 24줄씩 **전부** 실리고,
// 끄면(기본) 예전처럼 앞 24개 한 장이다. 목록 n번과 빈칸 n번은 같은 낱말이어야 한다.
// portal · 인쇄 매체는 node 환경에서 볼 수 없어 PC 하네스(output/claude-team/teacher-worksheet-pages)가 본다.

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  MAX_SHEET_ROWS,
  planSheetPages,
  PrintSheetPages,
  type SheetMode,
  type SheetRow,
} from '../PrintSheet'

const make = (n: number): SheetRow[] =>
  Array.from({ length: n }, (_, i) => ({ word: `w${i + 1}`, meaning: i % 7 === 3 ? null : `뜻${i + 1}` }))

const MODES: SheetMode[] = ['list', 'quiz', 'both']
const SIZES = [0, 1, 24, 25, 48, 49]

/** 그린 표를 장 단위로 읽는다 — 장마다 [번호, 낱말, 뜻] 줄. */
function readPages(html: string) {
  return html
    .split('<section')
    .slice(1)
    .map((sec) => {
      const title = /<h1[^>]*>([^<]*)<\/h1>/.exec(sec)?.[1] ?? ''
      const meta = /<p style="margin:6px 0 0[^"]*">([^<]*)<\/p>/.exec(sec)?.[1] ?? ''
      const body = sec.split('<tbody>')[1].split('</tbody>')[0]
      const rows = body
        .split('<tr>')
        .slice(1)
        .map((tr) => [...tr.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, '')))
      return { title, meta, rows }
    })
}

const render = (rows: SheetRow[], mode: SheetMode, paginate?: boolean, prelude?: boolean) =>
  renderToStaticMarkup(
    <PrintSheetPages
      heading={{ list: '어휘 목록', quiz: '어휘 확인' }}
      meta="7과"
      rows={rows}
      mode={mode}
      showMarkColumn={false}
      paginate={paginate}
      prelude={prelude ? <div className="prelude">지문</div> : undefined}
    />,
  )

describe('planSheetPages', () => {
  for (const n of SIZES) {
    for (const mode of MODES) {
      it(`paginate · ${n}개 · ${mode}: 모든 낱말이 순서대로 한 번씩, 장마다 ≤24`, () => {
        const rows = make(n)
        const frozen = Object.freeze(rows.map((r) => Object.freeze({ ...r })))
        const plan = planSheetPages(frozen, mode, true)
        const perKind = Math.ceil(n / MAX_SHEET_ROWS)
        const kinds = mode === 'both' ? [true, false] : [mode === 'list']
        expect(plan.length).toBe(perKind * kinds.length)
        for (const answers of kinds) {
          const pages = plan.filter((p) => p.answers === answers)
          expect(pages.flatMap((p) => p.rows)).toEqual(rows)
          pages.forEach((p, i) => {
            expect(p.rows.length).toBeGreaterThan(0)
            expect(p.rows.length).toBeLessThanOrEqual(MAX_SHEET_ROWS)
            expect(p.start).toBe(i * MAX_SHEET_ROWS)
            expect(p).toMatchObject({ index: i, total: perKind })
          })
        }
        // both 는 목록 장들을 모두 낸 뒤 빈칸 장들.
        if (mode === 'both' && n > 0) {
          expect(plan.map((p) => p.answers)).toEqual([
            ...Array(perKind).fill(true),
            ...Array(perKind).fill(false),
          ])
        }
      })
    }
  }

  it('기본(paginate 없음)은 예전처럼 앞 24개 한 장', () => {
    const rows = make(49)
    for (const mode of MODES) {
      const plan = planSheetPages(rows, mode)
      expect(plan.length).toBe(mode === 'both' ? 2 : 1)
      for (const p of plan) expect(p.rows).toEqual(rows.slice(0, 24))
    }
  })
})

describe('PrintSheetPages', () => {
  it('paginate · 49개 · both: 목록 3장 → 빈칸 3장, 번호 1..49, 빈칸지에 뜻이 새지 않는다', () => {
    const rows = make(49)
    const pages = readPages(render(rows, 'both', true))
    expect(pages.map((p) => p.title)).toEqual(['어휘 목록', '어휘 목록', '어휘 목록', '어휘 확인', '어휘 확인', '어휘 확인'])
    expect(pages.map((p) => p.rows.length)).toEqual([24, 24, 1, 24, 24, 1])
    expect(pages[0].meta).toBe('7과 · 1–24번 / 49개 · 1/3장')
    expect(pages[2].meta).toBe('7과 · 49–49번 / 49개 · 3/3장')
    expect(pages[4].meta).toBe('7과 · 25–48번 / 49개 · 2/3장')
    const list = pages.slice(0, 3).flatMap((p) => p.rows)
    const quiz = pages.slice(3).flatMap((p) => p.rows)
    expect(list.map((r) => r[0])).toEqual(rows.map((_, i) => String(i + 1)))
    expect(list.map((r) => r[1])).toEqual(rows.map((r) => r.word))
    // 뜻 없음은 빈칸으로 남는다 — 「null」 같은 글자가 찍히지 않는다.
    expect(list.map((r) => r[2])).toEqual(rows.map((r) => r.meaning ?? ''))
    expect(quiz.map((r) => r.slice(0, 2))).toEqual(list.map((r) => r.slice(0, 2)))
    expect(quiz.every((r) => r[2] === '')).toBe(true)
  })

  it('장 사이 나눔: 첫 장은 prelude 가 있을 때만, 나머지 장은 모두 — 빈 장이 끝에 붙지 않는다', () => {
    const plain = render(make(25), 'both', true)
    expect(plain.match(/<div class="vf-page-break">/g)?.length).toBe(3)
    expect(plain.startsWith('<div class="vf-sheet hidden" aria-hidden="true"><div><section')).toBe(true)
    const withPrelude = render(make(25), 'list', true, true)
    expect(withPrelude.match(/<div class="vf-page-break">/g)?.length).toBe(2)
    expect(readPages(withPrelude).length).toBe(2)
  })

  it('낱말이 없으면 아무 장도 그리지 않는다', () => {
    for (const mode of MODES) {
      expect(render([], mode, true)).toBe('')
      expect(render([], mode)).toBe('')
    }
  })

  it('기본 호출은 24개에서 자르고 메타·번호를 예전 그대로 둔다', () => {
    const pages = readPages(render(make(49), 'both'))
    expect(pages.map((p) => p.rows.length)).toEqual([24, 24])
    expect(pages.map((p) => p.meta)).toEqual(['7과', '7과'])
    expect(pages[1].rows.map((r) => r[0])).toEqual(Array.from({ length: 24 }, (_, i) => String(i + 1)))
  })
})
