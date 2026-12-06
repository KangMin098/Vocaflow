// apps/web/src/lib/csat/trap-atlas.ts
//
// **오답 지도 — 「평가원은 오답을 몇 가지 방법으로 만드는가」의 순수 모델.**
//
// ── 이 파일이 뒤집는 것 ───────────────────────────────────────────────
// 지금까지 이 제품의 기출 화면은 **유형 26개를 1급 시민**으로 두었다. 유형을 고르면 그 유형의
// 절차와 함정이 나온다. 그러면 학습자가 들고 가야 할 것은 **26벌의 절차**다.
//
// 그런데 3,208개 오답 선지를 전부 세어 보면 그렇게 생기지 않았다 (실측 2026-09-15):
//
//   상위 9가지 함정 = 1,935개 (60.3%) · 각각 **26유형 중 13~17유형**에 걸쳐 나온다
//   10위부터는 갑자기 **4~5유형**으로 떨어진다 ← 여기에 틈이 있다
//
// 13 과 4 사이의 이 틈이 이 화면의 근거다. 위쪽 아홉은 **유형을 가로지르는 기술**이고
// 아래쪽은 유형에 매인 요령이다. 외울 것은 26이 아니라 **9 + (지금 푸는 유형의 몇 개)** 다.
// (작업기억 ~4항목 · Sweller — 학습과학 원칙 6. 26 → 9 는 그 방향으로 가는 감축이다.)
//
// ── 수치는 어디서 오나 ────────────────────────────────────────────────
// `trap-atlas.json` — `scripts/csat/build-trap-atlas.mjs` 가 DB 에서 세어 구운 것이다.
// 손으로 고치지 말 것. 낡았는지는 `node scripts/csat/build-trap-atlas.mjs --check`.
//
// ⚠️ **`server-only` 를 들이지 않는다.** 히어로는 클라이언트에서 유형을 바꾸며 다시 세므로
//    (I3 — 200ms 안에 반응해야 한다) 이 모듈이 브라우저 그래프에 들어간다. JSON 은 정적
//    import 라 조회 왕복이 0 이고, 지문 원문은 애초에 이 파일에 들어오지 않는다.

import raw from './trap-atlas.json'
import { foldByBranch, LURE_BRANCHES, lureAskAny, lureKeysOf, lureName } from './method/lure-names'

/**
 * 번들로 가는 예시 — **비어 있다**(Reveal Gate G3 · 2026-10-06 — 문항 ↔ 함정 연결 자체가 보류 문항의 오답 계열을 드러낸다).
 * 오답 선지 번호 · 끌리는 이유 · 버리는 법은 서버 전용 `trap-atlas-examples.ts` 가 보류 필터 뒤 내보낸다.
 */
export interface TrapExample {
  slug: string
  exam_label: string
  no: number
  type_id: string
}

export interface TrapEntry {
  key: string
  n: number
  recent: number
  items: number
  types: number
  by_type: Record<string, number>
  by_type_recent: Record<string, number>
  examples: TrapExample[]
}

export interface AtlasType {
  id: string
  name: string
  status: string
  distractors: number
  recent: number
  items: number
  named: number
}

export interface AtlasCorpus {
  exams: number
  items: number
  analyzed: number
  distractors: number
  distinct_traps: number
  named: number
  named_recent: number
  recent: number
  year_min: number
  year_max: number
}

interface Atlas {
  built_at: string
  recent_from: number
  min_n: number
  corpus: AtlasCorpus
  types: AtlasType[]
  traps: TrapEntry[]
}

// ⚠️ `as unknown as` 가 필요하다 — 구운 JSON 은 함정마다 `by_type` 의 **키가 다르므로**
//    TS 가 32개의 서로 다른 리터럴 타입으로 읽는다. `Record<string, number>` 와 직접
//    겹치지 않아 한 번에 단언할 수 없다. 모양이 맞는지는 `--check` 와 회귀가 지킨다.
const atlas = raw as unknown as Atlas

export const CORPUS: AtlasCorpus = atlas.corpus
export const RECENT_FROM: number = atlas.recent_from
export const BUILT_AT: string = atlas.built_at
/** 원본(옛 함정 이름) 줄 — 갈래로 합치기 전. 수치 검사 · 빌드 대조용. */
export const RAW_TRAPS: TrapEntry[] = atlas.traps

const addRec = (a: Record<string, number>, b: Record<string, number>) => {
  const o = { ...a }
  for (const [k, v] of Object.entries(b)) o[k] = (o[k] ?? 0) + v
  return o
}
/**
 * 함정 = 원장 오답 갈래 한 벌(INBOX 18:15 ⓑ#7 · `method/lure-names`). 옛 이름 줄을 갈래로 합친다 —
 * n · recent · by_type 은 더하고, items 는 더한 값(한 문항이 두 옛 이름에 걸리면 겹쳐 센다 — 상한),
 * types 는 합친 by_type 의 유형 수.
 */
