// apps/web/src/components/csat/imprint/GateFilm.tsx
'use client'
// 대문 필름(seq 12 A1 · 시안 §1) — 유형 조각이 흩어졌다가 뿌리 넷으로 모이고, 뿌리마다 동작이 한 번 돈다.
//   유형 이름 · 뿌리 소속 · 뿌리 이름 · 동작 문장은 원장(roots.json)에서 온다(lib/csat/imprint/roots). 수는 센다.
//   「건너뛰기」는 언제나 있다. 모션 줄이기면 조각이 자리를 옮기지 않고(이동 없음) 자막만 차례로 바뀐다.
//   「소리로 듣기」를 켜면 자막이 대문 강의(`method/entry-lecture.json`)로 바뀌고, 장면은 그 말을 다 읽을 만큼 머문다. 켜지 않으면 원장 자막 · 원래 박자 그대로다.
//   소리는 누르기 전에는 내지 않는다(「소리로 듣기」 · FilmNarration 의 speak).
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { IMPRINT_ROOTS, LEDGER_TYPE_COUNT, ROOT_IDS, typeName, type RootId } from '@/lib/csat/imprint/roots'

import { entryCueOf } from '@/lib/csat/method/gate-lectures'

import { speak } from '../flows/FilmNarration'
import { ImprintCaption } from './root-glyph'
import { ToolMini } from './ToolScene'
import g from './gate.module.css'
import s from './imprint.module.css'

/** 장면: 0 모여 있음 · 1 흩어짐 · 2 모임 · 3~6 뿌리 차례 · 7 끝 */
type Beat = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
const LAST: Beat = 7
/** 장면마다 머무는 시간(ms) — 동작 문장은 길어 뿌리 장면을 길게 둔다(합 약 34초) */
const HOLD: Record<Exclude<Beat, 0 | 7>, number> = { 1: 3500, 2: 3500, 3: 6500, 4: 6500, 5: 6500, 6: 6500 }

const ALL_TYPES = IMPRINT_ROOTS.flatMap((r) => r.types.map((t) => ({ t, root: r.id })))
/** 흩어진 차례 — 이름 길이로 섞는다(결정적 · 서버 · 클라이언트 같게) */
const SCATTER = [...ALL_TYPES].sort((a, b) => ((typeName(a.t).length * 7) % 5) - ((typeName(b.t).length * 7) % 5) || a.t.localeCompare(b.t))

/** 손의 수를 우리말 수사로(넷) — 뿌리 수가 바뀌어도 세어서 말한다 */
const KO_N = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯']
export const koCount = (n: number) => KO_N[n] ?? String(n)
/** 매김꼴(네 가지) */
const KO_DET = ['영', '한', '두', '세', '네', '다섯', '여섯']
export const koDet = (n: number) => KO_DET[n] ?? String(n)

export function filmCaption(beat: Beat): string {
  if (beat === 1) return `유형은 ${LEDGER_TYPE_COUNT}개로 보입니다.`
  if (beat === 2) return `그런데 푸는 손은 ${koCount(IMPRINT_ROOTS.length)}뿐입니다.`
  if (beat >= 3 && beat <= 6) {
    const r = IMPRINT_ROOTS[beat - 3]
    return r ? `${r.name}. ${r.act}` : ''
  }
  return `유형이 달라도 손은 같습니다. 이 ${koCount(IMPRINT_ROOTS.length)}을 몸에 붙입니다.`
}

/** 장면 → 대문 강의 큐 이름(대본의 t) */
const CUE_OF: Record<Beat, string> = { 0: 'rest', 1: 'pile', 2: 'sort', 3: 'R1', 4: 'R2', 5: 'R3', 6: 'R4', 7: 'rest' }
export const filmLecture = (beat: Beat): string => entryCueOf(CUE_OF[beat])?.s.join(' ') ?? filmCaption(beat)
const spokenMs = (text: string) => text.length * 160 + 600
const hush = () => { try { window.speechSynthesis?.cancel() } catch { /* 소리 없음 */ } }

const rootOfBeat = (beat: Beat): RootId | null => (beat >= 3 && beat <= 6 ? (ROOT_IDS[beat - 3] ?? null) : null)

