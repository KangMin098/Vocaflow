// apps/web/src/components/spellforge/__tests__/missed-meaning-recall.test.tsx
// T-0335 — 놓친 낱말 복기의 「영어 보고 뜻 떠올리기」: 영어 낱말 → 내가 떠올린 뜻(선택) → 등록된 뜻 견주기. 채점 · 기록 · 요청 없음.
// 마운트 수명(신원 교체 · 낡은 닫기 · 권한 상실 · 초점 복귀 · IME)은 output/claude-team/spellforge-missed-meaning-compare/ 의 실제 브라우저 하네스가 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ seed: [] as unknown[], score: vi.fn() }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})
vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: h.score }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => '/spellforge/play' }))

import { MissedWordRow, SpellForgeCompletion } from '../SpellForgeCompletion'
import { MEANING_DRAFT_MAX } from '../MissedMeaningRecall'
import { missedRetypeScope } from '../MissedWordRetype'

const miss = { word: { id: 'w1', text: 'Resilient', meaning: '회복력 있는' }, kind: 'retried' as const, firstError: 'resilent', vaultSearchHref: '/wordvault/browse?q=Resilient' }
const session = (over: Partial<{ key: string; available: boolean; canRetype: () => boolean }> = {}) => ({ key: 'session-a', available: true, canRetype: () => true, ...over })
const scope = (s = session()) => missedRetypeScope(s.key, miss.word, miss.kind, s.available)
const obs = (s = session(), capable = true) => `${scope(s)}|${capable}`
// useState 순서: 행 shown · 행 meaningScope · 행 seen(마지막으로 본 신원|권한) · (열렸을 때) 초안 draft · revealed
const row = (seed: unknown[] = [], s = session(), m = miss) => {
  h.seed = seed
  return renderToStaticMarkup(<ul><MissedWordRow miss={m} retypeSession={s} /></ul>)
}

beforeEach(() => { h.seed = []; h.score.mockClear(); vi.useFakeTimers().setSystemTime(new Date('2026-11-01T03:00:00Z')) })
afterEach(() => { vi.useRealTimers() })

