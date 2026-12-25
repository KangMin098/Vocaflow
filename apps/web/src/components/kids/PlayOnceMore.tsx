// apps/web/src/components/kids/PlayOnceMore.tsx
'use client'
import { useState } from 'react'
import { KidsActivityView } from './Activities'
import { reviewActivity } from './PlayReview'
import { activityWords, type KidsAttempt, type KidsCourse, type KidsWord } from './contracts'
import { track } from '@/lib/analytics/client'

const TARGETED = new Set(['listen', 'listen-find', 'listen-move', 'word-find', 'listen-color', 'initial', 'final', 'missing-letter', 'letter-tiles', 'spell-pick', 'read-pick', 'sentence-blank', 'word-change'])

/** 코스에서 첫 응답이 틀린 낱말(그림 낱말 하나를 묻는 활동만, 최대 2개)과 고를 그림 모음. */
export function onceMoreWords(course: KidsCourse, attempts: readonly KidsAttempt[], limit = 2): { words: KidsWord[]; pool: KidsWord[] } {
  const pool = [...new Map(course.activities.flatMap(activityWords).map(word => [word.word, word])).values()]
  if (pool.length < 3) return { words: [], pool }
  const missed = new Map<string, KidsWord>()
  for (const attempt of attempts) {
    if (attempt.firstCorrect !== false) continue
    const activity = course.activities.find(item => item.id === attempt.activityId)
    if (!activity || !TARGETED.has(activity.kind) || !('target' in activity)) continue
    const target = (activity as { target: KidsWord }).target
    if (!missed.has(target.word)) missed.set(target.word, target)
  }
  return { words: [...missed.values()].slice(0, limit), pool }
}

/**
 * 「한 번 더」: 같은 날 다시 듣고 고르기. 기기 안에서만 진행하고 서버에 보내지 않는다 —
 * 같은 날 재인출은 기억 증거가 약해 FSRS·숙달·별에 넣지 않는다.
 */
export function PlayOnceMore({ words, pool, play, stop, onDone, paper = false }: { words: KidsWord[]; pool: KidsWord[]; play: (src: string) => void; stop: () => void; onDone: () => void; /** 종이 무대 안(PapercutRoot)에서 그릴 때 — 코스 화면과 같은 pc-course */ paper?: boolean }) {
  const [index, setIndex] = useState(0)
  const word = words[index]
  if (!word) return null
  return <main className={`kids-world kids-course${paper ? ' pc-course' : ''}`} aria-label="한 번 더" data-scene="listen">
    <header className="kids-course-header"><span className="play-review-title" lang="en">Once more · {index + 1}/{words.length}</span><span className="play-once-dots" aria-hidden="true">{words.map((item, at) => <i key={item.word} data-state={at < index ? 'done' : at === index ? 'now' : 'next'} />)}</span></header>
    <section className="kids-activity-stage" aria-label="아까 헷갈린 낱말을 한 번 더 들어요">
      <KidsActivityView key={word.word} activity={reviewActivity(word, pool, 2)} play={play} stopAudio={stop} onComplete={() => {
        stop(); track({ name: 'kids_action', props: { action: 'once_more', activity: 'listen' } })
        if (index + 1 >= words.length) onDone(); else setIndex(index + 1)
      }} />
    </section>
  </main>
}
