// apps/web/src/lib/play-factory/voice-queue.ts
//
// 음성 대기열 판(PLAY_TTS_QUOTA_DESIGN §2.4) — scripts/kids/voice/queue 의 queue.json·ledger.json·inbox.json 을 읽어
// 오늘 쓴 요청·남은 몫·대기열·책별 상태·실패와 고침·예상 끝나는 날로 묶는다. 순수 함수(파일 읽기는 화면이 한다).

export type VoiceLane = 'production' | 'fix' | 'test'
export const VOICE_LANES: readonly VoiceLane[] = ['production', 'fix', 'test']
export const VOICE_LANE_KO: Record<VoiceLane, string> = { production: '생산', fix: '고침', test: '시험' }
export const DEFAULT_BUDGET: Record<VoiceLane, number> = { production: 70, fix: 20, test: 10 }

export interface VoiceQueueSegment { id: string; key?: string; n: number; book_id?: string; set?: string; sentence?: string }
export interface VoiceQueueItem {
  id: string; lane: VoiceLane; priority: number; group: string; state: string; book_id?: string; title?: string; set?: string
  seconds: number; segments: VoiceQueueSegment[]; approved?: boolean; why?: string; blocked?: string
  verdicts?: { id: string; pass: boolean; reasons: string[] }[]
}
export interface VoiceQueueDay { tts_calls: Record<VoiceLane, number>; listen_calls: number; stopped: string | null; made_seconds: number; passed: number; failed: number }
export interface VoiceQueueFile { version: number; approved: { sha: string; requests: number; at: string } | null; items: VoiceQueueItem[]; days: Record<string, VoiceQueueDay>; log: string[] }
export interface VoiceLedger { clips: Record<string, { id: string; aliases?: string[]; out: string; seconds: number }> }
export interface VoiceInbox { requests: { book_id: string; sets: string[]; at: string; by?: string; state: 'new' | 'queued' }[] }
export interface BookRef { book_id: string; title: string; sentences: number }

/** 한도 날: 한국 시간 resetHour(17시)에 바뀐다. */
export function quotaDay(now: Date, resetHourKst = 17): string {
  return new Date(now.getTime() + (9 - resetHourKst) * 3600e3).toISOString().slice(0, 10)
}

export const emptyVoiceQueue = (): VoiceQueueFile => ({ version: 1, approved: null, items: [], days: {}, log: [] })

export interface VoiceBoard {
  day: string
  used: Record<VoiceLane, number>
  left: Record<VoiceLane, number>
  stopped: string | null
  listenCalls: number
  queue: { lane: VoiceLane; priority: number; group: string; requests: number; segments: number; minutes: number }[]
  states: Record<string, number>
  books: { book_id: string; title: string; sentences: number; clear: number; story: number; queued: number; inbox: boolean }[]
  failures: { id: string; state: string; why: string; failedSegments: number }[]
  finish: string
  approved: VoiceQueueFile['approved']
  log: string[]
}

export function voiceBoard(q: VoiceQueueFile, ledger: VoiceLedger, inbox: VoiceInbox, books: BookRef[], now: Date, budget = DEFAULT_BUDGET): VoiceBoard {
  const day = quotaDay(now)
  const d = q.days[day]
  const used = Object.fromEntries(VOICE_LANES.map((l) => [l, d?.tts_calls?.[l] ?? 0])) as Record<VoiceLane, number>
  const left = Object.fromEntries(VOICE_LANES.map((l) => [l, Math.max(0, budget[l] - used[l])])) as Record<VoiceLane, number>
  const queued = q.items.filter((i) => i.state === 'queued')
  const groups = new Map<string, VoiceBoard['queue'][number]>()
  for (const i of queued) {
    const k = `${i.lane}|${i.priority}|${i.group}${i.set ? `/${i.set}` : ''}`
    const g = groups.get(k) ?? { lane: i.lane, priority: i.priority, group: `${i.group}${i.set ? `/${i.set}` : ''}`, requests: 0, segments: 0, minutes: 0 }
    g.requests++; g.segments += i.segments.length; g.minutes = Math.round((g.minutes + i.seconds / 60) * 10) / 10
    groups.set(k, g)
  }
  const states: Record<string, number> = {}
  for (const i of q.items) states[i.state] = (states[i.state] ?? 0) + 1
  const made = new Set<string>()
  for (const c of Object.values(ledger.clips ?? {})) { made.add(c.id); for (const a of c.aliases ?? []) made.add(a) }
  const bookRows = books.map((b) => {
    const prefix = `narr/${b.book_id}/`
    let clear = 0, story = 0
    for (const id of made) if (id.startsWith(prefix)) { if (id.endsWith('-clear')) clear++; else if (id.endsWith('-story')) story++ }
    return { ...b, clear, story, queued: queued.filter((i) => i.book_id === b.book_id).length, inbox: inbox.requests.some((r) => r.book_id === b.book_id && r.state === 'new') }
  })
  const failures = q.items.filter((i) => i.state === 'failed' || i.state === 'fix' || i.state === 'blocked').map((i) => ({
    id: i.id, state: i.state, why: i.blocked ?? i.why ?? (i.verdicts ?? []).filter((v) => !v.pass).flatMap((v) => v.reasons).slice(0, 3).join(', '),
    failedSegments: i.verdicts ? i.verdicts.filter((v) => !v.pass).length : i.segments.length,
  }))
  const days = Math.max(0, ...VOICE_LANES.map((l) => Math.ceil(queued.filter((i) => i.lane === l).length / Math.max(1, budget[l]))))
  const todayOpen = !d?.stopped && VOICE_LANES.some((l) => left[l] > 0 && queued.some((i) => i.lane === l))
  const f = new Date(`${day}T00:00:00Z`)
  if (days) f.setUTCDate(f.getUTCDate() + (todayOpen ? 0 : 1) + days - 1)
  return {
    day, used, left, stopped: d?.stopped ?? null, listenCalls: d?.listen_calls ?? 0,
    queue: [...groups.values()].sort((a, b) => a.priority - b.priority || a.group.localeCompare(b.group)), states, books: bookRows, failures,
    finish: f.toISOString().slice(0, 10), approved: q.approved, log: q.log.slice(-7),
  }
}

/** 「대기열에 넣기」 요청 — inbox 에 책·벌만 더한다(실제 담기는 cli.mjs enqueue). 같은 책의 새 요청이 있으면 벌만 합친다. */
export function addInboxRequest(inbox: VoiceInbox, bookId: string, sets: string[], at: string, by?: string): VoiceInbox {
  const clean = [...new Set(sets.filter((s) => s === 'clear' || s === 'story'))]
  if (!clean.length) throw new Error('벌(clear·story)이 필요합니다.')
  const requests = [...inbox.requests]
  const open = requests.findIndex((r) => r.book_id === bookId && r.state === 'new')
  if (open >= 0) requests[open] = { ...requests[open], sets: [...new Set([...requests[open].sets, ...clean])] }
  else requests.push({ book_id: bookId, sets: clean, at, ...(by ? { by } : {}), state: 'new' })
  return { requests }
}
