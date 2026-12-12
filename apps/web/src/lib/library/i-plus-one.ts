// apps/web/src/lib/library/i-plus-one.ts
//
// 미지어 커버리지 → i+1 적합도 판정 (단일 출처).
//
// coverage[L] = "V레벨 L 학습자가 이 도서 토큰의 N% 를 안다" (compute_book_coverage RPC).
// 임계값 경계(85/95)는 admin 도서 상세(BookDetailModal CoverageCurve)와 공유 —
// 큐레이터가 보는 것과 학습자가 보는 것이 같은 기준이어야 신뢰가 유지된다.
//
//   ≥98  수월   — 거의 다 아는 단어. 유창성 읽기엔 좋지만 신규 어휘 수확 적음.
//   95–98 딱 맞아요 — 모르는 단어 ~2–5%. 맥락 추론 sweet spot (Nation 1990 · Krashen i+1).
//   85–95 도전적  — 분투가 필요하나 가능.
//   <85   어려워요 — 모르는 단어 과다 (frustration zone).

import { judgeByReadableLevel, judgeReadable, readableFromV, type LexicalCoverage, type ReadableFit } from './readable-level';
import { resolveLevel } from '@/lib/learner/v-level-diagnosed';

export type IPlusOneTier = 'easy' | 'ideal' | 'challenge' | 'hard';

const TIER_VIEW: Record<IPlusOneTier, { label: string; color: string }> = {
  easy: { label: '수월해요', color: 'var(--t2)' },
  ideal: { label: '딱 맞아요', color: 'var(--learn-known-ink)' },
  challenge: { label: '도전적', color: 'var(--learn-review-ink)' },
  hard: { label: '어려워요', color: 'var(--learn-error-ink)' },
};

/** 읽히는 칸 판정(readable-level) → i+1 tier. comfortable=수월 · readable=딱 맞아요 · stretch=도전 · hard=어려움. */
export function tierOfReadableFit(fit: ReadableFit): IPlusOneTier | null {
  if (fit === 'comfortable') return 'easy';
  if (fit === 'readable') return 'ideal';
  if (fit === 'stretch') return 'challenge';
  if (fit === 'hard') return 'hard';
  return null;
}

export interface IPlusOneFit {
  /** 학습자 V레벨 시점의 커버리지(0–100) */
  coverage: number;
  tier: IPlusOneTier;
  /** 학습자 친화 라벨 */
  label: string;
  /** CSS variable 토큰 (Calm UI — easy 는 비난색 X, 중립 회색) */
  color: string;
}

/** coverage 맵에서 특정 V레벨의 값을 안전하게 추출 (compute_book_coverage 는 1..10 만 산출). */
export function coverageAtLevel(
  coverage: Record<string, number> | null | undefined,
  vLevel: number,
): number | null {
  if (!coverage) return null;
  const lv = Math.max(1, Math.min(10, vLevel));
  const v = coverage[String(lv)];
  return typeof v === 'number' ? v : null;
}

/**
 * 그림책 삽화 보정폭(pp). 삽화가 의미를 전달(Dual Coding)하므로 텍스트보다 낮은
 * lexical coverage 에서도 이해 가능 — 임계를 이만큼 낮춰 ~1 V-Level 보완 효과.
 */
const ILLUSTRATION_DISCOUNT = 7;

/**
 * 학습자 V레벨 × 도서 coverage → i+1 적합도.
 * 미진단 또는 coverage 데이터 부재 시 null (판정 표시 안 함).
 * 미진단 = vLevel null, 또는 `diagnosed` 를 모르는 호출부의 vLevel < 1.
 * `diagnosed: true` 이면 V0 도 진단 결과 — 커버리지 0% 로 판정한다.
 *
 * @param illustrated 그림책(library_books.is_picture_book) 이면 임계 −7pp 완화.
 *   예: Ammachi V4 81.5% — 텍스트 기준 "어려워요"(<85) → 삽화 보정 "도전적"(≥78),
 *       V5 88.9% → "딱 맞아요"(≥88). 한국 초급(V4–V5) 학습자에게 적정 추천.
 */
