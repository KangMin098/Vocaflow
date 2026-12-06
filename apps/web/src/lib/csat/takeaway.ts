// apps/web/src/lib/csat/takeaway.ts
//
// **가져갈 한 줄**(지시문 6 §5 · 7 §1) — 26유형 키가 교수 계약(`teaching-contract.ts`)과 같다(회귀가 대조).
//   · 원천은 원장 하나다(INBOX 2026-12-06 17:55): 한 줄 · 「단,」 · 채우기 재료 모두 기준 v2.2 원장의 `takeaway` 칸
//     (`docs/csat-learner/method/takeaway-v2.json` → `scripts/csat/method/m5/build-ledger.mjs` → `method/ledger/criteria.json`)을 읽기만 한다.
//     이 파일에 한 줄 글자를 두지 않는다 — 원장에 takeaway 가 없는 유형은 한 줄이 없다(`takeawayOf` → null, 회귀가 26유형을 강제).
//   · 한 줄 = `core`(본질 — 출제자가 무엇을 만드는가를 학습자 말로) + ' ' + `method`(원장 첫 두 걸음). 마디마다 한글 20음절 이하.
//   · `ask`  — 「오답은 이 물음으로」: 그 유형 오답 물음 1위를 한 문장으로(INBOX 18:15 ⓐ3). 화면 한 줄 = 본질 · 방법 · 단, · 이 물음 네 줄.
//   · 잠정(`provisional` · 표본 0) 유형은 화면에 제 줄을 내지 않고 `shown_as` 형제 유형의 한 줄을 쓴다(ⓐ2 — X-BLANK2 → R-BLANK2).
//   · `but`  — 원장의 가장 큰 갈래 물음 · 조건 하나를 「…면, …」 조건문으로. 조건 없는 요령을 한 줄로 삼지 않는다.
//   · `fill` — 채우기 재료(묶음이 있는 유형): 비울 낱말 둘(본질 마디에서 하나 · 방법 마디에서 하나) · 틀린 조각과 「왜 아닌지」.
//   · 묶음 강의 후렴 · 문항 강의 맺음은 이 한 줄과 글자까지 같다(회귀).
//   · 옛 v1 한 줄로 저장된 「내 기준」(태그 = `takeawayTagSeed`)은 지우거나 옮기지 않는다 — `LEGACY_V1_LINES` 로 유형을 찾아 같은 묶음으로 읽는다.
// 채우기는 숙달로 세지 않는다(기록 없음 · 분석 이벤트만). 정오 색 · 벌점 없음 — 틀린 조각은 되돌아온다.

import { ACTIVE_LEDGER, getCriteria } from './method/ledger'

export interface TakeawayDecoy {
  text: string
  /** 틀린 조각을 골랐을 때 강의 자막이 말하는 한 문장 */
  why: string
}

export interface TakeawayFill {
  /** 비울 두 곳 — [본질 마디 안 낱말, 방법 마디 안 낱말] · 한 줄 안에 한 번씩만 나오는 글자 */
  holes: [string, string]
  decoys: TakeawayDecoy[]
}

/** 원장에서 온 유형 기준 — 화면이 「가져갈 한 줄」 옆에 보여 줄 수 있는 칸 */
export interface TakeawayCriteria {
  essence: string
  entry: string
  steps: string[]
  lureAsks: string[]
}

export interface Takeaway {
  core: string
  method: string
  line: string
  but: string
  /** 조건 갈래 맺음(검수 세션 19:45 KST ㉮) — 조건 갈래로 푼 문항의 transform 끝 = `core` + ' ' + `but` */
  conditionLine: string
  /** 조건 갈래별 맺음(원장 takeaway.branches) — 문항 fit.condition(= when)이 맞으면 그 줄이 맺음. `line` = core + ' ' + but_line */
  branchLines: TakeawayBranch[]
  /** 오답은 이 물음으로 — 유형 오답 물음 1위 한 문장 */
  ask: string
  fill?: TakeawayFill
  criteria?: TakeawayCriteria
}

export interface TakeawayBranch {
  when: string
  line: string
}

/**
 * 문항 맺음 — 조건 밖으로 푼 문항은 그 조건(fit.condition) 갈래의 줄, 갈래 줄이 없으면 기본 조건 줄, 그 밖은 한 줄.
 */
export function endingLineFor(t: Takeaway, fit: { fit?: string | null; condition?: string | null } | null | undefined): string {
  if (fit?.fit !== '조건 밖') return t.line
  return t.branchLines.find((b) => b.when === fit.condition)?.line ?? t.conditionLine
}

