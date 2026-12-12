// apps/web/src/components/practice/DcpItems.tsx
//
// DCP 문항 인터랙션 — order(문장 순서 배열)·insert(삽입 위치 선택).
// 접근성 우선: 드래그 대신 이동 버튼/슬롯 탭(키보드·터치 44px·색+아이콘). Calm UI 토큰.
// 제출 포맷은 grade_dcp_item 계약: order={order:[presented 인덱스]} · insert={position:슬롯}.

'use client'

import { useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

import type { DcpChoicePayload, DcpInsertPayload, DcpOrderPayload } from '@/lib/learner/dcp'
import { INSERT_SLOT_LABELS, splitByMarks, type ReferentMark } from '@/lib/learner/dcp-referents'
import { splitSentence, type DcpUnderlinePayload } from '@/lib/learner/dcp-underline'
import { PreEvidencePicker } from './PreEvidence'

// ────────────────────────────────────────────────────────────
// order — presented 문장을 원래 순서로 배열 (이동 버튼)
// ────────────────────────────────────────────────────────────
export function DcpOrderItem({
  payload,
  submitting,
  onSubmit,
}: {
  payload: DcpOrderPayload
  submitting: boolean
  onSubmit: (answer: { order: number[] }) => void
}) {
  const { presented } = payload
  const [order, setOrder] = useState<number[]>(() => presented.map((_, i) => i))

  function move(pos: number, dir: -1 | 1) {
    const target = pos + dir
    if (target < 0 || target >= order.length) return
    setOrder((prev) => {
      const next = [...prev]
      const a = next[pos]!
      next[pos] = next[target]!
      next[target] = a
      return next
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="font-body text-[13px] text-[var(--t2)]">문장을 올바른 순서로 배열하세요.</p>
      <ol className="flex flex-col gap-2">
        {order.map((pIdx, pos) => (
          <li
            key={pIdx}
            className="flex items-center gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3"
          >
            <span
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--p-light)] font-mono text-[12px] font-[700] text-[var(--on-p-tint)]"
              aria-hidden
            >
              {pos + 1}
            </span>
            <p className="min-w-0 flex-1 font-body text-[13px] leading-relaxed text-[var(--t1)]">
              {presented[pIdx]}
            </p>
            <span className="flex shrink-0 gap-1">
              <MoveButton dir="up" disabled={submitting || pos === 0} onClick={() => move(pos, -1)} />
              <MoveButton dir="down" disabled={submitting || pos === order.length - 1} onClick={() => move(pos, 1)} />
            </span>
          </li>
        ))}
      </ol>
      <SubmitButton disabled={submitting} onClick={() => onSubmit({ order })} />
    </div>
  )
}

function MoveButton({ dir, disabled, onClick }: { dir: 'up' | 'down'; disabled: boolean; onClick: () => void }) {
  const Icon = dir === 'up' ? ChevronUp : ChevronDown
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'up' ? '위로 이동' : '아래로 이동'}
      className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:bg-[var(--p-light)] hover:text-[var(--on-p-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:cursor-not-allowed disabled:opacity-35"
    >
      <Icon size={18} strokeWidth={2.25} aria-hidden />
    </button>
  )
}

// ────────────────────────────────────────────────────────────
// insert — remaining 사이 슬롯에 insert_sentence 삽입 위치 선택
//
// 슬롯을 고르면 **그 자리에 넣어 읽은 모습**(앞 문장 · 넣은 문장 · 뒤 문장)을 바로 보여 준다.
// 학습자가 제안한 위치를 읽어 보는 탐색일 뿐이다 — 맞았는지 · 등록 정답 위치 · 설명 · 점수 · 저장 · 자동 제출 없음.
// 제출은 그대로 {position} 한 번.
// ────────────────────────────────────────────────────────────

/** 고른 위치가 묶이는 대상 — 문항(없으면 payload) · payload 객체 · 실제로 보이는 글. 하나라도 바뀌면 선택은 무효. */
export interface DcpInsertBinding {
  identity: unknown
  payload: unknown
  insert: string
  remaining: string
}

/** 깨진 payload 도 그리기만 한다 — 없는 문장을 만들지 않는다(배열이 아니면 빈 글 · 문자열 아닌 칸은 빈 문장). */
export function insertView(payload: DcpInsertPayload | null | undefined): { remaining: string[]; insert: string } {
  const raw = payload && Array.isArray(payload.remaining) ? payload.remaining : []
  return {
    remaining: raw.map((s) => (typeof s === 'string' ? s : '')),
    insert: payload && typeof payload.insert_sentence === 'string' ? payload.insert_sentence : '',
  }
}

export function sameInsertBinding(a: DcpInsertBinding, b: DcpInsertBinding): boolean {
  return a.identity === b.identity && a.payload === b.payload && a.insert === b.insert && a.remaining === b.remaining
}

/** 고른 자리의 앞 · 뒤 문장. 첫 자리면 앞이, 마지막 자리면 뒤가 null — 빈 문장도 없는 것으로 친다. */
export function proposedContext(remaining: string[], position: number): { before: string | null; after: string | null } {
  const at = (i: number) => {
    const s = remaining[i]
    return typeof s === 'string' && s.trim() ? s : null
  }
  return { before: position > 0 ? at(position - 1) : null, after: at(position) }
}

export function DcpInsertItem({
  payload,
  submitting,
  onSubmit,
  itemIdentity,
}: {
  payload: DcpInsertPayload
  submitting: boolean
  onSubmit: (answer: { position: number }) => void
  /** 부모가 넘기는 문항 객체 — 없으면(직접 호출) payload 가 대신한다. */
  itemIdentity?: unknown
}) {
  const { remaining, insert } = insertView(payload)
  const binding: DcpInsertBinding = {
    identity: itemIdentity ?? payload,
    payload,
    insert,
    remaining: JSON.stringify(remaining),
  }
  const [picked, setPicked] = useState<{ binding: DcpInsertBinding; pos: number } | null>(null)
  // 다른 문항 · 같은 id 의 새 판본 · 글이 바뀌면 첫 렌더부터 선택이 없다(effect 뒤가 아니라 렌더 중에 비운다).
  // 같은 문항 그대로의 재렌더(채점 실패 포함)는 묶음이 같아 남는다.
  const live = picked !== null && sameInsertBinding(picked.binding, binding)
  if (picked !== null && !live) setPicked(null)
  const pos = live ? picked.pos : null
  // 예전 렌더의 핸들러는 지금 묶음과 다르면 아무것도 하지 않는다.
  const current = useRef(binding)
  current.current = binding
  const isCurrent = (b: DcpInsertBinding) => sameInsertBinding(b, current.current)

  // 슬롯 0..remaining.length (각 문장 앞 + 마지막 뒤)
  // 원장 길 교재 넣기는 ①~⑤ 다섯 자리만 연다(payload.slots) — 나머지 자리는 버튼 없이 문장만 잇는다
  const allowed = Array.isArray(payload.slots) && payload.slots.length ? payload.slots.filter((x) => Number.isInteger(x) && x >= 0 && x <= remaining.length) : null
  const slots = Array.from({ length: remaining.length + 1 }, (_, i) => i)
  const slotLabel = (slot: number) => (allowed ? INSERT_SLOT_LABELS[allowed.indexOf(slot)] ?? null : null)

  return (
    <div className="flex flex-col gap-3">
      <p className="break-keep font-body text-[13px] text-[var(--t2)]">아래 문장이 들어갈 위치를 고르세요.</p>
      <div
        className="rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--p-light)] p-3 font-body text-[13px] font-[600] leading-relaxed text-[var(--t1)] [overflow-wrap:anywhere]"
      >
        {insert}
      </div>

      <div className="flex flex-col gap-1">
        {slots.map((slot) => (
          <div key={slot} className="flex flex-col gap-1">
            {(!allowed || allowed.includes(slot)) && (
              <SlotButton
                selected={pos === slot}
                disabled={submitting}
                onClick={() => {
                  if (isCurrent(binding)) setPicked({ binding, pos: slot })
                }}
                index={slot}
                label={slotLabel(slot)}
              />
            )}
            {slot < remaining.length && (
              <p className="rounded-[var(--r-sm)] bg-[var(--bg)] px-3 py-2 font-body text-[13px] leading-relaxed text-[var(--t1)] [overflow-wrap:anywhere]">
                {remaining[slot]}
              </p>
            )}
          </div>
        ))}
      </div>

      <div aria-live="polite" data-testid="dcp-insert-preview-region">
        {pos !== null && <InsertProposedContext remaining={remaining} insert={insert} position={pos} />}
      </div>

      <SubmitButton
        disabled={submitting || pos === null}
        onClick={() => {
          if (pos !== null && isCurrent(binding)) onSubmit({ position: pos })
        }}
      />
    </div>
  )
}

/** 고른 위치에 넣어 읽은 모습 — 앞 문장(있으면) · 넣은 문장 · 뒤 문장(있으면) 순서. 정답 여부는 말하지 않는다. */
export function InsertProposedContext({ remaining, insert, position }: { remaining: string[]; insert: string; position: number }) {
  const { before, after } = proposedContext(remaining, position)
  const first = position === 0
  const last = position >= remaining.length
  return (
    <figure
      data-testid="dcp-insert-preview"
      data-position={position}
      className="flex flex-col gap-2 rounded-[var(--r-md)] border border-dashed border-[var(--bd)] bg-[var(--bg)] p-3"
    >
      <figcaption className="break-keep font-display text-[12px] font-[700] text-[var(--t2)]">
        내가 고른 위치({position + 1}번째)에 넣어 읽기
      </figcaption>
      <ol className="flex flex-col gap-1.5 font-body text-[13px] leading-relaxed">
        {before !== null ? (
          <li data-part="before" className="text-[var(--t2)] [overflow-wrap:anywhere]">
            <span className="sr-only">앞 문장: </span>
            {before}
          </li>
        ) : (
          <li data-part="start" className="break-keep font-display text-[12px] text-[var(--t3)]">
            {first ? '글의 첫 자리 — 앞 문장 없음' : '앞 문장 없음'}
          </li>
        )}
        <li
          data-part="inserted"
          className="border-l-[3px] border-[var(--p)] pl-2 font-[600] text-[var(--t1)] [overflow-wrap:anywhere]"
        >
          <span className="mr-1.5 break-keep font-display text-[11px] font-[700] text-[var(--on-p-tint)]">넣은 문장</span>
          {insert || <span className="font-display text-[12px] font-[400] text-[var(--t3)]">(삽입 문장 없음)</span>}
        </li>
        {after !== null ? (
          <li data-part="after" className="text-[var(--t2)] [overflow-wrap:anywhere]">
            <span className="sr-only">뒤 문장: </span>
            {after}
          </li>
        ) : (
          <li data-part="end" className="break-keep font-display text-[12px] text-[var(--t3)]">
            {last ? '글의 마지막 자리 — 뒤 문장 없음' : '뒤 문장 없음'}
          </li>
        )}
      </ol>
    </figure>
  )
}

function SlotButton({
  selected,
  disabled,
  onClick,
  index,
  label = null,
}: {
  selected: boolean
  disabled: boolean
  onClick: () => void
  index: number
  /** 시험지 자리 번호(①~⑤) — 있으면 버튼에 함께 보인다 */
  label?: string | null
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label ? `${label} 자리에 삽입` : `${index + 1}번째 위치에 삽입`}
      aria-pressed={selected}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--r-sm)] border border-dashed px-3 font-display text-[12px] font-[700] transition-all duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:opacity-50"
      style={
        selected
          ? { borderColor: 'var(--p)', background: 'var(--p-light)', color: 'var(--p)', borderStyle: 'solid' }
          : { borderColor: 'var(--bd)', background: 'transparent', color: 'var(--t3)' }
      }
    >
      {label && <span aria-hidden>{label}</span>}
      {selected ? '여기에 삽입 ✓' : '↳ 여기'}
    </button>
  )
}

