// apps/web/src/components/kids/guide/GuideCheck.tsx
'use client'
// A3 짚기 — 확인 활동 여섯(PLAY_GUIDE_LEARNER_DESIGN §4.2). 정답은 화면에 없다: 첫 응답을 한 번만 서버로 보내 채점한다.
// 도움(질문 다시 듣기·자리 모두 깜박이기)을 첫 응답 전에 쓰면 assisted. 결과 뒤에는 빨강·가위표 없이 같은 크기로 마무리한다.
// 누를 때마다 수 이어 세기 소리(계약 판 5 §15 count/1-<n>) — 색인에 없는 수는 화면 수만.
// 핍 판(보완 「핍이 이끄는 방식」): 같은 영어 질문을 한 번 더 들려주고, 셀 것·모을 것 하나(cue)가 깜박인다 — 도움으로 세지 않는다.
// 첫 책에서만(demo) 손가락이 그 자리를 한 번 눌러 보인다. 세기는 자리 목록이 없다(N3) — 그림 아무 데나 눌러 표시를 놓는다.
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Ear, Sparkles, Check } from 'lucide-react'
import type { GuideCheckProps } from './guide-types'
import { countClipSrc } from '@/lib/play-content/voice'
import './guide-check.css'

type Phase = 'doing' | 'sending' | 'done'

export function GuideCheck(props: GuideCheckProps) {
  const { guide, image, imageAlt, pages, lead, play, onFirstResponse, onDone, demo = false } = props
  const [phase, setPhase] = useState<Phase>('doing')
  const [assisted, setAssisted] = useState(false)
  const [blink, setBlink] = useState(false)
  const sent = useRef(false)
  const clip = guide.moments.point?.clip ?? guide.moments.open?.clip ?? null
  const pip = lead === 'pip'
  useEffect(() => { if (pip && clip) play(clip) }, [pip, clip, play])
  const [showDemo, setShowDemo] = useState(demo && pip && !!guide.cue)
  useEffect(() => { if (!showDemo) return; const t = setTimeout(() => setShowDemo(false), 2400); return () => clearTimeout(t) }, [showDemo])

  const send = async (response: string[]) => {
    if (sent.current) return
    sent.current = true
    setPhase('sending')
    try { await onFirstResponse(response, assisted) } finally { setPhase('done') }
  }
  const help = (kind: 'replay' | 'blink') => {
    if (!sent.current) setAssisted(true)
    if (kind === 'replay' && clip) play(clip)
    if (kind === 'blink') { setBlink(true); setTimeout(() => setBlink(false), 1600) }
  }

  const cueOn = pip && phase === 'doing' && !!guide.cue
  const marks = <CueMarks cue={guide.cue} on={cueOn} demo={showDemo} />
  const body = (() => {
    switch (guide.method) {
      case 'tap_count': return <TapCount {...props} marks={marks} blink={blink} disabled={phase !== 'doing'} onSend={send} />
      case 'tap_find': return <TapFind marks={marks} image={image} imageAlt={imageAlt} items={guide.items} blink={blink} disabled={phase !== 'doing'} onSend={send} />
      case 'drag_group': return <DragGroup marks={marks} image={image} imageAlt={imageAlt} items={guide.items} blink={blink} disabled={phase !== 'doing'} onSend={send} />
      case 'page_turn': return <PageTurn pages={pages} from={guide.evidencePage} items={guide.items} disabled={phase !== 'doing'} onSend={send} />
      case 'side_by_side': return <SideBySide image={image} items={guide.items} blink={blink} disabled={phase !== 'doing'} onSend={send} />
      case 'order_scenes': return <OrderScenes items={guide.items} disabled={phase !== 'doing'} onSend={send} />
      default: return null
    }
  })()

  return <section className="guide-check" data-method={guide.method} data-phase={phase} aria-label="확인하기">
    <p className="guide-check-question" lang="en">{guide.questionEn}</p>
    {body}
    {phase === 'doing' && <div className="guide-check-help">
      <button type="button" className="guide-check-help-btn" onClick={() => help('replay')} disabled={!clip} aria-label="질문 다시 듣기"><Ear size={30} aria-hidden /></button>
      {guide.method !== 'page_turn' && guide.method !== 'order_scenes' && <button type="button" className="guide-check-help-btn" onClick={() => help('blink')} aria-label="찾을 자리 보기"><Sparkles size={30} aria-hidden /></button>}
    </div>}
    {phase === 'done' && <button type="button" className="guide-check-next kids-button" onClick={onDone} aria-label="다음"><Check size={34} aria-hidden /></button>}
  </section>
}

