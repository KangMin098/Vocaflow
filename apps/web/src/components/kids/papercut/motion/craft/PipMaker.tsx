// apps/web/src/components/kids/papercut/motion/craft/PipMaker.tsx
// 핍 짓기(PLAY_CHARACTER_GROWTH_DESIGN §11) — 배운 낱말로 말을 지으면 그 말대로 된다. 홈의 한 칸.
//   무리 1  낱말 하나씩. 자리마다 하나이고 다시 누르면 벗는다
//   무리 2  한 문장. on · in · under 를 바꾸면 물건의 자리가 바뀌고, with 로 친구를 부른다
//   무리 3  두 문장과 소개 카드
// 채점 · 보상 · 시계가 없다. 아무것도 누르지 않아도 된다. 저장은 부르는 쪽이 기기에만 한다(onSay).
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import '../../fonts/play-fonts.css'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { reducedMotion } from '../../PapercutRoot'
import { type Who } from '../grow/cast'
import { groupAt, type Growth } from '../grow/growth'
import { LeadPicture } from '../grow/LeadPicture'
import type { PlacePicture } from '../grow/progress'
import { PixiStage, type SceneContext } from '../PixiStage'
import { pictureFor, setCraft } from './craft-state'
import { buildMakerStage, type MakerStage } from './maker-stage'
import { COLORS, readSay, wordsOf, type Piece } from './say'
import { canGo, linesFor, pieceLine, rowsOf, settled, tapPiece, tapWord, trayOf, wordLine, type Tile } from './tray'
import styles from './maker.module.css'

const Thumb = ({ p }: { p: PlacePicture }) => typeof p === 'string'
  // eslint-disable-next-line @next/next/no-img-element -- 낱말 그림 한 장
  ? <img className={styles.thumb} src={p} alt="" draggable={false} />
  : <span className={styles.thumb} style={{ backgroundImage: `url(${p.src})`, backgroundSize: `${p.columns * 100}% ${p.rows * 100}%`, backgroundPosition: `${p.columns > 1 ? (p.x / (p.columns - 1)) * 100 : 0}% ${p.rows > 1 ? (p.y / (p.rows - 1)) * 100 : 0}%` }} />
/** 자리 말의 그림: 상자와 공. 글을 못 읽어도 어디인지 보인다 */
const Where = ({ w }: { w: string }) => <svg className={styles.where} viewBox="0 0 40 40" aria-hidden="true">{w === 'in' && <circle cx="20" cy="18" r="8" fill="#e8584a" />}<path d={w === 'on' ? 'M6 22h28v14H6z' : w === 'under' ? 'M6 5h28v14H6z' : 'M6 18h28v18H6z'} fill="#5c86c4" opacity={w === 'in' ? 0.82 : 1} />{w !== 'in' && <circle cx="20" cy={w === 'on' ? 13 : 28} r="8" fill="#e8584a" />}</svg>