// ────────────────────────────────────────────────────────────
// 선택지 9종 — 지문 + 5지선다 (요지·주제·제목·빈칸·목적·주장·함축·요약·일치)
//
// 아홉 유형이 **한 컴포넌트**인 이유: DB 실측상 payload 모양이 완전히 같고, 유형 차이는
// 묻는 말(`stemKo`)에 들어 있다. 유형마다 화면을 만들면 아홉 벌이 조금씩 어긋난 채 남는다.
//
// ⚠️ 지문이 길다(90~200어). 라디오 그룹을 지문 위에 두지 않는다 — 읽기 전에 고르게 만든다.
// ────────────────────────────────────────────────────────────
export function DcpChoiceItem({
  payload,
  submitting,
  onSubmit,
  evidenceSentences = null,
  guide = null,
  passageView = null,
  dim = null,
}: {
  payload: DcpChoicePayload
  submitting: boolean
  /** 답은 그대로 {choice} — 제출 전 짚은 문장은 둘째 인자로 따로(서버로 가지 않는다) */
  onSubmit: (answer: { choice: number }, pre?: { sentence: string | null }) => void
  /** R0-PRE-EVIDENCE-01 — 제출 전 짚기 후보(opt-in). null 이면 예전 화면 그대로 */
  evidenceSentences?: string[] | null
  /** 지문 바로 위에 얹는 판단 단계(opt-in · 학습지도 꼭지). null 이면 예전 화면 그대로 */
  guide?: ReactNode
  /** 지문 그림 교체(opt-in · 볼 곳만 밝힌 지문). null 이면 예전 지문 */
  passageView?: ReactNode
  /** 지금 단계에서 흐리게 둘 곳(opt-in) — 누를 수는 그대로다 */
  dim?: { choices: boolean; summary: boolean } | null
}) {
  const { passage, choices, stemKo, underline, summarySentence } = payload
  const [picked, setPicked] = useState<number | null>(null)
  // 짚은 문장은 **이 지문(payload 객체)** 에 묶는다 — 컴포넌트가 유지된 채 다른 문항 · 같은 id 의 새 판본이 오면
  // 이전 위치가 새 지문의 같은 자리 문장을 짚은 것처럼 보이지 않게 비운다. 같은 문항의 제출 실패 뒤에는 payload 가 같아 그대로 남는다(입력 보존).
  const [evidenceAt, setEvidenceAt] = useState<{ payload: DcpChoicePayload; index: number } | null>(null)
  const evidence = evidenceAt && evidenceAt.payload === payload ? evidenceAt.index : null
  const setEvidence = (i: number | null) => setEvidenceAt(i === null ? null : { payload, index: i })

  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-[13.5px] font-[700] leading-relaxed text-[var(--t1)]">{stemKo}</p>

      {guide}

      {passageView ?? <PassageBody passage={passage} underline={underline} marks={payload.marks ?? null} />}

      {/* 요약 유형의 (A)…(B) 문장 — 지문과 선택지를 잇는 다리라 사이에 둔다. */}
      {summarySentence && (
        <p className="rounded-[var(--r-md)] border border-dashed border-[var(--bd)] bg-[var(--bg)] p-3 font-body text-[13px] leading-relaxed text-[var(--t1)] transition-opacity duration-[var(--dur-normal)]" style={dim?.summary ? { opacity: 0.35 } : undefined} data-dim={dim ? String(dim.summary) : undefined}>
          {summarySentence}
        </p>
      )}

      {/* radiogroup 안의 li 는 목록 항목이 아니다 — li 에 role="none" 을 주어 radio 를 radiogroup 이 바로 갖게 한다(axe listitem · LONG_B 4단계) */}

      <ol className="flex flex-col gap-2 transition-opacity duration-[var(--dur-normal)]" role="radiogroup" aria-label="선택지" style={dim?.choices ? { opacity: 0.35 } : undefined} data-dim={dim ? String(dim.choices) : undefined}>
        {choices.map((choice, i) => {
          const no = i + 1
          const selected = picked === no
          return (
            <li key={no} role="none">
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={submitting}
                onClick={() => setPicked(no)}
                className="flex w-full min-h-[44px] items-start gap-3 rounded-[var(--r-md)] border p-3 text-left transition-all duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:opacity-50"
                style={
                  selected
                    ? { borderColor: 'var(--p)', background: 'var(--p-light)' }
                    : { borderColor: 'var(--bd)', background: 'var(--bg)' }
                }
              >
                <span
                  className="mt-[1px] inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-[700]"
                  style={
                    selected
                      ? { background: 'var(--p)', color: 'var(--on-p)' }
                      : { background: 'var(--bg3)', color: 'var(--t2)' }
                  }
                  aria-hidden
                >
                  {no}
                </span>
                <span className="min-w-0 flex-1 font-body text-[13px] leading-relaxed text-[var(--t1)]">{choice}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {evidenceSentences && (
        <PreEvidencePicker sentences={evidenceSentences} picked={evidence} onPick={setEvidence} locked={submitting} />
      )}

      <SubmitButton
        disabled={submitting || picked === null}
        onClick={() =>
          picked !== null &&
          (evidenceSentences
            ? onSubmit({ choice: picked }, { sentence: evidence !== null ? evidenceSentences[evidence] ?? null : null })
            : onSubmit({ choice: picked }))
        }
      />
    </div>
  )
}

/**
 * 지문 — `underline` 이 있으면 그 구절에만 밑줄을 친다(함축 의미 유형의 전제).
 *
 * ⚠️ 구절이 지문에 **그대로** 있을 때만 자른다. 없으면 밑줄 없이 지문을 그대로 그린다 —
 *   못 찾았다고 지문을 안 그리면 문항이 통째로 사라진다.
 */
export function PassageBody({ passage, underline, marks }: { passage: string; underline: string | null; marks: ReferentMark[] | null }) {
  if (marks) return <ReferentPassage passage={passage} marks={marks} />
  // 빈 줄은 문단 나눔이다 — 글의 순서(order_choice)의 주어진 글 · (A)(B)(C) 가 한 덩어리로 붙으면 순서를 매길 수 없다.
  const paragraphs = passageParagraphs(passage)
  let marked = false
  return (
    <div className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3">
      {paragraphs.map((para, i) => {
        const at = !marked && underline ? para.body.indexOf(underline) : -1
        if (at >= 0) marked = true
        return (
          <p key={i} className="font-body text-[13px] leading-[1.75] text-[var(--t1)]">
            {para.label && <strong className="font-[700]">{para.label} </strong>}
            {at < 0 || !underline ? (
              para.body
            ) : (
              <>
                {para.body.slice(0, at)}
                <u className="underline decoration-[var(--p)] decoration-2 underline-offset-4">{underline}</u>
                {para.body.slice(at + underline.length)}
              </>
            )}
          </p>
        )
      })}
    </div>
  )
}

/** 지칭 지문 — 지칭어마다 (a)~(e) 와 밑줄(교재 long_reference · dcp-referents). 문단을 넘어 차례로 찾는다 */
function ReferentPassage({ passage, marks }: { passage: string; marks: ReferentMark[] }) {
  let k = 0
  return (
    <div className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3" data-testid="referent-passage">
      {passageParagraphs(passage).map((para, i) => {
        const { segments, next } = splitByMarks(para.body, marks, k)
        k = next
        return (
          <p key={i} className="font-body text-[13px] leading-[1.75] text-[var(--t1)]">
            {para.label && <strong className="font-[700]">{para.label} </strong>}
            {segments.map((seg, j) =>
              seg.mark ? (
                <span key={j} className="whitespace-nowrap">
                  <strong className="font-[700]">{seg.mark.label} </strong>
                  <u className="underline decoration-[var(--p)] decoration-2 underline-offset-4">{seg.text}</u>
                </span>
              ) : (
                <span key={j}>{seg.text}</span>
              ),
            )}
          </p>
        )
      })}
    </div>
  )
}

/** 지문 → 문단(빈 줄로 나눔). 문단 머리의 (A)(B)(C) 는 굵게 그리도록 따로 뗀다. 빈 줄이 없으면 한 문단 그대로 */
export function passageParagraphs(passage: string): { label: string | null; body: string }[] {
  const parts = passage.split(/\r?\n\s*\r?\n/).map((x) => x.trim()).filter(Boolean)
  if (parts.length <= 1) return [{ label: null, body: passage }]
  return parts.map((x) => {
    const m = /^(\([A-E]\))\s+([\s\S]*)$/.exec(x)
    return m ? { label: m[1]!, body: m[2]! } : { label: null, body: x }
  })
}

// ── 공용 제출 버튼 ──
function SubmitButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-xs)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t1)] disabled:cursor-not-allowed disabled:opacity-45"
    >
      제출
    </button>
  )
}

