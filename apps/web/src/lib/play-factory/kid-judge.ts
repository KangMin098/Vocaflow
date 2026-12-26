// apps/web/src/lib/play-factory/kid-judge.ts
// 아이용 판정 대기열(차례 5) — 순수·결정적. 기준 정본 docs/curriculum/AGE_BAND_CRITERIA.md.
// 기계 제안은 언제나 ai_review(제안)이고 age_band 를 바꾸지 않는다. 값은 사람이 고른 판정만 쓴다.
// 저장 자리: library_books.age_band(사람 판정) + curation_metadata.kid_judge(누가·언제·제안과 같았는지 — jsonb 키 하나, 마이그레이션 없음).

import { LOOP_KIND_KO, parsePlayLoop } from './loop-classify'
import type { LoopKind } from './guide-pack'
import { playLicenseOk } from './play-license'
import { knowledgeWords } from '../play-content/word-tokens'

/** 그림책 원천 — 아동 출판 출처라 내용에 걸림이 없으면 기준 §3 에 따라 kids 후보다. */
export const KID_JUDGE_SOURCES = ['storyweaver', 'african_storybook', 'lets_read', 'gdl', 'book_dash'] as const
export const KID_BANDS = ['kids', 'all', 'teen', 'adult'] as const
export type KidBand = (typeof KID_BANDS)[number]
export const KID_BAND_KO: Record<KidBand, string> = { kids: '아이용', all: '누구나', teen: '청소년', adult: '성인' }
/** 한 번에 저장할 수 있는 판정 수 — 사람이 한 화면에서 본 만큼만. */
export const KID_JUDGE_BATCH_MAX = 50
export const KID_JUDGE_RULE_MODEL = 'rule:kid-judge@1'

export interface KidJudgeRow {
  id: string
  title: string
  source: string
  status: string
  license: string | null
  vLevel: number | null
  swLevel: string | null
  loop: LoopKind | null
  pages: string[]
}

/** 걸림 낱말 — 기준 §2 의 폭력·약물·공포·연애 주제. 하나라도 있으면 제안을 비워 사람이 본문을 보게 한다. */
const FLAG_WORDS: Record<string, string> = {
  kill: '폭력', killed: '폭력', kills: '폭력', blood: '폭력', bloody: '폭력', gun: '폭력', guns: '폭력', knife: '폭력', murder: '폭력', war: '폭력', soldier: '폭력', soldiers: '폭력', beat: '폭력', beaten: '폭력',
  dead: '죽음', die: '죽음', died: '죽음', dies: '죽음', death: '죽음', funeral: '죽음', grave: '죽음',
  beer: '술·약물', wine: '술·약물', drunk: '술·약물', alcohol: '술·약물', cigarette: '술·약물', smoke: '술·약물', drugs: '술·약물',
  ghost: '공포', ghosts: '공포', witch: '공포', devil: '공포', monster: '공포',
  kiss: '연애', married: '연애', pregnant: '연애', boyfriend: '연애', girlfriend: '연애',
  hiv: '질병', aids: '질병', sick: '질병', hospital: '질병',
}

export interface KidSuggestion {
  band: KidBand | null
  flags: { word: string; topic: string }[]
  reason: string
  review: 'ai_review'
  ai_model: typeof KID_JUDGE_RULE_MODEL
}

/** CC BY 계열(표기 변형 「CC-BY-4.0」 포함 · NC·ND·SA 제외) — 정본 play-license.ts. */
export function rightsOk(license: string | null): boolean {
  return playLicenseOk(license)
}

/** 기계 제안 — 판정이 아니다. 걸림 낱말이 있거나 아동 출처가 아니면 band=null(사람이 본문으로 판단). */
export function suggestKidBand(row: Pick<KidJudgeRow, 'source' | 'title' | 'pages'>): KidSuggestion {
  // 앎 판정(knowledgeWords) — 걸림 낱말 찾기: 줄임꼴은 풀어 부분마다, 굽은 따옴표도 같게.
  const words = knowledgeWords([row.title, ...row.pages].join(' '))
  const seen = new Set<string>()
  const flags: { word: string; topic: string }[] = []
  for (const w of words) {
    const topic = FLAG_WORDS[w]
    if (topic && !seen.has(w)) { seen.add(w); flags.push({ word: w, topic }) }
  }
  const childSource = (KID_JUDGE_SOURCES as readonly string[]).includes(row.source)
  if (!childSource) return { band: null, flags, reason: '아동 출판 출처가 아님 — 본문 판단', review: 'ai_review', ai_model: KID_JUDGE_RULE_MODEL }
  if (flags.length > 0) return { band: null, flags, reason: `걸림 낱말 ${flags.length}개 — 그 쪽을 읽고 판단`, review: 'ai_review', ai_model: KID_JUDGE_RULE_MODEL }
  if (words.length < 20) return { band: null, flags, reason: '쪽 글이 거의 없음 — 그림으로 판단', review: 'ai_review', ai_model: KID_JUDGE_RULE_MODEL }
  return { band: 'kids', flags, reason: '아동 출판 그림책 · 걸림 낱말 없음(기준 §3)', review: 'ai_review', ai_model: KID_JUDGE_RULE_MODEL }
}

/** 걸림 낱말이 든 쪽 번호(1부터) — 사람이 그 쪽만 펼쳐 보게. */
export function flaggedPages(pages: readonly string[], flags: readonly { word: string }[]): number[] {
  if (flags.length === 0) return []
  const set = new Set(flags.map((f) => f.word))
  return pages.flatMap((p, i) => (knowledgeWords(p).some((w) => set.has(w)) ? [i + 1] : []))
}