export function judgeIPlusOne(
  coverage: Record<string, number> | null | undefined,
  vLevel: number | null,
  illustrated = false,
  diagnosed?: boolean,
): IPlusOneFit | null {
  const level = resolveLevel(vLevel, diagnosed);
  if (level == null) return null;
  const cov = level === 0 ? (coverage ? 0 : null) : coverageAtLevel(coverage, level);
  if (cov == null) return null;

  // color 는 배지의 "글자+테두리" 에 쓰인다 → 잉크 토큰(AA 통과)을 쓴다.
  // 원색(--learn-known 등)은 종이 위 2.0~3.6:1 이라 작은 글자로 읽히지 않았다(2026-08-09 axe 실측).
  const d = illustrated ? ILLUSTRATION_DISCOUNT : 0;
  if (cov >= 98 - d)
    return { coverage: cov, tier: 'easy', label: '수월해요', color: 'var(--t2)' };
  if (cov >= 95 - d)
    return { coverage: cov, tier: 'ideal', label: '딱 맞아요', color: 'var(--learn-known-ink)' };
  if (cov >= 85 - d)
    return { coverage: cov, tier: 'challenge', label: '도전적', color: 'var(--learn-review-ink)' };
  return { coverage: cov, tier: 'hard', label: '어려워요', color: 'var(--learn-error-ink)' };
}

// ─────────────────────────────────────────────────────────────
// 글(article) i+1 — 책과 달리 coverage 컬럼이 없어 article_v_level 과
// 학습자 V레벨을 직접 비교 (C4). 미진단(0/null)은 한국 학습자 기본 V5 baseline
// (extract_vocabulary_for_user 의 effective_user_v 와 동일 규칙).
//   gap ≤ 0  수월해요 — 글 V레벨이 내 수준 이하 (대부분 아는 단어)
//   gap = +1 딱 맞아요 — i+1 sweet spot (Krashen)
//   gap = +2 도전적
//   gap ≥ +3 어려워요
// ─────────────────────────────────────────────────────────────

export interface ArticleIPlusOneFit {
  tier: IPlusOneTier;
  label: string;
  color: string;
  /** 갭 — 읽히는 칸(없으면 article_v_level) − effectiveUserVLevel. 커버리지/칸 판정 경로는 tier 에 맞춰 보정된다. */
  gap: number;
  /** 판정에 쓰인 학습자 V레벨 (미진단이면 5) */
  effectiveUserVLevel: number;
}

/** 글 판정 입력 — 읽히는 칸·커버리지가 있으면 그것으로, 없을 때만 article_v_level 차이로 판정한다. */
export interface ArticleFitSource {
  article_v_level?: number | null;
  readable_from_v?: number | null;
  lexical_coverage?: LexicalCoverage;
}

const BASELINE_V = 5;

function view(tier: IPlusOneTier, gap: number, effectiveUserVLevel: number): ArticleIPlusOneFit {
  return { ...TIER_VIEW[tier], tier, gap, effectiveUserVLevel };
}

/**
 * 글(article) i+1.
 *  1) lexical_coverage 가 있으면 **커버리지 방식** — 학습자 칸에서 95%/98%/90% 경계(readable-level).
 *  2) 없고 readable_from_v 가 있으면 칸 차이(judgeByReadableLevel).
 *  3) 둘 다 없을 때만 예전 article_v_level − 학습자 V 갭(+1 딱 맞아요).
 * 미진단(level null · 옛 호출부의 0)은 한국 학습자 baseline V5. `diagnosed: true` 이면 V0 도 진단 결과.
 * 첫 인자는 숫자(옛 호출부)이거나 위 세 값을 가진 글 객체다.
 */
export function judgeArticleIPlusOne(
  article: number | null | undefined | ArticleFitSource,
  userVLevel: number | null,
  diagnosed?: boolean,
): ArticleIPlusOneFit | null {
  const src: ArticleFitSource =
    article != null && typeof article === 'object' ? article : { article_v_level: article ?? null };
  const level = resolveLevel(userVLevel, diagnosed);
  const eff = level ?? BASELINE_V;

  const ref = src.readable_from_v ?? readableFromV(src.lexical_coverage) ?? src.article_v_level ?? null;
  const byCoverage = src.lexical_coverage ? judgeReadable(src.lexical_coverage, eff).fit : 'unknown';
  const fit: ReadableFit =
    byCoverage !== 'unknown' ? byCoverage : judgeByReadableLevel(src.readable_from_v ?? null, eff);
  const tier = tierOfReadableFit(fit);
  if (tier) {
    const raw = ref == null ? null : ref - eff;
    const gap =
      tier === 'easy' ? Math.min(0, raw ?? 0)
      : tier === 'ideal' ? 1
      : tier === 'challenge' ? 2
      : Math.max(3, raw ?? 3);
    return view(tier, gap, eff);
  }

  if (src.article_v_level == null) return null;
  const gap = src.article_v_level - eff;
  // 책 버전과 동일 규칙 — 배지 글자이므로 잉크 토큰(AA). --t3 는 텍스트 색이 아니다.
  if (gap <= 0) return view('easy', gap, eff);
  if (gap === 1) return view('ideal', gap, eff);
  if (gap === 2) return view('challenge', gap, eff);
  return view('hard', gap, eff);
}

