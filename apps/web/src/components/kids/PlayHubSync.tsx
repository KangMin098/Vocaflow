// apps/web/src/components/kids/PlayHubSync.tsx
'use client'
// 성장 허브 놀이 상태를 서버 한 줄(kids_play_hub_state)과 맞춘다 — 패드를 바꿔도 꾸민 방·쓴 금화·받은 선물이 이어진다.
// 화면은 지금처럼 localStorage 를 읽고 쓴다. 이 컴포넌트는 열 때 받아 합치고, 바뀐 것이 있으면 몇 초마다·화면을 떠날 때 올린다.
// 로그인하지 않았거나 남의 아이면 이 기기 저장만 쓴다(놀이를 막지 않는다). 그 밖의 문제는 조용히 멈추지 않는다:
// - 처음 받기가 잠깐 끊기면(오프라인·5xx) 간격을 늘려 몇 번 더 받고, 다시 연결되거나 화면으로 돌아오면 또 받는다.
// - 상태가 서버 상한(HUB_STATE_MAX_CHARS)을 넘으면 이 기기 데이터는 그대로 두고 맞추기만 멈춘 뒤 보호자 안내와 큰 키를 남긴다.
// - 다른 기기 변경을 받았는데 아이가 놀이 중이면(누르고 있음·방금 만짐·열린 놀이 창) 허브를 다시 그리지 않고 놀이가 끝난 뒤 맞춘다.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { HUB_STATE_MAX_CHARS, HUB_SYNC_META, mergeHubState, sameState, snapshot, storageKey, type HubState } from '@/lib/play-content/hub-sync'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ENDPOINT = '/everyen/play/hub-state'
export const HUB_PUSH_EVERY_MS = 4000
/** 처음 받기 재시도: 2초에서 두 배씩, 한 번에 1분까지, 다섯 번. 그 뒤는 다시 연결·화면 복귀 때만. */
export const HUB_PULL_RETRY = { baseMs: 2000, maxMs: 60_000, attempts: 5 } as const
/** 마지막으로 만진 뒤 이만큼 조용하면 미뤄 둔 다른 기기 변경을 적용한다. */
export const HUB_IDLE_BEFORE_APPLY_MS = 30_000
/** 떠날 때 keepalive 요청 본문 상한(브라우저 64 KiB 보다 여유 있게) — 넘으면 다음에 열 때 맞춘다. */
const KEEPALIVE_MAX_BYTES = 60_000
/** 열려 있으면 놀이 중으로 보는 창(성장 허브 시트·장난감 놀이·퀴즈 등 모달). */
const OPEN_PLAY = '[aria-modal="true"], dialog[open]'
const systemNow = () => performance.now()

type Remote = { revision: number; state: HubState }
/**
 * sent: 떠날 때 keepalive 로 보낸 상태(응답을 못 받았을 수 있다). 다음에 열 때 서버가 바로 그 다음 revision 으로
 * 이 상태를 갖고 있으면 그것이 이 기기 변경이 이미 올라간 것이므로 기준(base)으로 삼는다 — 쌓이는 수(paid·earned 등)를 두 번 더하지 않는다.
 */
type Meta = { revision: number; base: HubState; sent?: Remote }
export type HubSyncStatus = 'idle' | 'retrying' | 'offline' | 'synced' | 'deferred' | 'too-large'
export type HubSize = { total: number; keys: { key: string; chars: number }[] }

