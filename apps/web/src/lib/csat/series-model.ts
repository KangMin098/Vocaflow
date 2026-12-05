// apps/web/src/lib/csat/series-model.ts
//
// **카탈로그(시리즈 × 학령)의 순수 모델** — 타입·상수·판정만. DB 도 파일도 안 읽는다.
//
// ⚠️ 실측 쪽(`series-view.ts`)은 `server-only` 를 import 하므로, 클라이언트 컴포넌트가
//   거기서 **값**을 하나라도 가져오면 라우트가 통째로 500 이 난다
//   (실측 2026-09-06 — `SERIES_STEPS` 를 그대로 두었다가 그렇게 됐다. 이 저장소는 같은 사고를
//   `factory-line-model.ts` 에서 이미 한 번 겪고 그 주석까지 남겨 두었는데 또 밟았다).
//   그래서 화면과 서버가 함께 쓰는 것은 전부 여기 둔다.

import {
  BRAND_CATALOG,
  SCHOOL_LEVEL_ORDER,
  type BrandDef,
  type BrandId,
  type SchoolLevel,
} from '@vocaflow/library-pipeline/textbook-brand-catalog'
import {
  SERIES_ITEMS_PER_VOLUME,
  type SeriesId,
} from '@vocaflow/library-pipeline/textbook-series-catalog'
import type {
  SeriesGap,
  SeriesIntent,
  SeriesLifecycle,
  SeriesOrigin,
} from '@vocaflow/library-pipeline/textbook-series-lifecycle'

/** 한 권의 상태 — **다음에 할 일**로 가른다. */
export type VolumeStatus =
  /** 이미 조판돼 나갔다. */
  | 'published'
  /** 재고도 해설도 찼다 — 찍기만 하면 된다. */
  | 'ready'
  /** 문항은 찼는데 해설이 모자란다. */
  | 'needsExplain'
  /** 문항이 모자란다. */
  | 'needsItems'
  /** 이 시리즈에 그 단이 없다 — 빈칸이지 결함이 아니다. */
  | 'noRung'
  /** 재고를 못 쟀다. 0 이 아니다. */
  | 'unmeasured'

export const VOLUME_STATUS_KO: Record<VolumeStatus, { label: string; mark: string; color: string }> =
  {
    published: { label: '냈음', mark: '●', color: '#2E7D5A' },
    ready: { label: '찍으면 됨', mark: '○', color: '#2E7D5A' },
    needsExplain: { label: '해설 모자람', mark: '◐', color: '#B5803A' },
    needsItems: { label: '문항 모자람', mark: '◔', color: '#B5803A' },
    noRung: { label: '단 없음', mark: '·', color: '#8A8278' },
    unmeasured: { label: '못 잼', mark: '?', color: '#8A8278' },
  }

export interface VolumeCell {
  /** 시리즈 안의 권 번호(= 조판기 `--band`). 시리즈마다 따로 센다 — 시리즈 사이 공통 단이 아니다. */
  step: number
  /**
   * 조판 기록의 학령 라벨(`SeriesRung.schoolBand`). **카탈로그에 내지 않는다** — 기존 세 시리즈는
   * 옛 `korean_school` 라벨이라 새 시리즈의 대상 표기와 섞이면 같은 수준이 두 말로 읽힌다.
   * 화면은 `levelLabel` 을 쓴다.
   */
  schoolBand: string
  /** 이 권이 쓰는 V 단. */
  vLevels: number[]
  /** 권 대상 표기 — `volumeAudience().label`(기본 「V3 · 초4~5 · 선행 초1~2」 · 선행 「7세 선행 · 제 학년 초2~3 · V2」 · 최상위 「고3 상위 · 최상위 · V8」). */
  levelLabel: string
  /**
   * 이 브랜드에서 이 권이 누구 책인가(기본·선행·최상위) — `rungRole(brand, v)`. 같은 V6 에 Acorn(초등 선행) · Anchor(중등 선행) ·
   * Prime(고등 기본)이 서므로 V 만 적으면 세 권이 한 칸으로 뭉쳐 읽힌다.
   */
  role: '기본' | '선행' | '최상위'
  /** 이 시리즈에 그 단이 있으면 권 이름. 없으면 null. */
  title: string | null
  /** 그 권이 쓰는 유형의 재고 합. 못 쟀으면 null. */
  items: number | null
  explained: number | null
  status: VolumeStatus
  /**
   * **이 권이 무엇으로 만들어지는가** — 그 단이 쓰는 문항 유형(한국어 이름).
   *
   * 사슬은 이미 데이터에 있었는데 화면이 안 썼다: 시리즈 단 → 유형 → 그 유형이 요구하는
   * 원문 규격. 그래서 「어떤 원문을 어떤 기준으로」의 답이 세 화면에 흩어져 있었다.
   */
  types: string[]
  /** 왜 이 유형 배합인가. `SeriesRung.rationale` 을 그대로 나른다 — 화면에서 짓지 않는다. */
  recipe: string | null
}

