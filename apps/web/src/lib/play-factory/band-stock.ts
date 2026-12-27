// apps/web/src/lib/play-factory/band-stock.ts
// 구간별 재고(PLAY_METHOD_ALIGNMENT_DESIGN §4 · PLAY_SCREEN_REVIEW_DESIGN §3.1) — 순수 함수(쓰기·네트워크 없음).
// 「아이에게 열리는 책」은 조건 넷을 모두 채운 책만 센다:
//   1 아이용·권리 통과(age_band kids · CC BY 또는 manual 자체 저작물 — openBookRightsOk, 13차 결정) 2 낭독이 모든 문장에서 통과(또렷한 벌 — 일부 문장만 통과한 책은 세지 않는다.
//     보완 2026-12-21: 이야기 벌은 있으면 쓰고 없으면 듣기도 또렷한 벌로 — PLAY_METHOD_ALIGNMENT_DESIGN 끝 「보완」 1)
//   3 쓰임 판정 있음(운영 = 사용자 확정, 개발 = 확정 또는 서로 다른 AI 둘 일치 — 보완 2. 초안은 판정이 아니다)
//   4 관문·검수 통과(운영 = 승인, 개발 = 승인 또는 개발 발행 표시)
// 채우는 차례(보완 3) = 아이가 지금 있는 곳부터: 가 → 나 → 다 → 라(섬 6 → 열린 바다). focus 가 그 차례의 첫 모자란 구간이다.
// 숫자는 세 줄: 운영에서 열림 / 개발에서 열림 / 초안(꾸러미는 있으나 개발에서도 아직 안 열림).
// 계약 판 11(보완 2026-12-22 오전 — 관문): 개발 열림은 읽어 줄 책 관문(조건 일곱)·그림 산책 관문 판정(StockBook.open) + 그 관문의 개발 발행.
//   운영 열림은 위 조건 넷 그대로(사람 확정·묶음 승인). 이끎 관문은 재고 조건이 아니다(책 위에 얹는 덤).

import { devUsageBands, usageHasDevUse, usageHasUse, type IslandBand, type PlayUsage } from '@/lib/play-content/storyweaver-usage'
import type { OpenSeaStage } from './open-sea-stage'
import type { DevGate, OpenBookKind } from './open-book-gate'

export type BandKey = 'ga' | 'na' | 'da' | 'ra_island' | 'ra_sea'
export interface BandDef { key: BandKey; group: '가' | '나' | '다' | '라'; label: string; islands: number[]; min: number; easyMin: number | null }

/** §4 표 — 라 구간은 섬 6(60)과 열린 바다(150)를 따로 센다. 쉬운 책 최소는 앱이 판정하므로 참고로만 보인다. */
export const BANDS: readonly BandDef[] = [
  { key: 'ga', group: '가', label: '가 · 소리 (섬 1)', islands: [1], min: 30, easyMin: null },
  { key: 'na', group: '나', label: '나 · 글 깨치기 (섬 2~3)', islands: [2, 3], min: 40, easyMin: 10 },
  { key: 'da', group: '다', label: '다 · 읽기 시작 (섬 4~5)', islands: [4, 5], min: 80, easyMin: 30 },
  { key: 'ra_island', group: '라', label: '라 · 섬 6', islands: [6], min: 60, easyMin: null },
  { key: 'ra_sea', group: '라', label: '라 · 열린 바다', islands: [], min: 150, easyMin: 100 },
]

export const CONDITIONS = ['kids_rights', 'pages', 'narration', 'usage', 'question', 'premeet', 'text_picture', 'walk_points', 'gate'] as const
export type Condition = (typeof CONDITIONS)[number]
export const CONDITION_KO: Record<Condition, string> = { kids_rights: '아이용·권리', pages: '쪽 글·그림', narration: '낭독 전 문장(또렷한 벌)', usage: '쓰임 판정', question: '내용 질문(두 AI)', premeet: '미리 만나기 클립·가리키기', text_picture: '글·그림 대조(두 AI)', walk_points: '가리킬 것(두 AI)', gate: '관문·검수' }

