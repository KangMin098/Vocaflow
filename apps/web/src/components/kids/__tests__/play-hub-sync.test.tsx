// apps/web/src/components/kids/__tests__/play-hub-sync.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HUB_IDLE_BEFORE_APPLY_MS, HUB_PULL_RETRY, HUB_PUSH_EVERY_MS, measureHubState, PlayHubSync } from '../PlayHubSync'
import { HUB_STATE_MAX_CHARS, HUB_SYNC_META, markState, mergeHubState, readMarks } from '@/lib/play-content/hub-sync'
import { EMPTY_GARDEN, plant } from '@/lib/play-content/garden'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const childId = '10000000-0000-4000-8000-000000000001'
const homeKey = `everyen-play-home:${childId}`
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
let clockMs = 0
let visibility: DocumentVisibilityState = 'visible'
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })

type Reply = { status: number; body?: unknown } | Error
type Call = { method: string; body?: { expectedRevision: number; state: Record<string, string> }; keepalive?: boolean }
let calls: Call[] = []
/** 순서대로 쓰는 응답. 다 쓰면 마지막 응답을 되풀이한다. */
function serve(get: Reply[], put: Reply[] = [{ status: 200, body: { revision: 1 } }]) {
  const queues: Record<string, Reply[]> = { GET: [...get], PUT: [...put] }
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const method = init?.method ?? 'GET'
    calls.push({ method, body: init?.body ? JSON.parse(String(init.body)) : undefined, keepalive: init?.keepalive })
    const queue = queues[method]
    const reply = queue.length > 1 ? queue.shift()! : queue[0]
    if (reply instanceof Error) throw reply
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status, headers: { 'Content-Type': 'application/json' } })
  })
}
const gets = () => calls.filter(call => call.method === 'GET').length
const puts = () => calls.filter(call => call.method === 'PUT')
const status = () => host.querySelector<HTMLElement>('[role="status"]')
async function mount(onApplied = vi.fn()) {
  root = createRoot(host)
  await act(async () => { root?.render(<PlayHubSync childId={childId} onApplied={onApplied} now={() => clockMs} />) })
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  return onApplied
}
async function wait(ms: number) { clockMs += ms; await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); calls = []; clockMs = 1_000_000; visibility = 'visible' })
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = ''; document.querySelectorAll('[data-test-modal]').forEach(node => node.remove()); vi.useRealTimers(); vi.restoreAllMocks() })

describe('measureHubState', () => {
  it('counts key and value characters like the server and lists the largest keys first', () => {
    const size = measureHubState({ 'everyen-play-a:*': 'xx', 'everyen-play-b:*': 'xxxxxx' })
    expect(size.total).toBe(16 + 2 + 16 + 6)
    expect(size.keys.map(item => item.key)).toEqual(['everyen-play-b:*', 'everyen-play-a:*'])
  })
})

describe('first pull retries', () => {
  it('backs off after offline and 503 failures, then syncs', async () => {
    serve([new TypeError('offline'), { status: 503 }, { status: 200, body: { revision: 2, state: { 'everyen-play-home:*': '"sofa"' } } }])
    const onApplied = await mount()
    expect(gets()).toBe(1)
    expect(status()?.dataset.syncStatus).toBe('retrying')
    await wait(HUB_PULL_RETRY.baseMs - 1)
    expect(gets()).toBe(1)
    await wait(1)
    expect(gets()).toBe(2)
    await wait(HUB_PULL_RETRY.baseMs * 2)
    expect(gets()).toBe(3)
    expect(localStorage.getItem(homeKey)).toBe('"sofa"')
    expect(onApplied).toHaveBeenCalledTimes(1)
    expect(status()?.dataset.syncStatus).toBe('synced')
  })
  it('stops after the bounded attempts with a guardian note, and retries when the device comes back online', async () => {
    serve([new TypeError('offline')])
    await mount()
    await wait(10 * 60_000)
    expect(gets()).toBe(1 + HUB_PULL_RETRY.attempts)
    expect(status()?.dataset.syncStatus).toBe('offline')
    expect(status()?.textContent).toContain('연결되면 다른 기기와 맞춰요')
    // 57차: 아이 화면에 보이는 한국어 0 — 안내 글은 읽어 주기(kids-sr)에만 있고 보이는 것은 그림뿐
    const shown = status()!.cloneNode(true) as HTMLElement
    shown.querySelectorAll('.kids-sr').forEach(el => el.remove())
    expect(shown.textContent).not.toMatch(/[가-힣]/)
    expect(status()!.querySelector('svg')).not.toBeNull()
    serve([{ status: 200, body: { revision: 0, state: {} } }])
    await act(async () => { window.dispatchEvent(new Event('online')) })
    await wait(0)
    expect(gets()).toBe(2 + HUB_PULL_RETRY.attempts)
    expect(status()?.dataset.syncStatus).toBe('synced')
  })
  it('does not retry signed-out or other children (401/403)', async () => {
    serve([{ status: 401 }])
    await mount()
    await wait(10 * 60_000)
    expect(gets()).toBe(1)
    expect(status()?.textContent).toBe('')
  })
})

