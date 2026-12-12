// apps/web/src/components/csat/goal/v2/StagedWrongOther.tsx
'use client'
//
// 밑줄 고르기(어휘 · 어법) · 글의 순서(문단 배열) · 문장 넣기 문항의 틀린 뒤 차례 — 선택지 문항(StagedWrong)과 같은 순서:
//   지문을 그대로 남김 → ① 내가 고른 것과 정답 나란히 → ② 정답의 까닭(해설 그대로 · 자르기만) → (밑줄 고르기만) ③ 내가 고른 자리 ④ 나머지.
// 채점 · 기록과 무관하다(서버가 틀린 뒤 준 정답 키만 읽는다). 풀기 전에는 쓰이지 않는다(stage.wrong 만).
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { Check, X } from 'lucide-react'

import type { DcpInsertPayload, DcpItem, DcpOrderPayload } from '@/lib/learner/dcp'
import { pickExplanationText } from '@/lib/learner/dcp'
import { isUnderlineChoiceDcpType, type DcpUnderlinePayload } from '@/lib/learner/dcp-underline'
import { circled, splitExplanation } from './stagedRead'
import s from './staged.module.css'

export interface WrongCtx { result: { answerKey: Record<string, unknown> | null; attemptId?: string | null }; submitted: Record<string, unknown> | null; titleRef?: Ref<HTMLParagraphElement>; causes: ReactNode; next: ReactNode }

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const
const tail = (t: string, n = 6) => { const w = t.trim().split(/\s+/); return (w.length > n ? '… ' : '') + w.slice(-n).join(' ') }

/** 순서 — 정답 차례(제시된 문단 번호를 원래 순서대로). source_order[j] = 제시 j 의 원래 자리 */
export function orderAnswerOf(key: Record<string, unknown>, n: number): number[] | null {
  const so = key.source_order
  if (!Array.isArray(so) || so.length !== n || !so.every((x) => Number.isInteger(Number(x)))) return null
  return [...so.keys()].sort((a, b) => Number(so[a]) - Number(so[b]))
}

/** 이 문항의 틀린 뒤 차례 자료 — 그릴 수 없으면 null(기본 화면) */
export function otherWrongOf(item: DcpItem, ctx: WrongCtx): { kind: 'underline' | 'order' | 'insert'; mine: ReactNode; answer: ReactNode; passage: ReactNode; mineN: number | null; answerN: number | null } | null {
  const key = ctx.result.answerKey
  if (!key) return null
  if (isUnderlineChoiceDcpType(item.type)) {
    const p = item.payload as DcpUnderlinePayload
    const answer = Number(key.position), mine = Number(ctx.submitted?.choice)
    if (!Number.isInteger(answer) || answer < 1 || answer > 5 || !p.underlines?.length) return null
    const word = (n: number) => p.underlines[n - 1]?.word ?? ''
    return {
      kind: 'underline', mineN: Number.isInteger(mine) ? mine : null, answerN: answer,
      mine: Number.isInteger(mine) && mine >= 1 && mine <= 5 ? <>{circled(mine)} {word(mine)}</> : null,
      answer: <>{circled(answer)} {word(answer)}{typeof key.original === 'string' && key.original ? <span className={s.muted}> · 원래 낱말 {key.original}</span> : null}</>,
      passage: <UnderlinePassage p={p} />,
    }
  }
  if (item.type === 'order') {
    const p = item.payload as DcpOrderPayload
    const right = orderAnswerOf(key, p.presented.length)
    const mine = Array.isArray(ctx.submitted?.order) ? (ctx.submitted!.order as unknown[]).map(Number) : null
    if (!right) return null
    const seq = (xs: number[]) => xs.map((i) => `(${LETTERS[i] ?? i + 1})`).join(' → ')
    return {
      kind: 'order', mineN: null, answerN: null,
      mine: mine && mine.every((i) => Number.isInteger(i) && i >= 0 && i < p.presented.length) ? seq(mine) : null,
      answer: seq(right),
      passage: <div className={s.passage} data-testid="staged-passage">{p.presented.map((t, i) => <p key={i}><strong>({LETTERS[i] ?? i + 1})</strong> {t}</p>)}</div>,
    }
  }
  if (item.type === 'insert') {
    const p = item.payload as DcpInsertPayload
    const answer = Number(key.position), mine = Number(ctx.submitted?.position)
    if (!Number.isInteger(answer) || answer < 0 || answer > p.remaining.length) return null
    const gap = (n: number) => (n === 0 ? '맨 앞' : `「${tail(p.remaining[n - 1] ?? '')}」 뒤`)
    return {
      kind: 'insert', mineN: null, answerN: null,
      mine: Number.isInteger(mine) && mine >= 0 && mine <= p.remaining.length ? gap(mine) : null,
      answer: gap(answer),
      passage: <div className={s.passage} data-testid="staged-passage"><p className={s.muted}>넣을 문장: {p.insert_sentence}</p>{p.remaining.map((t, i) => <span key={i}>{t} </span>)}</div>,
    }
  }
  return null
}

