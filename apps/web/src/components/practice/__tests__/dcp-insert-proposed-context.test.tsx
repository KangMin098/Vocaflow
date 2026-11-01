// apps/web/src/components/practice/__tests__/dcp-insert-proposed-context.test.tsx
// T-0321 — 삽입 위치를 고르면 앞 문장 · 넣은 문장 · 뒤 문장을 그 순서로 보여 준다(점수 없는 탐색).
// jsdom 이 없어 실제 컴포넌트를 renderToString 으로 그리고, 고른 상태는 DcpInsertItem 의 useState 초기값으로만 심는다.
// 클릭 · Tab/Enter/Space · 채점 실패 · 제출 중 잠금 · 교체 · 제출 횟수 왕복은 PC 하네스(output/claude-team/dcp-insert-proposed-context)가 실제 브라우저로 덮는다.
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { DcpInsertPayload, DcpItem } from '@/lib/learner/dcp'

const h = vi.hoisted(() => ({
  seed: null as null | ((props: { payload: unknown; itemIdentity?: unknown }) => unknown),
  props: null as null | { payload: unknown; itemIdentity?: unknown },
  actions: { gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() },
}))
vi.mock('@/lib/learner/dcp-actions', () => h.actions)
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    // DcpInsertItem 의 선택 상태(초기 null)만 심는다 — 다른 컴포넌트의 null 상태는 건드리지 않는다
    useState: (init: unknown) =>
      actual.useState(h.seed && h.props && init === null && /DcpInsertItem/.test(new Error().stack ?? '') ? h.seed(h.props) : init),
  }
})

import { DcpInsertItem, InsertProposedContext, insertView, proposedContext } from '../DcpItems'
import { DcpPlayer } from '../DcpPlayer'

const P = (remaining: unknown, insert_sentence: unknown = 'Inserted goes here.'): DcpInsertPayload =>
  ({ remaining, insert_sentence, gap_count: 3 }) as DcpInsertPayload
const MID = P(['Alpha stays.', 'Bravo stays.', 'Charlie stays.'])

/** 지금 화면에 보이는 값 그대로의 묶음으로 pos 를 고른 상태 */
const pickedFor = (pos: number, over: Partial<{ identity: unknown; payload: unknown; insert: string; remaining: string }> = {}) =>
  (props: { payload: unknown; itemIdentity?: unknown }) => {
    const v = insertView(props.payload as DcpInsertPayload)
    return {
      binding: { identity: props.itemIdentity ?? props.payload, payload: props.payload, insert: v.insert, remaining: JSON.stringify(v.remaining), ...over },
      pos,
    }
  }

function renderItem(payload: DcpInsertPayload, seed: typeof h.seed = null, itemIdentity?: unknown, submitting = false) {
  h.seed = seed
  h.props = { payload, itemIdentity }
  const onSubmit = vi.fn()
  const html = renderToString(<DcpInsertItem payload={payload} submitting={submitting} onSubmit={onSubmit} itemIdentity={itemIdentity} />)
  return { html, onSubmit }
}

const preview = (html: string) => html.match(/<figure[^>]*data-testid="dcp-insert-preview"[\s\S]*?<\/figure>/)?.[0] ?? null
const parts = (fig: string) => [...fig.matchAll(/data-part="(\w+)"/g)].map((m) => m[1])
const text = (s: string) => s.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '')

beforeEach(() => {
  h.seed = null
  h.props = null
  h.actions.gradeDcpItem.mockReset()
  h.actions.recordDcpErrorCause.mockReset()
})