// ────────────────────────────────────────────────────────────
// 밑줄 다섯 중 하나(v6.2 P-F8d · 첫 유형 vocab_choice) — 지문 속 밑줄 ①~⑤ 를 고른다.
// 선택지 버튼과 지문의 밑줄이 같은 번호를 쓴다 — 번호를 누르면 지문의 그 낱말이 함께 강조된다(색 + 굵기 이중부호).
// 제출은 선택지 계약 그대로 {choice: 1..5}.
// ────────────────────────────────────────────────────────────
export function DcpUnderlineChoiceItem({
  payload,
  submitting,
  onSubmit,
}: {
  payload: DcpUnderlinePayload
  submitting: boolean
  onSubmit: (answer: { choice: number }) => void
}) {
  const { sentences, underlines, stemKo } = payload
  const [picked, setPicked] = useState<number | null>(null)

  return (
    <div className="flex flex-col gap-3">
      <p className="break-keep font-display text-[13.5px] font-[700] leading-relaxed text-[var(--t1)]">{stemKo}</p>

      <p className="rounded-[var(--r-md)] bg-[var(--bg)] p-3 font-serif text-[14px] leading-[1.9] text-[var(--t1)]">
        {sentences.map((s, si) => (
          <span key={si}>
            {splitSentence(s, underlines.filter((u) => u.sentenceIdx === si)).map((part, pi) => {
              if (!part.mark) return <span key={pi}>{part.text}</span>
              const no = underlines.indexOf(part.mark) + 1
              const on = picked === no
              return (
                <span key={pi} className="whitespace-nowrap">
                  <sup className="mr-[1px] font-mono text-[10px] font-[700] text-[var(--p)]" aria-hidden>
                    {part.mark.label}
                  </sup>
                  <u
                    className="decoration-2 underline-offset-4"
                    style={{ textDecorationColor: on ? 'var(--p)' : 'var(--t3)', fontWeight: on ? 700 : 400 }}
                  >
                    {part.text}
                  </u>
                </span>
              )
            })}
            {si < sentences.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>

      {/* radiogroup 안의 li 는 목록 항목이 아니다 — li 에 role="none" 을 주어 radio 를 radiogroup 이 바로 갖게 한다(axe listitem · LONG_B 4단계) */}

      <ol className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="밑줄 친 낱말">
        {underlines.map((u, i) => {
          const no = i + 1
          const selected = picked === no
          return (
            <li key={no} role="none">
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${u.label} ${u.word}`}
                disabled={submitting}
                onClick={() => setPicked(no)}
                className="flex min-h-[44px] w-full flex-col items-center justify-center gap-0.5 rounded-[var(--r-md)] border px-1 py-2 text-center transition-all duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:opacity-50"
                // 고른 칸은 면 채움 + aria-checked + 지문 속 낱말 굵게(색만으로 정보 전달 금지). 스킨에 따라 테두리 색만으로는 구분이 안 됐다(실측)
                style={selected ? { borderColor: 'var(--p)', background: 'var(--p)', color: 'var(--on-p)' } : { borderColor: 'var(--bd)', background: 'var(--bg)', color: 'var(--t1)' }}
              >
                <span className="font-mono text-[12px] font-[700]" aria-hidden>
                  {u.label}
                </span>
                <span className="max-w-full truncate font-serif text-[13px]">{u.word}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <SubmitButton
        disabled={submitting || picked === null}
        onClick={() => picked !== null && onSubmit({ choice: picked })}
      />
    </div>
  )
}
