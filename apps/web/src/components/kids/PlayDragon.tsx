// apps/web/src/components/kids/PlayDragon.tsx
'use client'
// 영어 드래곤: 실제 기록(말하기 = 신뢰, 기억 낱말 = 훈련, 레벨 = 비행)으로만 자라는 동반자.
// DragonPet = 나무 옆 둥지에 사는 드래곤(쓰다듬기 반응 — 성장에 산입하지 않는다, 단계가 오르면 이 기기에서 한 번 변신 연출).
// PlayDragon = 아래 정보 카드(이름·근거·다음 단계까지 남은 실제 횟수). 설계: docs/vocaflow-2.0/PLAY_GROWTH_EVENTS.md §3
import { Heart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DRAGON_STAGES, dragonNext, dragonStage } from '@/lib/play-content/dragon'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { PlayBurst } from './PlayBurst'

interface DragonProps { growth: PlayGrowth; childId?: string; levelOrder?: number | null }

export function DragonPet({ growth, childId, levelOrder }: DragonProps) {
  const now = dragonStage(growth, levelOrder)
  const [pet, setPet] = useState(0)
  const [evolved, setEvolved] = useState(false)
  useEffect(() => {
    if (!childId || !now) return
    const key = `everyen-play-dragon:${childId}`
    try {
      const seen = Number(localStorage.getItem(key) ?? 0)
      if (now.stage > seen) {
        localStorage.setItem(key, String(now.stage))
        if (seen > 0) { setEvolved(true); sfx(now.stage === DRAGON_STAGES.length ? 'roar' : 'hatch') }
      }
    } catch { /* 저장소 없음 */ }
  }, [childId, now?.stage]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pet) return
    const timer = setTimeout(() => setPet(0), 1200)
    return () => clearTimeout(timer)
  }, [pet])
  if (!now) return null
  return <button type="button" className="play-dragon-pet" data-stage={now.stage} data-pet={pet || undefined} data-evolved={evolved || undefined} aria-label={`${now.name} 쓰다듬기`} onClick={() => { setPet(count => count + 1); sfx('chirp') }}>
    <span className="play-dragon-glow" aria-hidden="true" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img key={now.stage} src={`/kids/dragon-${now.stage}.webp`} alt="" draggable={false} />
    {pet > 0 && <span className="play-dragon-hearts" key={pet} aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <Heart key={index} size={20} style={{ '--ht-x': `${10 + index * 18}%`, '--ht-d': `${index * 80}ms` } as React.CSSProperties} />)}</span>}
    {evolved && <PlayBurst big pieces={20} />}
    {evolved && <span className="play-dragon-evolved break-keep" role="status">변신했어요!</span>}
  </button>
}

export function PlayDragon({ growth, levelOrder }: DragonProps) {
  const now = dragonStage(growth, levelOrder)
  if (!now) return null
  const next = dragonNext(growth, levelOrder, now.stage)
  const need = next ? [next.speak > 0 && `말하기 ${next.speak}번`, next.known > 0 && `낱말 ${next.known}개`, next.level > 0 && `레벨 ${next.level} 더`].filter(Boolean).join(' · ') : ''
  return <section className="play-dragon" data-stage={now.stage} aria-label={`영어 드래곤 ${now.name}`}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="play-dragon-face" src={`/kids/dragon-${now.stage}.webp`} alt="" aria-hidden="true" draggable={false} />
    <div className="play-dragon-info">
      <p className="play-dragon-name break-keep"><b>{now.name}</b> <small>{now.stage}/{DRAGON_STAGES.length}</small></p>
      <p className="play-dragon-why break-keep">{now.why}</p>
      <ol className="play-dragon-steps" aria-hidden="true">{DRAGON_STAGES.map((gate, index) => <li key={gate.name} data-done={index < now.stage || undefined} />)}</ol>
      {next && <p className="play-dragon-next break-keep">{next.text}{need && <> — <em>{need}</em></>}</p>}
    </div>
  </section>
}