describe('DcpInsertItem — 고른 위치에 넣어 읽기', () => {
  it('처음에는 재구성한 글이 없고 제출이 잠겨 있다', () => {
    const { html } = renderItem(MID)
    expect(preview(html)).toBeNull()
    expect(html).toContain('data-testid="dcp-insert-preview-region"')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>제출<\/button>/)
  })

  it('가운데 자리: 앞 문장 → 넣은 문장 → 뒤 문장 순서, 학습자가 고른 위치라고 밝힌다', () => {
    const { html } = renderItem(MID, pickedFor(2))
    const fig = preview(html)!
    expect(parts(fig)).toEqual(['before', 'inserted', 'after'])
    const t = text(fig)
    expect(t).toContain('내가 고른 위치(3번째)에 넣어 읽기')
    expect(t.indexOf('Bravo stays.')).toBeLessThan(t.indexOf('Inserted goes here.'))
    expect(t.indexOf('Inserted goes here.')).toBeLessThan(t.indexOf('Charlie stays.'))
    expect(t).not.toContain('Alpha stays.')
    expect(fig).toContain('break-keep')
  })

  it('첫 자리 · 마지막 자리는 없는 문장을 지어내지 않고 그 사실을 말한다', () => {
    const first = preview(renderItem(MID, pickedFor(0)).html)!
    expect(parts(first)).toEqual(['start', 'inserted', 'after'])
    expect(text(first)).toContain('글의 첫 자리 — 앞 문장 없음')
    expect(text(first)).toContain('Alpha stays.')
    const last = preview(renderItem(MID, pickedFor(3)).html)!
    expect(parts(last)).toEqual(['before', 'inserted', 'end'])
    expect(text(last)).toContain('Charlie stays.')
    expect(text(last)).toContain('글의 마지막 자리 — 뒤 문장 없음')
  })

  it('문장 하나 · 빈 글 · 깨진 payload 도 터지지 않고 지어내지 않는다', () => {
    const single = P(['Only one.'])
    expect(parts(preview(renderItem(single, pickedFor(0)).html)!)).toEqual(['start', 'inserted', 'after'])
    expect(parts(preview(renderItem(single, pickedFor(1)).html)!)).toEqual(['before', 'inserted', 'end'])

    const empty = renderItem(P([]), pickedFor(0)).html
    expect(empty.match(/번째 위치에 삽입/g)).toHaveLength(1)
    expect(parts(preview(empty)!)).toEqual(['start', 'inserted', 'end'])

    const broken = renderItem(P(undefined, 42), pickedFor(0)).html
    expect(text(preview(broken)!)).toContain('(삽입 문장 없음)')
    expect(broken.match(/번째 위치에 삽입/g)).toHaveLength(1)

    const holes = renderItem(P(['A stays.', null, 'C stays.']), pickedFor(2)).html
    expect(parts(preview(holes)!)).toEqual(['start', 'inserted', 'after'])
    expect(text(preview(holes)!)).toContain('앞 문장 없음')
    expect(text(preview(holes)!)).not.toContain('글의 첫 자리')
  })

  it('정답 여부 · 등록 정답 위치 · 점수를 말하지 않는다', () => {
    const fig = text(preview(renderItem(MID, pickedFor(1)).html)!)
    for (const w of ['정답', '오답', '맞', '틀', '점수', '✓']) expect(fig).not.toContain(w)
  })

  it('자리를 바꾸면 그 자리로 바뀐다(한 번에 하나)', () => {
    const a = renderItem(MID, pickedFor(1)).html
    const b = renderItem(MID, pickedFor(2)).html
    expect(a.match(/data-testid="dcp-insert-preview"/g)).toHaveLength(1)
    expect(text(preview(a)!)).toContain('Alpha stays.')
    expect(text(preview(b)!)).not.toContain('Alpha stays.')
    expect(b.match(/aria-pressed="true"/g)).toHaveLength(1)
  })

  it('묶음이 다르면(다른 문항 · 같은 id 새 판본 · 글 변경) 첫 렌더부터 선택이 없다', () => {
    const item = { id: 'x' }
    expect(preview(renderItem(MID, pickedFor(1), item).html)).not.toBeNull()
    for (const over of [{ identity: { id: 'x' } }, { payload: P(['Alpha stays.', 'Bravo stays.', 'Charlie stays.']) }, { insert: 'Old inserted.' }, { remaining: '["Old."]' }]) {
      const html = renderItem(MID, pickedFor(1, over), item).html
      expect(preview(html)).toBeNull()
      expect(html).not.toContain('aria-pressed="true"')
    }
  })

  it('직접 호출(itemIdentity 없음)은 payload 로 묶는다', () => {
    expect(preview(renderItem(MID, pickedFor(1)).html)).not.toBeNull()
    expect(preview(renderItem(MID, pickedFor(1, { identity: {} })).html)).toBeNull()
  })

  it('제출 중에는 슬롯 · 제출이 모두 잠기고 고른 위치는 남는다', () => {
    const { html } = renderItem(MID, pickedFor(1), undefined, true)
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(5)
    expect(preview(html)).not.toBeNull()
  })

  it('렌더만으로 제출하지 않는다(자동 제출 없음)', () => {
    const { onSubmit } = renderItem(MID, pickedFor(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('보조 함수: 앞뒤 문장', () => {
    expect(proposedContext(['a', 'b'], 0)).toEqual({ before: null, after: 'a' })
    expect(proposedContext(['a', 'b'], 1)).toEqual({ before: 'a', after: 'b' })
    expect(proposedContext(['a', 'b'], 2)).toEqual({ before: 'b', after: null })
    expect(renderToString(<InsertProposedContext remaining={[]} insert="" position={0} />)).toContain('(삽입 문장 없음)')
  })
})

describe('DcpPlayer — 실제 부모가 문항 객체를 itemIdentity 로 넘긴다', () => {
  const ITEM: DcpItem = { id: 'insert-1', type: 'insert', paragraphIdx: 0, payload: MID }

  it('같은 문항 객체에 묶인 선택은 보이고, 채점 · 원인 기록은 부르지 않는다', () => {
    h.seed = (p) => (p.itemIdentity === ITEM ? pickedFor(1)(p) : null)
    h.props = { payload: ITEM.payload, itemIdentity: ITEM }
    const html = renderToString(<DcpPlayer items={[ITEM]} />)
    expect(preview(html)).not.toBeNull()
    expect(h.actions.gradeDcpItem).not.toHaveBeenCalled()
    expect(h.actions.recordDcpErrorCause).not.toHaveBeenCalled()
  })

  it('같은 id · 같은 payload 라도 다른 문항 객체면 선택이 없다', () => {
    const sameId: DcpItem = { ...ITEM }
    h.seed = pickedFor(1, { identity: ITEM })
    h.props = { payload: sameId.payload, itemIdentity: sameId }
    const html = renderToString(<DcpPlayer items={[sameId]} />)
    expect(preview(html)).toBeNull()
    expect(html).toContain('번째 위치에 삽입')
  })
})
