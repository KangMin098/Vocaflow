// apps/web/src/components/kids/papercut/motion/train/SentenceTrainGame.tsx
// 문장 기차 — 문장을 듣고, 흩어진 칸을 말의 차례대로 이으면 기차가 문장을 싣고 떠난다. 낱말은 그림이 아니라 글자(DOM)다.
// 칸의 색은 놓인 자리로만 정해 차례를 알려 주지 않는다. 틀린 칸은 흔들리고 제자리로 돌아간다. 두 번 헷갈리면 다음 칸이 밝아진다.
'use client'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, Volume2 } from 'lucide-react'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { sfx } from '@/lib/play-content/sfx'
import { HeroFace, PlayTier } from '../play/PlayTier'
import { TrainRound, type TrainAttempt, type TrainLesson } from './round'
import '../../fonts/play-fonts.css'
import { animeNow, newBack } from '../world/anime'
import { gameUrl } from '../world/ground'
import styles from './train.module.css'

type Phase = 'start' | 'listen' | 'choose' | 'retry' | 'go' | 'done'
type Props = { lesson: TrainLesson; onExit?: () => void; onAttempt?: (a: TrainAttempt) => void }
/** 그림판 1536×1024 의 자리: 기관차 앞까지 칸이 선다 */
const TRACK = { x0: 26, x1: 1160, y: 612 }, TRAY = { x0: 60, x1: 1476, y: 884 }
export const slotOf = (i: number, n: number, zone: { x0: number; x1: number } = TRACK) => { const w = Math.min(232, (zone.x1 - zone.x0) / n), left = zone === TRACK ? zone.x1 - w * n : (zone.x0 + zone.x1 - w * n) / 2; return { x: left + w * (i + 0.5), w } }

