// apps/web/src/lib/csat/factory-line-views.ts
//
// **생산 라인 네 화면의 실측** — 소재 · 집필 · 검수 · 조판.
//
// ⚠️ 집필 표는 유형 25 × 수준 9 = **225칸**이다. 다 한꺼번에 던지면 서버가 몇 개를 조용히
//   null 로 돌려준다 — 그리고 화면에서 그 빈칸은 "재고 0" 처럼 보여 관리자가 있지도 않은
//   구멍을 메우러 간다. 그래서 **동시 실행 수를 묶어** 물결로 나눠 보낸다(24칸씩 · 실측 7.2초).
//   그래도 새는 것이 있는지는 **유형별 합 == 표 전체 count** 로 확인한다.
//
// ⚠️ **여기에 「해설 화면(⑥)이 없는 이유」가 한 달 넘게 적혀 있었다.** 그 문장은
//   「유형별 해설 보유율은 `answer_key->>explanation_ko` 를 유형마다 훑어야 하는데 인덱스가
//   없어 5~8초씩 걸린다 → 집계 RPC 가 필요하고 그것은 마이그레이션이라 승인 대기」였다.
//   **낡은 문장이었다** — 필요한 집계는 `textbook_shelf_inventory_mv`(20260831090000)에
//   (유형 × 수준 × 문항 × 해설)로 이미 들어 있고, 바로 아래 ⑤ 집필이 **같은 호출로 같은 표를
//   읽고 있었다**(`loadDcpInventory`, 실측 1.2초). 마이그레이션이 필요 없던 화면이 이 한
//   문장 때문에 안 만들어졌고, 그 사이 ⑥ 은 파이프라인 최저점(9/22)이었다(DD-69 · DD-74).
//   교훈: **「막혔다」고 적을 때는 막은 것이 지금도 막고 있는지 같은 주석에 실측을 붙인다.**

import 'server-only'
import type { FactoryScope } from '@/lib/admin/factory-scope'

import { SERIES_SPINE, brandFingerprint } from '@vocaflow/library-pipeline'
import { VOLUME_FONTS, brandSpecRows } from '@vocaflow/library-pipeline/textbook-brand'
import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { seriesHasContents } from '@/lib/textbook/volume-contents'
import { inspectPlayWorksheetPress } from '@/lib/play-worksheets/press-server'

import { inventoryFreshnessNote, loadDcpInventory } from './item-count'
import { loadItemState } from './item-state'

import {
  GENERATED_TYPES,
  INVENTORY_LEVELS,
  type AuthorCell,
  type ExplainCell,
  type ExplainView,
  type AuthorView,
  type PressView,
  type PressVolumeRow,
  type VolumePublish,
  type VolumeReach,
  type ReviewLayer,
  type ReviewView,
  type ReviewVolumeRow,
} from './factory-line-model'

export * from './factory-line-model'

/* ───────────────────────── ④ 소재 ───────────────────────── */
//
// **여기 있던 `loadSourceView` 는 2026-09-15 에 지웠다 — 틀린 것을 세고 있었다.**
//
// `csat_stage_catalog` 는 테이블이 아니라 **뷰**이고 양쪽 갈래가 다 `status = published` 로
// 걸려 있다. 그래서 이 함수가 「지문 재고」라 부르며 세던 562편은 **이미 학습자에게 나간 것**
// 이었고, 조판이 실제로 고르는 풀(실측 2026-09-13: 87,556편)의 0.6% 였다. 두 화면(④ 소재 ·
// 현황판)이 그 수를 근거로 「재료가 없다」고 말해 왔다.
//
// 지금은 `lib/csat/source-console.ts` 의 `loadSourceConsole()` 이 6시간 스냅샷에서 읽는다 —
// 집계는 DB(`csat_source_rollup()`)가 하고, 밴드 접기는 `source-rollup.ts` §6 이 한 벌로 갖는다.
// 출고분(562)은 없어지지 않았다. **이름만 정직해졌다**(콘솔의 `published`).