export interface SeriesRow {
  id: SeriesId
  /** 시리즈 이름(표지에 찍히는 이름). 브랜드 층은 `brandId`. */
  brand: string
  brandId: BrandId
  /** 표지 짧은 이름(SeriesDef.short). 없으면 이름의 마지막 낱말. */
  short?: string
  question: string
  accent: string
  /**
   * **실측에서 고른 생애 자리.** 못 쟀으면 null — 「아직 안 찍었네」로 읽히는 값을
   * 대신 넣지 않는다(`series-lifecycle.ts` 머리말의 사고).
   */
  lifecycle: SeriesLifecycle | null
  /** 사람이 정한 뜻. 생애와 다른 축이다 — 뜻은 `active` 인데 생애가 `planned` 일 수 있다. */
  intent: SeriesIntent
  /** 왜 이 시리즈가 생겼는가 — 계기 · 근거 · 날짜. */
  origin: SeriesOrigin
  /** 지금 이 시리즈에서 할 한 걸음. `nextActionOf()` 하나가 소유한다. */
  nextAction: string
  /** 나갔지만 옛 규격으로 찍힌 권. 못 쟀으면 null. 0 보다 크면 생애가 `revising` 이다. */
  stale: number | null
  /** 시장 분모. null = **못 잼**(조사가 없는 칸) — 0 으로 그리지 않는다. */
  marketSeries: number | null
  marketExamples: readonly string[]
  volumes: VolumeCell[]
  /** 이 시리즈에서 찍을 수 있는 권 / 정의된 단. */
  ready: number
  published: number
  rungs: number
}

export interface SeriesCatalogView {
  rows: SeriesRow[]
  /**
   * 우리 시리즈 / 시장 시리즈. 이 화면의 분모다.
   * `shipping` 은 **조판 기록에서 센 수**이고 카탈로그 상수에서 오지 않는다.
   */
  counts: {
    shipping: number
    defined: number
    /** 분모 — 출처는 `source`. */
    market: number
    source: 'corpus' | 'survey'
    /** 코퍼스 실측 총수(조사 분모와 따로 싣는다). 없으면 null. */
    corpus: number | null
  }
  /**
   * 시장에 있는데 우리에게 없는 자리 — **다음 유형의 후보.**
   *
   * 이 목록이 빈 날은 오지 않는다(시장은 계속 늘어난다). 그래서 품목 화면에는 늘
   * 다음 할 일이 있고, 공장이 「완료」로 초록이 되는 자리가 구조적으로 없다.
   */
  gaps: SeriesGap[]
  /** 재고를 언제 센 값인가 (ISO). 못 읽었으면 null — 신선도를 주장하지 않는다. */
  inventoryAt: string | null
  /** 만들지 않는 것과 그 이유 — 죽은 칸을 격자에 그리는 대신 한 줄로 적는다. */
  notMaking: { name: string; why: string }[]
  loadError: string | null
}

/** 격자에 안 그리는 것들. **칸으로 그리면 42칸 중 14칸이 영영 회색이다** — 한 줄이 낫다. */
export const NOT_MAKING: { name: string; why: string }[] = [
  {
    name: '기출',
    why: '평가원 저작물이라 학습자 경로로 못 낸다 — 파는 것은 기출 분석이지 기출이 아니다',
  },
  // ⚠️ **내신은 여기 없다** (옮김 2026-09-23 · DD-76). 같은 사실을 두 목록이 적고 있었다 —
  //   여기와 시장 칸 표의 `school` 행(`SCHOOL_SERIES_BLOCKED`). 시장 칸 쪽이 **분모와 함께**
  //   적으므로(내신 0/1) 그쪽 하나만 남긴다. 사실 하나에 자리 하나다.
  {
    name: '개인 맞춤',
    why: '종이가 못 하는 유일한 칸인데 관측이 없어서 못 짠다 — 문항 시도 기록 위에서만 만들어진다',
  },
]