export function SentenceTrainGame({ lesson, onExit, onAttempt }: Props) {
  const [at, setAt] = useState(0), [phase, setPhase] = useState<Phase>('start'), [, redraw] = useState(0), [wrong, setWrong] = useState<number | null>(null), [drag, setDrag] = useState<{ i: number; dx: number; dy: number } | null>(null)
  const round = useRef<TrainRound>(), { play, stop } = useKidsAudio(7000), timers = useRef(new Set<ReturnType<typeof setTimeout>>()), hold = useRef<{ id: number; i: number; x: number; y: number; k: number; moved: boolean }>(), skipClick = useRef(false), focus = useRef<HTMLButtonElement>(null), keys = useRef(false)
  const later = useCallback((f: () => void, ms: number) => { const t = setTimeout(() => { timers.current.delete(t); f() }, ms); timers.current.add(t) }, [])
  useEffect(() => { const all = timers.current, key = () => { keys.current = true }, touch = () => { keys.current = false }; window.addEventListener('keydown', key); window.addEventListener('pointerdown', touch); return () => { all.forEach(clearTimeout); stop(); round.current = undefined; window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', touch) } }, [stop])
  useEffect(() => { if (keys.current) focus.current?.focus({ preventScroll: true }) }, [phase, at])
  const line = lesson[at], n = line.pieces.length, r = round.current, linked = r?.linked ?? 0

  const say = useCallback((then: () => void) => { const r = round.current; if (!r) return; void play(r.line.audio, { onEnd: ok => { if (round.current !== r) return; if (ok) then(); else setPhase('retry') } }) }, [play])
  const listen = () => { const r = round.current; if (!r || r.done) return; setPhase('listen'); say(() => { r.heard = true; setPhase('choose') }) }
  const begin = (i: number) => { setAt(i); round.current = new TrainRound(lesson[i]); setWrong(null); listen() }
  /** 다 이었다: 문장을 한 번 더 들려주며 떠난다. 소리가 안 나도 떠난다 */
  const leave = () => { const r = round.current; setPhase('go'); sfx('finish'); let gone = false; const next = () => { if (gone || round.current !== r) return; gone = true; later(() => { if (round.current !== r) return; if (at + 1 < lesson.length) begin(at + 1); else setPhase('done') }, 1500) }; if (r) void play(r.line.audio, { onEnd: next }); later(next, 7000) }
  const pick = (i: number) => {
    const r = round.current, got = phase === 'choose' ? r?.pick(i) : null
    if (!r || !got) return
    onAttempt?.(got)
    if (got.picked === got.ask.goal) { sfx('drop'); setWrong(null); redraw(v => v + 1); if (r.done) later(leave, 420) } else { sfx('retry'); setWrong(i); redraw(v => v + 1); later(() => setWrong(w => (w === i ? null : w)), 520) }
  }
  const down = (e: PointerEvent<HTMLButtonElement>, i: number) => { if (!e.isPrimary || e.button !== 0 || hold.current || !r?.enabled(i)) return; skipClick.current = false; e.currentTarget.setPointerCapture(e.pointerId); hold.current = { id: e.pointerId, i, x: e.clientX, y: e.clientY, k: 1536 / e.currentTarget.parentElement!.getBoundingClientRect().width, moved: false } }
  const move = (e: PointerEvent<HTMLButtonElement>, up = false) => {
    const h = hold.current; if (!h || h.id !== e.pointerId) return
    const dx = (e.clientX - h.x) * h.k, dy = (e.clientY - h.y) * h.k; h.moved ||= Math.hypot(dx, dy) > 16
    if (!up) { if (h.moved) setDrag({ i: h.i, dx, dy }); return }
    hold.current = undefined; setDrag(null); skipClick.current = h.moved
    if (h.moved && e.type === 'pointerup' && dy < -90) pick(h.i)
  }
  const fresh = animeNow() || undefined, engine = fresh && { backgroundImage: `url(${gameUrl('/kids/papercut/rail/engine.webp')})` }, cars = fresh && { backgroundImage: `url(${gameUrl('/kids/papercut/train/cars.webp')})` }
  const pc = (v: number, of: number) => `${(v / of) * 100}%`
  return <main className={styles.game} lang="en" aria-label="Sentence train">
    <div className={styles.stage} data-phase={phase} data-new={fresh} style={newBack('valley')}>
      <PlayTier place="valley" />
      {phase === 'start' && <span className={styles.sign}>Train</span>}
      <div className={styles.train} data-go={phase === 'go' || undefined}>
        <span className={styles.engine} style={engine} aria-hidden="true" /><HeroFace className={styles.driver} pose={phase === 'go' || phase === 'done' ? 'mouth-a' : wrong !== null ? 'think' : phase === 'listen' ? 'listen' : 'idle'} /><span className={styles.steam} aria-hidden="true"><i /><i /><i /></span>
      </div>
      {phase !== 'start' && phase !== 'done' && line.pieces.map((word, i) => {
        const on = i < linked, spot = on ? slotOf(i, n) : slotOf(line.shown.indexOf(i), n, TRAY), d = drag?.i === i ? drag : null, hue = line.shown.indexOf(i) % 6
        return <button key={`${at}-${i}`} type="button" className={styles.car} data-on={on || undefined} data-go={(on && phase === 'go') || undefined} data-wrong={wrong === i || undefined} data-hint={r?.hint === i || undefined} disabled={!r?.enabled(i)} ref={!on && line.shown.find(v => v >= linked && r?.enabled(v)) === i ? focus : undefined}
          style={{ ...cars, left: pc(spot.x + (d?.dx ?? 0), 1536), top: pc((on ? TRACK.y : TRAY.y) + (d?.dy ?? 0), 1024), width: pc(spot.w, 1536), transition: d ? 'none' : undefined, backgroundPosition: `${(hue % 3) * 50}% ${hue > 2 ? 100 : 0}%` }}
          onPointerDown={e => down(e, i)} onPointerMove={e => move(e)} onPointerUp={e => move(e, true)} onPointerCancel={e => move(e, true)} onClick={e => { if (e.detail && skipClick.current) { skipClick.current = false; return } pick(i) }}><span data-long={word.length > 6 || undefined}>{word}</span></button>
      })}
      {(phase === 'start' || phase === 'done') && <button type="button" ref={focus} className={styles.go} onClick={() => (phase === 'start' ? begin(0) : onExit ? onExit() : begin(0))}>{phase === 'start' ? 'Play' : onExit ? 'Done' : 'Again'}{phase === 'start' && <ArrowRight aria-hidden="true" />}</button>}
      {phase !== 'start' && phase !== 'done' && phase !== 'go' && <button type="button" className={styles.listen} data-busy={phase === 'listen' || undefined} aria-label={phase === 'retry' ? 'Try again' : 'Listen again'} onClick={listen}><Volume2 aria-hidden="true" /></button>}
    </div>
  </main>
}