export const TRAPS: TrapEntry[] = [
  ...foldByBranch(RAW_TRAPS, (t) => t.key, (into, t, branch) =>
    into
      ? { ...into, n: into.n + t.n, recent: into.recent + t.recent, items: into.items + t.items, by_type: addRec(into.by_type, t.by_type), by_type_recent: addRec(into.by_type_recent, t.by_type_recent), examples: [...into.examples, ...t.examples] }
      : { ...t, key: branch, by_type: { ...t.by_type }, by_type_recent: { ...t.by_type_recent }, examples: [...t.examples] },
  ).values(),
].map((t) => ({ ...t, types: Object.values(t.by_type).filter((v) => v > 0).length }))
export const ATLAS_TYPES: AtlasType[] = atlas.types

/**
 * 「유형을 가로지른다」의 경계.
 *
 * 임의로 고른 수가 아니다 — 실측 분포에 **틈이 있다**: 9위(인과 역전)가 13유형인데
 * 10위(지시어 선행사 절단)는 4유형이다. 그 사이 어디를 끊어도 같은 아홉이 나온다.
 * 분포가 바뀌어 틈이 사라지면 이 상수가 아니라 화면의 이야기를 다시 써야 한다 —
 * `__tests__/trap-atlas.test.ts` 가 틈이 아직 있는지 지킨다.
 */
export const UNIVERSAL_MIN_TYPES = 10

export const UNIVERSAL: TrapEntry[] = TRAPS.filter((t) => t.types >= UNIVERSAL_MIN_TYPES)

/**
 * 갈래마다 「어떻게 잡는가」 한 줄 — 원장 오답 물음(`lure_questions.ask`)을 읽는다. 손으로 쓴 문장은 없다(INBOX 18:15 ⓑ#7).
 * 옛 이름 키로 물어도 갈래로 읽어 같은 물음을 준다.
 */
export const BRANCH_DETECTOR: Record<string, string> = Object.fromEntries(
  [...LURE_BRANCHES, ...lureKeysOf('atlas')].flatMap((k) => {
    const ask = lureAskAny(lureName(k))
    return ask ? [[k, ask]] : []
  }),
)
/** 예전 이름 — `BRANCH_DETECTOR` 와 같다. */
export const DETECTOR = BRANCH_DETECTOR

export interface RankRow {
  key: string
  n: number
  pct: number
  /** 이 함정이 걸쳐 있는 유형 수 — 「가로지르는가」의 근거 */
  types: number
  universal: boolean
  detector: string | null
  examples: TrapExample[]
}

export interface Rank {
  /** null 이면 전체 */
  type_id: string | null
  type_name: string | null
  /** 이 범위의 오답 선지 총수 — 막대 비율의 분모 */
  total: number
  rows: RankRow[]
  /** 이름이 안 붙은(드문) 나머지 */
  other: { n: number; pct: number }
}

const typeById = new Map(ATLAS_TYPES.map((t) => [t.id, t]))

/**
 * 한 범위(전체 또는 유형 하나)의 함정 분포.
 *
 * **순수 함수다** — 같은 입력에 같은 값. 히어로가 칩을 누를 때 이것만 다시 부르므로
 * 네트워크 왕복이 0 이고 반응이 프레임 안에 든다(I3).
 *
 * `recentOnly` 는 「최근 4개년만」 — 옛 회차 설계가 지금과 다르다고 보는 학습자를 위한 것.
 */
export function rankFor(typeId: string | null, recentOnly = false): Rank {
  const pick = (t: TrapEntry) =>
    typeId === null ? (recentOnly ? t.recent : t.n) : (recentOnly ? t.by_type_recent : t.by_type)[typeId] ?? 0

  const total =
    typeId === null
      ? recentOnly
        ? CORPUS.recent
        : CORPUS.distractors
      : recentOnly
        ? typeById.get(typeId)?.recent ?? 0
        : typeById.get(typeId)?.distractors ?? 0

  const rows: RankRow[] = TRAPS.map((t) => ({
    key: t.key,
    n: pick(t),
    pct: total > 0 ? (100 * pick(t)) / total : 0,
    types: t.types,
    universal: t.types >= UNIVERSAL_MIN_TYPES,
    detector: BRANCH_DETECTOR[t.key] ?? null,
    // 유형을 고르면 **그 유형의 예시만** 내민다. 다른 유형 예시를 보여 주면 학습자가
    // 「이 유형에서 이렇게 나온다」로 잘못 읽는다. 없으면 전체 예시로 되돌아간다.
    examples:
      typeId === null ? t.examples : t.examples.filter((e) => e.type_id === typeId).length
        ? t.examples.filter((e) => e.type_id === typeId)
        : t.examples,
  }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1))

  const named = rows.reduce((a, r) => a + r.n, 0)
  const other = Math.max(0, total - named)

  return {
    type_id: typeId,
    type_name: typeId ? typeById.get(typeId)?.name ?? typeId : null,
    total,
    rows,
    other: { n: other, pct: total > 0 ? (100 * other) / total : 0 },
  }
}