/** 서버 상한과 같은 셈(키 글자 + 값 글자)으로 상태 크기와 큰 키 순서를 잰다. */
export function measureHubState(state: HubState): HubSize {
  const keys = Object.entries(state).map(([key, value]) => ({ key, chars: key.length + value.length }))
    .sort((a, b) => b.chars - a.chars || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  return { total: keys.reduce((sum, item) => sum + item.chars, 0), keys }
}

function readMeta(childId: string): Meta | null {
  try {
    const raw = JSON.parse(localStorage.getItem(HUB_SYNC_META(childId)) ?? 'null')
    if (!(raw && Number.isInteger(raw.revision) && typeof raw.base === 'object' && raw.base)) return null
    const sent = raw.sent && Number.isInteger(raw.sent.revision) && typeof raw.sent.state === 'object' && raw.sent.state ? { revision: raw.sent.revision, state: raw.sent.state } : undefined
    return { revision: raw.revision, base: raw.base, ...(sent ? { sent } : {}) }
  } catch { return null }
}
function writeMeta(childId: string, meta: Meta) {
  try { localStorage.setItem(HUB_SYNC_META(childId), JSON.stringify(meta)) } catch { /* 다음에 다시 합친다 */ }
}
function localState(childId: string): HubState {
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) { const key = localStorage.key(index); if (key) keys.push(key) }
    return snapshot(keys, key => localStorage.getItem(key), childId)
  } catch { return {} }
}
/** 합친 상태가 이 기기 저장과 다른 키가 있는지(쓰지 않고 본다). */
function differsLocally(childId: string, state: HubState): boolean {
  return Object.entries(state).some(([key, value]) => {
    const target = storageKey(key, childId)
    try { return !!target && localStorage.getItem(target) !== value } catch { return false }
  })
}
/** 합친 상태를 이 기기에 쓴다. 지우는 일은 없다(서버에 없는 이 기기 키는 그대로). */
function applyState(childId: string, state: HubState) {
  for (const [key, value] of Object.entries(state)) {
    const target = storageKey(key, childId)
    if (!target) continue
    try { if (localStorage.getItem(target) !== value) localStorage.setItem(target, value) } catch { return }
  }
}

const NOTE: Partial<Record<HubSyncStatus, string>> = {
  'too-large': '이 기기에 저장됨 · 놀이 기록이 많아 다른 기기와 맞추기를 잠시 멈췄어요',
  deferred: '다른 기기 변경 있음 · 놀이 끝나면 맞춰요',
  offline: '이 기기에 저장됨 · 연결되면 다른 기기와 맞춰요',
}
const NOTE_STYLE: CSSProperties = {
  position: 'absolute', left: 12, bottom: 12, zIndex: 2, maxWidth: 'calc(100% - 24px)', margin: 0, padding: '6px 12px',
  borderRadius: 999, background: 'rgba(255, 255, 255, 0.94)', color: '#3d3a35', fontSize: 14, lineHeight: 1.4,
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)', pointerEvents: 'none',
}

