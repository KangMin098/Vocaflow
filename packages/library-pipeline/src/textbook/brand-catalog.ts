// packages/library-pipeline/src/textbook/brand-catalog.ts
//
// **브랜드 정본 — 브랜드 → 시리즈 → 권 세 층의 맨 위.**
//
// `SeriesDef.brand` 는 표지·판권면에 찍히는 **시리즈 이름**이다(조판·`brand_fingerprint`·이미 낸 19권이
// 그 값에 묶여 있어 뜻을 바꾸지 않는다). 그 위에 학교급 전용 브랜드를 세운 것이 이 파일이다
// (2026-12-05 · `docs/proposals/brand-portfolio-20261205/README.md` 1절 · `portfolio.json`).
//
// ⚠️ 학교급은 **브랜드의 주 대상**이지 단의 상한이 아니다 — 학교급으로 단을 가두는 회귀를 두지 않는다
//   (한국 학습자의 실제·선행 수준이 학교급을 넘나든다, WORKORDER 0단계).
// ⚠️ `marketExamples` 는 근거 칸이다. 시중 상표를 우리 이름·표지에 쓰지 않는다.

export type SchoolLevel = '미취학' | '초등' | '중등' | '고등' | '수능' | '전 학령'

/** 화면이 묶는 순서 — 구간 → 브랜드 → 시리즈. */
export const SCHOOL_LEVEL_ORDER: readonly SchoolLevel[] = ['미취학', '초등', '중등', '고등', '수능', '전 학령']

export type BrandId =
  | 'vocaflow'
  | 'dot'
  | 'sprout'
  | 'nest'
  | 'pebble'
  | 'kite'
  | 'acorn'
  | 'compass'
  | 'keystone'
  | 'anchor'
  | 'summit'
  | 'axis'
  | 'prime'
  | 'apex'
  | 'zenith'
  | 'sprint'

export interface BrandDef {
  id: BrandId
  /** 영문 브랜드 이름 — 시리즈 이름이 이것으로 시작한다. */
  name: string
  nameKo: string
  schoolLevel: SchoolLevel
  /** 브랜드가 학습자에게 하는 약속 한 줄. */
  promise: string
  /** 이 자리를 차지한 시중 브랜드 — 근거 칸. 표지에 안 찍힌다. */
  marketExamples: readonly string[]
  /**
   * 브랜드 색상(hue, 0–359). 시리즈 accent 는 이 근방에서 갈린다.
   * 값은 `series-defs/accents.ts` 의 측정 표가 정한다(`series-ink` 자).
   */
  hue: number
  /**
   * 이 브랜드의 **기본 범위**(V) — 안이면 그 학교급 학습자의 「기본」 권, 밖이면 「선행」 권.
   * 출처: portfolio.json `coreLevels`(2026-12-05). 영어유치원 경로 V2·최상위 V8 은 선행으로 센다.
   */
  coreLevels: readonly number[]
}

import { BRAND_HUE } from './series-defs/accents'

