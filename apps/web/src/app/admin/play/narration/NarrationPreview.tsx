// apps/web/src/app/admin/play/narration/NarrationPreview.tsx
'use client'

// 문장마다 두 벌(이야기·또렷한) 듣기, 이어 듣기 중 문장 불빛, 인물 목소리 표시, 느리게(0.8배·음높이 유지). 재료 확인용 — 기록하지 않는다.

import { useEffect, useRef, useState } from 'react'

import type { NarrationSet } from '@/lib/play-content/narration'
import { SLOW_RATE } from '@/lib/play-content/narration'
import { playQueue, type PreviewSentence } from '@/lib/play-content/narration-preview'

const btn = 'min-h-11 min-w-11 rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const SET_KO: Record<NarrationSet, string> = { story: '이야기', clear: '또렷한' }

export function NarrationPreview({ sentences }: { sentences: PreviewSentence[] }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const queue = useRef<{ ids: string[]; set: NarrationSet } | null>(null)
  const [current, setCurrent] = useState<{ id: string; set: NarrationSet } | null>(null)
  const [slow, setSlow] = useState(false)
  const byId = new Map(sentences.map((s) => [s.id, s]))

  useEffect(() => () => { audio.current?.pause() }, [])

  function play(id: string, set: NarrationSet) {
    const url = byId.get(id)?.clips[set]
    if (!url) return
    audio.current?.pause()
    const a = new Audio(url)
    a.playbackRate = slow ? SLOW_RATE : 1
    a.preservesPitch = true
    a.onended = () => {
      const q = queue.current
      const next = q && q.set === set ? q.ids[q.ids.indexOf(id) + 1] : undefined
      if (next) play(next, set)
      else { queue.current = null; setCurrent(null) }
    }
    audio.current = a
    setCurrent({ id, set })
    void a.play().catch(() => setCurrent(null))
  }

  function playOne(id: string, set: NarrationSet) { queue.current = null; play(id, set) }
  function playAll(set: NarrationSet, from?: string) {
    const ids = playQueue(sentences, set, from)
    if (!ids.length) return
    queue.current = { ids, set }
    play(ids[0], set)
  }
  function stop() { audio.current?.pause(); queue.current = null; setCurrent(null) }

  const pages = [...new Set(sentences.map((s) => s.page))]
  const anyStory = sentences.some((s) => s.clips.story), anyClear = sentences.some((s) => s.clips.clear)

  return <section aria-label="문장 듣기" className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn} disabled={!anyStory} onClick={() => playAll('story')}>이야기 낭독 이어 듣기</button>
      <button type="button" className={btn} disabled={!anyClear} onClick={() => playAll('clear')}>또렷한 낭독 이어 듣기</button>
      <button type="button" className={btn} disabled={!current} onClick={stop}>멈춤</button>
      <label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} className="h-5 w-5" />느리게({SLOW_RATE}배)</label>
      <p aria-live="polite" className="text-sm text-[var(--t2)]">{current ? `재생 중: ${current.id} · ${SET_KO[current.set]}` : ''}</p>
    </div>
    {pages.map((p) => <div key={p} className="rounded-xl border border-[var(--bd)] p-3">
      <h3 className="mb-2 text-sm font-semibold">{p}쪽</h3>
      <ol className="space-y-2">
        {sentences.filter((s) => s.page === p).map((s) => {
          const lit = current?.id === s.id
          return <li key={s.id} aria-current={lit ? 'true' : undefined} className={`flex flex-wrap items-center gap-2 rounded-lg p-2 ${lit ? 'bg-[var(--p)]/15 outline outline-2 outline-[var(--p)]' : ''}`}>
            <span className="w-14 font-mono text-xs text-[var(--t2)]">{s.id}</span>
            <span className={`rounded px-2 py-0.5 text-xs ${s.speaker === 'narrator' ? 'border border-[var(--bd)]' : 'border-2 border-dashed border-[var(--p)]'}`}>{s.speakerLabel} · {s.voice}</span>
            <span className="min-w-[12rem] flex-1">{s.text}{s.refrainOf ? <span className="ml-2 text-xs text-[var(--t2)]">(되풀이 — {s.refrainOf} 클립)</span> : null}</span>
            {(['story', 'clear'] as const).map((set) => s.clips[set]
              ? <button key={set} type="button" className={btn} onClick={() => playOne(s.id, set)} aria-label={`${s.id} ${SET_KO[set]} 낭독 듣기`}>{SET_KO[set]}</button>
              : <span key={set} className="min-h-11 inline-flex items-center rounded-lg border border-dashed border-[var(--bd)] px-3 text-xs text-[var(--t2)]">{SET_KO[set]} 없음</span>)}
            <button type="button" className={btn} disabled={!s.clips.story} onClick={() => playAll('story', s.id)} aria-label={`${s.id}부터 이야기 낭독 이어 듣기`}>여기부터</button>
            {s.style ? <span className="basis-full pl-16 text-xs text-[var(--t2)]">연출: {s.style}</span> : null}
          </li>
        })}
      </ol>
    </div>)}
  </section>
}