describe('여는 단추 — 지금 세션 권한과 뜻 · 철자가 있을 때만', () => {
  it('권한이 있으면 기존 철자 확인 · 다시 써보기 옆에 따로 보이는 44px 단추', () => {
    const html = row()
    expect(html).toContain('data-testid="sf-miss-meaning-open"')
    expect(html).toMatch(/min-h-\[44px\][^"]*"[^>]*>영어 보고 뜻 떠올리기</)
    expect(html).toContain('철자 확인')
    expect(html).toContain('sf-miss-retype-open')
    expect(html).not.toContain('sf-miss-meaning-draft')
  })
  it.each([
    ['세션 없음', undefined],
    ['available=false', session({ available: false })],
    ['canRetype=false', session({ canRetype: () => false })],
  ])('%s → 동작하지 않는 단추를 그리지 않는다', (_l, s) => {
    h.seed = []
    const html = renderToStaticMarkup(<ul><MissedWordRow miss={miss} retypeSession={s} /></ul>)
    expect(html).not.toContain('sf-miss-meaning')
  })
  it.each([{ meaning: '  ' }, { text: '' }])('빈 뜻 · 빈 철자 %j → 단추 없음', (w) => {
    expect(row([], session(), { ...miss, word: { ...miss.word, ...w } })).not.toContain('sf-miss-meaning-open')
  })
})

describe('열었을 때 — 행의 뜻 · 첫 오답 · 철자 다시 쓰기 영역을 대신한다', () => {
  it('영어 낱말 · 보이는 레이블의 선택 칸(60자) · 채점 안 함 안내, 등록된 뜻은 견주기 전 숨김', () => {
    const html = row([true, scope(), obs()])
    expect(html).toContain('data-testid="sf-miss-meaning-word">Resilient<')
    expect(html).toMatch(/<label for="[^"]+-draft"[^>]*>내가 떠올린 뜻 /)
    expect(html).toContain(`maxLength="${MEANING_DRAFT_MAX}"`)
    expect(html).not.toMatch(/placeholder=/)
    expect(html).toContain('맞고 틀림을 매기거나 기록하지 않아요')
    expect(html).not.toContain('회복력 있는')
    expect(html).not.toContain('resilent')
    expect(html).not.toContain('sf-miss-retype')
    expect(html).not.toContain('sf-miss-spelling')
    expect(html).not.toContain('sf-miss-vault-search')
    expect(html).not.toContain('sf-miss-meaning-open')
  })
  it('빈 초안으로 견주면 「쓰지 않음」 + 등록된 뜻, 정오 판정 문구 없음', () => {
    const html = row([false, scope(), obs(), '', true])
    expect(html).toMatch(/data-testid="sf-miss-meaning-own"[^>]*><span[^>]*>쓰지 않음<\/span>/)
    expect(html).toContain('data-testid="sf-miss-meaning-registered" class="m-0 break-keep font-body text-[15px] font-[600] text-[var(--t1)]">회복력 있는<')
    expect(html).not.toMatch(/맞아요|틀렸|정답|같아요|달라요/)
  })
  it('입력한 초안은 이스케이프된 채 그대로', () => {
    const html = row([false, scope(), obs(), '<b>회복</b> & 탄력', true])
    expect(html).toContain('&lt;b&gt;회복&lt;/b&gt; &amp; 탄력')
    expect(html).not.toContain('<b>회복</b>')
  })
  it('열린 신원과 지금 신원이 다르면(세션 · 가용성 · 권한) 첫 화면부터 일반 행', () => {
    expect(row([false, scope(session({ key: 'old' }))])).toContain('sf-miss-meaning-open')
    expect(row([false, scope()], session({ canRetype: () => false }))).not.toContain('sf-miss-meaning')
    expect(row([false, scope()], session({ available: false }))).not.toContain('sf-miss-meaning')
  })
})

describe('T-0335 보정 — 지켜본 신원 · 권한 전이는 연 주인을 버린다(자동 재열림 없음)', () => {
  it('A 열림 → available=false 를 본 뒤 같은 A 로 권한 회복 → 닫힌 일반 행', () => {
    const offA = obs(session({ available: false }), false)
    expect(row([false, scope(), offA])).toContain('sf-miss-meaning-open')
    expect(row([false, scope(), offA])).not.toContain('sf-miss-meaning-draft')
  })
  it('A 열림 → B 를 본 뒤 A 로 돌아옴 → 닫힌 일반 행', () => {
    const seenB = obs(session({ key: 'session-b' }))
    expect(row([false, scope(), seenB])).toContain('sf-miss-meaning-open')
    expect(row([false, scope(), seenB])).not.toContain('sf-miss-meaning-draft')
  })
  it('전이가 없으면 같은 A 는 열린 채 유지', () => {
    expect(row([false, scope(), obs()])).toContain('sf-miss-meaning-draft')
  })
})

describe('완료 화면 회귀', () => {
  it('점수 콜백 1회 · 같은 값, 목록 수 · 돌아가기 · 단어장 경로 그대로', () => {
    const other = { word: { id: 'w2', text: 'brave', meaning: '용감한' }, kind: 'skipped' as const }
    const html = renderToStaticMarkup(<SpellForgeCompletion totalWords={2} correctCount={1} startedAt={new Date('2026-11-01T02:59:00Z')} backHref="/text/same?mode=read" viewerId="viewer-a" missedWords={[miss, other]} retypeSession={session()} />)
    expect(h.score).toHaveBeenCalledTimes(1)
    expect(h.score).toHaveBeenCalledWith(expect.objectContaining({ module: 'spellforge', score: 1, correctCount: 1, totalQuestions: 2, accuracy: 50, expectedUserId: 'viewer-a' }))
    expect(html.match(/data-testid="sf-miss"/g)).toHaveLength(2)
    expect(html.match(/data-testid="sf-miss-meaning-open"/g)).toHaveLength(2)
    expect(html).toContain('>2개<')
    expect(html).toContain('읽던 글로 돌아가기')
    expect(html).toContain('href="/wordvault"')
  })
})