export function PipMaker({ growth, words, pictureOf, audioOf, value = '', onSay, onMe, typing = false, paused = false, quiet = false, className }: {
  growth: Growth
  /** 그 아이가 마친 유닛의 낱말(배운 차례대로) */ words: readonly string[]
  /** 낱말 → 그 낱말의 그림 */ pictureOf: (word: string) => PlacePicture | null | undefined
  /** 검증된 녹음. 없으면 소리 없이 된다 */ audioOf?: (word: string) => string | undefined
  /** 이 기기에 두었던 한 줄 */ value?: string
  /** 지은 말 한 줄. 부르는 쪽이 기기에 둔다(서버로 보내지 않는다) */ onSay: (line: string) => void
  /** 곁 친구를 눌러 그 아이로 되돌릴 때. 없으면 누를 수 없다 */ onMe?: (who: Who) => void
  /** 초등 3~4학년: 자판으로도 쓴다 */ typing?: boolean
  paused?: boolean; quiet?: boolean; className?: string
}) {
  const group = groupAt(growth.islandsDone), many = linesFor(group), find = useMemo(() => pictureFor(pictureOf), [pictureOf]), tray = useMemo(() => trayOf(words, growth.islandsDone, w => !!find(w)), [find, growth.islandsDone, words])
  const [line, setLine] = useState(value), [picked, setPicked] = useState<string[]>(() => value.toLowerCase().split(/[^a-z]+/).filter(Boolean)), [pieces, setPieces] = useState<Piece[]>(() => rowsOf(value, many)), [row, setRow] = useState(0), [card, setCard] = useState(false), [reduced, setReduced] = useState<boolean>(), [ok, setOk] = useState(true), [spots, setSpots] = useState<ReturnType<MakerStage['spots']>>([]), [draft, setDraft] = useState('')
  const stage = useRef<MakerStage | null>(null), talking = useRef(false), { play, stop } = useKidsAudio(4000), hush = useRef(quiet); hush.current = quiet
  const by = useMemo(() => ({ words, friends: tray.friends, pictureOf }), [pictureOf, tray.friends, words]), sound = useCallback((n: string) => { if (!hush.current) sfx(n as SfxName) }, [])
  useEffect(() => { setReduced(reducedMotion()) }, []); useEffect(() => () => { stop() }, [stop])
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; setCraft(value, by) } }, [by, value])
  const say = (w: string) => { const clip = quiet ? undefined : audioOf?.(w); if (clip) { talking.current = true; void play(clip, { rate: 1, onEnd: () => { talking.current = false } }) } else sound('tap') }
  const put = (next: string) => { setLine(next); setCraft(next, by); onSay(next) }
  const tap = (t: Tile) => {
    say(t.word)
    if (group === 1) { const n = tapWord(picked, t.word); setPicked(n); put(wordLine(n)); return }
    const n = pieces.map((p, i) => (i === row ? tapPiece(p, t) : p)); if (JSON.stringify(n) === JSON.stringify(pieces)) { stage.current?.puzzle(); return } // 이름씨 없이 자리 말만: 갸웃
    setPieces(n); const l = pieceLine(n); if (l !== line) put(l)
  }
  const write = () => { const text = draft.trim(); if (!text) return; const { look, lost } = readSay(text, new Set(words.map(w => w.toLowerCase())), new Set(tray.friends)); if (lost.length) stage.current?.puzzle(); if (!look.things.length && !look.color && !look.size && !look.friend) return; setPieces(rowsOf(text, many)); put(text) }
  const build = useCallback(async (ctx: SceneContext) => { const s = stage.current = await buildMakerStage(ctx, { speaking: () => talking.current, sound }); const r = s.resize; s.resize = (w, h) => { r?.(w, h); setSpots(s.spots()) }; setSpots(s.spots()); return s }, [sound])
  const all = [...tray.sizes, ...tray.colors, ...tray.nouns]; if (!all.length) return null // 아직 지을 낱말이 없으면 자리를 차지하지 않는다
  const now = pieces[row], on = (t: Tile) => (group === 1 ? picked.includes(t.word) : (now as Record<string, unknown>)[t.kind] === t.word)
  const tile = (t: Tile, off = false) => { const pic = t.kind === 'noun' ? find(t.word) : null; return <button key={t.kind + t.word} type="button" className={styles.tile} data-kind={t.kind} data-on={on(t) || undefined} aria-pressed={on(t)} disabled={off} style={t.kind === 'color' ? { '--ink': `#${COLORS[t.word as keyof typeof COLORS].toString(16).padStart(6, '0')}` } as CSSProperties : undefined} onClick={() => tap(t)}>{pic && <Thumb p={pic} />}{t.kind === 'color' && <i className={styles.dot} />}{t.kind === 'size' && <i className={styles.scale} data-size={t.word} />}{t.kind === 'prep' && <Where w={t.word} />}<b>{t.word}</b></button> }
  const strip = (p: Piece, i: number) => { const w = wordsOf(p, true), q = settled(p) === p; return <button key={i} type="button" className={styles.strip} data-on={i === row || undefined} aria-label={w.join(' ') || 'I have'} onClick={() => setRow(i)}>{(w.length ? w : ['I', 'have']).map((x, n) => x === '.' ? <span key={n} className={styles.stopMark}>.</span> : <span key={n} data-kind={x === p.color ? 'color' : x === p.size ? 'size' : x === p.noun ? 'noun' : x === p.prep || x === p.place ? 'where' : x === p.friend ? 'friend' : undefined}>{x}</span>)}{(!w.length || !q) && <span className={styles.gap} />}{w.length > 0 && q && <span className={styles.stopMark}>.</span>}</button> }
  const said = line.split('.').map(s => s.trim()).filter(Boolean)
  return (
    <div className={`${styles.maker} ${className ?? ''}`} data-pip-maker={group}>
      <div className={styles.stage}>
        {reduced !== undefined && ok && <PixiStage key={`${growth.islandsDone}|${growth.me ?? ''}|${JSON.stringify(growth.picks ?? {})}`} name="pip-maker" build={build} reduced={reduced} paused={paused || card} onFallback={() => setOk(false)} lazy />}
        {ok && onMe && spots.map(s => <button key={s.who} type="button" className={styles.friend} aria-label={leadName(s.who)} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }} onClick={() => { sound('chirp'); onMe(s.who) }} />)}
        {group === 3 && said.length > 1 && <button type="button" className={styles.show} aria-label="Card" onClick={() => { sound('flip'); setCard(true) }}><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="5" width="34" height="38" rx="5" fill="#fffaf0" stroke="#fff" strokeWidth="2" /><circle cx="24" cy="19" r="8" fill="#f28a2e" /><path d="M13 32h22M13 38h15" stroke="#123f47" strokeWidth="3.4" strokeLinecap="round" /></svg></button>}
      </div>
      {group === 1 ? <div className={styles.lines} aria-live="polite"><div className={styles.strip} data-on="">{picked.length ? picked.map(w => <span key={w} data-kind={w in COLORS ? 'color' : undefined}>{w}</span>) : <span className={styles.gap} />}</div></div> : <div className={styles.lines} aria-live="polite">{pieces.map(strip)}</div>}
      <div className={styles.tray}>
        {!!(tray.sizes.length + tray.colors.length) && <div className={styles.rowOf}>{tray.sizes.map(word => tile({ word, kind: 'size' }))}{tray.colors.map(word => tile({ word, kind: 'color' }))}</div>}
        {!!tray.nouns.length && <div className={styles.rowOf}>{tray.nouns.map(word => tile({ word, kind: 'noun' }))}</div>}
        {group > 1 && <div className={styles.rowOf}>{tray.preps.map(word => tile({ word, kind: 'prep' }))}{!!tray.preps.length && <span className={styles.my}>my</span>}{tray.places.map(word => tile({ word, kind: 'place' }, !!now.prep && !canGo(now.prep, word)))}{!!tray.friends.length && <><span className={styles.my}>with the</span>{tray.friends.map(word => <Fragment key={word}>{tile({ word, kind: 'friend' })}</Fragment>)}</>}</div>}
      </div>
      {typing && group > 1 && <form className={styles.write} onSubmit={e => { e.preventDefault(); write() }}><input value={draft} onChange={e => setDraft(e.target.value)} aria-label="Write" lang="en" autoCapitalize="sentences" autoComplete="off" spellCheck={false} maxLength={120} placeholder="I have a red hat." /><button type="submit" aria-label="Go"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-6 6 6-6 6" /></svg></button></form>}
      {card && <div className={styles.veil} role="dialog" aria-label="Card" onClick={() => setCard(false)}><div className={styles.card}><div className={styles.photo}><LeadPicture pose="idle" className={styles.me} /></div><p>{said.map(s => <span key={s}>{s}. </span>)}</p><button type="button" aria-label="Close" onClick={() => { sound('back'); setCard(false) }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div></div>}
    </div>
  )
}
