// apps/web/src/lib/csat/map/v5/plain-words.ts
//
// 새 화면(CSAT_MAP_SCREEN_V2)이 쓰는 쉬운 말 — 옛말 → 쉬운 말 표 하나와 처음 한 번 풀이.
// 계산 · 판정 · 기존 화면(screenV2 꺼짐) 글자는 바꾸지 않는다. 새 화면의 글자만 이 표에서 가져다 쓴다.

export const PLAIN = {
  칸: '자리',
  '채울 칸': '채울 자리',
  '필요 칸': '목표에 필요한 자리',
  '실행 점검': '계획대로 했나',
  '응답지 점검': '시험 결과로 본 것',
  '모으는 중': '문항 모으는 중',
  '안정(문항 적음)': '맞히는 중 · 문항이 더 필요',
  '최근 것에 무게를 더 두면': '최근 시험을 더 크게 보면',
  기준: '시험 종류',
  응답지: '시험 결과(내가 고른 답)',
} as const satisfies Record<string, string>

export type OldWord = keyof typeof PLAIN
export const plain = (old: OldWord): string => PLAIN[old]

/** 처음 한 번 풀이 — 새 화면 머리말에 한 번만 둔다 */
export const GLOSS: Readonly<Partial<Record<OldWord, string>>> = {
  칸: '자리는 문제 유형 하나와 난도 한 단계가 만나는 「유형 × 난도 자리」예요.',
  '채울 칸': '채울 자리는 목표 등급에 필요한데 아직 안정이 아닌 자리예요.',
  응답지: '시험 결과는 밖에서 푼 시험에서 내가 고른 답 45개예요.',
}

/** 새 화면 머리말 두 줄 */
export const V2_INTRO = '여기서는 문제를 풀지 않아요. 밖에서 푼 시험 결과를 넣으면 지금 맞히는 자리와 목표까지 채울 자리를 보여 주고, 주마다 할 것을 세워요.'
export const V2_GLOSS_LINE = [GLOSS.칸, GLOSS['채울 칸']].join(' ')
