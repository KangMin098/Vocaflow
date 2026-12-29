// apps/web/src/components/kids/papercut/motion/grow/PipPlace.tsx
// 핍의 자리 — 유닛을 마칠 때마다 배운 낱말 그림이 하나씩 놓이는 집. 한 층이 한 레벨이고 레벨이 오르면 층이 하나 올라간다. 누르면 그림이 폴짝 뛰고 낱말이 뜬다(녹음이 있으면 들린다).
// 몇 개 남았는지 세지 않고, 빈칸을 가리키지 않는다. 홈의 어느 칸에나 놓는다: 너비는 놓인 칸을 따르고, 높이는 층 수가 정한다.
'use client'
import '../../fonts/play-fonts.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { sfx } from '@/lib/play-content/sfx'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { canShowCells } from '../day/course-pictures'
import type { PlaceItem, PlacePicture, PlaceWord } from './progress'
import styles from './grow.module.css'

const SHOW_MS = 1900
type Placed = PlaceWord & { unitId: string; floor: number }
const keyOf = (p: PlacePicture) => (typeof p === 'string' ? p : `${p.src}#${p.y * p.columns + p.x}`)
/** 그림판의 칸은 비어 있을 수 있다(그림이 아직 없는 낱말). 유닛마다 그림이 있고 아직 놓이지 않은 첫 낱말을 놓는다 */
function usePlaced(items: readonly PlaceItem[]): readonly Placed[] {
  const [ink, setInk] = useState<ReadonlyMap<string, boolean>>(new Map())
  useEffect(() => {
    const stop = new AbortController(), cells = new Map(items.flatMap(i => i.words.flatMap(w => (typeof w.picture === 'string' ? [] : [[keyOf(w.picture), w.picture] as const]))))
    void Promise.all([...cells].map(async ([k, p]) => [k, await canShowCells([{ sheet: p.src, cell: p.y * p.columns + p.x }], stop.signal).catch(() => false)] as const)).then(all => { if (!stop.signal.aborted && all.length) setInk(new Map(all)) })
    return () => stop.abort()
  }, [items])
  return useMemo(() => {
    const used = new Set<string>()
    return items.flatMap(({ unitId, floor, words }) => {
      if (words.some(w => typeof w.picture !== 'string' && !ink.has(keyOf(w.picture))) && typeof words[0].picture !== 'string') return [] // 아직 살피는 중
      const w = words.find(x => !used.has(x.word.toLowerCase()) && (typeof x.picture === 'string' || ink.get(keyOf(x.picture)))); if (!w) return []
      used.add(w.word.toLowerCase()); return [{ ...w, unitId, floor }]
    })
  }, [items, ink])
}
function Picture({ of: p }: { of: PlacePicture }) {
  // eslint-disable-next-line @next/next/no-img-element -- 주소가 정해진 작은 투명 그림이라 그대로 쓴다
  if (typeof p === 'string') return <img src={p} alt="" draggable={false} />
  return <span className={styles.cell} style={{ backgroundImage: `url('${p.src}')`, backgroundSize: `${p.columns * 100}% ${p.rows * 100}%`, backgroundPosition: `${(p.x / Math.max(1, p.columns - 1)) * 100}% ${(p.y / Math.max(1, p.rows - 1)) * 100}%` }} />
}
export function PipPlace({ items: given, fresh, quiet = false, className }: { /** placeItems(progress.ts) 가 셈한 것 */ items: readonly PlaceItem[]; /** 방금 놓인 유닛의 id — 한 번 내려앉는다 */ fresh?: string; /** 다른 말이 나오는 동안: 눌러도 소리를 내지 않는다 */ quiet?: boolean; className?: string }) {
  const items = usePlaced(given), [open, setOpen] = useState<{ id: string; n: number } | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(), { play, stop } = useKidsAudio(4000)
  const floors = useMemo(() => { const top = Math.max(0, ...given.map(i => i.floor)); return Array.from({ length: top + 1 }, (_, f) => ({ f: top - f, items: items.filter(i => i.floor === top - f) })).filter(r => r.items.length || r.f === 0) }, [given, items])
  useEffect(() => () => { clearTimeout(timer.current); stop() }, [stop])
  const tap = (i: Placed) => {
    setOpen(o => ({ id: i.unitId, n: (o?.n ?? 0) + 1 })); clearTimeout(timer.current); const close = () => { timer.current = setTimeout(() => setOpen(null), SHOW_MS) }
    if (quiet || !i.audio) { if (!quiet) sfx('tap'); close() } else void play(i.audio, { rate: 1, onEnd: close })
  }
  return (
    <div className={`${styles.place} ${className ?? ''}`} data-pip-place="">
      <div className={styles.roof} aria-hidden="true" />
      <div className={styles.floors}>
        <div className={styles.gable} aria-hidden="true" />
        {floors.map(({ f, items: row }) => (
          <div key={f} className={styles.floor}>
            {row.map((i, c) => {
              const on = open?.id === i.unitId
              return (
                <button key={i.unitId} type="button" className={styles.item} aria-label={i.word} data-fresh={fresh === i.unitId || undefined} data-side={c === 0 ? 'l' : c === 5 ? 'r' : undefined} style={{ '--c': c } as CSSProperties} onClick={() => tap(i)}>
                  <span key={on ? open!.n : 'rest'} className={styles.pic} data-hop={on || undefined}><Picture of={i.picture} /></span>
                  {on && <span key={`w${open!.n}`} className={styles.word}>{i.word}</span>}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className={styles.base} aria-hidden="true" />
    </div>
  )
}
