// apps/web/src/lib/csat/theater.ts
//
// **해설 극장의 대본 없는 골격 — 큐의 «순서»를 왼쪽 단계로, 분석을 오른쪽 블록으로.**
//
// 이 파일은 순수하다. DB·파일·React 를 모른다. 그래서 회귀가 통째로 검사할 수 있다.
//
// ── 왜 강의 큐가 「사고 과정」인가 ──────────────────────────────────────
// 792문항의 강의는 이미 **12~14개 큐**로 쓰여 있고, 큐마다 역할(`role`)과 가리킬 곳
// (`target`)이 붙어 있다. 그 차례가 곧 「이 문항을 읽는 순서」다 —
//   열기 → 준비 → 뼈대 → 근거 → 배제(오답마다) → 함정 → 어휘 → 정리.
// 새 순서를 발명할 이유가 없다. 여기서 하는 일은 그 차례에 **사람이 읽을 이름**을 붙이는 것뿐이다.
//
// ⚠️ 이름은 **역할과 타깃에서만** 짓는다. 대본 글자(`segments`)는 이 파일에 들어오지 않는다 —
//    들어오면 서버 렌더 HTML 에 대본이 실려 `lecture/types.ts` 의 경계가 무너진다.
import { reasoningRepeats, unitMarkers } from './learner-text'
import { distractorsAreTrue } from './teaching-contract-core'

import type { LectureRole, LectureStep } from './lecture/types'

export const CIRCLED = ['', '①', '②', '③', '④', '⑤'] as const

/** 큐 경계에서 한 번 나는 소리. 뜻이 다르면 소리도 다르다 — 같은 소리로 때우지 않는다. */
export type TheaterSfx = 'step' | 'mark' | 'trap' | 'seal'

export interface TheaterStep {
  /** 큐 id — 재생 엔진의 큐와 1:1 */
  id: string
  index: number
  /** 모노 눈썹 · 지금 무엇을 하는 중인가 */
  kind: string
  /** 한 줄 이름 · 무엇을 가리키는가 */
  name: string
  /** `analysis:map` · `anchor:sentence:5` — `data-lecture-target` 과 같은 키 */
  targetKey: string
  /** 1.0 배속 추정 초 */
  sec: number
  sfx: TheaterSfx
}

/** 역할 → 모노 눈썹. 학습자가 「지금 어느 단계인가」를 한 낱말로 안다. */
const ROLE_KIND: Record<LectureRole, string> = {
  intro: '열기',
  strategy: '준비',
  structure: '뼈대',
  evidence: '근거',
  eliminate: '배제',
  trap: '함정',
  vocab: '어휘',
  wrapup: '정리',
}

/** 역할 → 큐 경계에서 낼 소리. 근거는 «긋고», 함정·배제는 «짚고», 정리는 «찍는다». */
const ROLE_SFX: Record<LectureRole, TheaterSfx> = {
  intro: 'step',
  strategy: 'step',
  structure: 'step',
  evidence: 'mark',
  eliminate: 'trap',
  trap: 'trap',
  vocab: 'step',
  wrapup: 'seal',
}

const ANALYSIS_NAME: Record<string, string> = {
  head: '문항 열기',
  ability: '이 문항이 재는 것',
  intent: '출제 의도',
  map: '지문의 뼈대',
  answer: '답이 왜 이것인가',
  procedure: '다시 풀 때의 절차',
  vocab: '걸림돌 어휘',
}

export function targetKeyOf(target: { kind: string; id: string }): string {
  return `${target.kind}:${target.id}`
}

/** 큐 하나가 가리키는 곳의 이름. 모르는 타깃은 **지어내지 않고** 키를 그대로 보여 준다. */
export function stepName(target: { kind: string; id: string }): string {
  if (target.kind === 'anchor') {
    const m = /^sentence:(\d+)$/.exec(target.id)
    return m ? `${Number(m[1]) + 1}번째 문장` : target.id
  }
  const reject = /^reject:(\d)$/.exec(target.id)
  if (reject) return `오답 ${CIRCLED[Number(reject[1])] ?? reject[1]} 지우기`
  return ANALYSIS_NAME[target.id] ?? target.id
}

/** 강의 순서 → 왼쪽 레일의 단계 목록. 큐가 없으면 빈 배열(화면이 「상영 없음」으로 간다). */
export function theaterSteps(outline: LectureStep[]): TheaterStep[] {
  return outline.map((cue, index) => ({
    id: cue.id,
    index,
    kind: ROLE_KIND[cue.role] ?? cue.role,
    name: stepName(cue.target),
    targetKey: targetKeyOf(cue.target),
    sec: cue.est_sec,
    sfx: ROLE_SFX[cue.role] ?? 'step',
  }))
}

