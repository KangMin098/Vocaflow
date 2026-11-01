// apps/web/src/components/pairflip/__tests__/pairs-list-recall-draft.test.tsx
// T-0322 — 다시 시도한 짝의 「떠올린 뜻(선택)」 · 열면 내가 적은 뜻 ↔ 등록된 뜻 견주기. 채점 · 저장 · 이벤트 · 요청 없음.
// 마운트 수명(같은 ID 교체 · 새 결과 · 옛 콜백 · 게이트 언마운트)은 output/claude-team/pairflip-recall-draft-compare/ 의 실제 브라우저 하네스가 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ seed: [] as unknown[], listProps: [] as unknown[], saves: 0 }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})
// 결과 화면의 실제 기록 효과는 명시적 대역으로만 — 서버 렌더는 효과를 돌리지 않으므로 기준선 0 그대로여야 한다
vi.mock('@/lib/pairflip/learning-records', () => ({ saveLearningRecords: () => { h.saves += 1; return Promise.resolve() } }))
vi.mock('next/link', () => ({ default: ({ children }: { children: unknown }) => children }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, refresh() {} }) }))

import { PairFlipPairsList, RECALL_DRAFT_MAX, recallRowKey } from '../PairFlipPairsList'
import type { PairFlipPairResult, PairFlipResultData } from '../types'

const pair = (id: string, attempts: number, word = `word-${id}`, meaning = `뜻-${id}`): PairFlipPairResult => ({ pairId: id, word, meaning, attempts, matchedAt: 0, fsrsRating: 3 })
// useState 순서: 목록 open · 행 shown · 행 draft
const render = (pairs: PairFlipPairResult[], seed: unknown[] = []) => {
  h.seed = seed
  return renderToStaticMarkup(<PairFlipPairsList pairs={pairs} />)
}

beforeEach(() => {
  h.seed = []
  h.saves = 0
})

