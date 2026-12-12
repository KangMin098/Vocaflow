// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러난다. 성장에 산입하지 않는다.
import { Award, Landmark } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { buildMuseum, markSeen, museumSeenKey, newlyFilled, parseSeen, type MuseumHallId } from '@/lib/play-content/museum'
import { sfx } from '@/lib/play-content/sfx'
import './play-museum.css'

function readSeen(childId: string): string[] {
  try { return parseSeen(window.localStorage.getItem(museumSeenKey(childId))) } catch { return [] }
}
function writeSeen(childId: string, seen: string[]) {
  try { window.localStorage.setItem(museumSeenKey(childId), JSON.stringify(seen)) } catch { /* 저장 불가: 다음에 다시 비춘다 */ }
}

function CaseArt({ filled }: { filled: boolean }) {
  return <svg className="play-museum-case-art" viewBox="0 0 64 72" aria-hidden="true">
    <rect x="6" y="58" width="52" height="10" rx="2" className="play-museum-plinth" />
    <rect x="10" y="8" width="44" height="50" rx="4" className="play-museum-glass" />
    {filled
      ? <g className="play-museum-gem"><polygon points="32,20 44,32 32,48 20,32" /><polygon points="32,20 38,32 32,48 26,32" className="play-museum-gem-face" /></g>
      : <circle cx="32" cy="34" r="3" className="play-museum-empty-dot" />}
  </svg>
}

/** knownWords: 실제 기억 기록의 낱말 목록이 있을 때만 넘긴다. 없으면 기억한 낱말 수로 채운다. */
export function PlayMuseum({ growth, childId, knownWords = null }: { growth: PlayGrowth; childId?: string; knownWords?: readonly string[] | null }) {
  const museum = useMemo(() => buildMuseum(growth, knownWords), [growth, knownWords])
  const [hall, setHall] = useState<MuseumHallId>('animal')
  const [reveal, setReveal] = useState<string[]>([])
  useEffect(() => {
    if (!childId) return
    const seen = readSeen(childId)
    const fresh = newlyFilled(museum, seen)
    if (!fresh.length) return
    setReveal(fresh)
    const first = museum.halls.find(item => item.slots.some(slot => fresh.includes(slot.id)))
    if (first) setHall(first.id)
    sfx('chime')
    writeSeen(childId, markSeen(seen, fresh))
  }, [childId, museum])
  if (!childId) return null
  const current = museum.halls.find(item => item.id === hall)!
  return <section className="play-museum" aria-labelledby="play-museum-title">
    <h3 id="play-museum-title" className="break-keep"><Landmark size={18} aria-hidden="true" /> 낱말 박물관
      <em className="play-museum-counter">기증 {museum.donated}/{museum.total}</em>
    </h3>
    <div className="play-museum-meter" role="progressbar" aria-label="기증한 낱말" aria-valuemin={0} aria-valuemax={museum.total} aria-valuenow={museum.donated}>
      <span style={{ width: `${(museum.donated / museum.total) * 100}%` }} />
    </div>
    <div className="play-museum-tabs" role="tablist" aria-label="전시실 고르기">
      {museum.halls.map(item => <button key={item.id} type="button" role="tab" aria-selected={hall === item.id} onClick={() => setHall(item.id)} className="break-keep">
        {item.complete && <Award size={14} aria-hidden="true" />}{item.name} <small>{item.filled}/{item.slots.length}</small>
      </button>)}
    </div>
    <div className="play-museum-hall" role="tabpanel" aria-label={current.name}>
      <ul className="play-museum-cases">
        {current.slots.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${index * 120}ms` } : undefined
          return <li key={slot.id} className="play-museum-case" data-filled={slot.filled || undefined} data-reveal={fresh || undefined} style={delay}>
            {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
            <CaseArt filled={slot.filled} />
            <span className="play-museum-label break-keep">{slot.filled ? (slot.word ?? '기억한 낱말') : '빈 진열장'}</span>
          </li>
        })}
      </ul>
      {current.plaque
        ? <p className="play-museum-plaque break-keep"><Award size={18} aria-hidden="true" /> {current.plaque}</p>
        : <p className="play-museum-hint break-keep">낱말을 기억하면 진열장이 하나씩 채워져요</p>}
    </div>
  </section>
}