export function PlayHubSync({ childId, onApplied, now = systemNow, idleMs = HUB_IDLE_BEFORE_APPLY_MS }: {
  childId?: string
  onApplied: () => void
  /** 단조 시계(ms). 테스트는 고정 시계를 넘긴다. */
  now?: () => number
  idleMs?: number
}) {
  const applied = useRef(onApplied)
  applied.current = onApplied
  const clock = useRef(now)
  clock.current = now
  const idle = useRef(idleMs)
  idle.current = idleMs
  const [status, setStatus] = useState<HubSyncStatus>('idle')
  const [largest, setLargest] = useState('')

  useEffect(() => {
    if (!childId || !UUID.test(childId)) return
    let disposed = false, off = false, ready = false, inFlight = false, attempts = 0
    let meta = readMeta(childId)
    /** 놀이 중이라 미뤄 둔 서버 상태 */
    let pending: Remote | null = null
    /** 크기 초과로 멈췄을 때의 이 기기 상태 — 그대로면 다시 재지 않는다 */
    let tooLargeAt: HubState | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let pointerHeld = false, lastInput: number | null = null
    const report = (next: HubSyncStatus) => { if (!disposed) setStatus(next) }

    const interacting = () => {
      if (document.visibilityState === 'hidden') return false
      if (pointerHeld) return true
      if (lastInput !== null && clock.current() - lastInput < idle.current) return true
      return document.querySelector(OPEN_PLAY) !== null
    }
    const touch = () => { lastInput = clock.current() }
    const press = () => { pointerHeld = true; touch() }
    const release = () => { pointerHeld = false; touch() }
    const blur = () => { pointerHeld = false }

    const put = (body: string, keepalive = false) => fetch(ENDPOINT, {
      method: 'PUT', credentials: 'same-origin', keepalive, headers: { 'Content-Type': 'application/json' }, body,
    })
    const bodyOf = (revision: number, state: HubState) => JSON.stringify({ childId, expectedRevision: revision, state })

    const pauseTooLarge = (state: HubState) => {
      tooLargeAt = localState(childId)
      const size = measureHubState(state), top = size.keys.slice(0, 5)
      if (!disposed) setLargest(top.map(item => `${item.key}=${item.chars}`).join(' '))
      // 어느 장르 키가 상한을 채웠는지 남긴다(자르기는 각 장르 담당). 이 기기 데이터는 지우지 않는다.
      console.warn('[play-hub-sync] 허브 상태가 서버 상한을 넘어 다른 기기와 맞추기를 멈춤', { total: size.total, limit: HUB_STATE_MAX_CHARS, largest: top })
      report('too-large')
    }

    /**
     * 서버 상태와 합쳐 이 기기에 쓰고, 서버보다 새것이 있으면 올린다. 충돌이면 받은 상태로 두 번까지 다시 한다.
     * 합친 값이 이 기기 저장을 바꾸는데 아이가 놀이 중이면 쓰지도 올리지도 않고 미룬다(이 기기 기록은 그대로 남는다).
     */
    const reconcile = async (remote: Remote, tries = 0): Promise<void> => {
      const landed = meta?.sent && remote.revision === meta.sent.revision + 1 && sameState(remote.state, meta.sent.state)
      const merged = mergeHubState(remote.state, localState(childId), landed ? meta!.sent!.state : meta?.base ?? {})
      if (differsLocally(childId, merged)) {
        if (interacting()) { pending = remote; report('deferred'); return }
        applyState(childId, merged)
        if (differsLocally(childId, merged)) throw new Error('hub-state local write failed') // 저장소가 가득 참 — 맞춘 셈 치지 않는다
        applied.current()
      }
      pending = null
      // 이 기기는 이제 서버 상태를 반영했다 — 올리기가 실패해도 다음 차례는 이 기준으로 이 기기 몫만 다시 합친다
      meta = { revision: remote.revision, base: remote.state }
      writeMeta(childId, meta)
      if (sameState(merged, remote.state)) { tooLargeAt = null; report('synced'); return }
      if (measureHubState(merged).total > HUB_STATE_MAX_CHARS) { pauseTooLarge(merged); return }
      const response = await put(bodyOf(remote.revision, merged))
      if (response.ok) {
        meta = { revision: (await response.json()).revision, base: merged }
        writeMeta(childId, meta); tooLargeAt = null; report('synced'); return
      }
      if (response.status === 413) { pauseTooLarge(merged); return }
      if (response.status === 409 && tries < 2) { const body = await response.json(); return reconcile({ revision: body.revision, state: body.state }, tries + 1) }
      throw new Error(`hub-state ${response.status}`)
    }

    const retryLater = () => {
      if (disposed || off) return
      if (attempts >= HUB_PULL_RETRY.attempts) { report('offline'); return }
      const delay = Math.min(HUB_PULL_RETRY.maxMs, HUB_PULL_RETRY.baseMs * 2 ** attempts)
      attempts += 1
      report('retrying')
      retryTimer = setTimeout(() => { retryTimer = undefined; void pull() }, delay)
    }

    const pull = async (): Promise<void> => {
      if (disposed || off || ready || inFlight) return
      inFlight = true
      let body: Remote
      try {
        const response = await fetch(`${ENDPOINT}?childId=${encodeURIComponent(childId)}`, { credentials: 'same-origin', cache: 'no-store' })
        if (!response.ok) {
          // 잠깐의 서버 문제만 다시 받는다. 비로그인(401)·남의 아이(403)·잘못된 요청은 이 기기 저장만 쓴다.
          if (response.status >= 500 || response.status === 408 || response.status === 429) { inFlight = false; retryLater(); return }
          off = true; inFlight = false; report('idle'); return
        }
        body = await response.json()
      } catch { inFlight = false; retryLater(); return } // 오프라인·끊긴 응답
      if (disposed) { inFlight = false; return }
      ready = true; attempts = 0
      try { await reconcile({ revision: body.revision, state: body.state }) } catch { /* 받은 것은 맞췄다 — 올리기는 다음 차례에 */ } finally { inFlight = false }
    }

    const retryNow = () => {
      if (disposed || off || ready) return
      if (retryTimer !== undefined) { clearTimeout(retryTimer); retryTimer = undefined }
      attempts = 0
      void pull()
    }

    const push = async () => {
      if (disposed || off || !ready || inFlight || (!meta && !pending)) return
      if (pending) {
        if (interacting()) return // 아직 놀이 중 — 미룬 것을 그대로 둔다(서버에 묻지 않는다)
      } else {
        const local = localState(childId)
        if (!meta || sameState(local, meta.base)) return
        if (tooLargeAt && sameState(local, tooLargeAt)) return // 크기 초과 뒤 바뀐 것 없음
      }
      inFlight = true
      try { await reconcile(pending ?? { revision: meta!.revision, state: meta!.base }) } catch { /* 다음 차례에 다시 */ } finally { inFlight = false }
    }

    const visibility = () => {
      if (document.visibilityState === 'visible') { retryNow(); return }
      if (off || inFlight || !ready) return
      // 화면을 떠나는 지금은 놀이 중이 아니다 — 미뤄 둔 변경은 이때 맞춘다(쓰기는 바로, 올리기는 이어서)
      if (pending) { void push(); return }
      if (!meta || tooLargeAt) return
      const local = localState(childId)
      if (sameState(local, meta.base)) return
      // 떠나는 순간은 기다릴 수 없다 — 합칠 필요 없는 경우(이 기기만 바뀜)만 keepalive 로 보낸다. 충돌은 다음에 열 때 합친다.
      const state = mergeHubState(meta.base, local, meta.base)
      if (measureHubState(state).total > HUB_STATE_MAX_CHARS) return
      const body = bodyOf(meta.revision, state)
      if (new TextEncoder().encode(body).length > KEEPALIVE_MAX_BYTES) return
      const sent = { revision: meta.revision, state }
      meta = { ...meta, sent }
      writeMeta(childId, meta)
      void put(body, true).then(async response => {
        if (!response.ok || disposed) return
        const revision = (await response.json()).revision
        if (Number.isInteger(revision) && meta?.sent === sent) { meta = { revision, base: state }; writeMeta(childId, meta) }
      }).catch(() => undefined)
    }

    void pull()
    const timer = setInterval(() => { void push() }, HUB_PUSH_EVERY_MS)
    const options = { capture: true, passive: true } as const
    window.addEventListener('pointerdown', press, options)
    window.addEventListener('pointerup', release, options)
    window.addEventListener('pointercancel', release, options)
    window.addEventListener('keydown', touch, options)
    window.addEventListener('blur', blur)
    window.addEventListener('online', retryNow)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      disposed = true
      clearInterval(timer)
      if (retryTimer !== undefined) clearTimeout(retryTimer)
      window.removeEventListener('pointerdown', press, options)
      window.removeEventListener('pointerup', release, options)
      window.removeEventListener('pointercancel', release, options)
      window.removeEventListener('keydown', touch, options)
      window.removeEventListener('blur', blur)
      window.removeEventListener('online', retryNow)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [childId])

  const note = NOTE[status]
  // 보호자 안내: 문제가 있을 때만 섬 아래 모서리에 작게 보인다. 알림 영역은 늘 두어 바뀔 때 읽히게 한다.
  return <p role="status" className={note ? 'play-hub-sync-note break-keep' : 'kids-sr'} style={note ? NOTE_STYLE : undefined} data-sync-status={status} data-largest-keys={status === 'too-large' ? largest : undefined}>{note ?? ''}</p>
}
