// apps/web/src/lib/library/translation-rights-gate.ts
// 번역본 게시 게이트 — copyright_safe_in_kr(저자 사망연도·license 기반) 위에 얹는 **추가** 조건.
// 신규 자동 게시(lcp/process)와 관리자 강제 게시(force-publish-book)가 같은 판정을 쓴다.
// 이미 published 인 행은 런타임에 내리지 않는다 — 목록은 scripts/library/translation-rights-report.mjs.

import {
  classifyTranslationRights,
  TRANSLATION_RIGHTS_BLOCK_MESSAGE,
  type TranslationRightsMeta,
} from '@vocaflow/library-pipeline/translation-rights'

export interface TranslationHold {
  action: 'hold'
  reason: 'translation_rights_unverified'
  signals: string[]
  message: string
}

/** 번역 권리 미확인이면 보류 결정, 아니면 null(기존 게이트로 진행). */
export function translationHoldDecision(meta: TranslationRightsMeta, nowYear: number): TranslationHold | null {
  const r = classifyTranslationRights(meta, nowYear)
  if (r.status !== 'translation_unverified') return null
  return {
    action: 'hold',
    reason: 'translation_rights_unverified',
    signals: r.signals,
    message: TRANSLATION_RIGHTS_BLOCK_MESSAGE,
  }
}