/** 읽어 줄 책·그림 산책 관문 사유(open-book-gate) → 재고 조건. */
export function conditionOfReason(reason: string): Condition {
  const head = reason.split('.')[0]
  if (head === 'walk') return 'walk_points'
  return (CONDITIONS as readonly string[]).includes(head) ? (head as Condition) : 'gate'
}

export interface NarrationState { sentences: number; clearDone: number; storyDone: number }

export interface StockBook {
  bookId: string
  title: string
  /** elements.level — 섬 1~6(없으면 null) */
  island: number | null
  status: string
  release: 'dev' | 'prod'
  ageBand: string | null
  /** 권리 — openBookRightsOk(source, license): CC BY 계열 또는 manual 자체 저작물(13차 결정 2026-12-24) */
  licenseOk: boolean
  narration: NarrationState | null
  usage: PlayUsage | null
  /** 열린 바다 단계(1~4) — 열린 바다 분포용 */
  seaStage: OpenSeaStage | null
  wordCount: number | null
  /**
   * 계약 판 11 — 읽어 줄 책·그림 산책 관문 판정(서버가 evalOpenBook 로 셈 · 파일 해시는 보지 않음).
   * 있으면 개발 열림은 이 관문 통과 + 그 관문으로 개발 발행(dev_gates)된 책. 없으면 옛 조건 넷(시험·옛 입력).
   */
  open?: { kind: OpenBookKind; ok: boolean; reasons: string[] } | null
  /** elements.dev_gates(readDevGates) — 개발 발행 때 통과한 관문 */
  devGates?: DevGate[]
  /** 쪽 글의 뜻 낱말 원형(read-aloud-words meaningLemmas · 기능어·뺀 쪽 제외) — 앱이 읽어 주기 적합도를 잰다(6차 §3) */
  meaningLemmas?: string[]
  /** 그 책의 「미리 만나기」 낱말 — 그 책에서는 아는 낱말로 센다 */
  premeetWords?: string[]
  /** 계약 판 14 — 그 책의 이름 낱말(elements.premeet.names · 소문자) · 모르는 낱말로 세지 않는다 */
  nameWords?: string[]
  /** 계약 판 15 — 꾸러미 elements.listen_read.press_words(readListenRead) · 칸이 없으면 undefined */
  pressWords?: string[]
}

/** 열림 조건의 낭독 — 또렷한 벌이 모든 문장에(보완 1). */
export function narrationComplete(n: NarrationState | null): boolean {
  return !!n && n.sentences > 0 && n.clearDone === n.sentences
}

/** 두 벌 모두 모든 문장에 — 열린 뒤 채울 이야기 벌 표시용(조건 아님). */
export function narrationBoth(n: NarrationState | null): boolean {
  return narrationComplete(n) && n!.storyDone === n!.sentences
}

/** 꾸러미의 narration_sets(계약 판 9) — 모든 문장에 있는 벌. 또렷한 벌이 다 없으면 빈 배열. */
export function narrationSets(n: NarrationState | null): ('clear' | 'story')[] {
  if (!narrationComplete(n)) return []
  return narrationBoth(n) ? ['clear', 'story'] : ['clear']
}

/** 열린 바다 쓰임이 있는가(판정 칸의 구간에 open — 초안이어도 배치에는 쓴다, 판정 조건은 따로 본다). */
export function usesOpenSea(u: PlayUsage | null): boolean {
  if (!u) return false
  return Object.values(u).some((e) => !!e && typeof e === 'object' && Array.isArray((e as { bands?: unknown }).bands) && (e as { bands: string[] }).bands.includes('open'))
}

/** 채우지 못한 조건(env 기준). 운영은 옛 조건 넷 그대로. 개발은 open 이 있으면 새 관문(계약 판 11). */
export function unmet(b: StockBook, env: 'prod' | 'dev'): Condition[] {
  if (env === 'dev' && b.open) {
    if (unmetLegacy(b, 'prod').length === 0) return []
    const out = [...new Set(b.open.reasons.map(conditionOfReason))]
    if (!(b.devGates ?? []).includes(b.open.kind)) out.push('gate')
    return [...new Set(out)]
  }
  return unmetLegacy(b, env)
}

