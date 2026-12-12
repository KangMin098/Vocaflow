// apps/web/src/lib/textbook/volume-cover.ts
//
// 매대 한 권의 **표지 사양** — 조판 문서(`volume-document.ts` 의 `identityCoverHead`)와 같은 길.
//
// - 학교급 브랜드 권(`volumeIdentityOf` 가 신원을 내는 권): 브랜드 줄 · n/전체 · 대상 · 기본/선행 ·
//   시리즈 액센트를 조판기와 같은 값으로 넘긴다. 화면과 손에 쥔 책이 다른 표지를 그리면 안 된다.
// - 기존 세 시리즈(신원 null): 예전 매대 출력 그대로(`legacy-cover-lock` 과 같은 뜻).
//
// ⚠️ 클라이언트 컴포넌트가 부른다 — 패키지 루트가 아니라 서브패스만 import 한다.

import {
  COVER_BRAND,
  volumeMark,
  type CoverArtPlate,
  type CoverSpec,
} from '@vocaflow/library-pipeline/textbook-cover'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'
import { volumeIdentityOf } from '@vocaflow/library-pipeline/textbook-volume-identity'

import { taglineOf } from '@/lib/textbook/shelf-copy'

export interface CoverVolume {
  seriesId: string
  step: number
  title: string
  schoolBand: string
  rationale: string
  status: string
}

/**
 * @param artPlate 표지 그림 판(나중에 `cover_art_applied` 에서 온다). 학교급 브랜드 권에만 얹는다 —
 *   기존 세 시리즈는 받지 않는다(19권 보류). 조판 문서 `artPlate` 와 같은 값을 넘긴다.
 */
export function volumeCoverSpec(v: CoverVolume, artPlate?: CoverArtPlate | null): CoverSpec {
  const pending = v.status !== 'ready'
  const series = SERIES_CATALOG.find((s) => s.id === v.seriesId)
  const rung = series?.rungs.find((r) => r.step === v.step)
  const identity = series && rung ? volumeIdentityOf(series, rung) : null
  if (identity && series) {
    return {
      brand: identity.seriesName,
      line: `${identity.brandName} · ${identity.short}`,
      step: identity.n,
      volume: String(identity.n),
      totalSteps: identity.total,
      schoolBand: identity.audiencePrimary,
      role: identity.role,
      vLevel: identity.vLevel,
      accent: series.accent,
      pending,
      ...(artPlate ? { artPlate } : {}),
    }
  }
  return {
    brand: COVER_BRAND,
    step: v.step,
    volume: volumeMark(v.title),
    subject: taglineOf(v.rationale),
    totalSteps: 7,
    schoolBand: v.schoolBand,
    pending,
  }
}
