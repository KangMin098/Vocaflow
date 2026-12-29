// apps/web/src/components/kids/papercut/motion/cast/MeetMoment.tsx
// 다음 무리를 만나 한 아이를 고른다. 뽑기가 아니다: 넷이 모두 보이고, 아이가 누른 아이가 된다. 값을 치르거나 잃는 것이 없다.
// 저장하지 않는다. 고른 이름을 onPick 으로 돌려준다. 고르지 않고 닫히면 부모는 첫째(firstOf)로 둔다.
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import type { Fit } from '../castle/gate-scene'
import { STAGE } from '../castle/gate-scene'
import { firstOf, type Group, type Who } from '../grow/cast'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { measureVoice, voiceWindowNow } from '../voice-window'
import { helloLine } from './hello-line'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildMeetScene, standing, type MeetHandle } from './meet-scene'
import '../castle/gate-bridge.css'

/** 처음부터 한 발 나와 있는 아이 */
export const frontOf = (group: Group, order?: readonly Who[]): Who => standing(group, order)[0]

export function MeetMoment({ group, before, order, reduced = false, onReady, onPick, onEnd }: {
  /** 만날 무리(2 = 섬 3 을 마친 뒤 · 3 = 섬 5 를 마친 뒤) */ group: Group
  /** 지금까지의 주인공들, 앞에서부터(growth 의 journey) */ before: readonly Who[]
  /** 넷이 서는 차례(보호자가 넣은 나이대에서). 없으면 정한 차례. 아무도 누르지 않고 넘어가면 맨 앞에 나와 있는 아이가 된다(보이는 아이와 되는 아이가 같다) */ order?: readonly Who[]
  reduced?: boolean; onReady?: () => void
  /** 고른 아이. 한 번만 부른다 */ onPick: (who: Who) => void
  onEnd: () => void
}) {
  const scene = useRef<MeetHandle | null>(null), [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 }), [open, setOpen] = useState(false), /** 장면이 서기 전에는 바탕을 비워, 뒤에 남은 떠나는 장면의 마지막 모습이 그대로 보인다(빈 하늘색이 뜨지 않게) */ [stood, setStood] = useState(false), [who, setWho] = useState<Who>(() => frontOf(group, order)), closed = useRef(false), alive = useRef(true), p = useRef({ onPick, onEnd, onReady, before, order }); p.current = { onPick, onEnd, onReady, before, order }
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  // 새 무리의 첫 말(이야기꾼이 무리마다 다르다). 다 서서 고를 수 있게 된 때에 함께 울린다: 기다리게 하지 않고, 아이가 누르면 그친다
  const hello = useRef(helloLine(group)).current, { play, stop } = useKidsAudio(6000), [words, setWords] = useState<string | null>(null), hushed = useRef(false)
  useEffect(() => { if (hello) void measureVoice(hello.audio) }, [hello])
  const hush = () => { if (hushed.current) return; hushed.current = true; scene.current?.tell(null); setWords(null); stop() }
  const greet = () => {
    const v = hello ? voiceWindowNow(hello.audio) : null
    if (!hello || hushed.current || !v || v.missing) return // 재지 못했으면 소리 없이. 입과 어긋난 말은 틀지 않는다
    let t0: number | null = null; setWords(hello.text); scene.current?.tell({ now: () => (t0 === null ? -1 : (performance.now() - t0) / 1000), talk: v.talk ?? [[v.start, v.end]] })
    void play(v.clip ?? hello.audio, { rate: 1, onEnd: () => { if (alive.current && !hushed.current) { scene.current?.tell(null); setWords(null) } } }).then(() => { t0 = performance.now() })
  }
  const sound = useRef((n: string) => { sfx(n as SfxName) }).current
  const mount = useCallback(async (ctx: SceneContext) => { const s = scene.current = await buildMeetScene(ctx, { group, before: p.current.before, order: p.current.order, onFit: setFit }); return s }, [group])
  const finish = (w: Who) => { if (closed.current) return; closed.current = true; hush(); setOpen(false); p.current.onPick(w); void (scene.current?.done(sound) ?? Promise.resolve()).then(() => { if (alive.current) p.current.onEnd() }) }
  return (
    <div className="gb-root" data-moment="meet" role="group" aria-label="New friends" style={stood ? undefined : { background: 'transparent' }}>
      <PixiStage name="moment-meet" build={mount} reduced={reduced} onReady={() => { setStood(true); p.current.onReady?.(); void scene.current?.enter(sound).then(() => { if (alive.current) { setOpen(true); greet() } }) }} onFallback={() => { if (!closed.current) { closed.current = true; p.current.onPick(firstOf(group)) } p.current.onEnd() }} />
      {!open && !closed.current && <button type="button" className="gb-skip" aria-label="Skip" onClick={() => scene.current?.skip()} />}
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {open && scene.current?.hits.map(h => <button key={h.who} type="button" className="gb-hit" aria-label={leadName(h.who)} aria-pressed={who === h.who} style={{ left: h.box.x, top: h.box.y, width: h.box.w, height: h.box.h }} onClick={() => { hush(); setWho(h.who); scene.current?.choose(h.who, sound) }} />)}
        {open && <button type="button" className="gb-start gb-yes" aria-label="Go" onClick={() => finish(who)}><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 52l16 17 30-36" /></svg></button>}
        <div className="gb-word" lang="en" aria-live="polite" data-on={words ? '' : undefined} style={{ whiteSpace: 'nowrap', fontSize: 56 }}>{words}</div>
      </div>
    </div>
  )
}