describe('떠올린 뜻 칸 — 다시 시도한 짝에만(attempts ≥ 3 불변)', () => {
  it('3 · 4 에만 보이는 레이블이 붙은 짧은 칸, 1 · 2 일반 행에는 없다', () => {
    const html = render([pair('a', 1), pair('b', 2), pair('c', 3), pair('d', 4)])
    expect(html.match(/data-testid="pf-recall-draft"/g)).toHaveLength(2)
    expect(html.match(/<label for="[^"]+-draft"[^>]*>떠올린 뜻 /g)).toHaveLength(2)
    expect(html).toContain(`maxLength="${RECALL_DRAFT_MAX}"`)
    expect(html).not.toMatch(/placeholder=/)
    expect(html).toContain('뜻-a')
    expect(html).toContain('뜻-b')
    expect(html).not.toContain('pf-recall-compare')
  })
  it('칸이 「뜻 확인」 보다 앞(읽기 · Tab 순서) · 둘 다 44px · 보이는 초점', () => {
    const html = render([pair('c', 3)])
    expect(html.indexOf('pf-recall-draft')).toBeLessThan(html.indexOf('>뜻 확인<'))
    expect(html.match(/min-h-\[44px\]/g)!.length).toBeGreaterThanOrEqual(3)
    expect(html.match(/focus-visible:ring-2/g)!.length).toBeGreaterThanOrEqual(3)
  })
  it('목록이 접혀 있으면 칸도 없다', () => {
    expect(render([pair('c', 3)], [false])).not.toContain('pf-recall-draft')
  })
})

describe('열었을 때 — 내가 적은 뜻 ↔ 등록된 뜻(채점 없음)', () => {
  it('빈 칸이어도 열 수 있고 「적지 않음」 · 등록된 뜻 · 채점 안내', () => {
    const html = render([pair('c', 3)], [true, true, ''])
    expect(html).toContain('data-testid="pf-recall-compare"')
    expect(html).toMatch(/<dt[^>]*>내가 적은 뜻<\/dt><dd[^>]*data-testid="pf-recall-mine">적지 않음<\/dd>/)
    expect(html).toMatch(/<dt[^>]*>등록된 뜻<\/dt><dd[^>]*>뜻-c<\/dd>/)
    expect(html).toContain('채점하지 않아요')
  })
  it('공백만 적은 것은 적지 않은 것으로', () => {
    expect(render([pair('c', 3)], [true, true, '   \t '])).toMatch(/data-testid="pf-recall-mine">적지 않음</)
  })
  it('적은 뜻(앞뒤 공백 제거)과 등록된 뜻을 나란히 — 정답 · 오답 · 일치 판정 문구 없음', () => {
    const html = render([pair('c', 3, 'cherish', '소중히 여기다')], [true, true, '  아끼다 '])
    expect(html).toMatch(/data-testid="pf-recall-mine">아끼다<\/dd>/)
    expect(html).toContain('소중히 여기다')
    expect(html).not.toMatch(/정답|오답|맞았|틀렸|일치|비슷|점수|correct|incorrect/i)
  })
  it('가린 상태에서도 칸의 값은 유지(같은 행 state)되고 비교 블록만 사라진다', () => {
    const hidden = render([pair('c', 3)], [true, false, '아끼다'])
    expect(hidden).toContain('value="아끼다"')
    expect(hidden).not.toContain('pf-recall-compare')
    expect(hidden).not.toContain('뜻-c')
    const shown = render([pair('c', 3)], [true, true, '아끼다'])
    expect(shown).toContain('value="아끼다"')
  })
  it('적은 글은 HTML 로 해석하지 않는다(이스케이프)', () => {
    const html = render([pair('c', 3)], [true, true, '<img src=x onerror=alert(1)>'])
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })
  it('긴 한국어 · 영어도 자르지 않는다(break-keep · overflow-wrap)', () => {
    const LONG_K = '국가와 교회의 분리에 반대하는 정치적 입장을 가리키는 아주 긴 뜻 설명을 떠올려 적어 본 것'
    const LONG_E = 'antidisestablishmentarianism-antidisestablishmentarianism'
    const html = render([pair('c', 3, LONG_E, LONG_K)], [true, true, LONG_E])
    expect(html).toContain(LONG_K)
    expect(html.match(/<dd class="min-w-0 break-keep font-body text-\[12px\] text-\[var\(--t1\)\] \[overflow-wrap:anywhere\]"/g)).toHaveLength(2)
    expect(html).not.toMatch(/<dd[^>]*truncate/)
  })
})

describe('행 key — 결과 객체 · pairId · 단어 · 뜻에 묶임', () => {
  const r1 = {}
  const r2 = {}
  const p = pair('c', 3, 'cherish', '소중히 여기다')
  it('같은 결과 · 같은 내용이면 같은 key(다시 그려도 적은 뜻 유지)', () => {
    expect(recallRowKey(r1, p)).toBe(recallRowKey(r1, { ...p }))
  })
  it('새 결과 객체면 다른 key', () => {
    expect(recallRowKey(r1, p)).not.toBe(recallRowKey(r2, p))
  })
  it('같은 pairId 라도 단어 · 뜻이 바뀌면 다른 key', () => {
    expect(recallRowKey(r1, p)).not.toBe(recallRowKey(r1, { ...p, word: 'treasure' }))
    expect(recallRowKey(r1, p)).not.toBe(recallRowKey(r1, { ...p, meaning: '아끼다' }))
  })
  it('구분자를 품은 값으로 충돌하지 않는다', () => {
    expect(recallRowKey(r1, { pairId: 'a","b', word: 'c', meaning: 'd' })).not.toBe(recallRowKey(r1, { pairId: 'a', word: 'b","c', meaning: 'd' }))
  })
})

describe('저장 · 이벤트 · 요청 없음', () => {
  it('목록 모듈이 저장소 · 이벤트 · 네트워크를 쓰지 않는다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch' as never)
    render([pair('c', 3)], [true, true, '아끼다'])
    expect(fetchSpy).not.toHaveBeenCalled()
    const src = (await import('node:fs')).readFileSync(new URL('../PairFlipPairsList.tsx', import.meta.url), 'utf8')
    expect(src).not.toMatch(/fetch\(|track\(|localStorage|sessionStorage|indexedDB|cookie|use server|supabase|fsrs|score/i)
  })
})

describe('결과 화면 — resultIdentity={result} 만 넘긴다(대역 기록 · 추가 저장 0)', () => {
  it('목록에 실제 result 객체가 그대로 가고, 서버 렌더는 기록 대역을 부르지 않는다(기준선과 같음)', async () => {
    vi.resetModules()
    h.listProps = []
    vi.doMock('../PairFlipPairsList', () => ({ PairFlipPairsList: (props: unknown) => { h.listProps.push(props); return null } }))
    const { PairFlipResultScreen } = await import('../PairFlipResultScreen')
    const result: PairFlipResultData = {
      level: 'easy', mode: 'en-ko', totalPairs: 2, matchedPairs: 2, totalAttempts: 6, score: 100, maxCombo: 2,
      durationMs: 30000, hintsUsed: 0, pairResults: [pair('c', 3), pair('a', 2)],
    } as unknown as PairFlipResultData
    renderToStaticMarkup(<PairFlipResultScreen result={result} />)
    expect(h.listProps).toHaveLength(1)
    const props = h.listProps[0] as { pairs: unknown; resultIdentity: unknown }
    expect(props.resultIdentity).toBe(result)
    expect(props.pairs).toBe(result.pairResults)
    expect(h.saves).toBe(0)
    vi.doUnmock('../PairFlipPairsList')
  })
})
