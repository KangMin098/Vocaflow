// apps/web/src/lib/vcb/compose/meaning-provenance.ts
// 단어장 재공개의 「뜻풀이 출처」 게이트 — 목록(어떤 낱말을 골랐나)의 권리와 표현(뜻·예문·관계어)의 권리를 따로 판정한다.
//
// 세트의 shared_words 는 뜻·예문·동의어·연어를 shared_dictionary 행에서 그대로 복사한다(toSharedWords).
// 그래서 낱말마다 그 사전 행의 source 가 곧 표현 데이터의 출처다. 출처가 확인된 source 만 허용하고,
// 하나라도 확인되지 않은 낱말이 있으면 세트를 막는다(일부만 빼면 학습 목록이 조용히 바뀐다 — 그건 별도 결정).

/** 사전 행 field_provenance.authored 표식 — 자체 독립 작성으로 표현 열을 대체한 행(원 source 는 그대로 둔다). */
export const AUTHORED_SOURCE = 'vocaflow-authored'

/** 출처가 확인된 사전 행 source — 자체 생성(Claude 배치 드레인)·자체 파생 규칙·자체 독립 작성. */
export const VERIFIED_MEANING_SOURCES: readonly string[] = ['ai-generated', 'derivational-seed', AUTHORED_SOURCE]

/** 사전 행 하나의 표현 데이터 출처 — authored 표식이 있으면 원 source 보다 우선한다. */
export function effectiveMeaningSource(row: { source: string | null; field_provenance?: Record<string, unknown> | null }): string | null {
  return row.field_provenance && typeof row.field_provenance['authored'] === 'string' ? AUTHORED_SOURCE : row.source
}

export interface MeaningProvenanceResult {
  total: number
  verified: number
  /** source 별 미확인 낱말 수(사전 행 없음은 '(none)'). */
  unverified_by_source: Record<string, number>
  passed: boolean
}

export function meaningProvenance(
  words: readonly string[],
  sourceByWord: ReadonlyMap<string, string | null>,
  allowed: readonly string[] = VERIFIED_MEANING_SOURCES,
): MeaningProvenanceResult {
  const ok = new Set(allowed)
  const unverified: Record<string, number> = {}
  let verified = 0
  for (const w of words) {
    const src = sourceByWord.get(w) ?? null
    if (src !== null && ok.has(src)) {
      verified += 1
    } else {
      const k = src ?? '(none)'
      unverified[k] = (unverified[k] ?? 0) + 1
    }
  }
  return { total: words.length, verified, unverified_by_source: unverified, passed: words.length > 0 && verified === words.length }
}
