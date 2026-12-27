// apps/web/src/components/kids/PlayReview.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { usePlayNav } from '@/lib/play-port/nav'
import { RotateCcw, Volume2, X } from 'lucide-react'
import { KidsActivityView } from './Activities'
import { KidsFigure } from './KidsFigure'
import type { KidsActivity, KidsAttempt, KidsWord } from './contracts'
import { track } from '@/lib/analytics/client'
import type { MetScene } from '@/app/kids/_data/guide-server'

export type { MetScene }

/** 정답 위치가 늘 같지 않게, 그러나 렌더마다 바뀌지 않게 낱말로 정한 순서. */
function stableOrder(words: KidsWord[], seed: string): KidsWord[] {
  const score = (value: string) => [...(value + seed)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
  return [...words].sort((a, b) => score(a.word) - score(b.word))
}

export function reviewActivity(target: KidsWord, pool: KidsWord[], count: 2 | 3 | 4 = 3): KidsActivity {
  const foils = stableOrder(pool.filter(word => word.word !== target.word), target.word).slice(0, count - 1)
  return { id: `review-${target.word}`, kind: 'listen', instruction: '소리를 듣고 맞는 그림을 골라요.', instructionAudio: '/kids/media/curriculum/listen.wav', target, choices: stableOrder([target, ...foils], `${target.word}:order`) } as KidsActivity
}

/**
 * 다시 만나기 유형 섞기(Duolingo 연습 유형 섞기의 아이판): 같은 날 두 번째 낱말은 「읽고 고르기」로 만난다.
 * 응답은 똑같이 고른 낱말 하나라 서버 판정·기록은 그대로다. 글자 낱말(3~8자 소문자)만 읽기로 바꾼다.
 */
export function reviewActivityAt(target: KidsWord, pool: KidsWord[], count: 2 | 3 | 4, position: number): KidsActivity {
  const listen = reviewActivity(target, pool, count)
  if (position % 2 === 0 || listen.kind !== 'listen' || !/^[a-z]{3,8}$/.test(target.word)) return listen
  return { id: listen.id, kind: 'read-pick', instruction: '낱말을 읽고 맞는 그림을 골라요.', instructionAudio: listen.instructionAudio, target, choices: listen.choices }
}

/** 다시 만나기(FSRS): 잊을 때가 된 낱말을 듣고 고른다. 첫 응답만 서버가 판정·기록한다. */
export function PlayReview({ due, pool, choices, scenes = [], play, stop, onSubmit }: { due: KidsWord[]; pool: KidsWord[]; choices?: Record<string, 2 | 3 | 4>; scenes?: MetScene[]; play: (src: string) => void; stop: () => void; onSubmit: (word: string, choice: string, scene?: number) => Promise<{ correct: boolean }> }) {
  const router = usePlayNav()
  const dialog = useRef<HTMLDialogElement>(null)
  const [target, setTarget] = useState<KidsWord | null>(null)
  const [error, setError] = useState(false)
  const [scene, setScene] = useState<MetScene | null>(null)
  useEffect(() => { if (target && dialog.current && !dialog.current.open) dialog.current.showModal?.() }, [target])
  useEffect(() => { if (scene && dialog.current && !dialog.current.open) dialog.current.showModal?.() }, [scene])
  const close = () => { stop(); dialog.current?.close(); setTarget(null); setScene(null); setError(false) }
  const pictures = due.length > 0 && pool.length >= 3
  if (!pictures && !scenes.length) return null
  async function pickScene(index: 0 | 1) {
    if (!scene) return
    try { await onSubmit(scene.word, scene.word, index); close(); router.refresh() } catch { setError(true) }
  }
  async function complete(attempt: KidsAttempt) {
    const choice = attempt.firstResponse?.[0]
    if (!target || !choice) { close(); return }
    try { await onSubmit(target.word, choice); close(); router.refresh() } catch { setError(true) }
  }
  return <div className="play-review" role="group" aria-label="다시 만나기 낱말">
    <span className="play-review-title" lang="en">Review</span>
    {pictures && due.map(word => <button key={word.word} type="button" className="play-review-word" aria-label={`${word.ko} 다시 만나기`} onClick={() => { setTarget(word); track({ name: 'kids_action', props: { action: 'review_listen', activity: 'none' } }) }}><KidsFigure word={word} size={56} /><span lang="en" aria-hidden="true">{word.word}</span></button>)}
    {scenes.map(item => <button key={`scene-${item.word}`} type="button" className="play-review-word play-review-scene" aria-label={`${item.word} — 장면으로 다시 만나기`} onClick={() => { setScene(item); if (item.sound) play(item.sound); track({ name: 'kids_action', props: { action: 'review_listen', activity: 'none' } }) }}><Volume2 size={40} aria-hidden /><span lang="en" aria-hidden="true">{item.word}</span></button>)}
    <dialog ref={dialog} className="play-space play-review-dialog" aria-label="다시 만나기" onCancel={close}>
      <header className="play-space-header"><span className="play-review-title" lang="en">Review</span><button className="kids-button" aria-label="닫기" onClick={close}><X size={36} /></button></header>
      {target && <div className="kids-world kids-course" data-scene="listen"><KidsActivityView key={target.word} activity={reviewActivityAt(target, pool, choices?.[target.word] ?? 3, due.findIndex(word => word.word === target.word))} play={play} stopAudio={stop} onComplete={complete} /></div>}
      {scene && <div className="play-review-scenes" role="group" aria-label={`${scene.word} 이 나온 장면 고르기`}>
        {scene.sound && <button type="button" className="kids-button play-review-scene-listen" aria-label={`${scene.word} 다시 듣기`} onClick={() => play(scene.sound!)}><Volume2 size={36} aria-hidden /></button>}
        <span lang="en" className="play-review-scene-word">{scene.word}</span>
        {scene.images.map((src, index) => <button key={src + index} type="button" className="play-review-scene-choice" aria-label={`장면 ${index + 1}`} onClick={() => void pickScene(index as 0 | 1)}><img src={src} alt="" /></button>)}
      </div>}
      {error && <p className="kids-audio-error" role="alert"><RotateCcw size={32} aria-hidden /><span className="kids-sr">저장하지 못했어요. 다음에 다시 만나요.</span></p>}
    </dialog>
  </div>
}