/* ───────────────────────── ⑤ 집필 ───────────────────────── */

export async function loadAuthorView(): Promise<AuthorView> {
  const db = createAdminClient() as unknown as SupabaseClient

  const specs: { type: string; vLevel: number }[] = []
  for (const t of GENERATED_TYPES) for (const v of INVENTORY_LEVELS) specs.push({ type: t, vLevel: v })

  // ⚠️ 예전에는 이 225칸을 **칸마다 따로 세었다**(15초 예산 안에 못 들어오면 남은 칸은
  //   「못 잼」). 실제로 예산을 넘겨 29~133칸이 회색으로 남는 일이 잦았고, 그때마다 화면은
  //   있지도 않은 구멍을 가리켰다. 전수 count 로 총계를 내는 길도 막혀 있었다 —
  //   필터 없는 count 는 이 표에서 50초 뒤 빈손으로 온다(실측 2026-09-05 · 세 번 연속).
  //
  //   2026-09-06 — **이미 있던 집계표**(`textbook_shelf_inventory_mv` · 30분 갱신)가
  //   같은 (유형 × 수준) 칸을 통째로 준다. 조회 **1회 · 1.2초**(실측)로 225회를 대신하고,
  //   예산을 넘겨 회색으로 남는 칸이 없다.
  //
  //   낡음 감시(총계 vs 칸 합)는 그래서 의미를 잃었다 — 둘이 같은 출처라 자기 자신과
  //   비교하는 셈이다. 대신 **집계표가 언제 갱신됐는지**를 화면이 말한다(`refreshedAt`).
  // 둘은 서로를 안 기다린다 — 한쪽이 느려도 다른 쪽이 그려진다.
  const [inventory, itemState] = await Promise.all([loadDcpInventory(db), loadItemState()])
  const byCell = new Map<string, number>()
  if (inventory.ok) {
    for (const c of inventory.cells) byCell.set(`${c.type}|${c.vLevel}`, c.items)
  }
  // 집계표에 없는 칸은 **0**이다 — group by 결과라 재고가 0인 칸은 행 자체가 없다.
  // 못 읽었을 때만 null 로 남긴다(0 과 「못 잼」을 가른다).
  const cells: AuthorCell[] = specs.map((s) => ({
    ...s,
    count: inventory.ok ? (byCell.get(`${s.type}|${s.vLevel}`) ?? 0) : null,
  }))

  const ladderCells: { type: string; vLevel: number }[] = []
  for (const rung of SERIES_SPINE) {
    for (const v of rung.vLevels) for (const t of rung.types) ladderCells.push({ type: t, vLevel: v })
  }

  const summed = cells.reduce((n, c) => n + (c.count ?? 0), 0)
  const unmeasured = cells.filter((c) => c.count == null).length
  // ── 「목록이 낡았나」 검사는 은퇴했다 (2026-09-06) ─────────────────
  // 플래너 통계(`reltuples`)를 제3의 수로 삼아 칸 합과 견주던 검사가 있었다. 집계표로 옮긴
  // 뒤로는 그 비교가 뜻을 잃는다 — 집계표가 칸을 **전부** 주므로 합과의 차이는 오차가 아니라
  // **사다리 밖 재고**(정상)다. 남겨 두면 늘 경보가 울리고, 늘 울리는 경보는 아무도 안 본다.
  // 목록이 낡았는지는 통합 테스트가 유형 축을 직접 대조해 잡는다.

  // ⚠️ 원인이 둘이고 **할 일이 정반대**다.
  //   · 못 센 칸이 있다 → 조회가 빈손으로 왔다. 새로고침하면 대개 맞는다.
  //   · 다 셌는데 모자란다 → **목록에 없는 유형이 있다.** 그 재고는 이 표에서 통째로 안 보이고,
  //     관리자는 있지도 않은 여유를 믿게 된다. 상수를 고쳐야 한다.
  //   한 문장으로 뭉치면 관리자가 새로고침만 하다가 낡은 목록을 못 본다.
  return {
    cells,
    // **칸을 더한 값이 총계다** — 전수 count 는 이 표에서 못 쓴다. 칸이 하나라도 빈손이면
    // 그만큼 모자란 값이므로, 그때는 총계를 내지 않는다(모자란 수를 정확한 총계로 내밀면 안 된다).
    total: unmeasured ? null : summed,
    ladderCells,
    itemState,
    loadError: unmeasured
      ? `집계표를 못 읽었다 — ${inventory.ok ? '' : inventory.error}. 총계는 내지 않는다 (모자란 수를 정확한 값처럼 내밀지 않기 위해서다)`
      : null,
    // 30분마다 갱신되는 집계표라 **지금 값이 아닐 수 있다.** 드레인 직후 "왜 안 늘었지" 로
    // 읽히지 않도록 화면이 시점을 말한다.
    inventoryAt: inventory.ok ? inventory.refreshedAt : null,
  }
}