/** 한 권을 판정한다 — 조판 기록 → 재고 → 해설 순. */
export function judgeVolume(f: {
  hasRung: boolean
  published: boolean
  items: number | null
  explained: number | null
}): VolumeStatus {
  if (!f.hasRung) return 'noRung'
  if (f.published) return 'published'
  if (f.items == null || f.explained == null) return 'unmeasured'
  if (f.items < SERIES_ITEMS_PER_VOLUME) return 'needsItems'
  if (f.explained < SERIES_ITEMS_PER_VOLUME) return 'needsExplain'
  return 'ready'
}

/**
 * **구간 → 브랜드 → 시리즈로 묶는다** (2026-12-05 · brand-portfolio 5단계).
 *
 * ⚠️ 예전에는 `SERIES_STEPS`(가장 긴 시리즈의 단)를 모든 시리즈의 공통 열로 썼다. 새 28 시리즈는
 *   `step` 이 **시리즈 안의 권 번호**(1,2,3…)라 그 가정이 틀린다 — Phonics 1권과 Reading 1단이 같은
 *   열에 서면 V1 과 V4 가 한 칸으로 읽힌다. 그래서 공통 열을 버리고 권마다 자기 V 표기를 단다.
 *
 * 순서: 구간은 `SCHOOL_LEVEL_ORDER`, 브랜드는 `BRAND_CATALOG` 순서, 시리즈는 받은 순서.
 * 정본에 없는 브랜드 id 는 버리지 않고 「전 학령」 끝에 붙인다(숨으면 잊은 것처럼 읽힌다).
 */
export interface BrandGroup<T> {
  brand: Pick<BrandDef, 'id' | 'name' | 'nameKo' | 'promise' | 'schoolLevel'>
  items: T[]
}
export interface LevelGroup<T> {
  level: SchoolLevel
  brands: BrandGroup<T>[]
}

export function groupByBrand<T>(items: readonly T[], brandIdOf: (t: T) => string): LevelGroup<T>[] {
  const byBrand = new Map<string, T[]>()
  for (const it of items) {
    const id = brandIdOf(it)
    const list = byBrand.get(id) ?? []
    list.push(it)
    byBrand.set(id, list)
  }
  const known = new Set<string>(BRAND_CATALOG.map((b) => b.id))
  const out: LevelGroup<T>[] = []
  for (const level of SCHOOL_LEVEL_ORDER) {
    const brands: BrandGroup<T>[] = BRAND_CATALOG.filter((b) => b.schoolLevel === level && byBrand.has(b.id)).map(
      (b) => ({
        brand: { id: b.id, name: b.name, nameKo: b.nameKo, promise: b.promise, schoolLevel: b.schoolLevel },
        items: byBrand.get(b.id)!,
      }),
    )
    if (level === '전 학령') {
      for (const [id, list] of byBrand) {
        if (known.has(id)) continue
        brands.push({
          brand: { id: id as BrandId, name: id, nameKo: id, promise: '브랜드 정본에 없는 id', schoolLevel: '전 학령' },
          items: list,
        })
      }
    }
    if (brands.length) out.push({ level, brands })
  }
  return out
}

/**
 * 격자의 열 — **V 단**(2026-12-05 · REVIEW-1 B). 권 번호(`step`)는 시리즈마다 따로 세므로 열이 될 수 없다
 * (Compass Reading 1 = V4, Apex Reading 1 = V7). 받은 권들이 쓰는 V 를 오름차순으로 돌려준다.
 */
export function levelColumns(vLevelLists: readonly (readonly number[])[]): number[] {
  return [...new Set(vLevelLists.flat())].sort((a, b) => a - b)
}

/** 격자 전체에서 **찍기만 하면 되는 권**. 이 화면에서 가장 행동을 부르는 수다. */
export function readyToPrint(rows: readonly SeriesRow[]): number {
  return rows.reduce((n, r) => n + r.ready, 0)
}
