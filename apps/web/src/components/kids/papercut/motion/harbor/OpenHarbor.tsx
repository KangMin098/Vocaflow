// apps/web/src/components/kids/papercut/motion/harbor/OpenHarbor.tsx
// 열린 바다의 항구와 책장. 배(주제)를 누르면 책장이 올라오고, 칸(단계 = 물결 수)마다 표지가 놓인다. 화면에 글과 수가 없다.
// 부모가 하는 일: 콘텐츠 차림표를 themes 로 넘기고, 고른 책을 연다(onBook). 여기서는 읽은 것 · 남은 것 · 누른 수를 모르고 저장하지 않는다.
'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { sfx } from '@/lib/play-content/sfx'
import { STAGE, type Fit } from '../castle/gate-scene'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildHarborScene, type HarborHandle } from './harbor-scene'
import { moored, type HarborTheme } from './plan'
import { WaitStage } from '../wait/WaitStage'
import '../castle/gate-bridge.css'
import styles from './harbor.module.css'

export function OpenHarbor({ themes, at = null, reduced = false, paused, listening, onBook, onTheme, onReady, onFallback }: {
  themes: readonly HarborTheme[]
  /** 책을 읽고 돌아왔을 때 열려 있을 배 */ at?: string | null
  reduced?: boolean; paused?: boolean; listening?: () => boolean
  onBook: (id: string) => void; onTheme?: (id: string | null) => void; onReady?: () => void; onFallback?: (reason: string) => void
}) {
  const docked = useMemo(() => moored(themes), [themes]), scene = useRef<HarborHandle | null>(null), [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 }), [open, setOpen] = useState<string | null>(null), [up, setUp] = useState(false), [ready, setReady] = useState(false), alive = useRef(true), back = useRef<HTMLButtonElement>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildHarborScene(ctx, { themes: docked, onFit: setFit, listening })), [docked]) // eslint-disable-line react-hooks/exhaustive-deps -- listening 은 부를 때 읽는다
  const go = (id: string) => { if (open) return; sfx('swish'); setOpen(id); onTheme?.(id); void scene.current?.open(id).then(() => { if (alive.current) { setUp(true); back.current?.focus({ preventScroll: true }) } }) }
  const leave = () => { sfx('tap'); setUp(false); onTheme?.(null); void scene.current?.open(null).then(() => { if (alive.current) setOpen(null) }) }
  const theme = docked.find(t => t.id === open)
  if (!docked.length) return <div className="gb-root" data-moment="harbor"><WaitStage state="nobook" reduced={reduced} onReady={onReady} /></div> // 아직 떠 있는 배가 없다: 빈 책받침 곁에서 기다린다
  return (
    <div className="gb-root" data-moment="harbor">
      <PixiStage name="open-harbor" build={build} reduced={reduced} paused={paused} onReady={() => { setReady(true); onReady?.(); if (at && docked.some(t => t.id === at)) go(at) }} onFallback={onFallback} />
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {ready && !open && scene.current?.hits.map(h => <button key={h.id} type="button" className="gb-hit" aria-label={docked.find(t => t.id === h.id)?.label} style={{ left: h.box.x, top: h.box.y, width: h.box.w, height: h.box.h }} onClick={() => go(h.id)} />)}
        {theme && <div className={styles.shelf} data-up={up || undefined} role="group" aria-label={theme.label}>
          {theme.levels.slice(0, 4).map((books, i) => <div key={i} className={styles.row} style={{ top: 38 + i * 160 }}>
            {books.map(b => <button key={b.id} type="button" className={styles.book} aria-label={b.title} onClick={() => { sfx('tap'); onBook(b.id) }}><img src={b.cover} alt="" loading="lazy" draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} /></button>)}
          </div>)}
        </div>}
        {theme && <div className={styles.badge} data-up={up || undefined} aria-hidden="true"><img src={theme.picture} alt="" draggable={false} /></div>}
        {theme && <button ref={back} type="button" className={styles.back} data-up={up || undefined} aria-label="Back" onClick={leave}><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M60 24 34 50l26 26" /></svg></button>}
      </div>
    </div>
  )
}
