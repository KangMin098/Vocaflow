// apps/web/src/components/csat/goal/__tests__/goal-s53-sheet-retry.test.tsx
//
// S53 — 응답지 입력 흐름: 저장 실패 뒤 다시 저장.
//   ① 연결이 끊기면 브라우저의 영어 메시지(「Failed to fetch」) 대신 우리말
//   ② 실패는 그 저장 단추 옆에서 말한다(45문항 아래 단추를 누른 학습자에게 화면 맨 위의 말은 보이지 않았다) · 넣은 것은 그대로임을 함께
//   ③ 다시 저장: 응답지를 이미 보냈으면(결과 모름) 같은 요청 키로 다시 보낸다 — 「이미 넣은 기록이에요」 를 잘못 묻지 않는다 · 딸린 정보만 실패했으면 그것만 다시
//   ④ 점수만 넣기도 같은 내용이면 같은 요청 키(두 번 들어가지 않는다)
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { keyFor, KEPT_SAYS, OFFLINE_SAYS, sendSheet, type SentSheet, type SheetSend } from '@/lib/csat/map/v5/sheet-input'

import { GoalReachScreen, post, ScoreForm, SheetForm } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const S: SheetSend = { examId: 'k2026-06', takenAt: '2026-06-04', choices: { 1: 3, 2: null }, flags: {}, meta: { scope: 'full', marksAsked: false } }
type Call = { action: string; key?: string }
/** 가짜 서버 — fail 에 적은 걸음은 한 번 실패한다(연결 끊김) */
function server(fail: string[] = [], existing: unknown[] = []) {
  const calls: Call[] = []
  const left = [...fail]
  const fn = async (b: Record<string, unknown>, url?: string) => {
    const action = url === '/api/csat/diagnosis/sessions' ? 'session' : String(b.action)
    calls.push({ action, ...(typeof b.clientKey === 'string' ? { key: b.clientKey } : {}) })
    const i = left.indexOf(action)
    if (i >= 0) { left.splice(i, 1); throw new Error(OFFLINE_SAYS) }
    if (action === 'sheet_precheck') return { existing }
    if (action === 'session') return { sessionId: 'sess-1', ready: true }
    return { ok: true }
  }
  return { fn, calls }
}
let n = 0
const newKey = () => `key-${++n}`

describe('③ sendSheet — 실패 뒤 다시 저장', () => {
  it('처음: 같은 기록 확인 → 응답지 → 딸린 정보', async () => {
    const s = server(), sent = { current: null as SentSheet | null }
    expect((await sendSheet(s.fn, sent, S, newKey)).kind).toBe('saved')
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck', 'session', 'record_meta'])
  })
  it('응답지를 보내다 연결이 끊김 → 다시 누르면 같은 기록 확인을 건너뛰고 같은 요청 키로 다시 보낸다', async () => {
    const s = server(['session']), sent = { current: null as SentSheet | null }
    await expect(sendSheet(s.fn, sent, S, newKey)).rejects.toThrow(OFFLINE_SAYS)
    const out = await sendSheet(s.fn, sent, S, newKey)
    expect(out.kind).toBe('saved')
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck', 'session', 'session', 'record_meta'])
    const keys = s.calls.filter((c) => c.action === 'session').map((c) => c.key)
    expect(keys[0]).toBe(keys[1])
  })
  it('응답지는 저장됐고 딸린 정보만 실패 → 다시 누르면 딸린 정보만', async () => {
    const s = server(['record_meta']), sent = { current: null as SentSheet | null }
    await expect(sendSheet(s.fn, sent, S, newKey)).rejects.toThrow()
    await sendSheet(s.fn, sent, S, newKey)
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck', 'session', 'record_meta', 'record_meta'])
  })
  it('같은 기록 확인이 끊김 → 다시 누르면 확인부터(아직 아무것도 보내지 않았다)', async () => {
    const s = server(['sheet_precheck']), sent = { current: null as SentSheet | null }
    await expect(sendSheet(s.fn, sent, S, newKey)).rejects.toThrow()
    await sendSheet(s.fn, sent, S, newKey)
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck', 'sheet_precheck', 'session', 'record_meta'])
  })
  it('이미 넣은 기록이 있으면 same — 응답지를 보내지 않는다', async () => {
    const s = server([], [{ sessionId: 'old', enteredAt: '2026-06-05T00:00:00Z', differing: 0, metaSaved: true }])
    const sent = { current: null as SentSheet | null }
    expect((await sendSheet(s.fn, sent, S, newKey)).kind).toBe('same')
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck'])
  })
  it('실패 뒤 답을 고치면 처음부터 · 새 요청 키', async () => {
    const s = server(['session']), sent = { current: null as SentSheet | null }
    await expect(sendSheet(s.fn, sent, S, newKey)).rejects.toThrow()
    await sendSheet(s.fn, sent, { ...S, choices: { 1: 4, 2: null } }, newKey)
    expect(s.calls.map((c) => c.action)).toEqual(['sheet_precheck', 'session', 'sheet_precheck', 'session', 'record_meta'])
    const keys = s.calls.filter((c) => c.action === 'session').map((c) => c.key)
    expect(keys[0]).not.toBe(keys[1])
  })
})