export const BRAND_CATALOG: readonly BrandDef[] = [
  {
    id: 'vocaflow',
    name: 'Vocaflow',
    nameKo: '보카플로',
    schoolLevel: '전 학령',
    promise: '한 사다리로 전 학령을 잇는다 — 독해·어휘·구문',
    marketExamples: ['리딩튜터 주니어', '빠른독해 바른독해', '능률VOCA', '천일문'],
    hue: BRAND_HUE.vocaflow,
    coreLevels: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    id: 'dot',
    name: 'Dot',
    nameKo: '닷',
    schoolLevel: '미취학',
    promise: '소리와 철자 — 파닉스에서 첫 철자까지',
    marketExamples: ['기적의 파닉스(길벗스쿨)', 'Smart Phonics(이퓨쳐)', 'Phonics Monster(에이리스트)'],
    hue: BRAND_HUE.dot,
    coreLevels: [1],
  },
  {
    id: 'sprout',
    name: 'Sprout',
    nameKo: '스프라우트',
    schoolLevel: '미취학',
    promise: '첫 낱말 — 뜻과 쓰임',
    marketExamples: ['능률VOCA 초등 기본(NE능률)', 'Bricks Vocabulary(브릭스)'],
    hue: BRAND_HUE.sprout,
    coreLevels: [1],
  },
  {
    id: 'nest',
    name: 'Nest',
    nameKo: '네스트',
    schoolLevel: '미취학',
    promise: '첫 문장 — 낱말을 이어 문장으로',
    marketExamples: ['초등 천일문(쎄듀)', '초등영어 된다 시리즈(NE능률)'],
    hue: BRAND_HUE.nest,
    coreLevels: [1],
  },
  {
    id: 'pebble',
    name: 'Pebble',
    nameKo: '페블',
    schoolLevel: '초등',
    promise: '낱말에서 글로 — 초등 리딩',
    marketExamples: ['Bricks Reading(브릭스)', '리딩튜터 Starter(NE능률)', '달곰한 Literacy Reading(NE능률)'],
    hue: BRAND_HUE.pebble,
    coreLevels: [1, 2, 3, 4],
  },
  {
    id: 'kite',
    name: 'Kite',
    nameKo: '카이트',
    schoolLevel: '초등',
    promise: '규칙을 알고 문장을 쓴다 — 초등 문법·쓰기',
    marketExamples: ['초등 Grammar Inside 1~6(NE능률)', 'Bricks ELT Grammar(브릭스)'],
    hue: BRAND_HUE.kite,
    coreLevels: [1, 2, 3, 4],
  },
  {
    id: 'acorn',
    name: 'Acorn',
    nameKo: '에이콘',
    schoolLevel: '초등',
    promise: '낱말을 쌓는다 — 초등 어휘',
    marketExamples: ['능률VOCA 초등 필수(NE능률)', 'Bricks Vocabulary(브릭스)', '워드마스터 초등(이투스북)'],
    hue: BRAND_HUE.acorn,
    coreLevels: [1, 2, 3, 4],
  },
  {
    id: 'compass',
    name: 'Compass',
    nameKo: '컴퍼스',
    schoolLevel: '중등',
    promise: '글의 방향을 읽는다 — 중등 독해와 수능 유형 선행',
    marketExamples: ['리딩튜터 Junior(NE능률)', '1316 Reading(NE능률)', '미리 수능 영어(쎄듀)', '첫단추(쎄듀)'],
    hue: BRAND_HUE.compass,
    coreLevels: [4, 5],
  },
  {
    id: 'keystone',
    name: 'Keystone',
    nameKo: '키스톤',
    schoolLevel: '중등',
    promise: '내신의 쐐기돌 — 중등 문법과 서술형',
    marketExamples: [
      'Grammar Inside(NE능률, 2026 개정)',
      'Grammar Zone 중등(NE능률)',
      '천일문 중등 GRAMMAR / WRITING(쎄듀)',
      '마더텅 중학영문법 3800제',
    ],
    hue: BRAND_HUE.keystone,
    coreLevels: [4, 5],
  },
  {
    id: 'anchor',
    name: 'Anchor',
    nameKo: '앵커',
    schoolLevel: '중등',
    promise: '낱말을 붙들어 맨다 — 중등 어휘',
    marketExamples: ['능률VOCA 중등(NE능률, 2025 개정)', '어휘끝 중학(쎄듀, 2025 개정)', '워드마스터 중등(이투스북)'],
    hue: BRAND_HUE.anchor,
    coreLevels: [4, 5],
  },
  {
    id: 'summit',
    name: 'Summit',
    nameKo: '서밋',
    schoolLevel: '고등',
    promise: '학평 지문을 오른다 — 고등 유형 독해와 논리 흐름',
    marketExamples: ['리딩튜터(NE능률)', '빠른독해 바른독해(NE능률)', '올림포스(EBS)', '첫단추 독해유형/독해실전(쎄듀)'],
    hue: BRAND_HUE.summit,
    coreLevels: [6, 7],
  },
  {
    id: 'axis',
    name: 'Axis',
    nameKo: '액시스',
    schoolLevel: '고등',
    promise: '문장의 축을 세운다 — 고등 구문과 어법',
    marketExamples: ['천일문 입문/기본(쎄듀)', '천일문 고등 GRAMMAR(쎄듀)', 'Grammar Zone(NE능률)', 'RANK 77(쎄듀)'],
    hue: BRAND_HUE.axis,
    coreLevels: [6, 7],
  },
  {
    id: 'prime',
    name: 'Prime',
    nameKo: '프라임',
    schoolLevel: '고등',
    promise: '학평·내신 어휘의 기본기 — 고등 어휘',
    marketExamples: ['어휘끝 고교기본(쎄듀, 2026 개정)', '능률VOCA 고교필수(NE능률)', '워드마스터 고등 Basic(이투스북)'],
    hue: BRAND_HUE.prime,
    coreLevels: [6, 7],
  },
  {
    id: 'apex',
    name: 'Apex',
    nameKo: '에이펙스',
    schoolLevel: '수능',
    promise: '수능 유형 정복 — 유형 독해와 간접쓰기',
    marketExamples: ['자이스토리 영어 독해(수경출판사)', '수능특강 영어(EBS)', '수능 SYNC 기본/실전(NE능률)', '마더텅 수능기출문제집'],
    hue: BRAND_HUE.apex,
    coreLevels: [7],
  },
  {
    id: 'zenith',
    name: 'Zenith',
    nameKo: '제니스',
    schoolLevel: '수능',
    promise: '수능 어법·어휘의 끝',
    marketExamples: ['어법끝(쎄듀)', '어휘끝 수능(쎄듀, 2026 개정)', '워드마스터 수능 2000(이투스북)'],
    hue: BRAND_HUE.zenith,
    coreLevels: [7],
  },
  {
    id: 'sprint',
    name: 'Sprint',
    nameKo: '스프린트',
    schoolLevel: '수능',
    promise: '매일 실전 — 미니 모의와 고난도',
    marketExamples: ['수능 SYNC MINI(NE능률)', '마더텅 20분 미니모의고사', '자이스토리 고난도 영어 독해(수경출판사)', '수능완성(EBS)'],
    hue: BRAND_HUE.sprint,
    coreLevels: [7],
  },
] as const

export function brandById(id: BrandId): BrandDef {
  const b = BRAND_CATALOG.find((x) => x.id === id)
  if (!b) throw new Error(`없는 브랜드: ${id}`)
  return b
}

/** 이 브랜드에서 V 권이 누구 책인가 — 기본 범위 안이면 「기본」, 밖이면 「선행」. */
export function rungRole(brand: BrandDef, vLevel: number): '기본' | '선행' {
  return brand.coreLevels.includes(vLevel) ? '기본' : '선행'
}