function unmetLegacy(b: StockBook, env: 'prod' | 'dev'): Condition[] {
  const out: Condition[] = []
  if (!(b.ageBand === 'kids' && b.licenseOk)) out.push('kids_rights')
  if (!narrationComplete(b.narration)) out.push('narration')
  if (!(env === 'prod' ? usageHasUse(b.usage) : usageHasDevUse(b.usage))) out.push('usage')
  const gate = env === 'prod' ? b.status === 'approved' && b.release === 'prod' : b.status === 'approved' || b.release === 'dev'
  if (!gate) out.push('gate')
  return out
}

/** 글 없는 그림책(낱말 수 0) — 「그림 산책」으로 열고 읽어 줄 책에는 세지 않는다(보완 2026-12-21 저녁 2). 낱말 수를 모르면 글 있는 책으로 본다. */
export function isWordless(b: StockBook): boolean {
  return b.open ? b.open.kind === 'picture_walk' : b.wordCount === 0
}

/** 그림 산책 열림 조건 — 낭독은 해당 없음(아이용·권리 · 쓰임 판정 · 관문). */
export function walkUnmet(b: StockBook, env: 'prod' | 'dev'): Condition[] {
  if (env === 'dev' && b.open) return unmet(b, env)
  return unmetLegacy(b, env).filter((c) => c !== 'narration')
}

/** 책이 드는 구간 — 섬 구간 하나 + (열린 바다 쓰임이면) 열린 바다. 한 책이 두 줄에 셀 수 있다. 혼자 읽기 책(계약 판 19 §46)은 열린 바다에만. */
export function bandsOf(b: StockBook): BandKey[] {
  if (b.open?.kind === 'solo_read') return ['ra_sea']
  const out: BandKey[] = []
  const def = BANDS.find((d) => b.island != null && d.islands.includes(b.island))
  if (def) out.push(def.key)
  if (usesOpenSea(b.usage)) out.push('ra_sea')
  return out
}

export interface BandRow {
  def: BandDef
  prod: number
  dev: number
  draft: number
  /** 최소값과의 차이(0 이상) — 운영 기준·개발 기준 */
  gapProd: number
  gapDev: number
  /** 단계별 분포 — 섬 구간은 섬 번호, 열린 바다는 단계(1~4, 모름 0). 값은 [운영, 개발, 초안] */
  byLevel: { level: number; prod: number; dev: number; draft: number }[]
  /** 그림 산책(글 없는 그림책) — 읽어 줄 책(prod·dev·draft)과 따로 센다. 열림 = 낭독 뺀 조건 셋. */
  walk: { prod: number; dev: number; total: number }
  /** 개발에서 안 열린 책이 막힌 조건 수(한 책이 여러 조건에 걸릴 수 있다) */
  blocked: Record<Condition, number>
}

export interface Candidate { bookId: string; title: string; level: number | null; unmet: Condition[]; narrationLeft: number | null; wordCount: number | null }

export interface BandStock {
  rows: BandRow[]
  /** 개발 기준 차이가 가장 큰 구간(참고) */
  worst: BandKey
  /** 채우는 차례(가 → 나 → 다 → 라)의 첫 모자란 구간 — 후보는 이 구간 */
  focus: BandKey
  candidates: Candidate[]
  books: number
}

function levelOf(def: BandDef, b: StockBook): number {
  return def.key === 'ra_sea' ? b.seaStage ?? 0 : b.island ?? 0
}

