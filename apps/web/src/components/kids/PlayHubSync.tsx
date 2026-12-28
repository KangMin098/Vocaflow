// apps/web/src/components/kids/PlayHubSync.tsx
'use client'
// 성장 허브 놀이 상태를 서버 한 줄(kids_play_hub_state)과 맞춘다 — 패드를 바꿔도 꾸민 방·쓴 금화·받은 선물이 이어진다.
// 화면은 지금처럼 localStorage 를 읽고 쓴다. 이 컴포넌트는 열 때 받아 합치고, 바뀐 것이 있으면 몇 초마다·화면을 떠날 때 올린다.
// 로그인하지 않았거나 남의 아이면 이 기기 저장만 쓴다(놀이를 막지 않는다). 그 밖의 문제는 조용히 멈추지 않는다:
// - 처음 받기가 잠깐 끊기면(오프라인·5xx) 간격을 늘려 몇 번 더 받고, 다시 연결되거나 화면으로 돌아오면 또 받는다.
// - 상태가 서버 상한(HUB_STATE_MAX_CHARS)을 넘으면 이 기기 데이터는 그대로 두고 맞추기만 멈춘 뒤 보호자 안내와 큰 키를 남긴다.
// - 다른 기기 변경을 받았는데 아이가 놀이 중이면(누르고 있음·방금 만짐·열린 놀이 창) 허브를 다시 그리지 않고 놀이가 끝난 뒤 맞춘다.
// - 올릴 때마다 nonce 를 만들어 서버 상태의 동기화 표지(HUB_SYNC_MARK: 기기 → nonce)에 적는다. 응답을 잃은 올림(떠날 때 keepalive ·
//   끊긴 PUT)은 다음에 받은 서버 상태에 그 nonce 가 있으면 착지한 것 — 그 사이 다른 기기가 올렸어도 그 올림을 기준으로 합쳐
//   쓴 금화를 두 번 세지 않는다. 표지는 이 기기 저장소에 쓰지 않는다.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CloudAlert, CloudOff } from 'lucide-react'
import { HUB_STATE_MAX_CHARS, HUB_SYNC_MARK, HUB_SYNC_META, hasMark, markState, mergeHubState, sameState, snapshot, storageKey, syncToken, withoutMark, type HubState } from '@/lib/play-content/hub-sync'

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
/** 응답을 아직(또는 영영) 못 받은 올림: 기대 revision · 보낸 상태(표지 포함) · 그 올림의 nonce(옛 기록은 없다) */
type Sent = Remote & { nonce?: string }
/**
 * sends: 응답을 못 받았을 수 있는 올림들(떠날 때 keepalive · 끊긴 PUT). 다음에 받은 서버 상태에 그 nonce 표지가 있으면
 * (또는 옛 기록이면 바로 그 다음 revision 에 같은 상태) 이 기기 변경이 이미 올라간 것이므로 그 상태를 기준(base)으로 삼는다
 * — 쌓이는 수(paid·earned 등)를 두 번 더하지 않는다. device: 이 기기(이 아이)의 표지 칸 이름.
 */
type Meta = { revision: number; base: HubState; device?: string; sends?: Sent[] }
/** 기억해 두는 미확인 올림 수 */
const SENDS_KEPT = 4
const TOKEN = /^[a-z0-9]{6,32}$/
export type HubSyncStatus = 'idle' | 'retrying' | 'offline' | 'synced' | 'deferred' | 'too-large'
export type HubSize = { total: number; keys: { key: string; chars: number }[] }

