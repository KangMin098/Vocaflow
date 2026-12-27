// apps/web/src/components/kids/papercut/motion/grow/PipTricks.tsx
// 재주 — 배운 동사 낱말을 누르면 핍이 그 동작을 한다. 가진 물건이 넷 이상이면 걸이에 남은 것이 걸리고, 누르면 바꿔 지닌다(이 화면에서만. 저장하지 않는다).
// 홈의 어느 칸에나 놓는다. 녹음은 넘겨받은 것만 튼다: 없으면 낱말과 동작만 나온다.
'use client'
import '../../fonts/play-fonts.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { sfx } from '@/lib/play-content/sfx'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { reducedMotion } from '../../PapercutRoot'
import { PixiStage, type SceneContext } from '../PixiStage'
import { ownedKeepsakes, restingKeepsakes, WORN_LIMIT, wornKeepsakes, type Growth, type Keepsake } from './growth'
import { buildTrickStage, rack, type TrickStage } from './trick-stage'
import { learnedTricks, type TrickWord } from './tricks'
import styles from './grow.module.css'

const NAME: Readonly<Record<Keepsake, string>> = { conch: 'shell', pencil: 'pencil', bell: 'bell', bag: 'bag', cap: 'cap', cape: 'cape' }
export function PipTricks({ growth, audioOf, cue, paused = false, quiet = false, className }: {
  growth: Growth
  /** 그 동사의 검증된 녹음. 없으면 undefined */ audioOf?: (word: TrickWord) => string | undefined
  /** 밖에서 시키는 재주(아이가 말한 뒤 등). n 이 바뀔 때마다 한 번 */ cue?: { word: TrickWord; n: number }
  /** 화면이 덮였을 때 */ paused?: boolean
  /** 다른 말이 나오는 동안: 눌러도 소리를 내지 않는다 */ quiet?: boolean
  className?: string
}) {
  const words = useMemo(() => learnedTricks(growth.levelsDone).reverse(), [growth.levelsDone]), [now, setNow] = useState<TrickWord | null>(null), [reduced, setReduced] = useState<boolean>(), [ok, setOk] = useState(true), [w, setW] = useState(0)
  const [pick, setPick] = useState<Keepsake[] | null>(null), worn = useMemo(() => wornKeepsakes(growth.islandsDone, pick ?? undefined), [growth.islandsDone, pick]), rest = useMemo(() => restingKeepsakes(growth.islandsDone, worn), [growth.islandsDone, worn])
  const stage = useRef<TrickStage | null>(null), box = useRef<HTMLDivElement>(null), turn = useRef(0), talking = useRef(false), { play, stop } = useKidsAudio(4000), look = useRef({ worn, rest }); look.current = { worn, rest }
  useEffect(() => { setReduced(reducedMotion()); const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(el); return () => { o.disconnect() } }, [])
  useEffect(() => () => { stop() }, [stop])
  useEffect(() => { stage.current?.wear(worn, rest) }, [worn, rest])
  const build = useCallback(async (ctx: SceneContext) => { const s = stage.current = await buildTrickStage(ctx, { ...look.current, speaking: () => talking.current }); s.wear(look.current.worn, look.current.rest); return s }, [])
  const act = useCallback((word: TrickWord) => {
    const n = ++turn.current; setNow(word); const clip = quiet ? undefined : audioOf?.(word)
    if (clip) { talking.current = true; void play(clip, { rate: 1, onEnd: () => { talking.current = false } }) } else if (!quiet) sfx('tap')
    void (stage.current?.play(word) ?? Promise.resolve()).then(() => { if (turn.current === n) setNow(null) })
  }, [audioOf, play, quiet])
  const last = useRef<number>(); useEffect(() => { if (cue && last.current !== cue.n && words.includes(cue.word)) { last.current = cue.n; act(cue.word) } }, [act, cue, words])
  const change = (k: Keepsake) => { if (!quiet) sfx('tap'); setPick([...worn.slice(worn.length >= WORN_LIMIT ? 1 : 0), k]) }
  if (!words.length && !ownedKeepsakes(growth.islandsDone).length) return null // 아직 배운 동사가 없으면 자리를 차지하지 않는다
  const r = rack(w)
  return (
    <div className={`${styles.tricks} ${className ?? ''}`} data-pip-tricks="">
      <div ref={box} className={styles.stage}>
        {reduced !== undefined && ok && <PixiStage name="pip-tricks" build={build} reduced={reduced} paused={paused} onFallback={() => setOk(false)} lazy />}
        {ok && w > 0 && rest.slice(0, 4).map((k, i) => { const p = r.at(i), s = Math.max(48, r.size * 1.2); return <button key={k} type="button" className={styles.peg} aria-label={NAME[k]} style={{ left: p.x - s / 2, top: p.y - s * 0.1, width: s, height: s }} onClick={() => change(k)} /> })}
        <div className={styles.say} aria-live="polite" data-on={now ? '' : undefined}>{now}</div>
      </div>
      <div className={styles.tags}>{words.map((word, i) => <button key={word} type="button" className={styles.tag} data-now={now === word || undefined} data-tone={(words.length - 1 - i) % 4} onClick={() => act(word)}>{word}</button>)}</div>
    </div>
  )
}
