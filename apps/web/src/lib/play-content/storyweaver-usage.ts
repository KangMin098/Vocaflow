// apps/web/src/lib/play-content/storyweaver-usage.ts
//
// StoryWeaver 책의 Play 쓰임 판정 계약(PLAY_STORYWEAVER_STEM_DESIGN §3.1·§3.2·§3.6·§7.2). 어드민 소유(PLAY_ADMIN_MASTER_DESIGN §5.1).
// 저장 자리: library_seed_catalog.curation_meta.play_usage — 다른 curation_meta 키는 보존한다(마이그레이션 없음).
// 이 파일은 타입·출발값·읽기/합치기만 둔다. 초안 계산은 lib/play-factory/usage-draft.ts.

/** 세 쓰임 + 줄인 판(1,000낱말 넘는 CC BY 책만 예외). */
export const USAGE_KINDS = ['walk', 'aloud', 'read', 'play_edition'] as const
export type UsageKind = (typeof USAGE_KINDS)[number]
export const USAGE_KIND_KO: Record<UsageKind, string> = { walk: '그림 산책', aloud: '읽어 주기', read: '같이·혼자 읽기', play_edition: '줄인 판' }

export type UsageStatus = 'draft' | 'confirmed' | 'rejected'
/** 섬 구간 — 판정표의 세 칸(섬 1~2 · 3~4 · 5~6). */
export type IslandBand = '1-2' | '3-4' | '5-6'
export const ISLAND_BANDS: readonly IslandBand[] = ['1-2', '3-4', '5-6']

/** 판정표 한 칸에서의 방식 — 나눠서·같이→혼자 같은 꼬리표. */
export type UsageMode = 'plain' | 'split' | 'together' | 'together_to_alone' | 'alone' | 'speak' | 'write'

export interface UsageEntry {
  bands: IslandBand[]
  mode?: UsageMode
  status: UsageStatus
  reason?: string
}

export interface PlayUsage {
  walk?: UsageEntry
  aloud?: UsageEntry
  read?: UsageEntry
  play_edition?: UsageEntry
  /** 초안 입력(다시 계산할 때 대조). */
  basis?: { stage: number; wordCount: number | null; newWords: number | null; pictureOnly: boolean; tokens?: number | null }
  flags?: string[]
  drafted_at?: string
  confirmed_by?: string
  confirmed_at?: string
}

/** 출발값(§3.2·§3.4·§3.6). */
export const USAGE_DEFAULTS = {
  /** 한 번에 듣거나 읽는 양 — 넘으면 나눈다. */
  lengthLimit: { '1-2': 150, '3-4': 350, '5-6': 650 } as Record<IslandBand, number>,
  /** 이 길이를 넘으면 나눠 읽어 주거나 줄인 판. */
  abridgeOver: 1000,
  /** 미리 만나기 상한 — 책당 가르치는 낱말(미리 만나기) 최대 수. 나머지 새 낱말은 문맥으로 만난다. */
  preteachMax: 8,
  /**
   * 다리 책 표시 — 미리 만나기(8) 뒤 문맥으로만 만나는 새 낱말(원형)이 본문 낱말의 이 비율(%)을 넘으면.
   * 2026-12-16 실측(241권, 원형 묶기 + kid_core 시작, 사다리 순서): 문맥 비율 p50 2.7 · p75 4.4 · p90 6.9 → 5%면 45권(18.7%) 표시.
   * 옛 기준(새 낱말 > 8)은 원형 219권(91%)·철자형 231권(96%)을 표시했다(PLAY_ADMIN_PROGRESS 차례 4 W1 판정).
   */
  contextMaxPct: 5,
  /** 본문 낱말 수를 모를 때의 대체 기준 — 문맥 노출 새 낱말 수(같은 실측 문맥 낱말 수 p75 = 11). */
  contextMaxCount: 11,
} as const

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const STATUSES: readonly UsageStatus[] = ['draft', 'confirmed', 'rejected']

function parseEntry(v: unknown): UsageEntry | undefined {
  if (!isObj(v) || !STATUSES.includes(v.status as UsageStatus) || !Array.isArray(v.bands)) return undefined
  const bands = v.bands.filter((b): b is IslandBand => ISLAND_BANDS.includes(b as IslandBand))
  return { bands, status: v.status as UsageStatus, ...(typeof v.mode === 'string' ? { mode: v.mode as UsageMode } : {}), ...(typeof v.reason === 'string' ? { reason: v.reason } : {}) }
}

/** curation_meta 에서 play_usage 를 읽는다. 모양이 틀린 칸은 버린다. */
export function readPlayUsage(meta: unknown): PlayUsage | null {
  const u = isObj(meta) ? meta.play_usage : null
  if (!isObj(u)) return null
  const out: PlayUsage = {}
  for (const k of USAGE_KINDS) {
    const e = parseEntry(u[k])
    if (e) out[k] = e
  }
  if (isObj(u.basis)) out.basis = u.basis as PlayUsage['basis']
  if (Array.isArray(u.flags)) out.flags = u.flags.filter((f): f is string => typeof f === 'string')
  for (const k of ['drafted_at', 'confirmed_by', 'confirmed_at'] as const) if (typeof u[k] === 'string') out[k] = u[k] as string
  return out
}

/** curation_meta 에 play_usage 키 하나만 바꿔 넣는다 — 다른 키는 그대로. */
export function withPlayUsage(meta: unknown, usage: PlayUsage): Record<string, unknown> {
  return { ...(isObj(meta) ? meta : {}), play_usage: usage }
}

/** 판정이 끝났는가 — 초안이 하나라도 남으면 아니다. 칸이 하나도 없으면 아니다. */
export function usageJudged(u: PlayUsage | null): boolean {
  if (!u) return false
  const es = USAGE_KINDS.map((k) => u[k]).filter((e): e is UsageEntry => !!e)
  return es.length > 0 && es.every((e) => e.status !== 'draft')
}

/** 확정된 쓰임이 하나 이상인가. */
export function usageHasUse(u: PlayUsage | null): boolean {
  return !!u && USAGE_KINDS.some((k) => u[k]?.status === 'confirmed' && (u[k]?.bands.length ?? 0) > 0)
}

// ── 이야기 낱말 관문(§3.3) ─────────────────────────────────────────────────
/** 낱말 하나의 관문 재료. 통과한 낱말은 dictionary_kid_core(source='play_story')에 있다. */
export interface StoryWordGateInput {
  word: string
  inDictionary: boolean
  kidSafe: boolean
  sound: boolean
  /** 장면 그림(처음 나오는 쪽 자르기) — 그림으로 보일 수 없는 낱말은 abstract 로 대신한다. */
  picture: boolean
  abstract?: boolean
}

/** 관문에서 빠진 것 — 빈 배열이면 통과. */
export function storyWordGateMissing(w: StoryWordGateInput): string[] {
  const m: string[] = []
  if (!w.inDictionary) m.push('dictionary')
  if (!w.kidSafe) m.push('kid_safe')
  if (!w.sound) m.push('sound')
  if (!w.picture && !w.abstract) m.push('picture')
  return m
}
export const storyWordGatePassed = (w: StoryWordGateInput) => storyWordGateMissing(w).length === 0
