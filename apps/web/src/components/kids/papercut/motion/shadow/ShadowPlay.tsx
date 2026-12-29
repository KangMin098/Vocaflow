// apps/web/src/components/kids/papercut/motion/shadow/ShadowPlay.tsx
// 그림자 극장 — 장면 셋을 막에 걸면, 불이 꺼지고 아이가 건 차례대로 한 장면씩 상영한다. 채점하지 않는다: 어떤 차례든 그 차례의 이야기가 된다.
// 위의 귀 단추는 책의 차례로 들려준다. 듣고 놓아도 되고, 먼저 놓고 들어도 된다. 책을 다 읽은 뒤의 다시 말하기(story-theatre)와는 다른 놀이다.
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, RotateCcw, Volume2 } from 'lucide-react'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { sfx } from '@/lib/play-content/sfx'
import { PlayCrowd, PlayTier, usePlayTier } from '../play/PlayTier'
import { toggleScene, type ShadowLesson } from './round'
import '../../fonts/play-fonts.css'
import { newBack } from '../world/anime'
import { picUrl } from '../world/ground'
import styles from './shadow.module.css'

type Props = { lesson: ShadowLesson; onExit?: () => void }
/** 소리가 끝났다는 소식이 없어도 한 장면은 이만큼만 */
const SCENE_LIMIT_MS = 9000

export function ShadowPlay({ lesson, onExit }: Props) {
  const [hung, setHung] = useState<number[]>([]), [show, setShow] = useState<{ how: 'show' | 'listen'; step: number } | null>(null), [ended, setEnded] = useState(false)
  const tier = usePlayTier(), { play, stop } = useKidsAudio(7000), run = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => { run.current++; clearTimeout(timer.current); stop() }, [stop])
  const halt = useCallback(() => { run.current++; clearTimeout(timer.current); stop(); setShow(null) }, [stop])
  /** order 의 장면을 하나씩 들려준다. 소리가 막혀도 다음으로 간다 */
  const tell = (how: 'show' | 'listen', order: readonly number[]) => {
    halt(); setEnded(false); const me = run.current
    const step = (k: number) => {
      if (run.current !== me) return
      if (k >= order.length) { setShow(null); if (how === 'show') { setEnded(true); sfx('finish') } return }
      setShow({ how, step: k }); let gone = false
      const next = () => { if (gone || run.current !== me) return; gone = true; clearTimeout(timer.current); timer.current = setTimeout(() => step(k + 1), how === 'show' ? 900 : 350) }
      timer.current = setTimeout(next, SCENE_LIMIT_MS)
      void play(lesson.scenes[order[k]].audio, { onEnd: ok => { if (ok) next(); else if (run.current === me) { clearTimeout(timer.current); timer.current = setTimeout(next, 1800) } } })
    }
    step(0)
  }
  const touch = (i: number) => { if (show) halt(); setEnded(false); sfx(hung.includes(i) ? 'lift' : 'drop'); setHung(h => toggleScene(h, i)) }
  const full = hung.length === lesson.scenes.length, on = show?.how === 'show' ? hung[show.step] : null, told = show?.how === 'listen' ? show.step : null
  return <main className={styles.game} lang="en" aria-label="Shadow theatre">
    <div className={styles.stage} data-dark={on !== null || undefined} data-tier={tier} style={newBack('theatre')}>
      <PlayTier place="theatre" />{tier === 3 && <span className={styles.beams} aria-hidden="true" />}
      <button type="button" className={styles.listen} aria-label="Listen to the story" data-busy={told !== null || undefined} onClick={() => tell('listen', lesson.scenes.map((_, i) => i))}><Volume2 aria-hidden="true" /></button>
      <div className={styles.screen} aria-hidden="true">{[0, 1, 2].map(i => <i key={i} data-next={(!show && hung.length === i) || undefined} />)}</div>
      {lesson.shown.map((i, tray) => {
        const spot = hung.indexOf(i)
        return <button key={i} type="button" className={styles.card} data-spot={spot < 0 ? undefined : spot} data-tray={tray} data-told={told === i || undefined} data-lit={on === i || undefined} data-off={(on !== null && on !== i) || undefined} aria-label={spot < 0 ? `Picture ${tray + 1}` : `Picture ${tray + 1}, place ${spot + 1}`} aria-pressed={spot >= 0} onClick={() => touch(i)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={picUrl(lesson.scenes[i].image)} alt="" draggable={false} />
        </button>
      })}
      <PlayCrowd className={styles.crowd} />
      {full && !show && <div className={styles.bar}>
        <button type="button" onClick={() => tell('show', hung)}>{ended ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}{ended ? 'Again' : 'Play'}</button>
        {ended && onExit && <button type="button" onClick={onExit}>Done</button>}
      </div>}
    </div>
  </main>
}