export interface KidDecisionInput { id: string; band: KidBand }
export interface KidJudgeRecord {
  band: KidBand
  review: 'human_review'
  decided_by: string
  decided_at: string
  suggestion: { band: KidBand | null; review: 'ai_review'; ai_model: string; flags: string[] } | null
  agreed_with_suggestion: boolean | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 요청 본문을 검사해 판정 목록으로. 모르는 값·중복·빈 목록·한도 초과는 거절한다. */
export function parseKidDecisions(body: unknown): KidDecisionInput[] {
  const list = (body as { decisions?: unknown } | null)?.decisions
  if (!Array.isArray(list) || list.length === 0) throw new Error('판정이 없습니다.')
  if (list.length > KID_JUDGE_BATCH_MAX) throw new Error(`한 번에 ${KID_JUDGE_BATCH_MAX}권까지 저장합니다.`)
  const ids = new Set<string>()
  return list.map((d) => {
    const id = (d as { id?: unknown })?.id
    const band = (d as { band?: unknown })?.band
    if (typeof id !== 'string' || !UUID.test(id)) throw new Error('책 id 가 올바르지 않습니다.')
    if (typeof band !== 'string' || !(KID_BANDS as readonly string[]).includes(band)) throw new Error('판정 값이 올바르지 않습니다.')
    if (ids.has(id)) throw new Error('같은 책이 두 번 들어 있습니다.')
    ids.add(id)
    return { id, band: band as KidBand }
  })
}

/** 사람 판정 기록 — review 는 언제나 human_review, 제안은 ai_review 로 따로 남긴다. 시각은 주입. */
export function kidJudgeRecord(band: KidBand, actorId: string, now: Date, suggestion: KidSuggestion | null): KidJudgeRecord {
  if (!actorId) throw new Error('판정자 계정이 없습니다.')
  return {
    band,
    review: 'human_review',
    decided_by: actorId,
    decided_at: now.toISOString(),
    suggestion: suggestion ? { band: suggestion.band, review: 'ai_review', ai_model: suggestion.ai_model, flags: suggestion.flags.map((f) => f.word) } : null,
    agreed_with_suggestion: suggestion?.band ? suggestion.band === band : null,
  }
}

/** curation_metadata 에 kid_judge 키 하나만 더한다(다른 키 보존). */
export function withKidJudge(meta: unknown, record: KidJudgeRecord): Record<string, unknown> {
  const base = meta && typeof meta === 'object' && !Array.isArray(meta) ? (meta as Record<string, unknown>) : {}
  return { ...base, kid_judge: record }
}

export function loopOf(meta: unknown): LoopKind | null {
  const m = meta && typeof meta === 'object' ? (meta as Record<string, unknown>).play_loop : null
  return parsePlayLoop(m)?.kind ?? null
}

export function levelLabel(row: Pick<KidJudgeRow, 'swLevel' | 'vLevel'>): string {
  if (row.swLevel) return `SW ${row.swLevel}`
  return row.vLevel === null ? 'V ?' : `V${row.vLevel}`
}

export interface KidInventoryCell { level: string; loop: string; count: number }
/** 레벨 × 고리 유형 재고 — 아이용 판정·CC BY 책만 센다. */
export function kidInventory(rows: readonly (Pick<KidJudgeRow, 'swLevel' | 'vLevel' | 'loop' | 'license'> & { ageBand: string | null })[]): KidInventoryCell[] {
  const tally = new Map<string, KidInventoryCell>()
  for (const r of rows) {
    if (r.ageBand !== 'kids' || !rightsOk(r.license)) continue
    const level = levelLabel(r)
    const loop = r.loop ? LOOP_KIND_KO[r.loop] : '판정 보류'
    const k = `${level}|${loop}`
    const cell = tally.get(k) ?? { level, loop, count: 0 }
    cell.count += 1
    tally.set(k, cell)
  }
  return [...tally.values()].sort((a, b) => a.level.localeCompare(b.level) || a.loop.localeCompare(b.loop))
}

// ── 두 AI 독립 제안(2026-12-16 · ai_review) — 판정 아님, age_band 에 쓰지 않는다 ──
export interface KidAiOpinion { verdict: KidBand | 'hold'; reasons: string; flag_pages: number[]; review: 'ai_review'; actor: string; ai_model: string }
export interface KidAiSuggestion { id: string; claude: KidAiOpinion | null; codex: KidAiOpinion | null; agree: KidAiOpinion['verdict'] | null }
export const KID_AI_VERDICT_KO: Record<KidAiOpinion['verdict'], string> = { ...KID_BAND_KO, hold: '보류' }

/** 제안 파일(kid-judge-ai-*.json)의 books 를 id 맵으로. 모르는 판정 값은 버린다. */
export function kidAiSuggestionMap(file: { books?: readonly unknown[] } | null | undefined): Map<string, KidAiSuggestion> {
  const ok = (v: unknown): v is KidAiOpinion => !!v && typeof v === 'object' && [...KID_BANDS, 'hold'].includes((v as KidAiOpinion).verdict) && (v as KidAiOpinion).review === 'ai_review'
  const out = new Map<string, KidAiSuggestion>()
  for (const b of file?.books ?? []) {
    const r = b as Partial<KidAiSuggestion>
    if (typeof r.id !== 'string') continue
    const claude = ok(r.claude) ? r.claude : null
    const codex = ok(r.codex) ? r.codex : null
    out.set(r.id, { id: r.id, claude, codex, agree: claude && codex && claude.verdict === codex.verdict ? claude.verdict : null })
  }
  return out
}
