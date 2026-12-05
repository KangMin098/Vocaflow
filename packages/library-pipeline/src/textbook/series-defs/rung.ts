// packages/library-pipeline/src/textbook/series-defs/rung.ts
//
// 브랜드 포트폴리오 시리즈의 권 만들기 — 구간별 파일이 쓴다(순환 import 를 피해 따로 둔다).

import { audienceLabel, audienceOf } from '../level-scale'
import type { SeriesItemType, SeriesRung } from '../series'

/**
 * 브랜드 포트폴리오 시리즈의 한 권 — **V 한 단 = 한 권**, 대상은 `level-scale.ts` 가 말한다.
 *
 * `step` 은 그 시리즈 안의 권 번호(낮은 수준부터 1)이고, 권 이름은 `{시리즈 이름} {n}`.
 * 권 이름에 학년을 넣지 않는다. `schoolBand` 자리에는 **새 대상 표기**(「초4~5 · 선행 초1~2」)가
 * 들어간다 — 옛 `korean_school` 라벨을 학습자에게 내지 않기 위해서다(WORKORDER v2 0단계).
 */
export function audienceRung(
  n: number,
  vLevel: number,
  seriesName: string,
  types: SeriesItemType[],
  rationale: string,
): SeriesRung {
  const audience = audienceOf(vLevel)
  return {
    step: n,
    vLevels: [vLevel],
    schoolBand: audienceLabel(audience),
    volumeTitle: `${seriesName} ${n}`,
    types,
    rationale,
    audience,
  }
}