interface Common { disabled: boolean; onSend: (response: string[]) => void; marks?: React.ReactNode }

/** 핍 판 깜박임 한 점과 첫 책 손가락 시범 — 그림 틀 안에서 그림 좌표(%)를 따른다. 화면 읽기에는 보이지 않는다. */
function CueMarks({ cue, on, demo }: { cue: { x: number; y: number } | null; on: boolean; demo: boolean }) {
  if (!cue) return null
  return <>
    {on && <span className="guide-check-cue" data-testid="guide-cue" style={{ left: `${cue.x}%`, top: `${cue.y}%` }} aria-hidden />}
    {demo && <span className="guide-check-finger" data-testid="guide-demo" style={{ left: `${cue.x}%`, top: `${cue.y}%` }} aria-hidden>👆</span>}
  </>
}

function Spot({ x, y, on, blink, label, onTap, disabled, mark }: { x: number; y: number; on: boolean; blink: boolean; label: string; onTap: () => void; disabled: boolean; mark?: string }) {
  return <button type="button" className="guide-spot" data-on={on || undefined} data-blink={blink || undefined} style={{ left: `${x}%`, top: `${y}%` }} onClick={onTap} disabled={disabled} aria-pressed={on} aria-label={label}>{mark}</button>
}

function TapCount({ guide, image, imageAlt, disabled, onSend, marks, play }: GuideCheckProps & Common & { blink: boolean }) {
  // 자리 목록 없이 센다: 누른 자리에 차례 표시를 놓고, 표시를 다시 누르면 뺀다.
  const [taps, setTaps] = useState<{ x: number; y: number }[]>([])
  const mark = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (disabled) return
    // 키보드(Enter·Space, detail 0)는 위치가 없다 — 가운데 한 곳에 겹치지 않게 차례로 둘레에 놓는다.
    const keyed = event.detail === 0, i = taps.length, angle = i * 2.4, r = 12 + 6 * Math.floor(i / 6)
    const box = event.currentTarget.getBoundingClientRect()
    const x = keyed ? Math.min(92, Math.max(8, 50 + r * Math.cos(angle))) : box.width ? ((event.clientX - box.left) / box.width) * 100 : 50
    const y = keyed ? Math.min(92, Math.max(8, 50 + r * Math.sin(angle))) : box.height ? ((event.clientY - box.top) / box.height) * 100 : 50
    if (taps.length >= 30) return
    const clip = countClipSrc(taps.length + 1)
    if (clip) play(clip)
    setTaps([...taps, { x, y }])
  }
  return <>
    <div className="guide-check-picture">
      <img src={image} alt={imageAlt} draggable={false} />
      {marks}
      <button type="button" className="guide-check-tap-area" onClick={mark} disabled={disabled} aria-label="그림에서 하나 세기" />
      {taps.map((m, i) => <button key={i} type="button" className="guide-spot" data-on style={{ left: `${m.x}%`, top: `${m.y}%` }} disabled={disabled} onClick={() => setTaps(list => list.filter((_, j) => j !== i))} aria-label={`${i + 1}번째 표시 빼기`}>{i + 1}</button>)}
    </div>
    <p className="guide-check-tally" aria-live="polite"><b>{taps.length}</b></p>
    <div className="guide-check-choices" role="group" aria-label="몇 개였나요">
      {guide.countChoices.map(n => <button key={n} type="button" className="guide-check-choice" disabled={disabled} onClick={() => onSend([String(n)])}>{n}</button>)}
    </div>
  </>
}

function TapFind({ image, imageAlt, items, blink, disabled, onSend, marks }: { image: string; imageAlt: string; items: GuideCheckProps['guide']['items']; blink: boolean } & Common) {
  const [pick, setPick] = useState<string | null>(null)
  return <div className="guide-check-picture">
    <img src={image} alt={imageAlt} draggable={false} />
    {marks}
    {items.map(item => <Spot key={item.id} x={item.x} y={item.y} on={pick === item.id} blink={blink} label={item.label} disabled={disabled} onTap={() => { setPick(item.id); onSend([item.id]) }} />)}
  </div>
}