/** 구간별 재고 · 가장 모자란 구간(개발 기준 차이가 가장 큰 곳, 같으면 비율) · 그 구간 다음 후보 limit 권. */
export function bandStock(books: readonly StockBook[], limit = 20): BandStock {
  const rows: BandRow[] = BANDS.map((def) => {
    const mine = books.filter((b) => bandsOf(b).includes(def.key))
    const levels = new Map<number, { prod: number; dev: number; draft: number }>()
    const blocked = Object.fromEntries(CONDITIONS.map((c) => [c, 0])) as Record<Condition, number>
    let prod = 0, dev = 0, draft = 0
    const walk = { prod: 0, dev: 0, total: 0 }
    for (const b of mine) {
      if (isWordless(b)) {
        walk.total++
        if (walkUnmet(b, 'prod').length === 0) walk.prod++
        if (walkUnmet(b, 'dev').length === 0) walk.dev++
        continue
      }
      const lv = levelOf(def, b)
      const cell = levels.get(lv) ?? { prod: 0, dev: 0, draft: 0 }
      const p = unmet(b, 'prod').length === 0
      const missDev = unmet(b, 'dev')
      if (p) { prod++; cell.prod++ }
      if (missDev.length === 0) { dev++; cell.dev++ } else { draft++; cell.draft++; for (const c of missDev) blocked[c]++ }
      levels.set(lv, cell)
    }
    const byLevel = [...levels.entries()].sort((a, b) => a[0] - b[0]).map(([level, v]) => ({ level, ...v }))
    return { def, prod, dev, draft, gapProd: Math.max(0, def.min - prod), gapDev: Math.max(0, def.min - dev), byLevel, walk, blocked }
  })
  const worst = [...rows].sort((a, b) => b.gapDev - a.gapDev || b.gapDev / b.def.min - a.gapDev / a.def.min)[0].def.key
  const focus = rows.find((r) => r.gapDev > 0)?.def.key ?? worst
  const candidates = books
    .filter((b) => bandsOf(b).includes(focus) && !isWordless(b) && unmet(b, 'dev').length > 0)
    .map((b): Candidate => ({ bookId: b.bookId, title: b.title, level: levelOf(BANDS.find((d) => d.key === focus)!, b), unmet: unmet(b, 'dev'), narrationLeft: b.narration ? b.narration.sentences - b.narration.clearDone : null, wordCount: b.wordCount }))
    // 가까운 책부터: 막힌 조건 수 → 남은 또렷한 벌 문장(모르면 뒤) → 짧은 책
    .sort((a, b) => a.unmet.length - b.unmet.length || (a.narrationLeft ?? 1e9) - (b.narrationLeft ?? 1e9) || (a.wordCount ?? 1e9) - (b.wordCount ?? 1e9) || a.title.localeCompare(b.title))
    .slice(0, limit)
  return { rows, worst, focus, candidates, books: books.length }
}

/** 꾸러미 narration_v2 → 문장 수·두 벌 통과 수. 연출표 문장(direction.sentences)이 있으면 그것이 「모든 문장」이다. */
export function narrationStateOf(elements: unknown): NarrationState | null {
  const n = (elements as { narration_v2?: { direction?: { sentences?: { id?: string; refrain_of?: string }[] }; sentences?: { id?: string; clear?: unknown; story?: unknown }[] } } | null)?.narration_v2
  if (!n || !Array.isArray(n.sentences)) return null
  const ok = (c: unknown) => { const x = c as { url?: unknown; sha256?: unknown; seconds?: unknown } | null; return !!x && typeof x.url === 'string' && /^[0-9a-f]{64}$/.test(String(x.sha256 ?? '')) && typeof x.seconds === 'number' && x.seconds > 0 }
  const byId = new Map(n.sentences.filter((s) => typeof s?.id === 'string').map((s) => [s.id as string, s]))
  const ids = Array.isArray(n.direction?.sentences) && n.direction!.sentences!.length ? n.direction!.sentences!.map((s) => String(s?.id ?? '')) : [...byId.keys()]
  if (!ids.length) return null
  // 되풀이 문장(refrain_of)은 원 문장 클립을 다시 쓴다 — 자기 클립이 없으면 원 문장 클립으로 센다.
  const refrain = new Map((n.direction?.sentences ?? []).filter((d) => typeof d?.refrain_of === 'string').map((d) => [String(d.id), String(d.refrain_of)]))
  const has = (id: string, set: 'clear' | 'story') => { const s = byId.get(id); if (s && ok(s[set])) return true; const src = refrain.get(id); return !!src && !!byId.get(src) && ok(byId.get(src)![set]) }
  let clearDone = 0, storyDone = 0
  for (const id of ids) { if (has(id, 'clear')) clearDone++; if (has(id, 'story')) storyDone++ }
  return { sentences: ids.length, clearDone, storyDone }
}

export type BandGroup = BandDef['group']
/**
 * 개발 열림 책 — 앱이 쓰는 모양. 6차 §3(2026-12-22): 구간 밖 책을 고르지 않게 구간·쓰임 구간·뜻 낱말 원형을 싣는다.
 * groups = 섬 단계로 정한 구간(가·나·다·라 · 열린 바다 쓰임이면 라 포함) · usageBands = 쓰임 판정 구간(확정 또는 두 AI 일치).
 */
