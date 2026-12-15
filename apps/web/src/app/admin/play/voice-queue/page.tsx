// apps/web/src/app/admin/play/voice-queue/page.tsx
//
// 음성 대기열 판(PLAY_TTS_QUOTA_DESIGN §2.4, Q5). scripts/kids/voice/queue 의 queue.json·ledger.json·inbox.json 을 읽기만 한다.
// 오늘 쓴 요청과 남은 몫 · 대기열 · 책별 상태(두 벌 통과 문장) · 실패와 고침 · 예상 끝나는 날. TTS·DB 호출 없음.

import fs from 'node:fs'
import path from 'node:path'

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import directionsFile from '@/lib/play-content/narration-directions.json'
import { VOICE_LANES, VOICE_LANE_KO, emptyVoiceQueue, voiceBoard, type VoiceInbox, type VoiceLedger, type VoiceQueueFile } from '@/lib/play-factory/voice-queue'

import { EnqueueButton } from './EnqueueButton'

export const dynamic = 'force-dynamic'

const DIR = path.resolve(process.cwd(), '../../scripts/kids/voice/queue')
function read<T>(name: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8')) as T } catch { return fallback }
}

export default async function VoiceQueuePage() {
  await requireAdmin('/admin/play/voice-queue')
  const q = read<VoiceQueueFile>('queue.json', emptyVoiceQueue())
  const ledger = read<VoiceLedger>('ledger.json', { clips: {} })
  const inbox = read<VoiceInbox>('inbox.json', { requests: [] })
  const books = (directionsFile.directions as { book_id: string; title: string; sentences: { refrain_of?: string }[] }[]).map((d) => ({ book_id: d.book_id, title: d.title, sentences: d.sentences.length }))
  const b = voiceBoard(q, ledger, inbox, books, new Date())

  return <main className="mx-auto max-w-6xl space-y-6 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play · 소리 만들기</p><h1 className="text-2xl font-semibold">음성 대기열</h1></div>
      <AdminScreenHelp screen="play-voice-queue" />
    </header>

    <section aria-label="오늘" className="grid gap-3 sm:grid-cols-4">
      {VOICE_LANES.map((l) => <div key={l} className="rounded-xl border border-[var(--bd)] p-4">
        <p className="text-sm text-[var(--t2)]">{VOICE_LANE_KO[l]} 몫</p>
        <p className="text-xl font-semibold">{b.used[l]} 씀 · {b.left[l]} 남음</p>
      </div>)}
      <div className="rounded-xl border border-[var(--bd)] p-4">
        <p className="text-sm text-[var(--t2)]">한도 날 {b.day}</p>
        <p className="text-xl font-semibold">{b.stopped ? `멈춤 ${b.stopped}` : `예상 끝 ${b.finish}`}</p>
        <p className="text-sm text-[var(--t2)]">받아 적기 {b.listenCalls}회 · {b.approved ? `승인 ${b.approved.requests}요청` : '승인 전'}</p>
      </div>
    </section>

    <section aria-label="대기열" className="space-y-2">
      <h2 className="text-lg font-semibold">대기열</h2>
      {b.queue.length === 0 ? <p className="text-sm text-[var(--t2)]">대기 중인 요청이 없습니다. 계획은 <code>node scripts/kids/voice/queue/cli.mjs plan</code>.</p> :
        <table className="w-full text-sm"><thead><tr className="text-left text-[var(--t2)]"><th className="py-1">순위</th><th>길</th><th>무엇</th><th>요청</th><th>조각</th><th>분</th></tr></thead>
          <tbody>{b.queue.map((g) => <tr key={`${g.lane}${g.priority}${g.group}`} className="border-t border-[var(--bd)]"><td className="py-1">{g.priority}</td><td>{VOICE_LANE_KO[g.lane]}</td><td>{g.group}</td><td>{g.requests}</td><td>{g.segments}</td><td>{g.minutes}</td></tr>)}</tbody></table>}
      <p className="text-sm text-[var(--t2)]">상태: {Object.entries(b.states).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}</p>
    </section>

    <section aria-label="책별 상태" className="space-y-2">
      <h2 className="text-lg font-semibold">책별 상태(개발 발행 시범)</h2>
      <table className="w-full text-sm"><thead><tr className="text-left text-[var(--t2)]"><th className="py-1">책</th><th>또렷한</th><th>이야기</th><th>대기 요청</th><th><span className="sr-only">넣기</span></th></tr></thead>
        <tbody>{b.books.map((r) => <tr key={r.book_id} className="border-t border-[var(--bd)]">
          <td className="py-1"><Link href={`/admin/play/narration?book=${r.book_id}`} className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">{r.title}</Link></td>
          <td>{r.clear}/{r.sentences}</td><td>{r.story}/{r.sentences}</td><td>{r.queued}</td>
          <td><EnqueueButton bookId={r.book_id} title={r.title} requested={r.inbox} /></td>
        </tr>)}</tbody></table>
    </section>

    <section aria-label="실패와 고침" className="space-y-2">
      <h2 className="text-lg font-semibold">실패와 고침</h2>
      {b.failures.length === 0 ? <p className="text-sm text-[var(--t2)]">없음</p> :
        <ul className="space-y-1 text-sm">{b.failures.map((f) => <li key={f.id}><code>{f.id}</code> · {f.state} · 조각 {f.failedSegments} · {f.why}</li>)}</ul>}
    </section>

    <section aria-label="날마다 기록" className="space-y-1 text-sm">
      <h2 className="text-lg font-semibold">날마다 한 줄</h2>
      {b.log.length ? b.log.map((l) => <p key={l}>{l}</p>) : <p className="text-[var(--t2)]">아직 돌린 날이 없습니다.</p>}
    </section>
  </main>
}
