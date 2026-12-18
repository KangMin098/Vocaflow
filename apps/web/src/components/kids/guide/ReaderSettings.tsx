// apps/web/src/components/kids/guide/ReaderSettings.tsx
'use client'
import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from 'react'
import { Speech, Hand, ArrowLeft, MoveHorizontal, MoveVertical, RotateCcw, Check, Focus, Pilcrow, Maximize2, Minimize2, Moon, Settings2, WholeWord, X } from 'lucide-react'
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'

const speeds = [GUIDE_FLOW.slowRate, 1, 1.2]
const rates = Array.from({ length: 21 }, (_, index) => (10 + index) / 20)
const sizes = [1, 1.2, 1.4]
const papers = { white: '흰 바탕', cream: '크림색 바탕', mint: '민트색 바탕', night: '어두운 바탕' } as const
const fonts = { rounded: '둥근 글꼴', serif: '명조 글꼴', mono: '고정폭 글꼴' } as const
type Paper = keyof typeof papers
type Font = keyof typeof fonts
const spacing = [
  { key: 'letters', label: '글자 간격', max: 12, step: 2, icon: 'Aa' },
  { key: 'words', label: '낱말 간격', max: 60, step: 6, icon: 'A B' },
  { key: 'lines', label: '줄 간격', max: 80, step: 10, icon: null },
] as const
const normal = { letters: 0, words: 0, lines: 0 }
const wide = { letters: 4, words: 36, lines: 0 }
type Spacing = typeof normal

function readSpacing(raw: Record<string, unknown>): Spacing {
  const result = { ...(raw.spaced === true ? wide : normal) }
  for (const { key, max, step } of spacing) {
    const value = raw[key]
    if (typeof value === 'number' && value >= 0 && value <= max && value % step === 0) result[key] = value
  }
  return result
}

export function readingSpace({ letters, words, lines }: Spacing) {
  return {
    '--reader-letter-gap': letters / 100 + 'em',
    '--reader-word-gap': words / 100 + 'em',
    '--reader-line-gap': lines / 100 + 'em',
  } as CSSProperties
}

export function speakingRatio(extraTime: boolean) {
  return extraTime ? 2 : GUIDE_FLOW.echoPauseRatio
}

interface Preferences extends Spacing { manualTurns: boolean; extraTime: boolean; focus: boolean; groupFocus: boolean; paper: Paper; font: Font; size: number; speed: number }
const defaults: Preferences = { manualTurns: false, extraTime: false, focus: false, groupFocus: false, paper: 'white', font: 'rounded', ...normal, size: 1, speed: 1 }

function read(key: string | null): Preferences {
  if (!key) return defaults
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      manualTurns: raw.manualTurns === true, extraTime: raw.extraTime === true,
      focus: raw.focus === true, groupFocus: raw.focus !== true && raw.groupFocus === true, ...readSpacing(raw),
      paper: typeof raw.paper === 'string' && Object.hasOwn(papers, raw.paper) ? raw.paper : raw.night === true ? 'night' : 'white',
      font: typeof raw.font === 'string' && Object.hasOwn(fonts, raw.font) ? raw.font : 'rounded',
      size: sizes.includes(raw.size) ? raw.size : 1, speed: rates.includes(raw.speed) ? raw.speed : 1,
    }
  } catch { return defaults }
}

export function useReaderSettings(childId?: string, reviewing = false) {
  const key = childId ? 'everyen-play-reader:v1:' + childId : null
  const [prefs, setPrefs] = useState(() => read(key))
  const speed = useRef(prefs.speed)
  const prior = useRef({ key, reviewing })
  useLayoutEffect(() => {
    const previous = prior.current
    prior.current = { key, reviewing }
    if (previous.key === key && !(previous.reviewing && !reviewing)) return
    const saved = read(key)
    speed.current = saved.speed
    setPrefs(saved)
  }, [key, reviewing])
  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch }
    speed.current = next.speed
    setPrefs(next)
    try { if (key) localStorage.setItem(key, JSON.stringify(next)) } catch { /* 저장소가 닫혀도 현재 책에 적용 */ }
  }
  return { prefs, change, speed }
}

