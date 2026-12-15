// apps/web/src/lib/play-factory/usage-draft.ts
//
// StoryWeaver 쓰임 판정 자동 초안·확정·덮음 판(PLAY_STORYWEAVER_STEM_DESIGN §3.2·§3.6·§3.7·§7.2). 순수 함수.
// 초안 입력 = 단계(0 = 글 없는 책) · 길이 · 그 책의 새 낱말 수 · 그림만으로 이해되는지. 큐레이터가 확정한다.
// 저장(curation_meta.play_usage)은 DB 쓰기라 usageUpdateSql 로 SQL 만 만든다 — 승인 뒤 적용.

import {
  ISLAND_BANDS,
  USAGE_DEFAULTS,
  USAGE_KINDS,
  readPlayUsage,
  usageHasUse,
  usageJudged,
  type IslandBand,
  type PlayUsage,
  type UsageEntry,
  type UsageKind,
  type UsageStatus,
} from '@/lib/play-content/storyweaver-usage'

export interface UsageDraftInput {
  /** 0 = 글 없는 책·그림 찾기 책, 1~4 = StoryWeaver 단계. null = 모름. */
  stage: number | null
  wordCount: number | null
  /** 그 책이 새로 요구하는 낱말 수(§3.4). null = 아직 안 셈. */
  newWords: number | null
  pictureOnly: boolean
  /** CC BY 책인가 — 줄인 판은 CC BY 에서만. */
  ccBy?: boolean
}

const e = (bands: IslandBand[], mode?: UsageEntry['mode'], reason?: string): UsageEntry => ({ bands, status: 'draft', ...(mode ? { mode } : {}), ...(reason ? { reason } : {}) })

/** §3.2 판정표 + §3.6 길이 규칙 + §3.4 새 낱말 상한. now 는 주입한다. */
export function draftPlayUsage(input: UsageDraftInput, now: string): PlayUsage {
  const { stage, wordCount, newWords, pictureOnly } = input
  const flags: string[] = []
  const u: PlayUsage = { basis: { stage: stage ?? -1, wordCount, newWords, pictureOnly }, drafted_at: now }
  if (stage === null || !Number.isInteger(stage) || stage < 0 || stage > 4) {
    u.flags = ['stage_unknown']
    return u
  }
  if (stage === 0) {
    u.walk = pictureOnly ? e(['1-2', '3-4', '5-6'], 'plain', '섬 3~4 그림 보고 말하기 · 섬 5~6 그림 보고 쓰기') : { bands: [], status: 'rejected', reason: '그림만으로 이해되지 않는 글 없는 책' }
  } else if (stage === 1) {
    u.walk = e(['1-2'])
    u.aloud = e(['1-2', '3-4'])
    u.read = e(['3-4', '5-6'], 'together_to_alone', '섬 3~4 같이 읽기 · 섬 5~6 혼자 읽기')
  } else if (stage === 2) {
    u.walk = e(['1-2'])
    u.aloud = e(['3-4'])
    u.read = e(['3-4', '5-6'], 'together_to_alone', '섬 3~4 같이 읽기 · 섬 5~6 같이 → 혼자 읽기')
  } else if (stage === 3) {
    u.aloud = e(['3-4', '5-6'], 'split', '섬 3~4 나눠서')
    u.read = e(['5-6'], 'together')
  } else {
    u.aloud = e(['5-6'], 'split')
    flags.push('alone_next_app')
  }
  if (stage > 0 && u.walk && !pictureOnly) u.walk = { bands: [], status: 'rejected', reason: '그림만으로 장면이 이해되지 않음' }

  // 길이 — 칸 상한을 넘으면 나눠서. 1,000 넘으면 나눠 읽어 주기 또는 줄인 판.
  if (wordCount === null) flags.push('word_count_unknown')
  else if (stage > 0) {
    for (const k of ['aloud', 'read'] as const) {
      const en = u[k]
      if (!en || en.status !== 'draft') continue
      const over = en.bands.filter((b) => wordCount > USAGE_DEFAULTS.lengthLimit[b])
      if (over.length) {
        flags.push(...over.map((b) => `split.${k}:${b}`))
        if (k === 'aloud') en.mode = 'split'
      }
    }
    if (wordCount > USAGE_DEFAULTS.abridgeOver) {
      flags.push('over_1000')
      if (input.ccBy) u.play_edition = e(['3-4', '5-6'], 'plain', '1,000낱말 넘는 CC BY 책 — 줄인 판(개작 표시·출처)')
    }
  }
  if (newWords === null) flags.push('new_words_unknown')
  else if (newWords > USAGE_DEFAULTS.preteachMax) flags.push('bridge_needed')
  if (flags.length) u.flags = flags
  return u
}