export type DevOpenBook = {
  bookId: string; title: string; island: number | null; bands: ReturnType<typeof bandsOf>; narrationSets: ReturnType<typeof narrationSets>
  /** 계약 판 19 §46: 'solo_read' = 낭독 없이 혼자 읽기만(열린 바다 · 들으며 읽기·읽어 주기는 소리가 온 뒤) */
  kind: 'read_aloud' | 'picture_walk' | 'solo_read'
  groups: BandGroup[]; usageBands: IslandBand[]; meaningLemmas: string[]; premeetWords: string[]
  /** 계약 판 14(선택) — 이름 낱말(소문자). 적합도에서 뺀다(listenReadChoice). 앞 판 앱은 읽지 않아도 된다. */
  nameWords: string[]
  /** 계약 판 15(선택) — 눌러 들을 낱말(꾸러미 listen_read.press_words). 있으면 listenReadChoice 에 pressWords 로 넘긴다 · 없으면 키 없음(계산값). */
  pressWords?: string[]
}
export function groupsOf(b: StockBook): BandGroup[] {
  return [...new Set(bandsOf(b).map((k) => BANDS.find((d) => d.key === k)!.group))]
}
/** 개발에서 열리는 책(계약 판 10 §27) — 읽어 줄 책은 조건 넷, 글 없는 책은 낭독을 뺀 셋으로 그림 산책. 순수 함수(loadDevOpenBooks 가 쓴다). */
export function devOpenOf(books: StockBook[]): DevOpenBook[] {
  return books
    .filter((b) => (isWordless(b) ? walkUnmet(b, 'dev') : unmet(b, 'dev')).length === 0)
    .map((b) => ({
      bookId: b.bookId, title: b.title, island: b.island, bands: bandsOf(b), narrationSets: b.open?.kind === 'solo_read' ? [] : narrationSets(b.narration),
      kind: isWordless(b) ? 'picture_walk' : b.open?.kind === 'solo_read' ? 'solo_read' : 'read_aloud',
      groups: groupsOf(b), usageBands: b.open?.kind === 'solo_read' ? ['open'] : devUsageBands(b.usage), meaningLemmas: b.meaningLemmas ?? [], premeetWords: b.premeetWords ?? [], nameWords: b.nameWords ?? [],
      ...(b.pressWords ? { pressWords: b.pressWords } : {}),
    }))
}

/** 섬 번호 → 구간(가·나·다·라). 범위 밖이면 null. */
export function groupOfIsland(island: number): BandGroup | null {
  return BANDS.find((d) => d.islands.includes(island))?.group ?? null
}
const USAGE_BAND_OF_ISLAND: Record<number, IslandBand> = { 1: '1-2', 2: '1-2', 3: '3-4', 4: '3-4', 5: '5-6', 6: '5-6' }
/**
 * 그 섬 아이에게 고를 수 있는 개발 열림 책 — 구간이 같고, 쓰임 판정 구간에 그 섬이 든 책만. 구간 밖 대체는 하지 않는다
 * (빈 목록이면 앱은 「오늘의 책 없음」으로 둔다 — Granddad is Sick 처럼 구간 나 책이 섬 1 아이에게 나오지 않게).
 */
export function devOpenForIsland(books: readonly DevOpenBook[], island: number): DevOpenBook[] {
  const g = groupOfIsland(island), ub = USAGE_BAND_OF_ISLAND[island]
  if (!g || !ub) return []
  return books.filter((b) => b.groups.includes(g) && b.usageBands.includes(ub))
}

/** 구간마다 오늘 열 수 있는 것 — 읽어 줄 책·그림 산책 수(대시보드 맨 위). */
export function devOpenCountByGroup(books: readonly DevOpenBook[], group: BandGroup): { readAloud: number; walk: number; solo: number } {
  const inG = books.filter((b) => b.groups.includes(group))
  return { readAloud: inG.filter((b) => b.kind === 'read_aloud').length, walk: inG.filter((b) => b.kind === 'picture_walk').length, solo: inG.filter((b) => b.kind === 'solo_read').length }
}