function UnderlinePassage({ p }: { p: DcpUnderlinePayload }) {
  return (
    <div className={s.passage} data-testid="staged-passage">
      {p.sentences.map((sent, si) => {
        const marks = p.underlines.filter((u) => u.sentenceIdx === si)
        if (marks.length === 0) return <span key={si}>{sent} </span>
        const parts: ReactNode[] = []
        let cursor = 0
        for (const u of marks) {
          const at = sent.indexOf(u.word, cursor)
          if (at < 0) continue
          parts.push(sent.slice(cursor, at), <span key={u.label}><strong>{u.label}</strong><span className={s.under}>{u.word}</span></span>)
          cursor = at + u.word.length
        }
        parts.push(sent.slice(cursor), ' ')
        return <span key={si}>{parts}</span>
      })}
    </div>
  )
}

type Chunk = 'pair' | 'why' | 'mine' | 'others'
const LABEL: Record<Chunk, string> = { pair: '나란히', why: '정답의 까닭', mine: '내가 고른 자리', others: '나머지 자리' }

export function StagedWrongOther({ item, ctx }: { item: DcpItem; ctx: WrongCtx }) {
  const d = otherWrongOf(item, ctx)
  const explanation = ctx.result.answerKey ? pickExplanationText(ctx.result.answerKey) : null
  // 밑줄 고르기만 「오답:」 조각을 자리 번호로 나눌 수 있다(①~⑤). 순서 · 넣기는 해설 한 덩어리
  const split = d?.kind === 'underline' ? splitExplanation(explanation) : null
  const chunks: Chunk[] = ['pair']
  if (explanation) chunks.push('why')
  const mineN = d?.mineN ?? null
  if (split && mineN !== null && mineN !== d?.answerN && split.choices[mineN] !== undefined) chunks.push('mine')
  const others = split ? [1, 2, 3, 4, 5].filter((n) => n !== d?.answerN && n !== mineN && split.choices[n] !== undefined) : []
  if (others.length) chunks.push('others')
  const [at, setAt] = useState(0)
  const [reached, setReached] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const head = useRef<HTMLHeadingElement | null>(null)
  const moved = useRef(false)
  useEffect(() => { if (moved.current) head.current?.focus() }, [at])
  if (!d) return null
  const go = (i: number) => { moved.current = true; setAt(i); setReached((r) => Math.max(r, i)) }
  const chunk = chunks[at]!
  const last = at === chunks.length - 1
  const caption = chunk === 'pair' ? '내가 고른 것과 정답을 나란히 놓았어요.' : chunk === 'why' ? '정답의 까닭이에요.' : chunk === 'mine' ? '내가 고른 자리에 대한 설명이에요.' : '나머지 자리는 눌러서 봐요.'
  return (
    <div className="flex flex-col gap-4" data-testid="staged-wrong" data-kind={d.kind} data-chunk={chunk} data-split={split ? 'yes' : 'no'}>
      <p ref={ctx.titleRef} tabIndex={ctx.titleRef ? -1 : undefined} className={s.banner} data-testid={ctx.titleRef ? 'dcp-feedback-title' : undefined} aria-live="polite">
        <X size={16} aria-hidden /> 아쉬워요 — 지문을 그대로 두고 차례로 볼게요.
      </p>
      {d.passage}
      {chunks.length > 1 && (
        <ol className={s.chunkNav} aria-label="해설 차례">
          {chunks.map((c, i) => <li key={c}><button type="button" aria-current={i === at ? 'step' : undefined} aria-disabled={i > reached ? true : undefined} onClick={() => { if (i <= reached) go(i) }}>{i + 1}. {LABEL[c]}</button></li>)}
        </ol>
      )}
      <section className={s.chunk} aria-labelledby="staged-other-h" data-testid={`staged-chunk-${chunk}`}>
        <h3 id="staged-other-h" ref={head} tabIndex={-1} className={s.line} aria-live="polite">{caption}</h3>
        {chunk === 'pair' && (
          <div className={s.pair}>
            {d.mine !== null && <p className={s.choiceCard} data-role="mine" data-testid="staged-pair-mine"><strong><X size={13} aria-hidden /> 내가 고른 것</strong><span>{d.mine}</span></p>}
            <p className={s.choiceCard} data-role="answer" data-testid="staged-pair-answer"><strong><Check size={13} aria-hidden /> 정답</strong><span>{d.answer}</span></p>
          </div>
        )}
        {chunk === 'why' && <p className={s.explain} data-testid="staged-why">{split ? split.answer : explanation}</p>}
        {chunk === 'mine' && split && mineN !== null && <p className={s.explain} data-testid="staged-mine">{split.choices[mineN]}</p>}
        {chunk === 'others' && split && (
          <>
            <div className={s.others}>{others.map((n) => <button key={n} type="button" className={s.other} aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} data-testid={`staged-other-${n}`}>{circled(n)} <span className="sr-only">자리 설명 보기</span></button>)}</div>
            {open !== null && <p className={s.explain} data-testid="staged-other-text">{split.choices[open]}</p>}
          </>
        )}
        {!last && <button type="button" className={s.advance} onClick={() => go(at + 1)} data-testid="staged-advance">다음 — {LABEL[chunks[at + 1]!]}</button>}
      </section>
      {last && ctx.causes}
      {last && ctx.next}
    </div>
  )
}