describe('over-limit hub state', () => {
  it('keeps the device data, sends nothing, names the largest key, and resumes after the key shrinks', async () => {
    const big = JSON.stringify({ log: 'x'.repeat(HUB_STATE_MAX_CHARS) })
    localStorage.setItem(homeKey, big)
    localStorage.setItem(`everyen-play-paid:${childId}`, '{"hat":10}')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    serve([{ status: 200, body: { revision: 0, state: {} } }])
    await mount()
    expect(puts()).toHaveLength(0)
    expect(localStorage.getItem(homeKey)).toBe(big)
    expect(status()?.dataset.syncStatus).toBe('too-large')
    expect(status()?.textContent).toContain('이 기기에 저장됨')
    expect(status()?.dataset.largestKeys?.split(' ')[0]).toMatch(/^everyen-play-home:\*=\d+$/)
    expect(warn).toHaveBeenCalledTimes(1)
    await wait(HUB_PUSH_EVERY_MS * 3)
    expect(puts()).toHaveLength(0)
    expect(warn).toHaveBeenCalledTimes(1) // 바뀐 것이 없으면 다시 재지 않는다
    localStorage.setItem(homeKey, '{"log":"short"}') // 장르 쪽이 기록을 줄였다
    await wait(HUB_PUSH_EVERY_MS)
    expect(puts()).toHaveLength(1)
    expect(puts()[0].body?.state['everyen-play-home:*']).toBe('{"log":"short"}')
    expect(status()?.dataset.syncStatus).toBe('synced')
  })
  it('treats a server 413 the same way without retrying the same state every tick', async () => {
    localStorage.setItem(homeKey, '{"room":1}')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    serve([{ status: 200, body: { revision: 0, state: {} } }], [{ status: 413, body: { tooLarge: true } }])
    await mount()
    expect(puts()).toHaveLength(1)
    expect(status()?.dataset.syncStatus).toBe('too-large')
    await wait(HUB_PUSH_EVERY_MS * 3)
    expect(puts()).toHaveLength(1)
    expect(localStorage.getItem(homeKey)).toBe('{"room":1}')
  })
})

