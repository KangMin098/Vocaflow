// apps/web/src/components/kids/__tests__/kids-guardian-room.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ROOM_ITEMS, type KidsRewardsState } from '@/app/kids/_data/rewards'
import { KidsGuardian } from '../KidsGuardian'
import { KidsRoom, type KidsRoomProps } from '../KidsRoom'

vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))

function state(overrides: Partial<KidsRewardsState> = {}): KidsRewardsState {
  return {
    available: true, earnedStars: 8, spentStars: 0, balance: 8, purchasedItemIds: [], equipped: {}, items: ROOM_ITEMS,
    timeBudget: { limitMinutes: 30, usedSeconds: 65, remainingSeconds: 1735, limitReached: false, mayStartCourse: true, mayContinueCourse: true, mayStartFreeActivity: true },
    report: {
      today: { from: '2026-12-07', to: '2026-12-07', activeSeconds: 65, completedCourses: 1, finishedBooks: 2, unitPasses: 0, exposedWords: ['sun', 'moon', 'cup'], independentCorrectWords: ['sun'] },
      lastWeek: { from: '2026-11-30', to: '2026-12-06', activeSeconds: 902, completedCourses: 4, finishedBooks: 3, unitPasses: 1, exposedWords: ['red', 'blue'], independentCorrectWords: ['blue'] },
      currentWords: ['sun', 'moon'], nextWords: ['rain', 'star'], exposureOnly: true,
    }, ...overrides,
  }
}
let host: HTMLDivElement
let root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => {
  vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false })
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
function button(label: string) {
  const result = [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => (item.getAttribute('aria-label') ?? item.textContent) === label)
  if (!result) throw new Error(`Missing button: ${label}`)
  return result
}
async function click(label: string) { await act(async () => button(label).click()) }
async function chooseLimit(minutes: number) { await act(async () => host.querySelector<HTMLInputElement>(`input[value="${minutes}"]`)!.click()) }
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }
const audio = { intro: '/kids/media/test/intro.wav', buy: '/kids/media/test/buy.wav', equipped: '/kids/media/test/equipped.wav', error: '/kids/media/test/error.wav', shortStars: '/kids/media/test/short.wav' }
function roomProps(overrides: Partial<KidsRoomProps> = {}): KidsRoomProps { return { profileId: 'child-a', state: state(), onPurchase: vi.fn(), onEquip: vi.fn(), onClose: vi.fn(), play: vi.fn(), audio, ...overrides } }
function balance() { return host.querySelector('[data-testid="kids-room-balance"]')?.getAttribute('aria-label') }

