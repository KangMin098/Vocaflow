// apps/web/src/components/kids/papercut/motion/day/CourseGameOffer.tsx
'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Anchor, Cog, Drama, House, Stamp, TrainFront, X } from 'lucide-react'
import type { KidsCourse } from '@/components/kids/contracts'
import { voiceSrc } from '@/lib/play-content/voice'
import type { MillConnection } from '../blend/SoundMill'
import { PlayGateOffer } from './PlayGateOffer'
import { boxClip, courseGame, type CourseGame } from './course-game'
import { canShowCells } from './course-pictures'
import styles from './course-game.module.css'

const Harbor = dynamic(() => import('../crane/CraneOrder').then(m => m.CraneOrder), { ssr: false })
const PrintShop = dynamic(() => import('../stamp/StampShop').then(m => m.StampShop), { ssr: false })
const Mill = dynamic(() => import('../blend/SoundMill').then(m => m.SoundMill), { ssr: false })
const Room = dynamic(() => import('../castle-room/CastleRoom').then(m => m.CastleRoom), { ssr: false })
const Train = dynamic(() => import('../train/SentenceTrainGame').then(m => m.SentenceTrainGame), { ssr: false })
const Theatre = dynamic(() => import('../shadow/ShadowPlay').then(m => m.ShadowPlay), { ssr: false })
const icons = { Harbor: Anchor, Stamp, Mill: Cog, Room: House, Train: TrainFront, Theatre: Drama }

export function gameMedia(game: CourseGame): string[] {
  if (game.kind === 'Room') return ['/kids/papercut/castle-room/tower.webp',
    '/kids/papercut/castle-room/furniture.webp', '/kids/papercut/friends/squirrel-atlas.webp', ...game.lesson.map(p => voiceSrc(boxClip(p)))]
  if (game.kind === 'Train') return ['rail/valley', 'rail/engine', 'train/cars'].map(n => `/kids/papercut/${n}.webp`).concat(game.lesson.map(l => voiceSrc(l.audio)))
  if (game.kind === 'Theatre') return ['/kids/papercut/castle-room/tower.webp', '/kids/papercut/castle/pip-sit.webp', ...game.lesson.scenes.flatMap(s => [s.image, voiceSrc(s.audio)])]
  if (game.kind === 'Stamp' || game.kind === 'Mill') {
    const stamp = game.kind === 'Stamp'
    const cards = stamp ? game.lesson.pairs.flat() : game.lesson.flat()
    const art = stamp ? ['stamp/scene', 'stamp/die', 'stamp/press', 'prop-butterfly', 'prop-hornbird']
      : ['blend/mill', 'blend/parts', 'prop-hornbird']
    return [...new Set([...art.map(name => '/kids/papercut/' + name + '.webp'), ...cards.flatMap(card =>
      [voiceSrc(card.audio), card.sheet!, ...(stamp ? [voiceSrc('/kids/media/letters/letter-' + card.letter.toLowerCase() + '.wav')] : [])])])]
  }
  if (game.kind === 'Harbor') return ['/kids/papercut/body/body-atlas.webp',
    ...['stage', 'loads', 'parts', 'jib'].map(name => '/kids/papercut/crane/harbor/' + name + '.webp'),
    ...['big', 'small', 'red', 'blue', 'one', 'two'].map(word => voiceSrc('/kids/media/expansion/' + word + '.wav'))]
  return []
}

// 미발행 자료·네트워크 실패 시 마침이나 책을 기다리게 하지 않는다.
function OptionalGame({ game, connection }: { game: Exclude<CourseGame, { kind: 'Bridge' }>; connection?: MillConnection }) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const offer = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useCallback(() => {
    dialog.current?.close()
    setOpen(false)
    offer.current?.focus()
  }, [])
  useEffect(() => {
    if (!open) return
    const hide = () => { if (document.hidden) close() }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', close)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', close)
    }
  }, [open, close])
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 4500)
    void Promise.all(gameMedia(game).map(async src => {
      const res = await fetch(src, { method: 'HEAD', signal: controller.signal })
      const mime = res.headers.get('content-type') ?? ''
      return res.ok && !res.redirected && mime.startsWith(/\.(webp|svg|png)$/.test(src) ? 'image/' : 'audio/')
    })).then(async ok => {
      if (controller.signal.aborted || !ok.every(Boolean)) return
      if (game.kind === 'Mill' && !await canShowCells(game.lesson.flat(), controller.signal)) return
      if (!controller.signal.aborted) setReady(true)
    }).catch(() => undefined).finally(() => window.clearTimeout(timer))
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [game])
  if (!ready) return null
  const Icon = icons[game.kind]
  return <>
    <button ref={offer} className="pg-offer" data-course-game={game.kind} type="button" lang="en"
      onClick={() => { dialog.current?.showModal(); setOpen(true) }}>
      <Icon size={32} aria-hidden="true" />{game.kind}
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-label={game.kind} lang="en"
      onCancel={e => { e.preventDefault(); close() }}>
      {open && <>
        {game.kind === 'Harbor' && <Harbor firstKind={game.firstKind} onExit={close} />}
        {game.kind === 'Stamp' && <PrintShop lesson={game.lesson} onExit={close} />}
        {game.kind === 'Mill' && <Mill connection={connection} lesson={game.lesson} onExit={close} />}
        {game.kind === 'Train' && <Train lesson={game.lesson} onExit={close} />}
        {game.kind === 'Theatre' && <Theatre lesson={game.lesson} onExit={close} />}
        {game.kind === 'Room' && <Room lesson={game.lesson} onExit={close} />}
        <button type="button" aria-label="Close game" className="pg-close" onClick={close}><X size={34} /></button>
      </>}
    </dialog>
  </>
}

// 앱은 최종 자료와 판본이 검증된 수업에만 해당 수업의 연결을 제공한다.
export function CourseGameOffer({ course, childId, gate, connection, knownBefore }: {
  course: KidsCourse; childId: string; gate: boolean; connection?: MillConnection; knownBefore?: readonly string[]
}) {
  const game = useMemo(() => courseGame(course, gate, knownBefore), [course, gate, knownBefore])
  if (!game) return null
  const phonics = game.kind === 'Mill' && game.activity !== undefined
  if (phonics && (!connection || connection.pendingAssessment !== false || connection.course !== course.id
    || connection.revision !== course.revision || connection.activity !== game.activity)) return null
  return <div className={styles.offer} key={course.id + ':' + course.revision}>
    {game.kind === 'Bridge' ? <PlayGateOffer firstKind={game.firstKind} childId={childId} /> : <OptionalGame game={game} connection={phonics ? connection : undefined} />}
  </div>
}