describe('applying another device\'s change during play', () => {
  const remote = { status: 200, body: { revision: 4, state: { 'everyen-play-home:*': '"remote"' } } }
  it('waits while a play window is open, then applies once it closes', async () => {
    localStorage.setItem(homeKey, '"local"')
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base: { 'everyen-play-home:*': '"local"' } }))
    const modal = document.createElement('div'); modal.setAttribute('aria-modal', 'true'); modal.dataset.testModal = ''
    document.body.append(modal)
    serve([remote])
    const onApplied = await mount()
    expect(localStorage.getItem(homeKey)).toBe('"local"')
    expect(onApplied).not.toHaveBeenCalled()
    expect(status()?.dataset.syncStatus).toBe('deferred')
    expect(status()?.textContent).toContain('놀이 끝나면 맞춰요')
    await wait(HUB_PUSH_EVERY_MS * 2)
    expect(calls).toHaveLength(1) // 미루는 동안 서버에 다시 묻지 않는다
    modal.remove()
    await wait(HUB_PUSH_EVERY_MS)
    expect(localStorage.getItem(homeKey)).toBe('"remote"')
    expect(onApplied).toHaveBeenCalledTimes(1)
    expect(status()?.dataset.syncStatus).toBe('synced')
    expect(JSON.parse(localStorage.getItem(HUB_SYNC_META(childId))!)).toMatchObject({ revision: 4 })
  })
  it('waits while a finger holds furniture and until the child has been idle, keeping local play changes', async () => {
    localStorage.setItem(homeKey, '"local"')
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base: { 'everyen-play-home:*': '"local"' } }))
    serve([{ status: 200, body: { revision: 3, state: { 'everyen-play-home:*': '"local"' } } }], [{ status: 409, body: { conflict: true, revision: 4, state: { 'everyen-play-home:*': '"local"', 'everyen-play-paid:*': '{"cake":20}' } } }, { status: 200, body: { revision: 5 } }])
    const onApplied = await mount()
    await act(async () => { window.dispatchEvent(new Event('pointerdown')) })
    localStorage.setItem(homeKey, '"moved-sofa"') // 들고 있는 가구
    await wait(HUB_PUSH_EVERY_MS)
    expect(puts()).toHaveLength(1) // 올리려다 다른 기기 변경(409)을 받았다
    expect(status()?.dataset.syncStatus).toBe('deferred')
    expect(localStorage.getItem(`everyen-play-paid:${childId}`)).toBeNull()
    await wait(HUB_IDLE_BEFORE_APPLY_MS * 2)
    expect(onApplied).not.toHaveBeenCalled() // 손가락을 떼지 않았다
    await act(async () => { window.dispatchEvent(new Event('pointerup')) })
    await wait(HUB_PUSH_EVERY_MS)
    expect(onApplied).not.toHaveBeenCalled() // 방금 놓았다 — 아직 유휴가 아니다
    await wait(HUB_IDLE_BEFORE_APPLY_MS)
    expect(onApplied).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(`everyen-play-paid:${childId}`)).toBe('{"cake":20}')
    expect(localStorage.getItem(homeKey)).toBe('"moved-sofa"')
    expect(puts().at(-1)?.body).toMatchObject({ expectedRevision: 4, state: { 'everyen-play-home:*': '"moved-sofa"', 'everyen-play-paid:*': '{"cake":20}' } })
  })
  it('applies a deferred change when the page is hidden', async () => {
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base: {} }))
    const modal = document.createElement('div'); modal.setAttribute('aria-modal', 'true'); modal.dataset.testModal = ''
    document.body.append(modal)
    serve([remote])
    const onApplied = await mount()
    expect(onApplied).not.toHaveBeenCalled()
    visibility = 'hidden'
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await wait(0)
    expect(onApplied).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(homeKey)).toBe('"remote"')
  })
})

describe('keepalive on leave', () => {
  const careKey = `everyen-play-garden:${childId}`
  it('does not add this pad\'s spent coins twice when the leave-time upload landed but its reply was lost', async () => {
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base: { 'everyen-play-garden:*': '{"paid":10}' } }))
    localStorage.setItem(careKey, '{"paid":16}')
    serve([{ status: 200, body: { revision: 3, state: { 'everyen-play-garden:*': '{"paid":10}' } } }], [new TypeError('page closed')])
    await mount()
    // 첫 받기가 이 기기 변경을 올리려다 실패 — 그 뒤 화면을 떠나며 keepalive 로 보낸다(응답은 잃음)
    visibility = 'hidden'
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    const sent = puts().filter(call => call.keepalive)
    expect(sent).toHaveLength(1)
    expect(JSON.parse(sent[0].body!.state['everyen-play-garden:*']).paid).toBe(16)
    act(() => root?.unmount()); root = null
    // 다시 열기: 서버는 keepalive 를 받아 revision 4 에 paid 16 을 갖고 있다. 이 기기는 그 뒤로 4 를 더 썼다.
    localStorage.setItem(careKey, '{"paid":20}')
    calls = []; visibility = 'visible'
    serve([{ status: 200, body: { revision: 4, state: { 'everyen-play-garden:*': '{"paid":16}' } } }], [{ status: 200, body: { revision: 5 } }])
    await mount()
    expect(JSON.parse(localStorage.getItem(careKey)!).paid).toBe(20)
    expect(JSON.parse(puts()[0].body!.state['everyen-play-garden:*']).paid).toBe(20)
  })
})

