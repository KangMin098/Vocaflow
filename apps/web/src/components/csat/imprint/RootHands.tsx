// apps/web/src/components/csat/imprint/RootHands.tsx
'use client'
// 손으로 해 보는 네 동작(seq 12 A1 · 시안 §2) — 뿌리마다 10초짜리 조작 하나. 재생이 아니라 학습자가 눌러서 끝낸다(원칙 3).
//   예문은 지은 문장(lib/csat/imprint/samples HANDS). 조작 안내는 예문 쪽 글자, 끝난 뒤 자막은 원장 뿌리 이름 · act.
//   R1 조각이 선지 빈 칸으로 건너가 꽂힘 · R2 화살표가 뒤집히고 반대쪽 선지가 지워짐 · R3 받는 말 → 받을 말 선이 그려짐 ·
//   R4 선지 값이 같은 항목 줄에 겹치고 어긋난 값 하나만 주황. 맞고 틀림을 색으로 말하지 않는다(누르면 끝까지 보여 준다).
//   탭은 화살표 키로 옮긴다(roving tabindex). 모션 줄이기면 옮김 · 뒤집힘 없이 끝 상태를 보인다.
import Link from 'next/link'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowRight } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import { IMPRINT_ROOTS, ROOT_IDS, type RootId } from '@/lib/csat/imprint/roots'
import { HANDS, type HandR1, type HandR2, type HandR3, type HandR4 } from '@/lib/csat/imprint/samples'

import home from '../home/home.module.css'
import { ImprintCaption, RootGlyph } from './root-glyph'
import { ToolStage } from './ToolScene'
import g from './gate.module.css'
import s from './imprint.module.css'

const FLY = { duration: 0.85, ease: [0.6, 0, 0.2, 1] as const }

export function handCaption(id: RootId, done: boolean): string {
  const r = IMPRINT_ROOTS.find((x) => x.id === id)
  if (!done) return HANDS[id].ask
  return r ? `${r.name}. ${r.act}` : ''
}

export function RootHands({ done, onDone, firstHref, onFirst }: { done: ReadonlySet<RootId>; onDone: (id: RootId) => void; firstHref: string; onFirst?: () => void }) {
  const [now, setNow] = useState<RootId>(() => ROOT_IDS.find((id) => !done.has(id)) ?? 'R1')
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({})
  const finish = useCallback((id: RootId) => {
    if (done.has(id)) return
    track({ name: 'csat_imprint', props: { part: 'hand', act: 'done', root: id } })
    onDone(id)
  }, [done, onDone])
  const move = (e: KeyboardEvent, id: RootId) => {
    const i = ROOT_IDS.indexOf(id)
    const to = e.key === 'ArrowRight' ? ROOT_IDS[(i + 1) % ROOT_IDS.length] : e.key === 'ArrowLeft' ? ROOT_IDS[(i + ROOT_IDS.length - 1) % ROOT_IDS.length] : e.key === 'Home' ? ROOT_IDS[0] : e.key === 'End' ? ROOT_IDS[ROOT_IDS.length - 1] : null
    if (!to) return
    e.preventDefault()
    setNow(to)
    tabs.current[to]?.focus()
  }
  const all = ROOT_IDS.every((id) => done.has(id))
  return (
    <section className={g.gate} aria-labelledby="imprint-hands-h" data-testid="imprint-hands" data-done={[...done].sort().join(',')} data-all={all}>
      <h2 id="imprint-hands-h" className={g.title}>손으로 해 보는 네 동작</h2>
      <div className={g.tabs} role="tablist" aria-label="네 가지 손동작">
        {IMPRINT_ROOTS.map((r) => (
          <button
            key={r.id}
            ref={(el) => { tabs.current[r.id] = el }}
            type="button"
            role="tab"
            id={`imprint-tab-${r.id}`}
            aria-controls={`imprint-hand-${r.id}`}
            aria-selected={now === r.id}
            tabIndex={now === r.id ? 0 : -1}
            className={g.tab}
            onClick={() => setNow(r.id)}
            onKeyDown={(e) => move(e, r.id)}
            data-testid={`imprint-tab-${r.id}`}
            data-done={done.has(r.id)}
          >
            <span><RootGlyph root={r.id} /></span>
            {r.name}
            {done.has(r.id) ? <span className={g.tabDone}>· 해 봄</span> : null}
          </button>
        ))}
      </div>
      <div className={`${s.stage} ${g.handStage}`} role="tabpanel" id={`imprint-hand-${now}`} aria-labelledby={`imprint-tab-${now}`} data-testid="imprint-hand" data-root={now} data-done={done.has(now)}>
        {now === 'R1' ? <Hand1 x={HANDS.R1 as HandR1} done={done.has('R1')} onDone={() => finish('R1')} />
          : now === 'R2' ? <Hand2 x={HANDS.R2 as HandR2} done={done.has('R2')} onDone={() => finish('R2')} />
          : now === 'R3' ? <Hand3 x={HANDS.R3 as HandR3} done={done.has('R3')} onDone={() => finish('R3')} />
          : <Hand4 x={HANDS.R4 as HandR4} done={done.has('R4')} onDone={() => finish('R4')} />}
        {/* 같은 동작을 하는 도구 — 손을 움직인 뒤에 움직인다(먼저 보여 주지 않는다) */}
        <ToolStage key={now} root={now} open={done.has(now)} />
      </div>
      <ImprintCaption testId="imprint-hand-caption">{handCaption(now, done.has(now))}</ImprintCaption>
      <div className={g.ctaRow}>
        {/* 넷을 다 하면 채운 단추 — 그 전에도 누를 수 있다(§A1) */}
        <Link href={firstHref} className={all ? home.primary : home.secondary} onClick={() => { track({ name: 'csat_imprint', props: { part: 'hand', act: 'first_item', root: 'none' } }); onFirst?.() }} data-testid="imprint-first-item" data-filled={all}>
          첫 문항 열기 <ArrowRight size={14} aria-hidden="true" />
        </Link>
        <span className={`${g.ctaNote} break-keep`} data-testid="imprint-hands-count">{all ? '네 동작을 다 해 봤어요.' : `${ROOT_IDS.length}개 중 ${done.size}개 해 봄`}</span>
      </div>
    </section>
  )
}

