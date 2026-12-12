// apps/web/src/components/kids/PlayHubSync.tsx
'use client'
// 성장 허브 놀이 상태를 서버 한 줄(kids_play_hub_state)과 맞춘다 — 패드를 바꿔도 꾸민 방·쓴 금화·받은 선물이 이어진다.
// 화면은 지금처럼 localStorage 를 읽고 쓴다. 이 컴포넌트는 열 때 한 번 받아 합치고, 바뀐 것이 있으면 몇 초마다·화면을 떠날 때 올린다.
// 로그인하지 않았거나 서버가 안 되면 조용히 이 기기 저장만 쓴다(놀이를 막지 않는다).
import { useEffect, useRef } from 'react'
import { HUB_SYNC_META, mergeHubState, sameState, snapshot, storageKey, type HubState } from '@/lib/play-content/hub-sync'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ENDPOINT = '/everyen/play/hub-state'
const PUSH_EVERY_MS = 4000
type Meta = { revision: number; base: HubState }
type Remote = { revision: number; state: HubState }

function readMeta(childId: string): Meta | null {
  try {
    const raw = JSON.parse(localStorage.getItem(HUB_SYNC_META(childId)) ?? 'null')
    return raw && Number.isInteger(raw.revision) && typeof raw.base === 'object' && raw.base ? raw : null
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
/** 합친 상태를 이 기기에 쓴다. 실제로 바뀐 키가 있으면 true. */
function applyState(childId: string, state: HubState): boolean {
  let changed = false
  for (const [key, value] of Object.entries(state)) {
    const target = storageKey(key, childId)
    if (!target) continue
    try { if (localStorage.getItem(target) !== value) { localStorage.setItem(target, value); changed = true } } catch { return changed }
  }
  return changed
}

export function PlayHubSync({ childId, onApplied }: { childId?: string; onApplied: () => void }) {
  const applied = useRef(onApplied)
  applied.current = onApplied
  useEffect(() => {
    if (!childId || !UUID.test(childId)) return
    let stopped = false, busy = false, meta = readMeta(childId)

    const put = (revision: number, state: HubState, keepalive = false) => fetch(ENDPOINT, {
      method: 'PUT', credentials: 'same-origin', keepalive, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ childId, expectedRevision: revision, state }),
    })

    /** 서버 상태와 합쳐 이 기기에 쓰고, 서버보다 새것이 있으면 올린다. 충돌이면 받은 상태로 두 번까지 다시 한다. */
    const reconcile = async (remote: Remote, tries = 0): Promise<void> => {
      const merged = mergeHubState(remote.state, localState(childId), meta?.base ?? {})
      if (applyState(childId, merged)) applied.current()
      if (sameState(merged, remote.state)) { meta = { revision: remote.revision, base: merged }; writeMeta(childId, meta); return }
      const response = await put(remote.revision, merged)
      if (response.ok) { meta = { revision: (await response.json()).revision, base: merged }; writeMeta(childId, meta); return }
      if (response.status === 409 && tries < 2) { const body = await response.json(); return reconcile({ revision: body.revision, state: body.state }, tries + 1) }
      throw new Error(`hub-state ${response.status}`)
    }

    const pull = async () => {
      const response = await fetch(`${ENDPOINT}?childId=${encodeURIComponent(childId)}`, { credentials: 'same-origin', cache: 'no-store' })
      if (!response.ok) { stopped = true; return } // 비로그인·남의 아이·서버 없음: 이 기기 저장만 쓴다
      const body = await response.json()
      if (!stopped) await reconcile({ revision: body.revision, state: body.state })
    }

    const push = async () => {
      if (stopped || busy || !meta) return
      const local = localState(childId)
      if (sameState(local, meta.base)) return
      busy = true
      try { await reconcile({ revision: meta.revision, state: meta.base }) } catch { /* 다음 차례에 다시 */ } finally { busy = false }
    }

    busy = true
    pull().catch(() => { stopped = true }).finally(() => { busy = false })
    const timer = window.setInterval(() => { void push() }, PUSH_EVERY_MS)
    const leave = () => {
      if (document.visibilityState !== 'hidden' || stopped || busy || !meta) return
      const local = localState(childId)
      // 떠나는 순간은 기다릴 수 없다 — 합칠 필요 없는 경우(이 기기만 바뀜)만 keepalive 로 보낸다. 충돌은 다음에 열 때 합친다.
      if (!sameState(local, meta.base)) void put(meta.revision, mergeHubState(meta.base, local, meta.base), true).catch(() => undefined)
    }
    document.addEventListener('visibilitychange', leave)
    return () => { stopped = true; window.clearInterval(timer); document.removeEventListener('visibilitychange', leave) }
  }, [childId])
  return null
}