describe('Round 8 F3 — 응답을 잃은 올림 뒤 다른 기기가 올려도(revision 이 하나 넘게 뛰어도) 지출을 두 번 세지 않는다', () => {
  const gardenKey = `everyen-play-garden:${childId}`
  const snackKey = `everyen-play-snack-test:${childId}`
  const G = 'everyen-play-garden:*', S = 'everyen-play-snack-test:*'
  const empty = JSON.stringify(EMPTY_GARDEN)
  const base = { [G]: empty, [S]: '{"spent":0}' }
  const padA = { [G]: JSON.stringify(plant(EMPTY_GARDEN, 0, 'daisy', 3, 10_000)), [S]: '{"spent":6}' }
  const padB = { [G]: JSON.stringify(plant(EMPTY_GARDEN, 1, 'daisy', 3, 10_000)), [S]: '{"spent":4}' }
  let n = 0
  const token = () => `tok${String(n++).padStart(5, '0')}`
  async function mountWith(onApplied = vi.fn()) {
    root = createRoot(host)
    await act(async () => { root?.render(<PlayHubSync childId={childId} onApplied={onApplied} now={() => clockMs} token={token} />) })
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  }
  const spent = () => JSON.parse(localStorage.getItem(gardenKey)!).paid + JSON.parse(localStorage.getItem(snackKey)!).spent

  it('keepalive 가 착지하고 그 사이 B 가 올렸다(revision 3 → 5) — A 를 다시 열어도 지출 합은 12 + 10', async () => {
    n = 0
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base }))
    localStorage.setItem(gardenKey, padA[G]); localStorage.setItem(snackKey, padA[S])
    serve([{ status: 200, body: { revision: 3, state: base } }], [new TypeError('offline')])
    await mountWith()
    visibility = 'hidden'
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    const keepalive = puts().filter(call => call.keepalive)
    expect(keepalive).toHaveLength(1)
    const sentA = keepalive[0].body!.state
    expect(Object.keys(readMarks(sentA))).toHaveLength(1) // 이 올림의 표지
    act(() => root?.unmount()); root = null
    // 서버: revision 4 = A 의 keepalive, revision 5 = B 가 그 위에 합쳐 올린 것
    const server5 = markState(mergeHubState(sentA, padB, base), 'padbbbb2', 'other001')
    expect(JSON.parse(server5[G]).paid).toBe(12)
    calls = []; visibility = 'visible'
    serve([{ status: 200, body: { revision: 5, state: server5 } }], [{ status: 200, body: { revision: 6 } }])
    await mountWith()
    expect(JSON.parse(localStorage.getItem(gardenKey)!).paid).toBe(12) // 옛 기준이면 18
    expect(JSON.parse(localStorage.getItem(snackKey)!).spent).toBe(10) // 옛 기준이면 16
    expect(spent()).toBe(22)
    expect(puts()).toHaveLength(0) // 서버가 이미 맞다 — 다시 올릴 것이 없다
    expect(localStorage.getItem(`everyen-play-sync-mark:${childId}`)).toBeNull() // 표지는 이 기기 저장소에 쓰지 않는다
    expect(status()?.dataset.syncStatus).toBe('synced')
  })

  it('보통 PUT 의 응답만 잃은 경우도 같다 — 착지한 올림을 기준으로 이 기기의 뒤 변경만 더한다', async () => {
    n = 100
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base }))
    localStorage.setItem(gardenKey, padA[G]); localStorage.setItem(snackKey, padA[S])
    serve([{ status: 200, body: { revision: 3, state: base } }], [new TypeError('reply lost')])
    await mountWith()
    const sentA = puts()[0].body!.state
    act(() => root?.unmount()); root = null
    // 그 PUT 은 착지했고(revision 4) B 가 그 위에 올렸다(revision 5). A 는 그 뒤 간식 2 를 더 썼다.
    const server5 = markState(mergeHubState(sentA, padB, base), 'padbbbb2', 'other002')
    localStorage.setItem(snackKey, '{"spent":8}')
    calls = []
    serve([{ status: 200, body: { revision: 5, state: server5 } }], [{ status: 200, body: { revision: 6 } }])
    await mountWith()
    expect(JSON.parse(localStorage.getItem(gardenKey)!).paid).toBe(12)
    expect(JSON.parse(localStorage.getItem(snackKey)!).spent).toBe(12)
    expect(puts()).toHaveLength(1)
    expect(JSON.parse(puts()[0].body!.state[S]).spent).toBe(12)
    expect(readMarks(puts()[0].body!.state)).toMatchObject({ padbbbb2: 'other002' }) // 다른 기기 표지는 그대로 실어 보낸다
  })

  it('착지하지 않은(409) 올림은 기준으로 쓰지 않는다 — 이 기기 지출이 사라지지 않는다', async () => {
    n = 200
    localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify({ revision: 3, base }))
    localStorage.setItem(snackKey, padA[S])
    const serverB = markState(mergeHubState(base, { [S]: padB[S] }, base), 'padbbbb2', 'other003')
    serve([{ status: 200, body: { revision: 3, state: base } }], [{ status: 409, body: { revision: 4, state: serverB } }, { status: 200, body: { revision: 5 } }])
    await mountWith()
    expect(JSON.parse(localStorage.getItem(snackKey)!).spent).toBe(10)
    expect(JSON.parse(puts().at(-1)!.body!.state[S]).spent).toBe(10)
  })
})