/** 서버 상한과 같은 셈(키 글자 + 값 글자)으로 상태 크기와 큰 키 순서를 잰다. */
export function measureHubState(state: HubState): HubSize {
  const keys = Object.entries(state).map(([key, value]) => ({ key, chars: key.length + value.length }))
    .sort((a, b) => b.chars - a.chars || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  return { total: keys.reduce((sum, item) => sum + item.chars, 0), keys }
}

function readSent(value: unknown): Sent | null {
  const raw = value as Partial<Sent> | null
  if (!(raw && Number.isInteger(raw.revision) && typeof raw.state === 'object' && raw.state)) return null
  return { revision: raw.revision as number, state: raw.state, ...(typeof raw.nonce === 'string' && TOKEN.test(raw.nonce) ? { nonce: raw.nonce } : {}) }
}
function readMeta(childId: string): Meta | null {
  try {
    const raw = JSON.parse(localStorage.getItem(HUB_SYNC_META(childId)) ?? 'null')
    if (!(raw && Number.isInteger(raw.revision) && typeof raw.base === 'object' && raw.base)) return null
    // 옛 기록(sent 한 건)도 읽는다
    const list: unknown[] = Array.isArray(raw.sends) ? raw.sends : raw.sent ? [raw.sent] : []
    const sends = list.map(readSent).filter((item): item is Sent => item !== null).slice(-SENDS_KEPT)
    const device = typeof raw.device === 'string' && TOKEN.test(raw.device) ? raw.device : undefined
    return { revision: raw.revision, base: raw.base, ...(device ? { device } : {}), ...(sends.length ? { sends } : {}) }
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
/** 서버 키 → 이 기기 저장 키(동기화 표지는 서버에만 둔다) */
const localTarget = (key: string, childId: string) => (key === HUB_SYNC_MARK ? null : storageKey(key, childId))
/** 합친 상태가 이 기기 저장과 다른 키가 있는지(쓰지 않고 본다). */
function differsLocally(childId: string, state: HubState): boolean {
  return Object.entries(state).some(([key, value]) => {
    const target = localTarget(key, childId)
    try { return !!target && localStorage.getItem(target) !== value } catch { return false }
  })
}
/** 합친 상태를 이 기기에 쓴다. 지우는 일은 없다(서버에 없는 이 기기 키는 그대로). */
function applyState(childId: string, state: HubState) {
  for (const [key, value] of Object.entries(state)) {
    const target = localTarget(key, childId)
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

export function PlayHubSync({ childId, onApplied, now = systemNow, idleMs = HUB_IDLE_BEFORE_APPLY_MS, token = syncToken, silent = false, onStatus }: {
  childId?: string
  onApplied: () => void
  /** 아이 화면(D2 §95 라): 맞추기만 하고 한국어 안내는 그리지 않는다 — 안내는 onStatus 로 받아 보호자 화면(PlayHubSyncNote)에 둔다. */
  silent?: boolean
  onStatus?: (status: HubSyncStatus, largest: string) => void
  /** 단조 시계(ms). 테스트는 고정 시계를 넘긴다. */
  now?: () => number
  idleMs?: number
  /** 올림 nonce·기기 id 를 만든다(소문자·숫자 6~32자). 테스트는 정해진 값을 넘긴다. */
  token?: () => string
}) {
  const applied = useRef(onApplied)
  applied.current = onApplied
  const clock = useRef(now)
  clock.current = now
  const idle = useRef(idleMs)
  idle.current = idleMs
  const makeToken = useRef(token)
  makeToken.current = token
  const [status, setStatus] = useState<HubSyncStatus>('idle')
  const [largest, setLargest] = useState('')

  useEffect(() => {
    if (!childId || !UUID.test(childId)) return
    let disposed = false, off = false, ready = false, inFlight = false, attempts = 0
    let meta = readMeta(childId)
    const fresh = () => { const value = makeToken.current(); return TOKEN.test(value) ? value : syncToken() }
    /** 이 기기의 표지 칸 이름 — 처음이면 만들어 meta 와 함께 남긴다 */
    const device = meta?.device ?? fresh()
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

    const save = (next: Omit<Meta, 'device'>) => { meta = { ...next, device }; writeMeta(childId, meta) }
    /** 미확인 올림 하나를 기억한다(응답을 잃어도 다음에 착지 여부를 표지로 안다) */
    const remember = (sent: Sent) => { if (meta) save({ ...meta, sends: [...(meta.sends ?? []), sent].slice(-SENDS_KEPT) }) }
    const forget = (sent: Sent) => {
      if (!meta?.sends?.includes(sent)) return
      const sends = meta.sends.filter(item => item !== sent)
      save({ revision: meta.revision, base: meta.base, ...(sends.length ? { sends } : {}) })
    }
    /** 서버 상태에 이미 착지한 이 기기의 올림(가장 나중 것). 표지 nonce 로 알고, nonce 없는 옛 기록은 바로 다음 revision 의 같은 상태로 안다 */
    const landedIn = (remote: Remote): Sent | null => {
      const sends = meta?.sends ?? []
      for (let index = sends.length - 1; index >= 0; index -= 1) {
        const sent = sends[index]
        if (sent.nonce && hasMark(remote.state, device, sent.nonce)) return sent
        if (remote.revision === sent.revision + 1 && sameState(withoutMark(remote.state), withoutMark(sent.state))) return sent
      }
      return null
    }
    /** 보낼 상태에 이 올림의 표지를 붙인다 */
    const outgoing = (revision: number, state: HubState): Sent => {
      const nonce = fresh()
      return { revision, state: markState(state, device, nonce), nonce }
    }

    /**
     * 서버 상태와 합쳐 이 기기에 쓰고, 서버보다 새것이 있으면 올린다. 충돌이면 받은 상태로 두 번까지 다시 한다.
     * 합친 값이 이 기기 저장을 바꾸는데 아이가 놀이 중이면 쓰지도 올리지도 않고 미룬다(이 기기 기록은 그대로 남는다).
     */
    const reconcile = async (remote: Remote, tries = 0): Promise<void> => {
      const landed = landedIn(remote)
      const merged = mergeHubState(remote.state, localState(childId), landed ? landed.state : meta?.base ?? {})
      if (differsLocally(childId, merged)) {
        if (interacting()) { pending = remote; report('deferred'); return }
        applyState(childId, merged)
        if (differsLocally(childId, merged)) throw new Error('hub-state local write failed') // 저장소가 가득 참 — 맞춘 셈 치지 않는다
        applied.current()
      }
      pending = null
      // 이 기기는 이제 서버 상태를 반영했다 — 올리기가 실패해도 다음 차례는 이 기준으로 이 기기 몫만 다시 합친다.
      // 아직 착지할 수 있는 올림(이 revision 이상을 기대한 것)만 기억에 남긴다
      const open = (meta?.sends ?? []).filter(item => item !== landed && item.revision >= remote.revision)
      save({ revision: remote.revision, base: remote.state, ...(open.length ? { sends: open } : {}) })
      if (sameState(merged, remote.state)) { tooLargeAt = null; report('synced'); return }
      const sent = outgoing(remote.revision, merged)
      if (measureHubState(sent.state).total > HUB_STATE_MAX_CHARS) { pauseTooLarge(sent.state); return }
      remember(sent)
      const response = await put(bodyOf(remote.revision, sent.state))
      if (response.ok) {
        // 서버가 이 올림을 받았다 — 앞선 미확인 올림은 더 낮은 revision 을 기대했으니 이제 착지할 수 없다
        save({ revision: (await response.json()).revision, base: sent.state })
        tooLargeAt = null; report('synced'); return
      }
      forget(sent) // 거절(413·409 등)은 착지하지 않았다
      if (response.status === 413) { pauseTooLarge(sent.state); return }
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
        if (!meta || sameState(local, withoutMark(meta.base))) return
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
      if (sameState(local, withoutMark(meta.base))) return
      // 떠나는 순간은 기다릴 수 없다 — 합칠 필요 없는 경우(이 기기만 바뀜)만 keepalive 로 보낸다. 충돌은 다음에 열 때 합친다.
      // 응답을 못 받아도 다음에 열 때 표지 nonce 로 착지 여부를 안다(그 사이 다른 기기가 올렸어도).
      const sent = outgoing(meta.revision, mergeHubState(meta.base, local, meta.base))
      if (measureHubState(sent.state).total > HUB_STATE_MAX_CHARS) return
      const body = bodyOf(sent.revision, sent.state)
      if (new TextEncoder().encode(body).length > KEEPALIVE_MAX_BYTES) return
      remember(sent)
      void put(body, true).then(async response => {
        if (disposed) return
        if (!response.ok) { forget(sent); return }
        const revision = (await response.json()).revision
        if (Number.isInteger(revision) && meta?.sends?.includes(sent)) save({ revision, base: sent.state })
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

  const statusCb = useRef(onStatus)
  statusCb.current = onStatus
  useEffect(() => { statusCb.current?.(status, largest) }, [status, largest])
  if (silent) return <span hidden data-sync-status={status} />
  return <PlayHubSyncNote status={status} largest={largest} />
}

/** 맞추기 안내(한국어 · 보호자용). 문제가 있을 때만 작은 구름 그림과 글. */
export function PlayHubSyncNote({ status, largest = '', guardian = false }: { status: HubSyncStatus; largest?: string; guardian?: boolean }) {
  const note = NOTE[status]
  if (guardian) return note ? <p role="status" className="kids-guardian-sync break-keep" data-sync-status={status}>{status === 'offline' ? <CloudOff aria-hidden size={18} /> : <CloudAlert aria-hidden size={18} />} {note}</p> : null
  // 보호자 안내: 문제가 있을 때만 섬 아래 모서리에 작은 구름 그림이 보인다. 아이 화면에 한국어를 보이지 않게(57차) 글은 읽어 주기에만 둔다.
  // 알림 영역은 늘 두어 바뀔 때 읽히게 한다.
  return <p role="status" className={note ? 'play-hub-sync-note' : 'kids-sr'} style={note ? NOTE_STYLE : undefined} data-sync-status={status} data-largest-keys={status === 'too-large' ? largest : undefined}>
    {note && (status === 'offline' ? <CloudOff aria-hidden size={18} /> : <CloudAlert aria-hidden size={18} />)}
    <span className="kids-sr">{note ?? ''}</span>
  </p>
}