describe('④ keyFor — 같은 내용이면 같은 요청 키', () => {
  it('같으면 그대로 · 바뀌면 새로', () => {
    const sent = { current: null as { sig: string; key: string } | null }
    const a = keyFor(sent, 'x', newKey)
    expect(keyFor(sent, 'x', newKey)).toBe(a)
    expect(keyFor(sent, 'y', newKey)).not.toBe(a)
  })
})

describe('① 연결 끊김은 우리말로', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  it('fetch 가 던지면 OFFLINE_SAYS · 오류 응답은 서버의 말 그대로', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    await expect(post({ action: 'x' })).rejects.toThrow(OFFLINE_SAYS)
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: '본 날짜를 넣어 주세요' }), { status: 400 }))
    await expect(post({ action: 'x' })).rejects.toThrow('본 날짜를 넣어 주세요')
    vi.stubGlobal('fetch', async () => new Response('<html>502</html>', { status: 502 }))
    await expect(post({ action: 'x' })).rejects.toThrow('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요')
  })
})

describe('② 실패는 저장 단추 옆에서', () => {
  const noop = async () => {}
  it('응답지: 실패 말이 「응답지 저장」 단추 바로 앞 · 넣은 것은 그대로라고 함께', () => {
    const html = renderToStaticMarkup(<SheetForm basis="kice3" exams={[]} busy={false} run={noop} reload={() => {}} error={OFFLINE_SAYS} />)
    const err = html.indexOf('data-testid="sheet-error"'), save = html.indexOf('data-testid="sheet-save"')
    expect(err).toBeGreaterThan(0)
    expect(save).toBeGreaterThan(err)
    expect(html.slice(err, save)).toContain(OFFLINE_SAYS)
    expect(html.slice(err, save)).toContain(KEPT_SAYS)
    expect(html).toMatch(/role="alert"[^>]*data-testid="sheet-error"/)
  })
  it('길 강의 L2 — 새 화면(장면 연결)에서만 「찍음」 표시 옆 글자 단추 · 옛 화면은 그대로', () => {
    const scene = { before: null, afterOf: () => ({ after: null, sheets: [] }), onState: () => {} }
    const on = renderToStaticMarkup(<SheetForm basis="kice3" exams={[]} busy={false} run={noop} reload={() => {}} scene={scene} />)
    expect(on).toContain('data-lecture-target="sheet:guess"')
    expect(on).toContain('data-testid="lecture-l2"')
    expect(on).toContain('찍은 건 왜 안 세요?')
    expect(renderToStaticMarkup(<SheetForm basis="kice3" exams={[]} busy={false} run={noop} reload={() => {}} />)).not.toContain('lecture-l2')
  })
  it('실패가 없으면 그런 말 없음', () => {
    expect(renderToStaticMarkup(<SheetForm basis="kice3" exams={[]} busy={false} run={noop} reload={() => {}} />)).not.toContain('sheet-error')
    expect(renderToStaticMarkup(<ScoreForm busy={false} run={noop} reload={() => {}} />)).not.toContain('score-error')
  })
  it('점수만 넣기: 「점수 저장」 아래에 실패 말', () => {
    const html = renderToStaticMarkup(<ScoreForm busy={false} run={noop} reload={() => {}} error={OFFLINE_SAYS} />)
    expect(html.indexOf('data-testid="score-error"')).toBeGreaterThan(html.indexOf('data-testid="score-save"'))
    expect(html).toContain(KEPT_SAYS)
  })
  it('처음 화면은 위쪽 오류 상자도 없다(오류 상태가 객체로 바뀐 뒤에도)', () => {
    const html = renderScreen(GoalReachScreen as never)
    expect(html).not.toContain('goal-error')
    expect(html).not.toContain('sheet-error')
  })
})