/** 책 판정 결과 — 읽히는 칸(readable_from_v)으로 판정하면 coverage 는 칸에서 알 수 있을 때만 채운다. */
export interface BookFit {
  tier: IPlusOneTier;
  label: string;
  color: string;
  coverage: number | null;
  method: 'readable' | 'coverage';
}

export interface BookFitSource {
  readable_from_v?: number | null;
  lexical_coverage?: LexicalCoverage;
  is_picture_book?: boolean | null;
}

/**
 * 책 적합도 — 읽히는 칸(readable_from_v)이 있으면 그것으로, 없을 때만 예전 커버리지 임계(85/95/98 + 삽화 보정)로.
 * 미진단(level null · 옛 호출부의 0)은 null. `diagnosed: true` 이면 V0 도 진단 결과.
 */
export function judgeBookFit(book: BookFitSource, vLevel: number | null, diagnosed?: boolean): BookFit | null {
  const level = resolveLevel(vLevel, diagnosed);
  if (level == null) return null;
  if (book.readable_from_v != null) {
    const tier = tierOfReadableFit(judgeByReadableLevel(book.readable_from_v, level));
    if (tier) {
      const cov = book.lexical_coverage ? (level === 0 ? 0 : coverageAtLevel(book.lexical_coverage, level)) : null;
      return { tier, ...TIER_VIEW[tier], coverage: cov, method: 'readable' };
    }
  }
  const legacy = judgeIPlusOne(book.lexical_coverage, level, !!book.is_picture_book, true);
  return legacy ? { tier: legacy.tier, label: legacy.label, color: legacy.color, coverage: legacy.coverage, method: 'coverage' } : null;
}

// ─────────────────────────────────────────────────────────────
// 챕터 단위 i+1 — **책 라벨이 가리는 진입로를 여는 자리.**
//
// 2026-08-30 실측: 발행 316권의 책 단위 난이도는 V8~V9(대학·대학원)가 187권(59%)이고
// 고1(V5) 은 2권뿐이다. 그런데 챕터로 재면 V5 챕터가 **87권에 걸쳐 263개** 있다.
// 책 라벨은 p75(상위 25% 어휘)라 책 안의 쉬운 챕터를 가린다.
//
// `chapter_v_level` 을 읽던 화면은 리더 안 ChapterSidebar 뿐이었다 — 책을 열기 전에는
// 볼 수 없었다. 그래서 카탈로그가 쓸 수 있도록 도서별 히스토그램을
// `curation_metadata.chapter_v_hist` 에 적재하고(스크립트: backfill-chapter-level-histogram.mjs)
// 여기서 판정한다.
//
// 판정 규칙은 글(article) 버전과 **같다** — gap ≤ 0 수월 · +1 딱 맞음. 둘이 갈리면
// 같은 학습자에게 자료 종류마다 다른 기준이 적용된다.
// ─────────────────────────────────────────────────────────────

/** 도서별 챕터 난이도 분포. 키는 V레벨 문자열, 값은 챕터 수. */
export type ChapterVHistogram = Record<string, number>

export interface ReadableChapters {
  /** 지금 읽을 수 있는 챕터 수 (gap ≤ +1 — 수월 + 딱 맞음) */
  count: number
  /** 그중 i+1 sweet spot(gap = +1) 챕터 수 */
  ideal: number
  /** 난이도가 매겨진 전체 챕터 수 — "몇 개" 만으로는 500장짜리 책의 20장을 판단할 수 없다 */
  total: number
  /** 판정에 쓰인 학습자 V레벨 (미진단이면 5 — 한국 학습자 baseline) */
  effectiveUserVLevel: number
}

/**
 * 학습자 수준에서 **지금 읽을 수 있는 챕터가 몇 개인지.**
 * 히스토그램이 없으면 null — 배지를 숨긴다(0개와 "모른다" 는 다르다).
 */
export function countReadableChapters(
  hist: ChapterVHistogram | null | undefined,
  userVLevel: number | null,
  diagnosed?: boolean,
): ReadableChapters | null {
  if (!hist || Object.keys(hist).length === 0) return null
  const effectiveUserVLevel = resolveLevel(userVLevel, diagnosed) ?? 5
  let count = 0
  let ideal = 0
  let total = 0
  for (const [level, n] of Object.entries(hist)) {
    const v = Number(level)
    if (!Number.isFinite(v) || !Number.isFinite(n) || n <= 0) continue
    total += n
    const gap = v - effectiveUserVLevel
    if (gap <= 1) count += n
    if (gap === 1) ideal += n
  }
  if (total === 0) return null
  return { count, ideal, total, effectiveUserVLevel }
}