describe('Kids guardian receipt report', () => {
  it('preserves an unsaved time choice when an opening report refresh arrives late', async () => {
    const save = vi.fn().mockResolvedValue(state())
    const initial = state({ timeBudget: { ...state().timeBudget, limitMinutes: 45 } })
    await render(<KidsGuardian profileId="a" profileName="나무" state={initial} onSetLimit={save} />)
    await chooseLimit(30)
    await render(<KidsGuardian profileId="a" profileName="나무" state={{ ...initial }} onSetLimit={save} />)
    expect(host.querySelector<HTMLInputElement>('input[value="30"]')?.checked).toBe(true)
    expect(button('사용 시간 저장').disabled).toBe(false)
    await click('사용 시간 저장')
    expect(save).toHaveBeenCalledWith(30)
  })
  it('separates independent first answers from exposure and displays recorded seconds without guessing duration', async () => {
    await render(<KidsGuardian profileId="a" profileName="나무" state={state()} onSetLimit={vi.fn()} />)
    expect(host.querySelector('.kids-guardian-evidence .kids-guardian-words')?.textContent).toBe('sun')
    expect(host.querySelector('.kids-guardian-exposure .kids-guardian-words')?.textContent).toBe('sunmooncup')
    expect(host.querySelector('.kids-guardian-records')?.textContent).toContain('1분 5초')
    expect(host.textContent).toContain('이전 이용 시간은 채우지 않아요')
    expect(host.textContent).toContain('이용 시간 추정치')
    expect(host.textContent).toContain('숙달 판정으로 합산하지 않아요')
    expect(host.textContent).toContain('녹음은 서버에 저장하지 않아요')
    expect(host.querySelectorAll('audio')).toHaveLength(0)
    expect(host.querySelector('.kids-guardian-upcoming')?.textContent).toContain('rainstar')
  })

  it('uses the supplied last Monday–Sunday report dates and values', async () => {
    const interaction = vi.fn()
    await render(<KidsGuardian profileId="a" profileName="나무" state={state()} onSetLimit={vi.fn()} onInteraction={interaction} />)
    await click('지난주 월–일')
    expect(host.querySelector('.kids-guardian-dates')?.textContent).toContain('2026.11.30 – 2026.12.06')
    expect(host.querySelector('.kids-guardian-records')?.textContent).toContain('15분 2초')
    expect(host.querySelector('.kids-guardian-evidence .kids-guardian-words')?.textContent).toBe('blue')
    expect(button('지난주 월–일').getAttribute('aria-pressed')).toBe('true')
    expect(interaction).toHaveBeenCalledWith('guardian_report')
  })

  it('does not render an unavailable report as zero and allows authoritative reload', async () => {
    const reload = vi.fn().mockResolvedValue(state())
    await render(<KidsGuardian profileId="a" profileName="나무" state={state({ available: false })} onSetLimit={vi.fn()} onReload={reload} />)
    expect(host.querySelector('.kids-guardian-records')).toBeNull()
    expect(host.querySelector('input')).toBeNull()
    expect(host.textContent).not.toContain('0초')
    await click('기록 다시 불러오기')
    expect(reload).toHaveBeenCalledOnce()
    expect(host.querySelector('.kids-guardian-records')).not.toBeNull()
  })

  it('saves only an explicit selected limit, blocks duplicate sends, and confirms the server receipt', async () => {
    const pending = deferred<KidsRewardsState>()
    const save = vi.fn(() => pending.promise), changed = vi.fn(), interaction = vi.fn()
    await render(<KidsGuardian profileId="a" profileName="나무" state={state()} onSetLimit={save} onChange={changed} onInteraction={interaction} />)
    expect(button('사용 시간 저장').disabled).toBe(true)
    await chooseLimit(15)
    expect(save).not.toHaveBeenCalled()
    act(() => {
      button('사용 시간 저장').click()
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(save).toHaveBeenCalledOnce(); expect(save).toHaveBeenCalledWith(15)
    expect(host.querySelector('fieldset')?.disabled).toBe(true)
    expect(changed).not.toHaveBeenCalled()
    const received = state({ timeBudget: { ...state().timeBudget, limitMinutes: 15 } })
    await act(async () => pending.resolve(received))
    expect(changed).toHaveBeenCalledWith(received)
    expect(host.textContent).toContain('하루 15분으로 저장했어요')
    expect(interaction).toHaveBeenCalledWith('guardian_limit')
  })

  it('keeps the selected limit for retry and never claims success on a failed save', async () => {
    const received = state({ timeBudget: { ...state().timeBudget, limitMinutes: 45 } })
    const save = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(received)
    await render(<KidsGuardian profileId="a" profileName="나무" state={state()} onSetLimit={save} />)
    await chooseLimit(45); await click('사용 시간 저장')
    expect(host.querySelector('[role="alert"]')).not.toBeNull()
    expect(host.querySelector<HTMLInputElement>('input[value="45"]')?.checked).toBe(true)
    expect(host.textContent).not.toContain('45분으로 저장했어요')
    await click('사용 시간 저장')
    expect(save.mock.calls).toEqual([[45], [45]])
    expect(host.textContent).toContain('45분으로 저장했어요')
  })

  it('discards a previous child’s late settings receipt after profile switching', async () => {
    const pending = deferred<KidsRewardsState>(), changed = vi.fn()
    await render(<KidsGuardian profileId="a" profileName="나무" state={state()} onSetLimit={() => pending.promise} onChange={changed} />)
    await chooseLimit(15); await click('사용 시간 저장')
    await render(<KidsGuardian profileId="b" profileName="바다" state={state()} onSetLimit={vi.fn()} onChange={changed} />)
    await act(async () => pending.resolve(state({ timeBudget: { ...state().timeBudget, limitMinutes: 15 } })))
    expect(changed).not.toHaveBeenCalled()
    expect(host.textContent).toContain('바다의 소리 발자국')
    expect(host.querySelector<HTMLInputElement>('input[value="30"]')?.checked).toBe(true)
  })
})

describe('Kids room receipt-backed decorating', () => {
  it('finishes an in-flight purchase before greeting goodbye at the time limit', async () => {
    const pending = deferred<KidsRewardsState>(), changed = vi.fn()
    const props = roomProps({ onPurchase: () => pending.promise, onChange: changed })
    await render(<KidsRoom {...props} />)
    await click('조개 의자, 별 3개'); await click('별 3개로 조개 의자 구입')
    await render(<KidsRoom {...props} timeReached />)
    expect(props.onClose).not.toHaveBeenCalled()
    const received = state({ balance: 5, spentStars: 3, purchasedItemIds: ['shell-seat'] })
    await act(async () => pending.resolve(received))
    expect(changed).toHaveBeenCalledWith(received)
    expect(props.onClose).toHaveBeenCalledOnce()
    // 시간이 다 돼 저절로 닫힐 때는 한국어 인사를 저절로 틀지 않는다(§3.7 — 영어 한마디 녹음이 생기면 그것을 튼다).
    expect(props.play).not.toHaveBeenCalledWith('/kids/media/curriculum/time-goodbye.wav')
  })
  it('opens a native dialog with actual balance and only actual owned, equipped furniture', async () => {
    const interaction = vi.fn()
    const props = roomProps({ state: state({ balance: 5, spentStars: 3, purchasedItemIds: ['shell-seat'], equipped: { seat: 'shell-seat' } }), onInteraction: interaction })
    await render(<KidsRoom {...props} />)
    expect(host.querySelector('dialog')?.open).toBe(true)
    expect(balance()).toBe('쓸 수 있는 별 5개')
    expect(host.querySelectorAll('.kids-room-installed')).toHaveLength(1)
    expect(host.querySelector('.kids-room-installed')?.getAttribute('aria-label')).toBe('조개 의자 놓여 있음')
    expect(interaction).toHaveBeenCalledWith('room_open')
    expect(props.onPurchase).not.toHaveBeenCalled()
    await click('방 꾸미기 안내 듣기'); expect(props.play).toHaveBeenCalledWith(audio.intro)
    await click('방 닫기'); expect(props.onClose).toHaveBeenCalledOnce()
  })

  it('shows no fake balance or shop while loading or unavailable and supports reload', async () => {
    const props = roomProps({ state: null, onReload: vi.fn().mockResolvedValue(state({ balance: 0, earnedStars: 0 })) })
    await render(<KidsRoom {...props} />)
    expect(balance()).toBeUndefined(); expect(host.querySelector('.kids-room-catalog')).toBeNull()
    await render(<KidsRoom {...props} state={state({ available: false })} />)
    expect(balance()).toBeUndefined(); expect(host.querySelector('.kids-room-catalog')).toBeNull()
    await click('별과 방 다시 불러오기')
    expect(balance()).toBe('쓸 수 있는 별 0개')
    expect(host.querySelectorAll('.kids-room-installed')).toHaveLength(0)
  })

  it('uses selection then purchase, with no optimistic deduction and one request while busy', async () => {
    const pending = deferred<KidsRewardsState>()
    const purchase = vi.fn(() => pending.promise), changed = vi.fn(), interaction = vi.fn()
    const props = roomProps({ onPurchase: purchase, onChange: changed, onInteraction: interaction })
    await render(<KidsRoom {...props} />)
    await click('조개 의자, 별 3개')
    expect(purchase).not.toHaveBeenCalled(); expect(balance()).toBe('쓸 수 있는 별 8개')
    act(() => {
      button('별 3개로 조개 의자 구입').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      button('별 3개로 조개 의자 구입').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(purchase).toHaveBeenCalledOnce(); expect(purchase).toHaveBeenCalledWith('shell-seat')
    expect(balance()).toBe('쓸 수 있는 별 8개'); expect(button('나뭇잎 등, 별 5개').disabled).toBe(true)
    expect(changed).not.toHaveBeenCalled()
    const received = state({ balance: 5, spentStars: 3, purchasedItemIds: ['shell-seat'] })
    await act(async () => pending.resolve(received))
    expect(balance()).toBe('쓸 수 있는 별 5개'); expect(button('조개 의자 놓기')).toBeDefined()
    expect(host.querySelectorAll('.kids-room-installed')).toHaveLength(0)
    expect(changed).toHaveBeenCalledWith(received); expect(interaction).toHaveBeenCalledWith('room_buy')
    // 한국어 room-buy 녹음을 자동으로 틀지 않는다 — 영어 한마디 well-done 녹음이 없으면 조용히(설치 그림은 그대로)
    expect(props.play).not.toHaveBeenCalledWith(audio.buy)
  })

  it('prevents spending when actual stars are insufficient and offers spoken guidance', async () => {
    const props = roomProps({ state: state({ balance: 2, earnedStars: 2 }) })
    await render(<KidsRoom {...props} />)
    await click('나뭇잎 등, 별 5개')
    expect(props.play).toHaveBeenCalledWith(audio.shortStars)
    expect(button('별 5개로 나뭇잎 등 구입').disabled).toBe(true)
    await click('별 5개로 나뭇잎 등 구입')
    expect(props.onPurchase).not.toHaveBeenCalled(); expect(balance()).toBe('쓸 수 있는 별 2개')
  })

  it('equips and removes owned furniture only after each server receipt without repurchasing', async () => {
    const owned = state({ balance: 5, spentStars: 3, purchasedItemIds: ['shell-seat'] })
    const equip = vi.fn().mockResolvedValueOnce({ ...owned, equipped: { seat: 'shell-seat' } }).mockResolvedValueOnce(owned)
    const props = roomProps({ state: owned, onEquip: equip })
    await render(<KidsRoom {...props} />)
    await click('조개 의자, 갖고 있음'); await click('조개 의자 놓기')
    expect(equip).toHaveBeenLastCalledWith('shell-seat', 'seat')
    expect(host.querySelectorAll('.kids-room-installed')).toHaveLength(1)
    await click('조개 의자 치우기')
    expect(equip).toHaveBeenLastCalledWith(null, 'seat')
    expect(host.querySelectorAll('.kids-room-installed')).toHaveLength(0)
    expect(props.onPurchase).not.toHaveBeenCalled(); expect(balance()).toBe('쓸 수 있는 별 5개')
  })

  it('keeps the last observed balance and same purchase retry after network uncertainty', async () => {
    const received = state({ balance: 3, spentStars: 5, purchasedItemIds: ['leaf-lamp'] })
    const purchase = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(received)
    const props = roomProps({ onPurchase: purchase })
    await render(<KidsRoom {...props} />)
    await click('나뭇잎 등, 별 5개'); await click('별 5개로 나뭇잎 등 구입')
    expect(balance()).toBe('쓸 수 있는 별 8개')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('저장 결과를 확인하지 못했어요')
    // 한국어 room-error 녹음을 자동으로 틀지 않는다 — try-again 녹음이 없으면 조용히, 알림 그림은 그대로
    expect(props.play).not.toHaveBeenCalledWith(audio.error)
    await click('별 5개로 나뭇잎 등 구입')
    expect(purchase.mock.calls).toEqual([['leaf-lamp'], ['leaf-lamp']])
    expect(balance()).toBe('쓸 수 있는 별 3개')
  })

  it('never applies another child’s late purchase receipt to the newly selected profile', async () => {
    const pending = deferred<KidsRewardsState>(), changed = vi.fn()
    const props = roomProps({ onPurchase: () => pending.promise, onChange: changed })
    await render(<KidsRoom {...props} />)
    await click('조개 의자, 별 3개'); await click('별 3개로 조개 의자 구입')
    await render(<KidsRoom {...props} profileId="child-b" state={state({ balance: 0, earnedStars: 0 })} />)
    await act(async () => pending.resolve(state({ balance: 5, spentStars: 3, purchasedItemIds: ['shell-seat'] })))
    expect(balance()).toBe('쓸 수 있는 별 0개')
    expect(changed).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-room-item[aria-pressed="true"]')).toBeNull()
  })
})