/**
 * 학습자 화면용 차례 — 오답 소거 차례의 **번호**를 지운다. 레일에 「오답 ① · ② · ④ · ⑤ 지우기」 가 다 보이면 재생 전에도
 * 남은 번호가 정답이다(2026-10-24 cue 공개 감사). 번호는 강의를 고른 뒤 받은 cue 의 강조로만 드러난다.
 */
export function maskDisclosureSteps(steps: TheaterStep[]): TheaterStep[] {
  return steps.map((s) => (/^analysis:reject:\d$/.test(s.targetKey) ? { ...s, name: '오답 지우기', targetKey: 'analysis:reject' } : s))
}

/** 상영 전체 길이 — 「약 n분」 한 줄에 쓴다 */
export function theaterMinutes(outline: LectureStep[]): number {
  return Math.max(1, Math.round(outline.reduce((sum, c) => sum + c.est_sec, 0) / 60))
}

// ── 오른쪽 부가 정보 블록 ──────────────────────────────────────────────

export type TheaterBlockKind = 'head' | 'ability' | 'intent' | 'answer' | 'reject' | 'procedure' | 'vocab'

export interface TheaterBlock {
  /** `data-lecture-target` 값 — 재생이 이 블록을 켤 때 쓰는 키 */
  key: string
  kind: TheaterBlockKind
  title: string
  chips: { text: string; tone?: 'ok' | 'warn' | 'quiet' }[]
  /** 문단들. 빈 문자열은 담지 않는다 */
  body: string[]
  /** 근거 인용(짧은 발췌) — 없으면 null */
  quote: string | null
  /** 표시 상한으로 붙인 말줄임표만 매칭에서 제외한다. */
  quoteTruncated?: boolean
  /**
   * 오답 블록(`reject`)에서 body 앞쪽 몇 문단이 「왜 끌리나」 인가 — 나머지는 「어떻게 걸러내나」(2026-11-14 대조 화면의 라벨 구분).
   * 내용이 맞는 선지(choiceTruth)는 끌리는 이유를 보이지 않으므로 싣지 않는다. 0 이면 싣지 않는다
   */
  temptingCount?: number
}

/** 블록을 만들 때 필요한 것만 — 로더의 전체 모양에 묶이지 않게 좁혀 받는다 */
export interface TheaterSource {
  /** 유형 id — 선택≠참거짓 유형(교수 계약 choiceTruth)의 오답 블록을 다르게 그린다 */
  type_id?: string | null
  /** 문항 id — 같은 유형이라도 긍정형 발문(「일치하는 것은?」)이면 오답이 틀린 진술이다(`distractorsAreTrue`) */
  id?: string | null
  exam_label: string
  no: number
  type_name: string | null
  points: number | null
  time_budget_sec: number | null
  answer: number | null
  answer_unknown: boolean
  measured_ability: string | null
  design_intent: string | null
  why_correct: string | null
  evidence_quote: string | null
  evidence_quote_truncated?: boolean
  evidence_reasoning: string | null
  distractors: { n: number; trap: string | null; why_tempting: string | null; how_to_reject: string | null }[]
  procedure: { step: string; on_fail?: string }[]
  /** 유형 일반 절차 — 새 문항에 그대로 쓸 순서(없으면 빈 배열) */
  type_procedure?: { step: string; on_fail?: string }[]
  type_procedure_n?: number | null
  required_vocab: string[]
}

const text = (s: string | null | undefined): string[] => (s && s.trim() ? [s.trim()] : [])

// 근거 단위 표기 변환은 learner-text 가 정본 — 로더(learner.ts)가 이미 바꿔 오지만, 다른 경로로 온 원문도 같은 말이 되게 한 번 더 건다
export { unitMarkers }

/**
 * 분석 자료 → 오른쪽에 차례로 쌓일 블록들.
 *
 * **비어 있는 칸은 만들지 않는다.** 근거가 없으면 근거 블록이 없는 것이고, 화면은 그 자리에
 * 「준비 중」을 그리지 않는다 — 없는 것을 있는 것처럼 보이게 하는 순간 학습자가 기다리게 된다.
 */
