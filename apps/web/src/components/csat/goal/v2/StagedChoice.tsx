// apps/web/src/components/csat/goal/v2/StagedChoice.tsx
'use client'
//
// 꼭지 풀이의 단계 재생(학습지도 새 화면 · DcpPlayer stage prop 으로만 들어간다).
//   · 풀기 전: 판단 단계를 지문 바로 위에 — 누르면 지문에서 볼 곳만 밝아지고 나머지는 흐려진다. 답은 말하지 않는다.
//     누른 것은 채점 · 판정 · 기록 어디에도 들어가지 않는다(화면 상태뿐).
//   · 틀린 뒤: 지문을 그대로 두고 한 번에 한 덩어리 — ① 고른 선지와 정답 나란히 ② 정답의 까닭 ③ 고른 선지 설명 ④ 나머지는 누른 것만.
//     해설은 글자를 바꾸지 않고 자르기만 한다(stagedRead.splitExplanation). 못 자르면 한 덩어리.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react'
import { Check, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { PassageBody, DcpChoiceItem } from '@/components/practice/DcpItems'
import type { DcpStage } from '@/components/practice/DcpPlayer'
import { pickExplanationText, type DcpChoicePayload, type DcpItem } from '@/lib/learner/dcp'
import { isBankChoiceDcpType, isChoiceDcpType } from '@/lib/learner/dcp-types'
import { judgmentRoute } from './judgment-routes'
import { isUnderlineChoiceDcpType } from '@/lib/learner/dcp-underline'
import { otherWrongOf, StagedWrongOther } from './StagedWrongOther'
import type { GuideLecture } from '@/lib/csat/lecture/types'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'
import { L5_PRESENT } from './JudgmentRouteV2'
import { circled, evidenceQuotesOf, guideRegionsOf, referentRanges, piecesOf, quoteRanges, readEvidenceQuotes, splitExplanation, type EvidenceQuote, type GuideRegion, type Range } from './stagedRead'
import s from './staged.module.css'

/** 이 꼭지 유형의 첫 문항으로 볼 곳을 정할 수 있는가 — 안 되면 BankLessonRunner 가 예전 접힌 판단 순서를 그린다 */
export function guidedFor(itemType: string, items: readonly DcpItem[]): boolean {
  const it = items.find((i) => isChoiceDcpType(i.type) || isBankChoiceDcpType(i.type))
  return !!judgmentRoute(itemType) && !!it && guideRegionsOf(it.type, it.payload as DcpChoicePayload) !== null
}

/** 학습지도 꼭지 화면의 단계 재생 — 선택지 문항만. 밑줄 · 순서 · 넣기 문항은 null(기본 화면) */
export function lessonStage(lecture: GuideLecture | null = null): DcpStage {
  return {
    answer: (item, ctx) => {
      if (!(isChoiceDcpType(item.type) || isBankChoiceDcpType(item.type))) return null
      const payload = item.payload as DcpChoicePayload
      const regions = guideRegionsOf(item.type, payload)
      const route = judgmentRoute(item.type)
      if (!regions || !route) return null
      return <StagedAnswer key={item.id} payload={payload} regions={regions} steps={route.steps} detail={route.detail} submitting={ctx.submitting} onSubmit={ctx.onSubmit} lecture={lecture} />
    },
    wrong: (item, ctx) => {
      // 밑줄 고르기 · 순서 · 넣기 — 같은 차례(지문 남김 → 나란히 → 까닭). 그릴 수 없는 자료면 null(기본 화면)
      if (isUnderlineChoiceDcpType(item.type) || item.type === 'order' || item.type === 'insert') {
        return otherWrongOf(item, ctx) ? <StagedWrongOther key={`${item.id}-${ctx.result.attemptId ?? ''}`} item={item} ctx={ctx} /> : null
      }
      if (!(isChoiceDcpType(item.type) || isBankChoiceDcpType(item.type)) || !ctx.result.answerKey) return null
      const key = ctx.result.answerKey
      const answer = Number(isBankChoiceDcpType(item.type) ? key.position : key.answer)
      if (!Number.isInteger(answer) || answer < 1 || answer > 5) return null
      const payload = item.payload as DcpChoicePayload
      // 근거 구절 — 틀린 뒤에 서버가 준 정답 키에서만 읽는다(풀기 전 answer 쪽은 이 자료를 받지도 쓰지도 않는다)
      const evidence = evidenceOf(key, payload.passage)
      return <StagedWrong key={`${item.id}-${ctx.result.attemptId ?? ''}`} payload={payload} answer={answer} mine={Number(ctx.submitted?.choice)} explanation={pickExplanationText(key)} evidence={evidence} titleRef={ctx.titleRef} causes={ctx.causes} next={ctx.next} />
    },
  }
}

/** 틀린 뒤 근거 구절 — 저장된 answer_key.evidence_quotes(지문 자리 · 글자를 다시 재서 맞는 줄만)가 있으면 그것,
 *  없으면 같은 공용 규칙(evidenceQuotesOf)으로 해설에서 바로 뽑는다(같은 함수 · 같은 결과 — 저장은 미리 잰 것일 뿐). 해설이 없으면 [] */
export function evidenceOf(key: Record<string, unknown>, passage: string): EvidenceQuote[] {
  return readEvidenceQuotes(key.evidence_quotes, passage) ?? evidenceQuotesOf(pickExplanationText(key), passage)
}

/** 지문 — lit 가 있으면 그 밖은 흐리게(dim) 또는 그 안을 표시(mark). 밑줄 구절은 늘 밑줄 */
function LitPassage({ payload, lit, mode, label }: { payload: DcpChoicePayload; lit: Range[] | null; mode: 'dim' | 'mark'; label: string }) {
  // 지칭 표시((a)~(e))가 있는 지문 — 표시를 잃지 않고 같은 자리 규칙(referentRanges)으로 밝히기 · 표시. 지칭어를 하나도 못 찾으면 원래 그림 그대로
  const refs = payload.marks ? referentRanges(payload.passage, payload.marks) : []
  if (payload.marks && refs.length === 0) return <PassageBody passage={payload.passage} underline={payload.underline} marks={payload.marks} />
  if (refs.length > 0) return <ReferLitPassage passage={payload.passage} refs={refs} lit={lit} mode={mode} label={label} />
  const at = payload.underline ? payload.passage.indexOf(payload.underline) : -1
  const under: Range | null = at >= 0 && payload.underline ? [at, at + payload.underline.length] : null
  const active = lit && lit.length > 0 ? lit : null
  const pieces = piecesOf(payload.passage, mode === 'dim' ? (lit ? lit : null) : active, under)
  let offset = 0
  return (
    <div className={s.passage} aria-label={label} data-testid="staged-passage" data-lit={lit ? String(lit.length) : 'none'}>
      {pieces.map((p, i) => {
        const start = offset
        offset += p.text.length
        const cls = [p.under ? s.under : '', mode === 'dim' ? (lit === null ? '' : p.lit ? s.lit : s.dim) : ''].filter(Boolean).join(' ') || undefined
        if (mode === 'mark' && active && p.lit) return <mark key={i} className={[s.mark, p.under ? s.under : ''].filter(Boolean).join(' ')} data-testid="staged-quote" data-start={start}>{p.text}</mark>
        return <span key={i} className={cls} data-lit={mode === 'dim' && lit !== null ? String(p.lit) : undefined}>{p.text}</span>
      })}
    </div>
  )
}

/** 지칭 지문 — 지칭어마다 「(a) 」 표시와 밑줄은 늘 그대로, 그 위에 밝히기(dim) · 인용 표시(mark) */
function ReferLitPassage({ passage, refs, lit, mode, label }: { passage: string; refs: { start: number; end: number; label: string }[]; lit: Range[] | null; mode: 'dim' | 'mark'; label: string }) {
  const active = lit && lit.length > 0 ? lit : null
  const cuts = new Set<number>([0, passage.length])
  for (const [a, b] of (mode === 'dim' ? lit : active) ?? []) { cuts.add(a); cuts.add(b) }
  for (const r of refs) { cuts.add(r.start); cuts.add(r.end) }
  const pts = [...cuts].filter((x) => x >= 0 && x <= passage.length).sort((a, b) => a - b)
  const out: ReactNode[] = []
  for (let i = 0; i + 1 < pts.length; i++) {
    const [st, en] = [pts[i]!, pts[i + 1]!]
    if (en <= st) continue
    const text = passage.slice(st, en)
    const inLit = (lit ?? []).some(([a, b]) => a <= st && en <= b)
    const ref = refs.find((r) => r.start <= st && en <= r.end) ?? null
    const head = ref && ref.start === st ? <strong className="font-[700]">{ref.label} </strong> : null
    if (mode === 'mark' && active && inLit) out.push(<span key={st}>{head}<mark className={ref ? `${s.mark} ${s.under}` : s.mark} data-testid="staged-quote" data-start={st}>{text}</mark></span>)
    else {
      const cls = mode === 'dim' && lit !== null ? (inLit ? s.lit : s.dim) : undefined
      out.push(<span key={st} className={cls} data-lit={mode === 'dim' && lit !== null ? String(inLit) : undefined} data-ref={ref?.label}>{head}{ref ? <span className={s.under}>{text}</span> : text}</span>)
    }
  }
  return <div className={s.passage} aria-label={label} data-testid="staged-passage" data-refer="true" data-lit={lit ? String(lit.length) : 'none'}>{out}</div>
}

function StagedAnswer({ payload, regions, steps, detail, submitting, onSubmit, lecture = null }: { payload: DcpChoicePayload; regions: [GuideRegion, GuideRegion, GuideRegion]; steps: readonly string[]; detail: readonly string[]; submitting: boolean; onSubmit: (a: { choice: number }) => void; lecture?: GuideLecture | null }) {
  const [step, setStep] = useState<number | null>(null)
  const r = step === null ? null : regions[step]!
  const guide = (
    <div className={s.guide} data-testid="staged-guide" data-step={step ?? 'none'}>
      {/* 길 강의 L5 — 그 유형의 첫 꼭지일 때만(BankLessonRunner l5Of) 글자 링크 · 판단 단추가 강의의 대상 */}
      {lecture && <GuideLecturePlayer lecture={lecture} present={L5_PRESENT} testid="lecture-l5" />}
      <ul className={s.steps} aria-label="판단 순서 — 누르면 지문에서 볼 곳이 밝아져요">
        {steps.map((label, i) => (
          <li key={label}>
            <button type="button" className={s.step} aria-pressed={step === i} onClick={() => setStep(step === i ? null : i)} data-testid={`staged-step-${i}`} data-lecture-target={lecture ? `lesson:route:${i + 1}` : undefined}>
              <small>판단 {i + 1}</small>{label}
            </button>
          </li>
        ))}
      </ul>
      <p className={s.line} aria-live="polite" data-testid="staged-guide-line">{step === null ? '단계를 누르면 지문에서 볼 곳만 밝아져요.' : detail[step]}</p>
      <p className={s.muted}>눌러 본 것은 풀이 · 실력 확인으로 세지 않아요.</p>
    </div>
  )
  return (
    <DcpChoiceItem
      payload={payload}
      submitting={submitting}
      onSubmit={(a) => onSubmit(a)}
      guide={guide}
      passageView={<LitPassage payload={payload} lit={r ? r.passage : null} mode="dim" label="지문" />}
      dim={r ? { choices: !r.choices, summary: !r.summary } : null}
    />
  )
}

type Chunk = 'pair' | 'why' | 'mine' | 'others'
const CHUNK_LABEL: Record<Chunk, string> = { pair: '나란히', why: '정답의 까닭', mine: '내가 고른 선지', others: '나머지 선지' }

/** 틀린 뒤 덩어리 차례 — 자료가 있는 것만(순수 · 테스트용) */
export function wrongChunksOf(explanation: string | null, answer: number, mine: number): { chunks: Chunk[]; split: ReturnType<typeof splitExplanation>; others: number[] } {
  const split = splitExplanation(explanation)
  const chunks: Chunk[] = ['pair']
  if (explanation) chunks.push('why')
  const others = split ? [1, 2, 3, 4, 5].filter((n) => n !== answer && n !== mine && split.choices[n] !== undefined) : []
  if (split && Number.isInteger(mine) && split.choices[mine] !== undefined && mine !== answer) chunks.push('mine')
  if (others.length > 0) chunks.push('others')
  return { chunks, split, others }
}

/** 지문 구절과 잇는 카드 — 「정답의 까닭」은 정답(choice null 쪽 구절), 「내가 고른 선지」는 그 선지의 구절이 있을 때만. 없으면 null(글자 표시만) */
export function linkOf(evidence: readonly EvidenceQuote[], chunk: string, mine: number): { quote: EvidenceQuote; role: 'answer' | 'mine' } | null {
  if (chunk === 'why') { const q = evidence.find((x) => x.choice === null); return q ? { quote: q, role: 'answer' } : null }
  if (chunk === 'mine') { const q = evidence.find((x) => x.choice === mine); return q ? { quote: q, role: 'mine' } : null }
  return null
}

/** 선이 지나갈 지문 상자 왼쪽 바깥 여백의 최소 폭(px) — 이보다 좁으면 선 대신 같은 번호표 */
export const LINK_GUTTER_MIN = 12

/** 꺾은선 경로 — 구절 아래 가운데 → 바로 아래(+4px)에서 왼쪽 바깥 여백(가운데)으로 → 세로로 → 카드 왼쪽 변 가운데.
 *  글자 줄 위를 가로지르지 않고 여백 안에서만 내려온다. 여백이 좁으면 null(번호표로 대신). */
export function linkRoute(m: { left: number; width: number; bottom: number }, passageLeft: number, rootLeft: number, c: { left: number; top: number; height: number }): { d: string; end: { x: number; y: number } } | null {
  const gutter = passageLeft - rootLeft
  if (gutter < LINK_GUTTER_MIN) return null
  const x0 = m.left + m.width / 2, y0 = m.bottom, yOut = m.bottom + 4, xg = rootLeft + gutter / 2, yc = c.top + c.height / 2
  return { d: `M${x0} ${y0} V${yOut} H${xg} V${yc} H${c.left}`, end: { x: c.left, y: yc } }
}

/** 지문의 구절(mark)에서 카드까지 꺾은선 — 300ms 로 그어지고, 움직임 줄이기에서는 바로. 끝에 지름 6px 점 */
function EvidenceLine({ box, at, deps }: { box: RefObject<HTMLDivElement>; at: number; deps: unknown }) {
  const reduce = useReducedMotion()
  const [line, setLine] = useState<{ d: string; end: { x: number; y: number } } | null>(null)
  const [tagged, setTagged] = useState(false)
  useLayoutEffect(() => {
    const root = box.current
    if (!root) { setLine(null); return }
    const marks = [...root.querySelectorAll<HTMLElement>('[data-testid="staged-quote"]')].filter((m) => Number(m.dataset.start) <= at)
    const mark = marks.sort((a, b) => Number(b.dataset.start) - Number(a.dataset.start))[0]
    const card = root.querySelector<HTMLElement>('[data-testid="staged-link-card"]')
    const passage = root.querySelector<HTMLElement>('[data-testid="staged-passage"]')
    if (!mark || !card || !passage || typeof mark.getBoundingClientRect !== 'function') { setLine(null); return }
    const o = root.getBoundingClientRect(), m = mark.getBoundingClientRect(), c = card.getBoundingClientRect(), p = passage.getBoundingClientRect()
    const r = linkRoute({ left: m.left - o.left, width: m.width, bottom: m.bottom - o.top }, p.left - o.left, 0, { left: c.left - o.left, top: c.top - o.top, height: c.height })
    setLine(r)
    if (r) { setTagged(false); return }
    // 여백이 좁다 — 선 없이 구절과 카드에 같은 번호표
    mark.dataset.linkTag = '①'; card.dataset.linkTag = '①'; setTagged(true)
    return () => { delete mark.dataset.linkTag; delete card.dataset.linkTag }
  }, [box, at, deps])
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible" data-testid="staged-link" data-at={at} data-drawn={line ? 'true' : 'false'} data-tagged={tagged ? 'true' : 'false'}>
      {line && (reduce
        ? <path d={line.d} fill="none" stroke="var(--t1)" strokeWidth={1.5} />
        : <motion.path d={line.d} fill="none" stroke="var(--t1)" strokeWidth={1.5} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }} />)}
      {line && (reduce
        ? <circle cx={line.end.x} cy={line.end.y} r={3} fill="var(--t1)" data-testid="staged-link-dot" />
        : <motion.circle cx={line.end.x} cy={line.end.y} r={3} fill="var(--t1)" data-testid="staged-link-dot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.1, delay: 0.3 }} />)}
    </svg>
  )
}