/* ───────────────────────── ⑦ 검수 ───────────────────────── */

type Colophon = {
  review?: {
    passageSpec?: string | null
    answerBias?: { chi2: number; cramersV: number; biased: boolean } | null
    proofread?: { passages: number; defective: number } | null
    /** 조판기가 잰 3인 페르소나 검수(`render-volume.mjs`). 옛 행에는 없다. */
    personaReview?: { quorum: number; items: number; passed: number; settled: number | null } | null
  }
}

export async function loadReviewView(scope: FactoryScope = { kind: 'all' }): Promise<ReviewView> {
  if (scope.kind === 'invalid') return { layers: [], volumes: [], loadError: '잘못된 제작 기준' }
  const db = createAdminClient() as unknown as SupabaseClient
  // ⚠️ 기출 커버리지 RPC(csat_coverage)를 더 이상 부르지 않는다 — 이 화면은 **교재** 검수를
  //   말하는 자리이고, 그 RPC 는 기출 분석을 센다. 부르는 것만으로 「그 수가 여기 쓰인다」는
  //   오해가 생긴다(실측 2026-09-13: 실제로 L2 가 그것을 세고 있었다).
  let renderQuery = db
    .from('textbook_volume_renders')
    .select('band, series, step, volume_title, items, auto_passed, auto_total, failed_checks, colophon')
    .order('band')
  if (scope.kind === 'volume') renderQuery = renderQuery.eq('series', scope.series).eq('step', scope.step)
  const renders = await renderQuery

  const rows = (renders.data ?? []) as {
    series: string | null
    step: number | null
    band: number
    volume_title: string | null
    items: number
    auto_passed: number
    auto_total: number
    failed_checks: string[] | null
    colophon: Colophon | null
  }[]

  const volumes: ReviewVolumeRow[] = rows.map((r) => ({
    series: r.series ?? 'reading',
    step: r.step,
    band: r.band,
    volumeTitle: r.volume_title,
    items: r.items,
    autoPassed: r.auto_passed,
    autoTotal: r.auto_total,
    failedChecks: r.failed_checks ?? [],
    // ⚠️ 옛 행에는 이 셋이 없다 — **null 로 남긴다.** 0 으로 채우면 "지적 0건" 이라는
    //   거짓말이 되고, 화면은 검수가 돌았다고 믿게 된다.
    answerBias: r.colophon?.review?.answerBias ?? null,
    proofread: r.colophon?.review?.proofread ?? null,
    passageSpec: r.colophon?.review?.passageSpec ?? null,
    personaReview: r.colophon?.review?.personaReview ?? null,
  }))

  const rendersFailed = renders.error != null

  const layers: ReviewLayer[] = [
    {
      id: 'L1',
      name: '기계 게이트',
      looksAt: '인용이 지문에 문자 그대로 있는가 · 정답이 평가원 정답표와 같은가 · 순환논법 8종 · 규칙 교정',
      passed: rendersFailed ? null : volumes.filter((v) => v.proofread != null).length,
      total: rendersFailed ? null : volumes.length,
      unmeasuredReason: rendersFailed ? `조판 기록 조회 실패: ${renders.error?.message}` : null,
      cmd: 'node scripts/csat/analysis-drain-validate.mjs',
    },
    // ── L2 는 **교재 문항**을 센다 ─────────────────────────────────────
    //
    // ⚠️ 이 층은 오래 **다른 표**를 세고 있었다(실측 2026-09-13). `csat_coverage()` 는
    //   `csat_item_analyses` — 학습자에게 가지 않는 **기출 분석**이다. 그 쪽은 3인 검수를
    //   6,702행 받았고, 학습자가 실제로 받는 교재 문항은 **0건**이었다. 그런데 이 눈금은
    //   기출 수를 읽어 초록이었다 — 그래서 교재 쪽 구멍을 아무도 못 봤다
    //   (`publish-gate.ts` 머리 주석이 기록한 그 사고다).
    //
    // 세는 곳은 조판기 하나다. 화면은 **그 권이 조판될 때 잰 값**을 읽을 뿐 다시 세지
    // 않는다 — 어느 문항이 그 권에 실렸는지는 조판기만 알기 때문이다.
    (() => {
      const measured = volumes.filter((v) => v.personaReview != null)
      const anyRender = volumes.length > 0
      return {
        id: 'L2' as const,
        name: '3인 페르소나',
        looksAt:
          '출제자 · 오답분석가 · 현장강사가 각자 읽고 전원 pass 를 줬는가 — **교재 문항** 기준(기출 분석이 아니다)',
        passed: measured.length ? measured.reduce((n, v) => n + (v.personaReview?.passed ?? 0), 0) : null,
        total: measured.length ? measured.reduce((n, v) => n + (v.personaReview?.items ?? 0), 0) : null,
        unmeasuredReason: measured.length
          ? null
          : anyRender
            ? '조판 기록에 검수 실측이 없다 — 이 눈금이 붙기 전에 찍힌 권이다. 다시 조판하면 채워진다'
            : '조판된 권이 없다',
        cmd: 'npx tsx --tsconfig apps/web/tsconfig.json scripts/textbook/item-review-drain-export.mjs --series reading --band 5',
      }
    })(),
    {
      id: 'L3',
      name: '교차 대조',
      looksAt: '정답 번호가 한쪽으로 쏠렸는가(χ² 와 Cramér V 를 둘 다 넘겨야 편향) · 지문 규격',
      passed: rendersFailed ? null : volumes.filter((v) => v.answerBias != null).length,
      total: rendersFailed ? null : volumes.length,
      unmeasuredReason: rendersFailed ? '조판 기록 없음' : null,
      cmd: 'pnpm dlx tsx scripts/textbook/item-health-report.mjs',
    },
    {
      id: 'L4',
      name: '외부 대조',
      looksAt: '시중 교재 7축과 견줘 실제로 이기는가 — 안 재면 「우위」는 주장일 뿐이다',
      passed: null,
      total: null,
      unmeasuredReason: '기획 화면이 재는 축이다 — 여기서 다시 세지 않는다',
      cmd: 'npx tsx --tsconfig apps/web/tsconfig.json scripts/textbook/market-benchmark.mjs --per-publisher',
    },
  ]

  return {
    layers,
    volumes,
    loadError: rendersFailed ? `조판 기록 조회 실패: ${renders.error?.message}` : null,
  }
}