export function theaterBlocks(item: TheaterSource): TheaterBlock[] {
  const out: TheaterBlock[] = []
  const t = (v: string | null | undefined) => text(v).map((x) => unitMarkers(x, item.type_id))

  out.push({
    key: 'analysis:head',
    kind: 'head',
    title: `${item.exam_label} ${item.no}번`,
    chips: [
      ...(item.type_name ? [{ text: item.type_name }] : []),
      ...(item.points ? [{ text: `${item.points}점`, tone: 'quiet' as const }] : []),
      ...(item.time_budget_sec ? [{ text: `권장 ${item.time_budget_sec}초`, tone: 'quiet' as const }] : []),
      item.answer != null && !item.answer_unknown
        ? { text: `정답 ${CIRCLED[item.answer] ?? item.answer}`, tone: 'ok' as const }
        : { text: '정답표 없음', tone: 'warn' as const },
    ],
    body:
      item.answer == null || item.answer_unknown
        ? ['이 회차는 평가원 정답표를 구하지 못했어요. 정답을 모르는 채로 근거를 적으면 그건 창작이라, 이 문항은 답을 지목하지 않습니다. 아래 절차는 그대로 쓸 수 있어요.']
        : [],
    quote: null,
  })

  if (item.measured_ability?.trim()) {
    out.push({
      key: 'analysis:ability',
      kind: 'ability',
      title: '이 문항이 재는 것',
      chips: [{ text: '재는 능력' }],
      body: t(item.measured_ability),
      quote: null,
    })
  }

  if (item.design_intent?.trim()) {
    out.push({
      key: 'analysis:intent',
      kind: 'intent',
      title: '출제 의도',
      chips: [{ text: '왜 이렇게 냈나' }],
      body: t(item.design_intent),
      quote: null,
    })
  }

  if (item.why_correct?.trim() || item.evidence_reasoning?.trim()) {
    out.push({
      key: 'analysis:answer',
      kind: 'answer',
      title: '답이 왜 이것인가',
      chips: [
        { text: '정답 근거', tone: 'ok' },
        ...(item.answer != null && !item.answer_unknown ? [{ text: CIRCLED[item.answer] ?? String(item.answer) }] : []),
      ],
      // 근거 해설이 정답 설명의 인용을 되풀이하기만 하면 한 번만 말한다(학습 가치 감사 — 같은 근거 두 번)
      body: [...t(item.why_correct), ...(reasoningRepeats(item.why_correct, item.evidence_reasoning) ? [] : t(item.evidence_reasoning))],
      quote: item.evidence_quote?.trim() || null,
      quoteTruncated: item.evidence_quote_truncated === true,
    })
  }

  // 어법 · 어휘 · 불일치 · 도표(교수 계약 choiceTruth)는 정답이 아닌 선지의 **내용이 맞다** — 함정이 아니다.
  // 2026-10-11 측정: 이 유형 1,154문항 전부가 참인 선지에 함정 라벨(trap)과 지어낸 오독(why_tempting)을 달고 있었다
  // (분석 스키마가 모든 선지에 trap 을 요구한 탓). 화면은 「내용은 맞음」 + 맞는 근거(how_to_reject)만 보인다.
  // 단, 긍정형 발문(「일치하는 것은?」 · 네모 어휘)은 오답이 틀린 진술이라 일반 오답처럼 그린다(2026-10-11 · 155문항).
  const choiceTruth = distractorsAreTrue(item.type_id, item.id)
  for (const d of item.distractors) {
    const tempting = choiceTruth ? [] : t(d.why_tempting)
    const body = choiceTruth ? t(d.how_to_reject) : [...tempting, ...t(d.how_to_reject)]
    if (!body.length && (choiceTruth || !d.trap)) continue
    out.push({
      key: `analysis:reject:${d.n}`,
      kind: 'reject',
      title: choiceTruth ? `${CIRCLED[d.n] ?? d.n}는 왜 정답이 아닌가` : `${CIRCLED[d.n] ?? d.n}가 왜 아닌가`,
      chips: choiceTruth
        ? [{ text: '내용은 맞음', tone: 'ok' }]
        : [{ text: '오답', tone: 'warn' }, ...(d.trap?.trim() ? [{ text: d.trap.trim() }] : [])],
      body,
      quote: null,
      ...(tempting.length ? { temptingCount: tempting.length } : {}),
    })
  }

  if (item.procedure.length) {
    out.push({
      key: 'analysis:procedure',
      kind: 'procedure',
      title: '다시 풀 때의 절차',
      chips: [{ text: `${item.procedure.length}단계` }],
      body: item.procedure.map((p, i) => `${i + 1}. ${p.step}${p.on_fail ? ` — 막히면 ${p.on_fail}` : ''}`),
      quote: null,
    })
  }

  // 옮겨 쓸 원리 — 이 문항의 절차는 지문 낱말에 묶여 있다(감사 표본 6/7). 같은 유형 다음 문항에서 그대로 돌릴 일반 절차를 바로 옆에 둔다
  if (item.type_procedure?.length) {
    out.push({
      key: 'analysis:transfer',
      kind: 'procedure',
      title: `다음 ${item.type_name ?? '같은 유형'} 문항에서 그대로 쓰는 순서`,
      chips: [{ text: `${item.type_procedure.length}단계` }, ...(item.type_procedure_n ? [{ text: `기출 ${item.type_procedure_n}문항에서 뽑음`, tone: 'quiet' as const }] : [])],
      body: item.type_procedure.map((p, i) => `${i + 1}. ${p.step}${p.on_fail ? ` — 막히면 ${p.on_fail}` : ''}`),
      quote: null,
    })
  }

  if (item.required_vocab.length) {
    out.push({
      key: 'analysis:vocab',
      kind: 'vocab',
      title: '걸림돌 어휘',
      chips: [{ text: `${item.required_vocab.length}낱말` }],
      body: [item.required_vocab.join(' · ')],
      quote: null,
    })
  }

  return out
}

