// apps/web/src/app/admin/play/preview/[id]/PlayPreview.tsx
'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { Ear, Home } from 'lucide-react'
import { KidsActivityView } from '@/components/kids/Activities'
import { KidsUnitQuiz, type KidsQuizView } from '@/components/kids/KidsUnitQuiz'
import { AudioRecovery } from '@/components/kids/AudioRecovery'
import type { KidsCourse } from '@/components/kids/contracts'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
export function PlayPreview({ id, revision, hash, courses, quiz }: { id: string; revision: number; hash: string; courses: KidsCourse[]; quiz: KidsQuizView }) {
  const [cursor, setCursor] = useState(0)
  const [done, setDone] = useState(false)
  const [result, setResult] = useState('')
  const complete = useRef<string[]>([])
  const { play, stop, failed, retry, activeSrc } = useKidsAudio()
  const activities = courses.flatMap(c => c.activities)
  const current = activities[cursor]
  const orientation = useRef<'portrait' | 'landscape' | null>(null)
  const orientationInvalid = useRef(false)
  const recordOrientation = () => {
    const value = window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'
    if (!orientation.current) orientation.current = value
    else if (orientation.current !== value) orientationInvalid.current = true
    if (orientationInvalid.current) { setResult('방향이 바뀌었습니다. 작업대로 돌아가 현재 방향으로 미리보기를 다시 여세요.'); return false }
    return true
  }
  async function submit(answers: { questionId: string; choiceWord: string }[]) {
    if (!recordOrientation()) throw new Error('방향별 미리보기를 처음부터 다시 여세요.')
    const r = await fetch('/api/admin/play/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, revision, hash, orientation: orientation.current, completed: complete.current, answers }) })
    const data = await r.json()
    if (!r.ok) throw new Error(data.error)
    stop(); setDone(true); setResult(data.recorded ? 'iPad WebKit 방향별 완료를 저장했습니다.' : '흐름은 완료했습니다. iPad WebKit에서 방향별 확인을 추가하세요.')
  }
  return <div className="kids-root"><p className="p-3 text-sm">관리자 미리보기 · 학습 기록·별·숙달을 저장하지 않습니다. <Link className="inline-flex min-h-11 items-center underline" href="/admin/play">작업대로</Link></p>{result && !done && <p role="alert" className="p-3">{result}</p>}{done ? <section className="p-6"><h1>5일과 퀴즈 완료</h1><p>{result}</p><Link className="inline-block min-h-11 p-3 underline" href="/admin/play">작업대로 돌아가기</Link></section> : current ? <main className="kids-world kids-course"><header className="kids-course-header"><Link className="kids-button" href="/admin/play" aria-label="미리보기 나가기"><Home /></Link><span>{cursor + 1}/{activities.length}</span><button className="kids-button" aria-label="안내 듣기" onClick={() => { if (recordOrientation()) void play(current.instructionAudio) }}><Ear /></button></header><section className="kids-activity-stage"><KidsActivityView key={current.id} activity={current} play={src => { if (recordOrientation()) void play(src) }} playingAudio={activeSrc} stopAudio={stop} onComplete={() => { if (!recordOrientation() || complete.current.includes(current.id)) return; complete.current.push(current.id); stop(); setCursor(c => c + 1) }} /></section>{failed && <AudioRecovery onRetry={retry} />}</main> : <KidsUnitQuiz quiz={quiz} onSubmit={submit} refreshAfterSubmit={false} />}</div>
}