/* ───────────────────────── ⑧ 조판 ───────────────────────── */

/* ───────────────────────── ⑧ 조판 ───────────────────────── */

/** `colophon.publish` 를 읽는다. **없으면 null** — 「아무도 판정한 적이 없다」이다. */
function publishOf(colophon: (Colophon & { publish?: Partial<VolumePublish> | null }) | null): VolumePublish | null {
  const p = colophon?.publish
  if (!p || typeof p.status !== 'string') return null
  const ok = ['rendered', 'review', 'approved', 'published', 'withdrawn']
  if (!ok.includes(p.status)) return null // 모르는 값은 지어내지 않고 「판정 없음」으로 둔다
  return {
    status: p.status as VolumePublish['status'],
    reason: typeof p.reason === 'string' && p.reason.trim() ? p.reason : null,
    at: typeof p.at === 'string' ? p.at : null,
    by: typeof p.by === 'string' ? p.by : null,
  }
}

/**
 * 그 권에서 **3인 검수에 막힌 문항 수.**
 *
 * `settled`(셋이 보기는 한 수)와 `passed`(셋이 통과시킨 수)의 차가 「봤는데 막혔다」다.
 * `settled` 가 없는 옛 기록에서는 `items - passed` 로 떨어지는데, 그것은 「덜 봤다」까지
 * 섞인 수라 **다른 뜻**이다 — 그래서 그때는 `null`(못 잼)로 둔다. 두 수를 한 칸에 섞으면
 * 관리자가 검수를 더 돌릴지 문항을 고칠지 정할 수 없다.
 */