/**
 * 큐가 가리키는 타깃 키 → 그때 켜질 블록 키.
 * `anchor:sentence:k` 는 블록이 아니라 **지도**를 가리키므로 `analysis:map` 으로 보낸다 —
 * 그래야 부가 정보 패널이 「지금 설명하는 곳」을 잃지 않는다.
 */
export function blockKeyForTarget(targetKey: string, blockKeys: string[]): string | null {
  if (blockKeys.includes(targetKey)) return targetKey
  if (targetKey.startsWith('anchor:')) return 'analysis:map'
  if (targetKey === 'analysis:map') return 'analysis:map'
  return null
}

// ── 진행 띠(Runs) ──────────────────────────────────────────────────────
//
// 참조(Tines)의 실행 화면은 「지표 네 칸 + 시간 축 간트」다. 강의 큐는 저마다 추정 초를 들고
// 있으므로 같은 그림이 **지어낸 장식이 아니라 실제 값**으로 그려진다 — 어느 단계가 길고
// 어디쯤 왔는지가 막대 하나로 보인다.

export interface TheaterSegment {
  index: number
  /** 시작 초 */
  start: number
  sec: number
  /** 전체 길이 대비 % */
  pct: number
  offsetPct: number
  kind: string
  name: string
}

export interface TheaterTimeline {
  total: number
  segments: TheaterSegment[]
  /** 축 눈금(초) — 처음과 끝을 포함해 다섯 칸 */
  marks: number[]
}

export function theaterTimeline(steps: TheaterStep[]): TheaterTimeline {
  const total = steps.reduce((sum, s) => sum + s.sec, 0)
  let start = 0
  const segments = steps.map((s) => {
    const seg: TheaterSegment = {
      index: s.index,
      start,
      sec: s.sec,
      // 전체가 0초면 균등 분할한다 — 0 으로 나누면 막대가 통째로 사라진다
      pct: total > 0 ? (s.sec / total) * 100 : 100 / Math.max(1, steps.length),
      offsetPct: total > 0 ? (start / total) * 100 : (s.index / Math.max(1, steps.length)) * 100,
      kind: s.kind,
      name: s.name,
    }
    start += s.sec
    return seg
  })
  const marks = total > 0 ? [0, 1, 2, 3, 4].map((k) => Math.round((total * k) / 4)) : []
  return { total, segments, marks }
}

/** 초 → 「3분 44초」. 참조의 `284ms` 자리에 우리는 분·초를 쓴다(길이 단위가 다르다). */
export function theaterClock(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return m ? (r ? `${m}분 ${r}초` : `${m}분`) : `${r}초`
}

/**
 * 블록 종류 → 면 색(`--tint-*`). 참조의 바닥 카드가 단계마다 고유 색을 갖는 것과 같은 규칙이고,
 * 색은 **종류에 고정**된다 — 같은 종류는 어느 문항에서나 같은 색이다.
 */
export const BLOCK_TINT: Record<TheaterBlockKind, string> = {
  head: 'lavender',
  ability: 'teal',
  intent: 'yellow',
  answer: 'green',
  reject: 'peach',
  procedure: 'pink',
  vocab: 'lavender',
}