/**
 * 임의의 셈(내 오답 수 등)을 같은 `Rank` 모양으로 만든다.
 *
 * 화면이 「전체 / 유형 / **나**」를 같은 막대로 그리게 하려고 둔다 — 그리는 길이 하나면
 * 한쪽만 고쳐져 어긋나는 일이 없다. 여기 들어오는 셈은 **이미 이름이 붙은 것**이므로
 * 「그 밖」은 0이다(내 기록에는 이름 없는 함정이 없다 — 훈련이 범용 아홉만 낸다).
 */
export function rankFromCounts(counts: Record<string, number>): Rank {
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const rows: RankRow[] = TRAPS.filter((t) => (counts[t.key] ?? 0) > 0)
    .map((t) => ({
      key: t.key,
      n: counts[t.key]!,
      pct: total > 0 ? (100 * counts[t.key]!) / total : 0,
      types: t.types,
      universal: t.types >= UNIVERSAL_MIN_TYPES,
      detector: BRANCH_DETECTOR[t.key] ?? null,
      examples: t.examples,
    }))
    .sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1))

  return { type_id: null, type_name: null, total, rows, other: { n: 0, pct: 0 } }
}

/**
 * 배수의 자 — **이름 붙은 것끼리만** 견준다.
 *
 * ⚠️ 여기서 한 번 틀렸다(실측 2026-09-15). 처음에는 「유형 안 비율 ÷ 전체 비율」로 쟀는데,
 *    두 비율의 **분모가 다르다**: 전체는 24.4%가 「그 밖」(이름 못 붙인 드문 함정)인데
 *    R-BLANK 는 오답 460개가 전부 이름을 받아 「그 밖」이 0이다. 그래서 그 유형에서는
 *    **여섯 줄이 모두 ×1.3 이상**으로 떴다 — 전부 유난하면 아무것도 유난하지 않다.
 *    분모를 「이름 붙은 것의 합」으로 맞추면 견줄 수 있는 값이 된다.
 */
function namedShare(rank: Rank): Map<string, number> {
  const named = rank.rows.reduce((a, r) => a + r.n, 0)
  return new Map(rank.rows.map((r) => [r.key, named > 0 ? r.n / named : 0]))
}

/** 전체 분포에서 각 함정이 「이름 붙은 오답」 중 차지하는 몫. 배수의 분모다. */
export function baselineShare(recentOnly = false): Map<string, number> {
  return namedShare(rankFor(null, recentOnly))
}

/** 이 범위에서 함정이 차지하는 몫 ÷ 전체에서의 몫. 1 보다 크면 여기서 유난하다. */
export function liftOf(rank: Rank, key: string, base: Map<string, number>): number | null {
  const b = base.get(key)
  if (!b) return null
  const share = namedShare(rank).get(key) ?? 0
  return share / b
}

/**
 * 한 유형에서 **전체보다 유난히 잦은** 함정 — 「이 유형에서 특히 조심할 것」.
 *
 * 그냥 상위 셋을 보여 주면 어느 유형을 눌러도 「어휘 함정 · 부분 사실 · 반대 진술」이 나온다
 * (그게 전체 1~3위니까). 학습자에게 그것은 정보가 아니다. 그래서 **배수**로 고른다 —
 * 표본이 얇으면 배수가 출렁이므로 최소 개수를 함께 건다.
 */
export function standoutFor(typeId: string, minN = 4, minLift = 1.3): RankRow[] {
  const base = baselineShare()
  const rank = rankFor(typeId)
  const share = namedShare(rank)
  const lift = (k: string) => (base.get(k) ? (share.get(k) ?? 0) / base.get(k)! : 0)
  return rank.rows.filter((r) => r.n >= minN && lift(r.key) >= minLift).sort((a, b) => lift(b.key) - lift(a.key))
}

/** 화면이 「몇 가지를 외우면 되는가」를 말할 때 쓰는 값. */
export function universalCoverage(): { kinds: number; n: number; pct: number; minTypes: number } {
  const n = UNIVERSAL.reduce((a, t) => a + t.n, 0)
  return {
    kinds: UNIVERSAL.length,
    n,
    pct: (100 * n) / CORPUS.distractors,
    minTypes: Math.min(...UNIVERSAL.map((t) => t.types)),
  }
}