function blockedOf(colophon: Colophon | null): number | null {
  const pr = colophon?.review?.personaReview
  if (!pr || pr.settled == null) return null
  return Math.max(0, pr.settled - pr.passed)
}

/**
 * 학습자 도달 — **경로가 있는지만 말한다.** 「열린다」와 「제대로 보인다」는 다르다.
 *
 * ⚠️ 조판 산출물(`out_path` 로컬 HTML)을 읽는 학습자 코드는 **0곳**이다(실측 2026-09-23).
 *   매대는 재고에서 그려지고, 상세면의 목차는 `volume-contents.json` 스냅샷에서 온다.
 *   그래서 「찍었다」가 「학습자가 그 책을 본다」를 뜻하지 않는다 — 화면이 그 사실을 적는다.
 */
function reachOf(series: string, step: number | null): VolumeReach {
  return {
    href: step == null ? null : `/library/textbooks/${series}/${step}`,
    hasContents: seriesHasContents(series),
  }
}

export async function loadPressView(scope: FactoryScope = { kind: 'all' }): Promise<PressView> {
  if (scope.kind === 'invalid') throw new Error('잘못된 제작 기준')
  const db = createAdminClient() as unknown as SupabaseClient
  let renderQuery = db
    .from('textbook_volume_renders')
    .select(
      'band, series, volume_title, step, school_band, units, items, explained_batch, explained_rule, ' +
        'auto_passed, auto_total, ' +
        'type_mix_fit, distinct_volumes, articles_with_items, articles_idle, ' +
        'brand_fingerprint, render_count, rendered_at, out_path, colophon, failed_checks',
    )
    .order('band')
  if (scope.kind === 'volume') renderQuery = renderQuery.eq('series', scope.series).eq('step', scope.step)
  const { data, error } = await renderQuery

  const current = brandFingerprint()
  const rows = (data ?? []) as unknown as {
    band: number
    series: string | null
    auto_passed: number | null
    auto_total: number | null
    colophon: (Colophon & { publish?: Partial<VolumePublish> | null }) | null
    volume_title: string | null
    step: number | null
    school_band: string | null
    units: number
    items: number
    explained_batch: number
    explained_rule: number
    type_mix_fit: string | number | null
    distinct_volumes: number | null
    articles_with_items: number | null
    articles_idle: number | null
    brand_fingerprint: string | null
    render_count: number
    rendered_at: string | null
    out_path: string | null
    failed_checks?: unknown
  }[]

  const volumes: PressVolumeRow[] = rows.map((r) => ({
    band: r.band,
    // 옛 행에는 series 가 없다 — 그때는 독해만 찍었다(마이그레이션 textbook_volume_renders_series).
    series: r.series ?? 'reading',
    // ⚠️ colophon.publish 가 없으면 **null** 이다. 'rendered' 로 채우면 「사람이 rendered 로
    //   판정했다」와 「아무도 판정한 적이 없다」가 같은 값이 되고, 그 둘은 할 일이 다르다.
    publish: publishOf(r.colophon),
    personaBlocked: blockedOf(r.colophon),
    autoPassed: r.auto_passed ?? 0,
    autoTotal: r.auto_total ?? 0,
    reach: reachOf(r.series ?? 'reading', r.step),
    volumeTitle: r.volume_title,
    step: r.step,
    schoolBand: r.school_band,
    units: r.units,
    items: r.items,
    missingExplanations: r.items - r.explained_batch - r.explained_rule,
    typeMixFit: r.type_mix_fit == null ? null : Number(r.type_mix_fit),
    distinctVolumes: r.distinct_volumes,
    articlesWithItems: r.articles_with_items,
    articlesIdle: r.articles_idle,
    brandCurrent: r.brand_fingerprint === current,
    renderCount: r.render_count,
    renderedAt: r.rendered_at,
    outPath: r.out_path,
  }))

  for (const [index, row] of rows.entries()) if (row.series === 'everyen-play') {
    volumes[index].worksheet = { ...await inspectPlayWorksheetPress(row.colophon), failedChecks: row.failed_checks }
    volumes[index].reach = { href: null, hasContents: Array.isArray((row.colophon as {playWorksheet?:{units?:unknown[]}}|null)?.playWorksheet?.units) }
  }
  return {
    volumes,
    rungs: scope.kind === 'volume' ? 1 : SERIES_SPINE.length,
    ...(scope.kind === 'volume' ? { selectedStep: scope.step } : {}),
    brandFingerprint: current,
    brand: { rows: brandSpecRows(), fonts: VOLUME_FONTS },
    loadError: error ? `조판 기록 조회 실패: ${error.message}` : null,
  }
}