function Hand1({ x, done, onDone }: { x: HandR1; done: boolean; onDone: () => void }) {
  const calm = useReducedMotion() ?? false
  return (
    <div className={g.hand}>
      <p className={`${g.do} break-keep`}>{x.ask}</p>
      <p className={s.en}>
        {x.before}
        <button type="button" className={s.frag} data-state={done ? 'ghost' : undefined} onClick={onDone} aria-disabled={done} data-testid="imprint-hand-R1-frag">
          {done ? x.frag : <motion.span layoutId="imprint-hand-r1" transition={calm ? { duration: 0 } : FLY}>{x.frag}</motion.span>}
        </button>
        {x.after}
      </p>
      <div className={g.opt}>
        {x.optLabel} {x.optPre}{' '}
        <span className={g.slot} data-full={done} data-testid="imprint-hand-R1-slot">
          {done ? <motion.span layoutId="imprint-hand-r1" transition={calm ? { duration: 0 } : FLY}>{x.filled}</motion.span> : null}
        </span>
      </div>
    </div>
  )
}

function Hand2({ x, done, onDone }: { x: HandR2; done: boolean; onDone: () => void }) {
  return (
    <div className={g.hand}>
      <p className={`${g.do} break-keep`}>{x.ask}</p>
      <p className={s.en}>
        {x.before} <span className={g.arrow} data-up={done} aria-hidden="true">{done ? '↗' : '↘'}</span>{' '}
        <button type="button" className={s.frag} data-state={done ? 'hit' : undefined} onClick={onDone} aria-disabled={done} data-testid="imprint-hand-R2-turn">{x.turn}</button> {x.after}
      </p>
      <div className={g.opts}>
        <span className={g.o} data-state={done ? 'out' : undefined}>{x.out}</span>
        <span className={g.o} data-state={done ? 'keep' : undefined}>{x.keep}</span>
      </div>
    </div>
  )
}

function Hand3({ x, done, onDone }: { x: HandR3; done: boolean; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const from = useRef<HTMLButtonElement>(null)
  const to = useRef<HTMLSpanElement>(null)
  const [d, setD] = useState('')
  // 받는 말(아래) 윗변 가운데 → 받을 말(위) 아랫변 가운데. 폭이 바뀌면 다시 잰다
  useLayoutEffect(() => {
    if (!done) { setD(''); return }
    const measure = () => {
      const b = box.current?.getBoundingClientRect()
      const a = from.current?.getBoundingClientRect()
      const t = to.current?.getBoundingClientRect()
      if (!b || !a || !t) return
      const x1 = a.left - b.left + a.width / 2, y1 = a.top - b.top, x2 = t.left - b.left + t.width / 2, y2 = t.bottom - b.top
      setD(`M${x1} ${y1}C${x1} ${y1 - 26} ${x2} ${y2 + 26} ${x2} ${y2}`)
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' && box.current ? new ResizeObserver(measure) : null
    if (ro && box.current) ro.observe(box.current)
    return () => ro?.disconnect()
  }, [done])
  return (
    <div className={g.hand}>
      <p className={`${g.do} break-keep`}>{x.ask}</p>
      <div className={g.box} ref={box}>
        <p className={s.en}>{x.givenPre}<span ref={to} className={s.frag} data-state={done ? undefined : 'ghost'}>{x.target}</span>{x.givenPost}</p>
        <p className={s.en}>{x.nextLabel} <button ref={from} type="button" className={s.frag} data-state={done ? 'hit' : undefined} onClick={onDone} aria-disabled={done} data-testid="imprint-hand-R3-anchor">{x.anchor}</button>{x.nextPost}</p>
        <svg className={g.link} data-on={done && d !== ''} aria-hidden="true" data-testid="imprint-hand-R3-link"><path d={d} pathLength={1} /></svg>
      </div>
    </div>
  )
}

function Hand4({ x, done, onDone }: { x: HandR4; done: boolean; onDone: () => void }) {
  const calm = useReducedMotion() ?? false
  return (
    <div className={g.hand}>
      <p className={`${g.do} break-keep`}>{x.ask}</p>
      <dl className={g.rows}>
        {x.rows.map(([k, v], i) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>
              {v}
              {i === x.row && done ? <motion.span layoutId="imprint-hand-r4" transition={calm ? { duration: 0 } : FLY} className={g.bad} data-testid="imprint-hand-R4-bad">≠ {x.value}</motion.span> : null}
            </dd>
          </div>
        ))}
      </dl>
      <div className={g.opt}>
        {x.optLabel} {x.optPre}{' '}
        <button type="button" className={s.frag} data-state={done ? 'ghost' : undefined} onClick={onDone} aria-disabled={done} data-testid="imprint-hand-R4-value">
          {done ? x.value : <motion.span layoutId="imprint-hand-r4" transition={calm ? { duration: 0 } : FLY}>{x.value}</motion.span>}
        </button>
        {x.optPost}
      </div>
    </div>
  )
}