/** 문항 맺음으로 받을 수 있는 줄 전부 */
export function endingLines(t: Takeaway): string[] {
  return [t.line, t.conditionLine, ...t.branchLines.map((b) => b.line)]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

/** 원장 한 유형의 `takeaway` 칸을 읽는다. 꼴이 틀리거나 없으면 null(손 글자로 메우지 않는다). */
export function ledgerTakeaway(raw: unknown): Takeaway | null {
  if (!isObj(raw)) return null
  const core = str(raw.core)
  const method = str(raw.method)
  const but = str(raw.but)
  const ask = str(raw.ask)
  if (!core || !method || !but || !ask) return null
  const branchLines: TakeawayBranch[] = Array.isArray(raw.branches)
    ? raw.branches.flatMap((b) => {
        const when = isObj(b) ? str(b.when) : null
        const bl = isObj(b) ? str(b.but) : null
        return when && bl ? [{ when, line: `${core} ${bl}` }] : []
      })
    : []
  const out: Takeaway = { core, method, line: `${core} ${method}`, but, conditionLine: `${core} ${but}`, branchLines, ask }
  const fill = raw.fill
  if (isObj(fill) && Array.isArray(fill.holes) && fill.holes.length === 2) {
    const h0 = str(fill.holes[0])
    const h1 = str(fill.holes[1])
    const decoys: TakeawayDecoy[] = Array.isArray(fill.decoys)
      ? fill.decoys.flatMap((d) => {
          const text = isObj(d) ? str(d.text) : null
          const why = isObj(d) ? str(d.why) : null
          return text && why ? [{ text, why }] : []
        })
      : []
    if (h0 && h1 && decoys.length) out.fill = { holes: [h0, h1], decoys }
  }
  return out
}

const LEDGER_TYPES: Record<string, unknown> = ACTIVE_LEDGER?.types ?? {}

/** 화면에 낼 원장 takeaway 칸 — 잠정 유형은 형제(`shown_as`)의 칸(형제도 잠정이면 없음) */
function shownTakeawayRaw(id: string): unknown {
  const t = LEDGER_TYPES[id]
  const raw = isObj(t) ? t.takeaway : null
  if (!isObj(raw) || raw.provisional !== true) return raw
  const sib = typeof raw.shown_as === 'string' ? LEDGER_TYPES[raw.shown_as] : null
  const sibRaw = isObj(sib) ? sib.takeaway : null
  return isObj(sibRaw) && sibRaw.provisional !== true ? sibRaw : null
}

/** 26유형 — 키는 csat_items.type_id. 원장에 takeaway 가 있는 유형만 들어온다(잠정 유형은 형제 한 줄). */
export const TAKEAWAYS: Record<string, Takeaway> = Object.fromEntries(
  Object.keys(LEDGER_TYPES).flatMap((id) => {
    const tk = ledgerTakeaway(shownTakeawayRaw(id))
    return tk ? [[id, tk] as const] : []
  }),
)

/** 잠정(표본 0) 유형인가 — 화면은 형제 한 줄을 쓰고 있다 */
export function isProvisionalTakeaway(typeId: string): boolean {
  const t = LEDGER_TYPES[typeId]
  return isObj(t) && isObj(t.takeaway) && t.takeaway.provisional === true
}

/**
 * 옛 v1 한 줄(2026-12-06 17:55 전) → 유형. 그 글자로 저장된 「내 기준」을 지우거나 고치지 않고 같은 유형 묶음으로 읽기 위한 얼린 표.
 * 새 글자를 더하지 않는다.
 */
export const LEGACY_V1_LINES: Readonly<Record<string, readonly string[]>> = {
  '이미 일어난 일은 배경, 시키는 일이 목적. 선지에서는 동사 하나, 목적어 하나.': ['R-PURPOSE'],
  '필자가 판단을 내리는 문장이 주장. 선지는 그 판단의 방향까지 맞댄다.': ['R-CLAIM'],
  '필자가 거듭 돌아오는 말이 요지. 선지는 주체 · 주장 · 범위, 셋 다 맞아야.': ['R-GIST'],
  '필자가 거듭 돌아오는 말이 주제. 선지는 대상 · 관점 · 범위를 다 맞댄다.': ['R-TOPIC'],
  '제목은 필자가 거듭 돌아오는 말을 줄인 것. 비유 제목은 풀어서 주장과 맞댄다.': ['R-TITLE', 'X-TITLE'],
  '사건이 바뀌는 지점에서 감정이 바뀐다. 앞뒤 감정 표현을 따로 모아 맞댄다.': ['R-MOOD'],
  '밑줄은 글의 핵심을 비유로 바꾼 말. 비유를 걷어 낸 뜻과 같은 선지.': ['R-IMPLY'],
  '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.': ['R-BLANK', 'X-BLANK'],
  '두 빈칸은 각자 다른 조건을 건다. 두 칸이 다 맞는 쌍만 남긴다.': ['R-BLANK2', 'X-BLANK2'],
  '밑줄 자리가 요구하는 형태를 먼저 정한다. 뜻이 아니라 구조로 맞댄다.': ['R-GRAMMAR'],
  '문맥이 낱말이 가야 할 방향을 정한다. 밑줄 낱말을 반대말로 바꿔 읽어 본다.': ['R-VOCAB', 'X-VOCAB'],
  '대명사는 그 행동을 한 사람을 가리킨다. 가까운 이름보다 행동의 주인을 따른다.': ['R-REFER', 'X-REFER'],
  '각 단락은 앞에 올 말을 요구한다. 앞 단락 끝이 남긴 말을 받는 단락을 잇는다.': ['R-ORDER'],
  '이야기 단락은 사건이 일어난 차례로 선다. 인물 · 때 · 장소 표지로 앞뒤를 잇는다.': ['X-ORDER'],
  '주어진 문장은 앞을 받고, 뒤로 넘긴다. 두 고리가 다 걸리는 자리 하나.': ['R-INSERT'],
  '소재가 아니라 흐름으로 본다. 빼도 앞뒤가 이어지면 그 문장.': ['R-IRRELEVANT'],
  '요약문 두 칸은 글의 결론을 줄인 것. 칸마다 원문 말의 방향을 맞댄다.': ['R-SUMMARY'],
  '안내문은 대상 · 조건 · 숫자로 이뤄진다. 선지 항목을 안내문 항목에 하나씩 맞댄다.': ['R-NOTICE'],
  '선지는 지문 진술의 한 성분을 바꾼다. 주체 · 대상 · 행동 · 때를 하나씩 맞댄다.': ['R-FACT', 'X-FACT'],
  '선지는 도표 값을 비교 · 순위로 말한다. 범주와 단위를 확인하고 직접 계산한다.': ['R-CHART'],
}

/**
 * 18:15 말 고침 전 v2 한 줄(2026-12-06 18:20~) → 유형. 그 사이 저장된 「내 기준」 호환용 얼린 표. 새 글자를 더하지 않는다.
 */
export const LEGACY_V2_DRAFT_LINES: Readonly<Record<string, readonly string[]>> = {
  '빈칸은 지문 여러 곳의 말을 한 말로 합친 자리. 대조 · 부정 말로 방향을 잡고 같은 뜻 문장에 맞댄다.': ['R-BLANK'],
  '두 빈칸에는 서로 다른 관계 말이 빠졌다. 칸 앞뒤가 같은 쪽인지 가르고 예시 · 결론을 본다.': ['R-BLANK2'],
  '어긋난 선지는 도표 값의 크기 · 방향 · 범위를 바꾼다. 비교한 두 값을 찾고 묶은 진술은 쪼개 가른다.': ['R-CHART'],
  '필자가 직접 내린 판단이 주장. 남의 말을 걸러 내고 역접 뒤 찬반 방향을 잡는다.': ['R-CLAIM'],
  '어긋난 선지는 지문 사실의 한 성분을 바꾼 것. 선지를 때 · 곳 · 행동으로 쪼개 같은 종류끼리 맞댄다.': ['R-FACT'],
  '어긋난 밑줄은 자리 구조와 맞지 않는 꼴. 밑줄 앞뒤로 올 꼴을 정하고 절 안 빈 자리를 센다.': ['R-GRAMMAR'],
  '밑줄은 글의 축 한쪽을 비유로 감싼 말. 밑줄 앞뒤 풀이로 뜻을 정하고 결론 문장과 맞댄다.': ['R-IMPLY'],
  '빠진 문장 자리에는 앞뒤 고리에 틈이 남는다. 지시어가 받을 대상을 찾고 끊긴 자리를 표시한다.': ['R-INSERT'],
  '끼운 문장은 같은 소재의 다른 측면을 말한다. 앞 두 문장으로 축을 정하고 문장마다 축을 맞댄다.': ['R-IRRELEVANT'],
  '어긋난 선지는 안내 항목 값 하나를 바꾼다. 선지 값을 같은 항목 값에 대고 종류대로 맞댄다.': ['R-NOTICE'],
  '단락 머리가 받을 말은 앞 단락 끝에 숨어 있다. 지시어로 받을 말을 찾고 연결사로 방향을 맞춘다.': ['R-ORDER'],
  '요약문 두 칸은 결론 두 성분을 바꿔 쓴 말. 칸마다 대응 문장을 찾아 뜻과 평가 방향을 맞댄다.': ['R-SUMMARY'],
  '제목은 글의 축을 짧게 줄이거나 비튼 말. 결론에서 대상과 방향을 가르고 역접 뒤를 잡는다.': ['R-TITLE'],
  '되풀이되는 대상과 필자 관점을 묶은 말이 주제. 결론에서 대상과 관점을 가르고 꺾인 뒤를 본다.': ['R-TOPIC'],
  '어긋난 낱말은 문맥과 거꾸로 가는 하나. 앞뒤로 방향을 정하고 결론과 같은 쪽인지 가른다.': ['R-VOCAB'],
  '장문 빈칸은 긴 글의 결론을 한 말로 합친 자리. 앞 대조로 방향을 잡고 두 문단 같은 뜻에 맞댄다.': ['X-BLANK'],
  '장문 두 빈칸에는 서로 다른 관계 말이 빠졌다. 칸 앞뒤가 같은 쪽인지 가르고 두 문단 뜻에 맞댄다.': ['X-BLANK2'],
  '장문 선지는 이야기 사건의 한 성분을 바꾼다. 누가 무엇을 했는지 장면에 대고 부정 표지를 본다.': ['X-FACT'],
  '섞인 단락은 사건이 일어난 차례를 감췄다. 단락 첫 시간 낱말과 때 · 장소 표지로 앞뒤를 정한다.': ['X-ORDER'],
  '장문 제목은 글 전체의 축을 하나로 줄인 말. 끝 단락 결론으로 요점을 잡고 비유는 풀어 맞댄다.': ['X-TITLE'],
}

export function takeawayOf(typeId: string | null | undefined): Takeaway | null {
  const base = typeId ? (TAKEAWAYS[typeId] ?? null) : null
  if (!base) return null
  const c = getCriteria(typeId)
  return c ? { ...base, criteria: { essence: c.essence, entry: c.entry, steps: c.method.map((m) => m.step), lureAsks: c.lure_questions.map((q) => q.ask) } } : base
}

export type LinePart = { kind: 'text'; text: string } | { kind: 'hole'; text: string; n: number }

/**
 * 한 줄을 글자 · 빈칸 조각으로 나눈다. `holes` 중 비울 것만(`open` 순번) 빈칸이 되고 나머지는 글자로 남는다.
 * 빈칸 글자가 줄에 없으면 그 빈칸은 건너뛴다(빈 장면이 되지 않게 — 회귀가 자료 쪽을 막는다).
 */
export function lineParts(line: string, holes: readonly string[], open: readonly number[] = holes.map((_, i) => i)): LinePart[] {
  const spots = open
    .map((n) => ({ n, text: holes[n], at: holes[n] ? line.indexOf(holes[n]) : -1 }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
  const out: LinePart[] = []
  let i = 0
  for (const s of spots) {
    if (s.at < i) continue
    if (s.at > i) out.push({ kind: 'text', text: line.slice(i, s.at) })
    out.push({ kind: 'hole', text: s.text, n: s.n })
    i = s.at + s.text.length
  }
  if (i < line.length) out.push({ kind: 'text', text: line.slice(i) })
  return out
}

/** 「내 기준」 저장 태그의 씨앗 — 같은 유형이면 문항이 달라도 같은 줄로 모인다(출처 · 사례만 늘어난다) */
export function takeawayTagSeed(typeId: string, t: Takeaway): string {
  return `takeaway|${typeId}|${t.line}`
}

/** 저장 글이 어느 유형의 가져갈 한 줄인가 — 지금 한 줄 또는 옛 v1 한 줄(저장 기록 호환). 아니면 빈 배열. */
export function takeawayTypesOfLine(text: string): string[] {
  const t = text.trim()
  const now = Object.entries(TAKEAWAYS).flatMap(([id, x]) => (x.line === t ? [id] : []))
  return now.length ? now : [...(LEGACY_V1_LINES[t] ?? LEGACY_V2_DRAFT_LINES[t] ?? [])]
}

/** 묶음에서 저장한 기준인가 — 저장 글이 26유형 가져갈 한 줄(지금 또는 옛 v1)과 같다(지시문 7 §5: 재확인에서 판단 뒤에만 보인다) */
export function isTakeawayLine(text: string): boolean {
  return takeawayTypesOfLine(text).length > 0
}