/* ───────────────────────── ⑥ 해설 ───────────────────────── */

/**
 * 유형 × 수준 해설 보유 — **이미 있던 집계표에서 읽는다.**
 *
 * ⚠️ 이 파일 머리말에 「해설 화면이 여기 없는 이유」가 한 달 넘게 적혀 있었다:
 *   「`answer_key->>explanation_ko` 를 유형마다 훑어야 하는데 인덱스가 없어 5~8초씩 걸리고,
 *   집계 RPC 가 필요한데 마이그레이션이라 승인 대기다.」
 *   **그 문장이 낡았다.** 필요한 집계는 `textbook_shelf_inventory_mv`(20260831090000)에
 *   (유형 × 수준 × 문항 × 해설)로 이미 들어 있고 `loadDcpInventory` 가 1.2초에 읽는다 —
 *   집필 화면이 **같은 호출로 같은 표를 이미 읽고 있었다.** 마이그레이션 없이 만들 수 있던
 *   화면이 그 한 문장 때문에 안 만들어졌다(DD-74).
 *
 * 해설 판정 정의는 집계표 쪽을 따른다 —
 * `COALESCE(NULLIF(explanation_ko,''), NULLIF(rationale_ko,''))`. 키만 있고 값이 빈 문항을
 * 「해설 있음」으로 세면 구멍이 영영 안 보인다(`item-count.ts` 머리말의 같은 규칙).
 */
export async function loadExplainView(): Promise<ExplainView> {
  const db = createAdminClient() as unknown as SupabaseClient
  const inventory = await loadDcpInventory(db)

  if (!inventory.ok) {
    // **0 으로 적지 않는다** — 못 읽은 것과 「해설이 다 붙었다」는 정반대다.
    return { cells: [], items: null, explained: null, inventoryAt: null, inventoryNote: null, loadError: inventory.error }
  }

  const ladder = new Set<string>()
  for (const rung of SERIES_SPINE) {
    for (const v of rung.vLevels) for (const t of rung.types) ladder.add(`${t}|${v}`)
  }

  const cells: ExplainCell[] = inventory.cells.map((c) => ({
    type: c.type,
    vLevel: c.vLevel,
    items: c.items,
    explained: c.explained,
    inLadder: ladder.has(`${c.type}|${c.vLevel}`),
  }))

  return {
    cells,
    items: inventory.items,
    explained: inventory.explained,
    inventoryAt: inventory.refreshedAt,
    inventoryNote: inventoryFreshnessNote(inventory.refreshedAt) ?? null,
    loadError: null,
  }
}