function StagedWrong({ payload, answer, mine, explanation, evidence = [], titleRef, causes, next }: { payload: DcpChoicePayload; answer: number; mine: number; explanation: string | null; evidence?: readonly EvidenceQuote[]; titleRef?: Ref<HTMLParagraphElement>; causes: ReactNode; next: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null)
  const { chunks, split, others } = wrongChunksOf(explanation, answer, mine)
  const [at, setAt] = useState(0)
  const [reached, setReached] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const head = useRef<HTMLHeadingElement | null>(null)
  const moved = useRef(false)
  useEffect(() => { if (moved.current) head.current?.focus() }, [at])
  const go = (i: number) => { moved.current = true; setAt(i); setReached((r) => Math.max(r, i)) }
  const goTo = (c: Chunk) => { const i = chunks.indexOf(c); if (i >= 0) go(i) }
  const chunk = chunks[at]!
  const last = at === chunks.length - 1
  const whyText = split ? split.answer : explanation ?? ''
  const mineText = split && Number.isInteger(mine) ? split.choices[mine] ?? null : null
  const openText = open !== null && split ? split.choices[open] ?? null : null
  const link = linkOf(evidence, chunk, mine)
  const found = chunk === 'why' ? quoteRanges(whyText, payload.passage) : chunk === 'mine' ? quoteRanges(mineText, payload.passage) : chunk === 'others' ? quoteRanges(openText, payload.passage) : []
  const quotes: Range[] = link && !found.some(([a]) => a === link.quote.start) ? [...found, [link.quote.start, link.quote.end] as const].sort((a, b) => a[0] - b[0]) : found
  const linkCard = link && (
    <p className={s.choiceCard} data-role={link.role} data-testid="staged-link-card">
      <strong>{link.role === 'mine' ? <><X size={13} aria-hidden /> 내가 고른 선지</> : <><Check size={13} aria-hidden /> 정답</>} {circled(link.role === 'mine' ? mine : answer)}</strong>
      <span>{payload.choices[(link.role === 'mine' ? mine : answer) - 1] ?? ''}</span>
    </p>
  )
  const caption = chunk === 'pair' ? '내가 고른 선지와 정답을 나란히 놓았어요.'
    : chunk === 'why' ? (quotes.length ? '정답의 까닭이에요. 해설이 인용한 구절을 지문에 표시했어요.' : '정답의 까닭이에요.')
      : chunk === 'mine' ? (quotes.length ? '이 선지는 지문의 이 부분에 기대요.' : '내가 고른 선지에 대한 설명이에요.')
        : '나머지 선지는 눌러서 봐요.'
  const card = (n: number, role: 'mine' | 'answer') => (
    <button type="button" className={s.choiceCard} data-role={role} onClick={() => goTo(role === 'answer' ? 'why' : 'mine')} disabled={role === 'answer' ? !chunks.includes('why') : !chunks.includes('mine')} data-testid={`staged-pair-${role}`}>
      <strong>{role === 'mine' ? <><X size={13} aria-hidden /> 내가 고른 선지</> : <><Check size={13} aria-hidden /> 정답</>} {circled(n)}</strong>
      <span>{payload.choices[n - 1] ?? ''}</span>
    </button>
  )
  return (
    <div className="flex flex-col gap-4" data-testid="staged-wrong" data-chunk={chunk} data-split={split ? 'yes' : 'no'}>
      <p ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={s.banner} data-testid={titleRef ? 'dcp-feedback-title' : undefined} aria-live="polite">
        <X size={16} aria-hidden /> 아쉬워요 — 지문을 그대로 두고 차례로 볼게요.
      </p>
      <p className={s.stem}>{payload.stemKo}</p>
      <div ref={box} className={`relative flex flex-col gap-4${link ? ' pl-5' : ''}`} data-testid="staged-link-box">
      <LitPassage payload={payload} lit={quotes} mode="mark" label="지문" />
      {payload.summarySentence && <p className={s.passage}>{payload.summarySentence}</p>}
      {chunks.length > 1 && (
        <ol className={s.chunkNav} aria-label="해설 차례">
          {chunks.map((c, i) => <li key={c}><button type="button" aria-current={i === at ? 'step' : undefined} aria-disabled={i > reached ? true : undefined} onClick={() => { if (i <= reached) go(i) }}>{i + 1}. {CHUNK_LABEL[c]}</button></li>)}
        </ol>
      )}
      <section className={s.chunk} aria-labelledby="staged-chunk-h" data-testid={`staged-chunk-${chunk}`}>
        <h3 id="staged-chunk-h" ref={head} tabIndex={-1} className={s.line} aria-live="polite">{caption}</h3>
        {chunk === 'pair' && <div className={s.pair}>{Number.isInteger(mine) && mine >= 1 && mine <= 5 && card(mine, 'mine')}{card(answer, 'answer')}</div>}
        {chunk === 'why' && linkCard}
        {chunk === 'why' && <p className={s.explain} data-testid="staged-why">{whyText}</p>}
        {chunk === 'mine' && linkCard}
        {chunk === 'mine' && mineText && <p className={s.explain} data-testid="staged-mine">{mineText}</p>}
        {chunk === 'others' && (
          <>
            <div className={s.others}>{others.map((n) => <button key={n} type="button" className={s.other} aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} data-testid={`staged-other-${n}`}>{circled(n)} <span className="sr-only">선지 설명 보기</span></button>)}</div>
            {openText && <p className={s.explain} data-testid="staged-other-text">{openText}</p>}
          </>
        )}
        {!last && <button type="button" className={s.advance} onClick={() => go(at + 1)} data-testid="staged-advance">다음 — {CHUNK_LABEL[chunks[at + 1]!]}</button>}
      </section>
      {link && <EvidenceLine key={`${chunk}-${link.quote.start}`} box={box} at={link.quote.start} deps={chunk} />}
      </div>
      {last && causes}
      {last && next}
    </div>
  )
}