export function ReaderSettings({ prefs, change, audio, echo, text, sentence, groupUnit, expanded, expand, pausedClip }: {
  groupUnit?: string
  pausedClip?: { time: number; duration: number; seek: (seconds: number) => void }
  expanded: boolean; expand?: (value: boolean) => void
  prefs: Preferences; change: (patch: Partial<Preferences>) => void; audio: boolean; echo: boolean; text: boolean; sentence: string
}) {
  const [open, setOpen] = useState(false)
  const [adjust, setAdjust] = useState(false)
  const panel = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { if (open) dialog.current?.showModal() }, [open])
  function close() {
    dialog.current?.close()
    setAdjust(false)
    setOpen(false)
    trigger.current?.focus()
  }
  return <div className="reader-settings">
    <button type="button" ref={trigger} aria-label={expanded ? '읽기 도구 다시 보기' : '읽기 설정'}
      aria-expanded={expanded ? undefined : open} aria-controls={open ? panel : undefined} aria-haspopup={expanded ? undefined : 'dialog'}
      onClick={() => {
        trigger.current?.focus({ preventScroll: true })
        if (expanded) { expand?.(false); return }
        if (open) { close(); return }
        setOpen(true)
      }}>
      {expanded ? <Minimize2 aria-hidden size={32} /> : open ? <X aria-hidden size={32} /> : <Settings2 aria-hidden size={32} />}
    </button>
    {open && <dialog ref={dialog} className="reader-options" aria-label="읽기 환경" id={panel}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
      <header>
        {text && <p className="reader-sample" lang="en" style={{ fontSize: 22 * prefs.size }}><span>{sentence}</span></p>}
        <button type="button" aria-label="설정 닫기" onClick={close}><Check aria-hidden size={34} /></button>
      </header>
      {text && <button type="button" className="reader-space-toggle" aria-expanded={adjust}
        aria-label={adjust ? '읽기 설정으로 돌아가기' : '글자와 낱말, 줄 간격 조절'} onClick={() => setAdjust(!adjust)}>
        {adjust ? <ArrowLeft aria-hidden /> : <><MoveHorizontal aria-hidden /><MoveVertical aria-hidden /></>}
      </button>}
      {adjust && text ? <>
        {spacing.map(({ key, label, max, step, icon }) => <label key={key} className="reader-fine-rate reader-space">
          <span aria-hidden>{icon ?? <MoveVertical />}</span>
          <input type="range" min={0} max={max} step={step} value={prefs[key]} aria-label={label}
            aria-valuetext={prefs[key] ? '글자 크기의 ' + prefs[key] + '% 추가' : '기본'}
            onChange={event => change({ [key]: event.currentTarget.valueAsNumber })} />
          <output aria-hidden>+{prefs[key]}%</output>
        </label>)}
        <button type="button" aria-label="간격 초기화" onClick={() => change(normal)}><RotateCcw aria-hidden /></button>
      </> : <>
      {echo && <div className="reader-turn-options" role="group" aria-label="따라 말할 시간">
        <Speech aria-hidden size={26} color="white" />
        {[false, true].map(extraTime => {
          const ratio = speakingRatio(extraTime)
          return <button type="button" key={ratio} aria-label={`말할 시간은 낭독 길이의 ${ratio}배`}
            aria-pressed={!prefs.manualTurns && prefs.extraTime === extraTime}
            onClick={() => change({ manualTurns: false, extraTime })}>{ratio}×</button>
        })}
        <button type="button" aria-label="말한 뒤 직접 넘기기" aria-pressed={prefs.manualTurns}
          onClick={() => change({ manualTurns: true })}><Hand size={28} aria-hidden /></button>
      </div>}
      {pausedClip && <label className="reader-fine-rate reader-clip-seek">
        <input type="range" min={0} max={pausedClip.duration - 0.05} step={0.05}
          aria-label="멈춘 낭독 위치" aria-valuetext={`${pausedClip.duration.toFixed(2)}초 중 ${pausedClip.time.toFixed(2)}초`}
          value={pausedClip.time} onChange={event => pausedClip.seek(event.currentTarget.valueAsNumber)} />
        <output aria-hidden>{pausedClip.time.toFixed(2)} / {pausedClip.duration.toFixed(2)}s</output>
      </label>}
      {text && <div role="group" aria-label="글꼴">
        {(Object.keys(fonts) as Font[]).map(font => <button key={font} type="button" data-typeface={font} aria-label={fonts[font]}
          aria-pressed={prefs.font === font} onClick={() => change({ font })}><span aria-hidden>Ag</span></button>)}
      </div>}
      {text && <button type="button" aria-label="낱말 간격 넓히기" aria-pressed={prefs.words > 0} onClick={() => change(prefs.words ? { words: 0, letters: 0 } : { words: wide.words, letters: wide.letters })}><WholeWord aria-hidden size={32} /></button>}
      {text && <div role="group" aria-label="글자 크기">
        {sizes.map(size => <button key={size} type="button" aria-label={`글자 크기 ${Math.round(size * 100)}%`} aria-pressed={prefs.size === size}
          onClick={() => change({ size })}><span aria-hidden style={{ fontSize: 22 * size }}>Aa</span></button>)}
      </div>}
      {text && <button type="button" aria-label="한 문장에 집중" aria-pressed={prefs.focus} onClick={() => change({ focus: !prefs.focus, groupFocus: false })}><Focus aria-hidden size={32} /></button>}
      {text && groupUnit && <button type="button" aria-label={groupUnit === '내 구간' ? '내 구간에 집중' : '한 문단에 집중'}
        aria-pressed={prefs.groupFocus} onClick={() => change({ groupFocus: !prefs.groupFocus, focus: false })}><Pilcrow aria-hidden size={32} /></button>}
      <div className="reader-papers" role="group" aria-label="바탕색">
        {(Object.keys(papers) as Paper[]).map(paper => <button key={paper} type="button" data-paper={paper} aria-label={papers[paper]}
          aria-pressed={prefs.paper === paper} onClick={() => change({ paper })}>
          {prefs.paper === paper ? <Check aria-hidden size={30} /> : paper === 'night' ? <Moon aria-hidden size={24} /> : <span aria-hidden>A</span>}
        </button>)}
      </div>
      {audio && <div role="group" aria-label="낭독 속도">{speeds.map(speed => <button key={speed} type="button" aria-pressed={prefs.speed === speed}
        aria-label={`낭독 속도 ${speed}배`} onClick={() => change({ speed })}>{speed}×</button>)}</div>}
      {expand && <button type="button" aria-label="책 크게 보기" onClick={() => { close(); expand(true) }}>
        <Maximize2 aria-hidden size={32} />
      </button>}
      {audio && <label className="reader-fine-rate">
        <input type="range" min={rates[0]} max={rates[rates.length - 1]} step={0.05}
          aria-label="낭독 속도 세밀하게 조절" aria-valuetext={`${prefs.speed}배`} value={prefs.speed}
          onChange={event => change({ speed: event.currentTarget.valueAsNumber })} />
        <output aria-hidden>{prefs.speed}×</output>
      </label>}
      </>}
    </dialog>}
  </div>
}