export interface UsageDecision { status: Exclude<UsageStatus, 'draft'>; reason?: string; bands?: IslandBand[] }

/** 초안을 확정한다. 결정이 없는 초안 칸은 그대로 확정. 불가에는 사유가 있어야 한다. */
export function confirmPlayUsage(u: PlayUsage, actor: string, now: string, decisions: Partial<Record<UsageKind, UsageDecision>> = {}): { ok: true; usage: PlayUsage } | { ok: false; error: string } {
  if (!actor.trim()) return { ok: false, error: '확정한 계정이 필요합니다' }
  if (u.flags?.includes('stage_unknown')) return { ok: false, error: '단계를 모르는 책은 확정할 수 없습니다' }
  const out: PlayUsage = { ...u, confirmed_by: actor, confirmed_at: now }
  for (const k of USAGE_KINDS) {
    const d = decisions[k]
    const cur = u[k]
    if (d) {
      if (d.status === 'rejected' && !d.reason?.trim()) return { ok: false, error: `${k}: 불가에는 사유가 필요합니다` }
      const bands = (d.bands ?? cur?.bands ?? []).filter((b) => ISLAND_BANDS.includes(b))
      if (d.status === 'confirmed' && !bands.length) return { ok: false, error: `${k}: 섬 구간이 없습니다` }
      out[k] = { ...(cur ?? {}), bands, status: d.status, ...(d.reason ? { reason: d.reason } : {}) }
    } else if (cur?.status === 'draft') out[k] = { ...cur, status: 'confirmed' }
  }
  if (!USAGE_KINDS.some((k) => out[k])) return { ok: false, error: '쓰임 칸이 하나도 없습니다' }
  return { ok: true, usage: out }
}

const sqlStr = (s: string) => `'${s.replace(/'/g, "''")}'`
/** 승인 대상 SQL — play_usage 키 하나만 바꾼다(다른 curation_meta 키 보존). */
export function usageUpdateSql(rows: readonly { id: string; usage: PlayUsage }[]): string {
  return rows
    .filter((r) => /^[0-9a-f-]{36}$/i.test(r.id))
    .map((r) => `update library_seed_catalog set curation_meta = jsonb_set(coalesce(curation_meta, '{}'::jsonb), '{play_usage}', ${sqlStr(JSON.stringify(r.usage))}::jsonb, true) where id = ${sqlStr(r.id)};`)
    .join('\n')
}

// ── 덮음 판(§3.7) ─────────────────────────────────────────────────────────
export interface CoverageRow { stage: number | null; meta: unknown; published: boolean }
export interface CoverageCell { total: number; judged: number; withUse: number; published: number }
export interface UsageCoverage {
  total: CoverageCell
  /** 단계별(키 'none' = 단계 모름). */
  byStage: Record<string, CoverageCell>
  /** 섬 구간별 — 그 구간에 확정 쓰임이 있는 책 수. */
  byBand: Record<IslandBand, number>
  words: { used: number; gated: number; pending: number; ratio: number | null }
}

const cell = (): CoverageCell => ({ total: 0, judged: 0, withUse: 0, published: 0 })

/** publishedWords = 발행 책이 쓰는 낱말, gatedWords = 관문 통과 낱말(dictionary_kid_core). */
export function buildUsageCoverage(rows: readonly CoverageRow[], publishedWords: readonly string[] = [], gatedWords: readonly string[] = []): UsageCoverage {
  const total = cell()
  const byStage: Record<string, CoverageCell> = {}
  const byBand: Record<IslandBand, number> = { '1-2': 0, '3-4': 0, '5-6': 0 }
  for (const r of rows) {
    const key = r.stage === null ? 'none' : String(r.stage)
    const c = (byStage[key] ??= cell())
    const u = readPlayUsage(r.meta)
    const judged = usageJudged(u)
    const use = usageHasUse(u)
    for (const t of [total, c]) {
      t.total++
      if (judged) t.judged++
      if (use) t.withUse++
      if (r.published) t.published++
    }
    if (u) for (const b of ISLAND_BANDS) if (USAGE_KINDS.some((k) => u[k]?.status === 'confirmed' && u[k]!.bands.includes(b))) byBand[b]++
  }
  const used = new Set(publishedWords.map((w) => w.toLowerCase()))
  const gated = new Set(gatedWords.map((w) => w.toLowerCase()))
  const passed = [...used].filter((w) => gated.has(w)).length
  return { total, byStage, byBand, words: { used: used.size, gated: passed, pending: used.size - passed, ratio: used.size ? passed / used.size : null } }
}
