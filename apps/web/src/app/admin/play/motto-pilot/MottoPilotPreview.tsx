// apps/web/src/app/admin/play/motto-pilot/MottoPilotPreview.tsx
'use client'
import { useState } from 'react'
import { KidsActivityView } from '@/components/kids/Activities'
import { ACTIVITY_REGISTRY } from '@/components/kids/activities/registry'
import type { KidsAttempt, KidsCourse } from '@/components/kids/contracts'
import { useKidsAudio } from '@/components/kids/useKidsAudio'

/** 활동을 하나씩 실제 레지스트리 화면으로 띄운다. 완료해도 아무 기록도 저장하지 않고, 받은 첫 응답만 화면에 보인다. */
export function MottoPilotPreview({ course }: { course: KidsCourse }) {
  const { play, stop, activeSrc } = useKidsAudio()
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0)
  const [last, setLast] = useState<KidsAttempt | null>(null)
  const activity = course.activities[index]
  function go(next: number) { stop(); setLast(null); setIndex(next); setRound(value => value + 1) }
  return <section className="space-y-3" aria-label="시범 하루 활동">
    <p className="text-sm text-[var(--t2)]">{course.title} · {course.revision} · 활동 {course.activities.length}개. 관리자 미리보기는 학습 기록·별·숙달을 저장하지 않습니다.</p>
    <div role="tablist" aria-label="활동 고르기" className="flex flex-wrap gap-2">
      {course.activities.map((item, i) => <button key={item.id} type="button" role="tab" aria-selected={i === index} data-kind={item.kind}
        className={`min-h-11 rounded-md border px-3 text-sm focus-visible:outline focus-visible:outline-2 ${i === index ? 'border-[var(--p)] font-semibold' : ''}`}
        onClick={() => go(i)}>{i + 1}. {ACTIVITY_REGISTRY[item.kind]?.name ?? item.kind} <span className="text-[var(--t2)]">({item.kind})</span></button>)}
    </div>
    <div className="kids-root rounded-xl" data-preview-kind={activity.kind}>
      <KidsActivityView key={`${activity.id}-${round}`} activity={activity} play={src => void play(src)} stopAudio={stop} playingAudio={activeSrc}
        onComplete={attempt => { setLast(attempt) }} />
    </div>
    <p role="status" className="text-sm">{last ? `완료 신호 받음 · 첫 응답 ${JSON.stringify(last.firstResponse ?? null)} · 도움 ${last.assisted ? '받음' : '없음'}` : '아직 완료 신호 없음'}</p>
    <div className="flex gap-2">
      <button type="button" className="min-h-11 rounded-md border px-3 focus-visible:outline focus-visible:outline-2" onClick={() => go(index)}>처음부터 다시</button>
      <button type="button" className="min-h-11 rounded-md border px-3 focus-visible:outline focus-visible:outline-2" disabled={index + 1 >= course.activities.length} onClick={() => go(index + 1)}>다음 활동</button>
    </div>
  </section>
}
