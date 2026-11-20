// apps/web/src/components/practice/__tests__/meaning-evidence-compare-once.test.tsx
// B-W24 — 근거 짚기 뒤 「다른 선택지 하나와 견주어 보기」를 끝까지 하면 해설 · 문장 목록이 한 화면에 한 번씩만 보인다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ seed: [] as unknown[] }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})

import { MeaningEvidence } from '../MeaningEvidence'

const SENTS = ['The bakery opens early.', 'People line up.', 'The owner bakes by hand.']
const CHOICES = ['a', 'b', 'c', 'd', 'e']
const EXPL = 'EXPLANATION-UNIQUE-TEXT'
/** 상태 순서: picked · skipped · compareOpen · target · comparePicked · relation */
const render = (seed: unknown[], explanation: string | null = EXPL) => {
  h.seed = seed
  return renderToString(<MeaningEvidence sentences={SENTS} explanation={explanation} chosen={{ n: 1, text: 'a' }} correct choices={CHOICES} />)
}
const count = (html: string, s: string) => html.split(s).length - 1

describe('MeaningEvidence 견주기 완료 — 중복 없음(B-W24)', () => {
  it('근거 짚기 + 견주기 완료: 해설 · 문장 목록이 한 번씩, 견주기 결과 쪽에 남는다', () => {
    const html = render([0, false, true, 3, 1])
    expect(count(html, EXPL)).toBe(1)
    expect(count(html, 'data-testid="meaning-evidence-list"')).toBe(0)
    expect(count(html, 'data-testid="meaning-compare-list"')).toBe(1)
    expect(count(html, 'role="group" aria-label="근거 문장 후보"')).toBe(0)
    expect(html.indexOf(EXPL)).toBeGreaterThan(html.indexOf('data-testid="meaning-compare-result"'))
    // 처음 짚은 문장은 그대로 보이고, 판정하지 않는다는 안내도 남는다
    expect(html).toContain('data-testid="meaning-evidence-compare"')
    expect(html).toContain('판정하지 않아요')
  })

  it('해설 없는 문항도 미등록 안내는 한 번', () => {
    const html = render([0, false, true, 3, 1], null)
    expect(count(html, '이 문항에는 등록된 해설이 없어요.')).toBe(1)
  })

  it('견주기 전 · 견주기 문장을 고르기 전에는 기존 화면 그대로', () => {
    expect(count(render([0, false, false, null, null]), EXPL)).toBe(1)
    const choosing = render([0, false, true, 3, null])
    expect(count(choosing, EXPL)).toBe(1)
    expect(choosing).toContain('data-testid="meaning-evidence-list"')
    expect(choosing).toContain('data-testid="meaning-compare-list"')
  })
})