function DragGroup({ image, imageAlt, items, blink, disabled, onSend, marks }: { image: string; imageAlt: string; items: GuideCheckProps['guide']['items']; blink: boolean } & Common) {
  const [inBasket, setIn] = useState<string[]>([])
  const [held, setHeld] = useState<string | null>(null)
  const basketRef = useRef<HTMLButtonElement>(null)
  const add = (id: string) => setIn(list => list.includes(id) ? list : [...list, id])
  const drop = (id: string, event: ReactPointerEvent) => {
    const box = basketRef.current?.getBoundingClientRect()
    if (box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) { add(id); setHeld(null) }
  }
  return <>
    <div className="guide-check-picture">
      <img src={image} alt={imageAlt} draggable={false} />
      {marks}
      {items.map(item => <button key={item.id} type="button" className="guide-spot" data-on={held === item.id || inBasket.includes(item.id) || undefined} data-blink={blink || undefined}
        style={{ left: `${item.x}%`, top: `${item.y}%` }} disabled={disabled || inBasket.includes(item.id)} aria-label={item.label} aria-pressed={held === item.id}
        onClick={() => setHeld(held === item.id ? null : item.id)} onPointerUp={event => drop(item.id, event)} />)}
    </div>
    <button ref={basketRef} type="button" className="guide-basket" disabled={disabled} onClick={() => { if (held) { add(held); setHeld(null) } }} aria-label={`바구니, ${inBasket.length}개`}>
      <span aria-hidden>🧺</span><b>{inBasket.length}</b>
    </button>
    <button type="button" className="guide-check-choice" disabled={disabled || inBasket.length === 0} onClick={() => onSend([...inBasket].sort())} aria-label="다 모았어요"><Check size={30} aria-hidden /></button>
  </>
}

/** 넘겨 찾기(계약 판 1): 근거 쪽 다음 쪽을 넘겨 본 뒤, 쪽 주석의 이름(pageTurnLabels 와 같은 중복 제거 차례) 가운데 하나를 고른다. */
function PageTurn({ pages, from, items, disabled, onSend }: { pages: GuideCheckProps['pages']; from: number; items: GuideCheckProps['guide']['items'] } & Common) {
  const next = pages.slice(from + 1, from + 3)
  const [shown, setShown] = useState(0)
  const labels = items.filter((item, i) => items.findIndex(other => other.label === item.label) === i)
  const page = next[shown]
  return <div className="guide-check-pages" role="group" aria-label="다음 쪽 넘겨 찾기">
    {page && /* eslint-disable-next-line @next/next/no-img-element */ <img className="guide-check-page" src={page.image} alt={page.imageAlt} draggable={false} />}
    {shown < next.length - 1 && <button type="button" className="kids-button guide-check-turn" disabled={disabled} onClick={() => setShown(n => n + 1)} aria-label="다음 쪽">▶</button>}
    <div className="guide-check-choices">{labels.map(item => <button key={item.id} type="button" className="kids-button" lang="en" disabled={disabled} onClick={() => onSend([item.id])}>{item.label}</button>)}</div>
  </div>
}

function SideBySide({ image, items, blink, disabled, onSend }: { image: string; items: GuideCheckProps['guide']['items']; blink: boolean } & Common) {
  const two = items.slice(0, 2)
  return <div className="guide-check-side" role="group" aria-label="나란히 대어 보기">
    {two.map(item => <button key={item.id} type="button" className="guide-check-side-item" data-blink={blink || undefined} disabled={disabled} onClick={() => onSend([item.id])} aria-label={item.label}>
      <span className="guide-check-crop" style={{ backgroundImage: `url(${image})`, backgroundPosition: `${item.x}% ${item.y}%` }} aria-hidden />
      <span className="guide-check-base" aria-hidden />
    </button>)}
  </div>
}

function OrderScenes({ items, disabled, onSend }: { items: GuideCheckProps['guide']['items'] } & Common) {
  const [order, setOrder] = useState<string[]>([])
  const place = (id: string) => {
    if (order.includes(id)) return
    const next = [...order, id]
    setOrder(next)
    if (next.length === items.length) onSend(next)
  }
  return <>
    <ol className="guide-check-slots" aria-label="차례">{items.map((_, i) => <li key={i} data-filled={order[i] ? true : undefined}>{order[i] ? items.find(item => item.id === order[i])?.label : i + 1}</li>)}</ol>
    <div className="guide-check-choices" role="group" aria-label="장면">
      {items.map(item => <button key={item.id} type="button" className="guide-check-choice" disabled={disabled || order.includes(item.id)} onClick={() => place(item.id)}>{item.label}</button>)}
    </div>
    {order.length > 0 && !disabled && <button type="button" className="guide-check-help-btn" onClick={() => setOrder(order.slice(0, -1))} aria-label="하나 되돌리기">↶</button>}
  </>
}
