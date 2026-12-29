// apps/web/src/lib/csat/__tests__/trap-atlas-overlay.test.ts
//
// 오답 이름은 어디서나 같아야 한다 — 문항 도장 · 오답 지도 · 훈련 풀 · 기출분석 필름.
// 2026-12-23: 지도와 풀은 DB 이름으로, 필름은 11월에 센 옛 이름으로 굳어 있었다(「하나만 바꾸기」 507개가 108개로 보였다).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { trapLabel, lureSay } from '../method/lure-names'
import { ACTIVE_OVERLAY } from '../method/overlay'
import { CORPUS, TRAPS, UNIVERSAL, isUniversal, universalCoverage } from '../trap-atlas'

const ROOT = path.resolve(__dirname, '../../../../../..')
const traps = new Map<string, string | null>()
for (const e of ACTIVE_OVERLAY)
  if (e.field === 'choice_analysis') for (const c of e.value as { n: number; trap?: string | null }[]) traps.set(`${e.item_id}:${c.n}`, trapLabel(c.trap))

describe('오답 이름 한 벌', () => {
  it('훈련 문제의 정답 = 문항 화면 도장', () => {
    const pool = JSON.parse(fs.readFileSync(path.join(__dirname, '../drill-data/pool.json'), 'utf8')) as { cards: { item_id: string; choice: number; answer: string }[] }
    const bad = pool.cards.filter((c) => traps.has(`${c.item_id}:${c.choice}`) && traps.get(`${c.item_id}:${c.choice}`) !== c.answer).map((c) => `${c.item_id}:${c.choice}`)
    expect(bad).toEqual([])
  })

  it('기출분석 필름의 수와 이름 = 오답 지도', () => {
    for (const f of ['apps/web/motion-ref/kice-source-nofont.html', 'apps/web/src/components/csat/flows/ref/kice.generated.ts']) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8')
      const cats = [...s.match(/const CATS=\[(.*?)\];/)![1].matchAll(/\['([^']+)',(\d+),([01])\]/g)].map((m) => [m[1], Number(m[2]), m[3] === '1'])
      const want = [...TRAPS].sort((a, b) => Number(isUniversal(b)) - Number(isUniversal(a)) || b.n - a.n).map((t) => [lureSay(t.key), t.n, isUniversal(t)])
      expect(cats, f).toEqual([...want, ['그 밖', CORPUS.distractors - CORPUS.named, false]])
      expect(s, f).toContain(`TOTAL=${CORPUS.distractors};`)
      expect(s, f).toContain(`data-count="${CORPUS.distractors}"`)
      expect(s, f).toContain(`data-count="${Math.round(universalCoverage().pct)}"`)
      expect(UNIVERSAL).toHaveLength(5) // 필름이 「다섯 가지」라고 말한다
    }
  })
})
