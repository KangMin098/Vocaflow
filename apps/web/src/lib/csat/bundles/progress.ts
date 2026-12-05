// apps/web/src/lib/csat/bundles/progress.ts
//
// 묶음 목록 · 이어서 할 묶음 · 다음 권유(지시문 8 §3). 진행 상태는 이 브라우저의 편의 기록이다(학습 기록 · 숙달 산입이 아니다).
//   · 목록에는 유형 이름 · 회차 · 진행 상태 · 시험지 준비만 — 가져갈 한 줄은 배우기 전에 보이지 않게 싣지 않는다.

export interface BundleEntry {
  id: string
  typeId: string
  typeLabel: string
  /** 세 문항의 회차 이름(처음 나온 순서, 겹치면 한 번) */
  exams: string[]
  /** 회차별 문항 번호 — 시험지 준비 확인용 */
  papers: { examId: string; nos: number[] }[]
}

/** 묶음이 없는 유형의 단독 문항 한 줄(지시 10) — 유형 이름 · 회차와 문항 번호 · 단독 화면 주소만 */
export interface StandaloneEntry {
  id: string
  href: string
  typeId: string
  typeLabel: string
  exam: string
}

export type BundleState = 'none' | 'started' | 'done'
export type BundleProgress = Record<string, { s: Exclude<BundleState, 'none'>; at: number }>

const KEY = 'csat-bundle-progress:v1'

export function readBundleProgress(): BundleProgress {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(KEY)
    const v = raw ? (JSON.parse(raw) as unknown) : null
    return v && typeof v === 'object' ? (v as BundleProgress) : {}
  } catch {
    return {}
  }
}

/** 시작 · 끝 기록 — 끝난 묶음을 다시 열어도 「끝남」은 지우지 않는다 */
export function markBundleProgress(id: string, s: 'started' | 'done', now: number): void {
  try {
    const cur = readBundleProgress()
    if (cur[id]?.s === 'done' && s === 'started') return
    window.localStorage.setItem(KEY, JSON.stringify({ ...cur, [id]: { s, at: now } }))
  } catch {
    // 저장이 막힌 브라우저 — 목록은 상태 없이 보인다
  }
}

export const stateOf = (p: BundleProgress, id: string): BundleState => p[id]?.s ?? 'none'

/** 지금 이어서 할 묶음 하나 — 하다 만 것(가장 최근) → 아직 안 한 첫 묶음 → 모두 끝났으면 null */
export function continueBundle(entries: readonly BundleEntry[], p: BundleProgress): BundleEntry | null {
  const started = entries.filter((e) => stateOf(p, e.id) === 'started').sort((a, b) => p[b.id].at - p[a.id].at)
  return started[0] ?? entries.find((e) => stateOf(p, e.id) === 'none') ?? null
}

/** 끝낸 뒤 권할 묶음 하나 — 같은 유형의 다음 묶음, 없으면 다른 유형 중 아직 안 한 것 */
export function nextBundleAfter(entries: readonly BundleEntry[], p: BundleProgress, currentId: string): BundleEntry | null {
  const cur = entries.find((e) => e.id === currentId)
  const open = entries.filter((e) => e.id !== currentId && stateOf(p, e.id) !== 'done')
  return (cur && open.find((e) => e.typeId === cur.typeId)) ?? open.find((e) => stateOf(p, e.id) === 'none') ?? open[0] ?? null
}