export function GateFilm({ autoPlay, onEnd, onSkip }: { autoPlay: boolean; onEnd: () => void; onSkip: () => void }) {
  const calm = useReducedMotion() ?? false
  const [beat, setBeat] = useState<Beat>(0)
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(false)
  const timer = useRef<number | null>(null)
  const clear = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null } }
  useEffect(() => () => { clear(); hush() }, [])

  const play = useCallback(() => { clear(); setBeat(1); setPlaying(true) }, [])
  useEffect(() => { if (autoPlay) play() }, [autoPlay, play])

  // 장면 진행 — 끝 장면에서 멈추고 onEnd
  useEffect(() => {
    if (!playing || beat === 0) return
    if (beat === LAST) {
      const end = () => { setPlaying(false); track({ name: 'csat_imprint', props: { part: 'film', act: 'ended', root: 'none' } }); onEnd() }
      // 소리로 듣는 중이면 마지막 말을 다 듣고 접는다
      if (!sound) { end(); return }
      timer.current = window.setTimeout(end, spokenMs(filmLecture(LAST)))
      return clear
    }
    const base = HOLD[beat as Exclude<Beat, 0 | 7>]
    timer.current = window.setTimeout(() => setBeat((b) => (Math.min(LAST, b + 1) as Beat)), sound ? Math.max(base, spokenMs(filmLecture(beat))) : base)
    return clear
  }, [beat, playing, onEnd, sound])

  const shown = beat === 0 ? LAST : beat
  const caption = sound ? filmLecture(shown) : filmCaption(shown)
  useEffect(() => { if (sound && beat !== 0) speak(caption.replace(/[「」]/g, '')) }, [sound, beat, caption])

  const active = rootOfBeat(beat)
  const scattered = beat === 1
  const layout = calm ? { duration: 0 } : { duration: beat === 1 ? 0.6 : 0.9, ease: [0.6, 0, 0.2, 1] as const }
  const chip = (t: string, i: number) => (
    <motion.span key={t} layoutId={`imprint-film-${t}`} layout="position" transition={{ ...layout, delay: calm || beat === 1 ? 0 : i * 0.022 }} className={s.chip} data-type={t}>
      {typeName(t)}
    </motion.span>
  )
  // 모션 줄이기: 조각을 옮기지 않는다 — 흩어짐 장면도 뿌리 칸에 둔 채 칸을 흐리게만
  const pileOn = scattered && !calm
  const byRoot = useMemo(() => Object.fromEntries(IMPRINT_ROOTS.map((r) => [r.id, r.types])), [])

  return (
    <section className={g.gate} aria-label="대문 필름" data-testid="imprint-film" data-beat={beat} data-playing={playing}>
      <div className={s.stage}>
        <LayoutGroup id="imprint-film">
          <div className={g.pile} aria-hidden="true" data-testid="imprint-film-pile">{pileOn ? SCATTER.map((x, i) => chip(x.t, i)) : null}</div>
          <div className={g.roots}>
            {IMPRINT_ROOTS.map((r) => {
              const dim = scattered || (active !== null && active !== r.id)
              return (
                <div key={r.id} className={g.root} data-dim={dim} data-act={active === r.id} data-testid={`imprint-film-root-${r.id}`}>
                  <h3>{r.name}</h3>
                  {/* 도구 — 제 차례에 움직이고, 지나간 도구는 끝난 자리에 선다 */}
                  <ToolMini root={r.id} step={beat >= 3 && ROOT_IDS.indexOf(r.id) <= beat - 3 ? 3 : 0} />
                  <div className={g.types}>{pileOn ? null : (byRoot[r.id] ?? []).map((t, i) => chip(t, i))}</div>
                </div>
              )
            })}
          </div>
        </LayoutGroup>
      </div>
      <ImprintCaption
        testId="imprint-film-caption"
        action={playing ? undefined : { label: beat === 0 ? '재생' : '다시 보기', onClick: () => { if (beat !== 0) track({ name: 'csat_imprint', props: { part: 'film', act: 'replay', root: 'none' } }); play() }, testId: 'imprint-film-play' }}
      >
        {caption}
      </ImprintCaption>
      <div className={g.row}>
        <button type="button" className={g.skip} onClick={() => { if (sound) hush(); setSound(!sound) }} aria-pressed={sound} data-testid="imprint-film-sound">
          {sound ? '소리 끄기' : '소리로 듣기'}
        </button>
        {beat !== LAST ? (
          <button type="button" className={g.skip} onClick={() => { clear(); setPlaying(false); setBeat(LAST); track({ name: 'csat_imprint', props: { part: 'film', act: 'skipped', root: 'none' } }); onSkip() }} data-testid="imprint-film-skip">
            건너뛰기
          </button>
        ) : null}
      </div>
    </section>
  )
}
