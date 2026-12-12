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
  /**
   * **그림 문법** — 생성 표지 그림 판(art plate)의 매체·구도·색·소재·금지(COVER-IMAGE-WORKORDER 3절).
   * 권의 브리프는 `cover-brief.ts` 가 이것 + 시리즈 + 권 수준으로 조립한다. 고치면 그 브랜드 전 권의
   * 브리프 해시가 바뀌어 「다시 그릴 것」이 된다. `vocaflow`(이미 낸 19권)는 없다 — 표지 불변.
   */
  coverArt?: BrandCoverArt
}

/** 브랜드 그림 문법. 값은 이미지 모델에 그대로 넘어가므로 영문이다. */
export interface BrandCoverArt {
  /** 문법 버전 — 고치면 올린다. 브리프·주문 대장에 함께 남는다. */
  version: string
  /** 매체 — 15 브랜드가 서로 겹치지 않는다(회귀). */
  medium: string
  /** 흑백 인쇄에서 갈리는 명암 구조 한 낱말 — 15 브랜드가 서로 겹치지 않는다(회귀). */
  grayscaleKey: string
  /** 흑백에서 무엇으로 갈리는가(영문 한 줄 — 브리프에 들어간다). */
  grayscale: string
  /** 구도 규칙. 윗면 여백은 코드가 얹는 신원 층 자리다. */
  composition: string
  /** 브랜드 표식(`brand-marks.ts`)에서 나온 그림의 씨앗. */
  seed: string
  /** 쓸 색 2~3개 — 브랜드 hue 의 짙은 잉크 · 옅은 색 · 종이 #F4F0E9. */
  palette: readonly string[]
  /** 소재 범위 — 이 안에서만 고른다. */
  subjects: readonly string[]
  /** 이 브랜드만의 금지(공통 금지는 `cover-brief.ts`). */
  avoid: readonly string[]
}

/** 표지 종이색 — `series-ink.ts` COVER_PAPER 와 같은 값(회귀). */
export const COVER_ART_PAPER = '#F4F0E9'
const ART_V = 'ca-1'

import { BRAND_HUE } from './series-defs/accents'
import { levelRow } from './level-scale'

export const BRAND_CATALOG: readonly BrandDef[] = [
  {
    id: 'vocaflow',
    name: 'everyEn',
    nameKo: 'everyEn',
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
    coverArt: {
      version: ART_V,
      medium: 'two-colour risograph print with flat round halftone dots',
      grayscaleKey: 'dotted',
      grayscale: 'reads in grey as fields of round dots of varying size, no lines',
      composition: 'one large round form near the lower middle, with smaller dots orbiting it; wide calm empty paper above',
      seed: 'the filled dot inside a ring — a sound being pointed at',
      palette: ['#713628', '#DCBAB2', COVER_ART_PAPER],
      subjects: ['ripples in a pond', 'buttons and beads', 'raindrops', 'seeds', 'balloons', 'a ladybird'],
      avoid: ['gradients', 'fine detail', 'outlines around every shape'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'loose transparent watercolour wash with soft wet edges',
      grayscaleKey: 'washed',
      grayscale: 'reads in grey as pale soft-edged pools with no hard line anywhere',
      composition: 'one upright growing thing rising from the bottom edge, leaning slightly; sky-like open space above',
      seed: 'a stem with two first leaves',
      palette: ['#716C28', '#DCD9B2', COVER_ART_PAPER],
      subjects: ['seedlings', 'leaves', 'a watering can', 'garden snails', 'pea pods', 'sunflowers'],
      avoid: ['hard outlines', 'dense backgrounds', 'more than one focal plant cluster'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'felt and fabric appliqué with visible running stitches',
      grayscaleKey: 'stitched',
      grayscale: 'reads in grey as soft mid-tone shapes edged by dashed stitch lines',
      composition: 'nested curved forms cupped in the lower half, things gathered together; open space above',
      seed: 'three nested arcs opening upward — a nest',
      palette: ['#712856', '#DCB2CD', COVER_ART_PAPER],
      subjects: ['a bird nest with eggs', 'a basket', 'bowls stacked inside each other', 'a curled-up cat', 'folded blankets', 'teacups'],
      avoid: ['photographic fabric texture', 'busy patterns', 'frayed messy edges'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'torn-paper collage with soft deckled edges, layered sheets',
      grayscaleKey: 'torn-layered',
      grayscale: 'reads in grey as overlapping flat sheets with fibrous white torn rims',
      composition: 'stacked or stepping forms rising from bottom-left toward the middle, like a path of stones; open space above',
      seed: 'three stacked pebbles shrinking upward',
      palette: ['#637128', '#D4DCB2', COVER_ART_PAPER],
      subjects: ['river stones', 'stepping stones across a stream', 'a riverbank', 'snails and shells', 'small hills', 'a footpath'],
      avoid: ['glossy stones', 'realistic rock texture', 'straight ruled edges'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'crisp scissor-cut paper silhouettes with sharp clean edges',
      grayscaleKey: 'cut-silhouette',
      grayscale: 'reads in grey as flat solid silhouettes with razor edges against bare paper',
      composition: 'one diagonal rising movement from lower-left to upper-right; a string or tail trailing down; open sky above',
      seed: 'a diamond kite with a zigzag tail',
      palette: ['#2F7128', '#B6DCB2', COVER_ART_PAPER],
      subjects: ['kites', 'paper planes', 'windmills', 'flags on a string', 'birds in flight', 'a hilltop on a windy day'],
      avoid: ['soft edges', 'shading', 'torn edges'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'coloured-pencil drawing with visible directional hatching',
      grayscaleKey: 'hatched',
      grayscale: 'reads in grey as parallel diagonal pencil strokes building tone',
      composition: 'one rounded object close-up in the lower half, gently cropped by the edge, small companions beside it; open space above',
      seed: 'an acorn with a solid cap and an open nut',
      palette: ['#71282E', '#DCB2B5', COVER_ART_PAPER],
      subjects: ['acorns and oak leaves', 'a squirrel seen from behind', 'pine cones', 'a forest floor', 'a hollow log', 'mushrooms'],
      avoid: ['cartoon faces on objects', 'smooth digital shading', 'heavy black outlines'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'copperplate etching with fine cross-hatched lines',
      grayscaleKey: 'cross-hatched',
      grayscale: 'reads in grey as dense fine crossing lines, tone made only by line density',
      composition: 'a wide view with one clear direction — a path, river or line of sight leading into the distance; open sky above',
      seed: 'a compass ring with a filled needle',
      palette: ['#287136', '#B2DCBA', COVER_ART_PAPER],
      subjects: ['a winding path into hills', 'a lighthouse on a coast', 'a map table with dividers', 'a forest trail with a bare signpost', 'a riverboat', 'stars over a field'],
      avoid: ['solid flat fills', 'colourful highlights', 'a compass rose with letters'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'monoline technical-pen drawing, one line weight, no fills',
      grayscaleKey: 'monoline',
      grayscale: 'reads in grey as thin even outlines only, almost all paper',
      composition: 'architectural and symmetrical, built from the bottom up, one arch or span framing the centre; open space above',
      seed: 'an arch with a filled keystone at the top',
      palette: ['#28716B', '#B2DCD9', COVER_ART_PAPER],
      subjects: ['stone arches', 'bridges', 'aqueducts', 'gateways', 'a stair under an arch', 'scaffolding'],
      avoid: ['perspective distortion', 'shading', 'texture fills'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'bold linocut print with heavy solid areas and white gouge marks',
      grayscaleKey: 'solid-block',
      grayscale: 'reads in grey as large near-black masses cut by white gouge strokes',
      composition: 'one heavy object sitting low and grounded with horizontal water or ground lines; calm open space above',
      seed: 'a ring, a shank and curved anchor arms',
      palette: ['#283E71', '#B2BEDC', COVER_ART_PAPER],
      subjects: ['a harbour', 'moored boats', 'ropes and knots', 'a pier at low tide', 'a breakwater', 'sea birds on posts'],
      avoid: ['pirates', 'tattoo-style anchors', 'fine hairlines'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'opaque gouache in flat layered planes like ranges receding',
      grayscaleKey: 'layered-planes',
      grayscale: 'reads in grey as 3–4 flat bands stepping from dark foreground to pale distance',
      composition: 'horizontal bands stacked from foreground to far distance, the highest point slightly off-centre; quiet sky above',
      seed: 'a twin-peak ridge with a dot at the summit',
      palette: ['#286471', '#B2D4DC', COVER_ART_PAPER],
      subjects: ['mountain ranges', 'a switchback trail', 'a valley at dawn', 'a high plateau', 'cloud layers', 'a mountain hut'],
      avoid: ['heroic climbers', 'flags planted on peaks', 'dramatic lighting'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'constructivist geometric composition of ruled lines, circles and solid planes',
      grayscaleKey: 'ruled-geometric',
      grayscale: 'reads in grey as hard-edged rectangles and circles on a straight cross',
      composition: 'built on a strong horizontal and vertical axis crossing below centre, elements balanced around the crossing; open space above',
      seed: 'two axes meeting at a filled square origin',
      palette: ['#282B71', '#B2B4DC', COVER_ART_PAPER],
      subjects: ['a cable bridge structure', 'a crane and counterweight', 'a sundial', 'a balance scale', 'railway tracks crossing', 'a city grid from above'],
      avoid: ['charts or graphs', 'arrows', 'tick marks on axes'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'ceramic mosaic of small square tiles with thin grout lines',
      grayscaleKey: 'tiled',
      grayscale: 'reads in grey as a fine regular grid of small squares with one denser region',
      composition: 'a regular grid where one cell or region is clearly singled out; open space above',
      seed: 'a square grid with one filled cell',
      palette: ['#582871', '#CDB2DC', COVER_ART_PAPER],
      subjects: ['a tiled courtyard', 'a window with one lit pane', 'a garden laid out in square beds', 'stacked crates', 'a shelf of jars in cubbies', 'a terracotta tile floor'],
      avoid: ['shiny glass tiles', 'gradients across tiles', 'symbols in tiles'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'charcoal and white chalk drawing on toned paper, strong value contrast',
      grayscaleKey: 'charcoal-contrast',
      grayscale: 'reads in grey as smoky deep darks against chalk-bright highlights on a mid-grey ground',
      composition: 'one strong triangular form rising to a single high point in the upper third, ground at the bottom; open space at the very top',
      seed: 'a triangle with a filled dot at its apex',
      palette: ['#285071', '#B2C9DC', COVER_ART_PAPER],
      subjects: ['a single peak', 'a tent under a night sky', 'a cairn of stacked stones', 'a sailboat sail', 'a pine on a ridge', 'a watchtower'],
      avoid: ['smudged faces', 'sketchbook clutter', 'photo realism'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'blind-embossed paper relief — white-on-white raised forms with one flat ink accent',
      grayscaleKey: 'embossed-relief',
      grayscale: 'reads in grey as almost white with soft raised shadows and a single small dark accent',
      composition: 'a low horizon near the bottom and a high arc spanning the sky, one small accent at the highest point; large quiet areas',
      seed: 'a horizon, a sky arc and a filled zenith point',
      palette: ['#6B2871', '#D9B2DC', COVER_ART_PAPER],
      subjects: ['an observatory dome', 'a night sky over a horizon', 'an arched window with the moon', 'the sun at noon', 'orbit lines', 'a rainbow arc'],
      avoid: ['glowing stars', 'galaxy nebulae', 'space photography'],
    },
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
    coverArt: {
      version: ART_V,
      medium: 'fast sumi-ink dry-brush strokes on paper, gestural',
      grayscaleKey: 'dry-brush',
      grayscale: 'reads in grey as streaked horizontal brush marks with broken dry edges',
      composition: 'strong left-to-right motion, forms stretched horizontally and leaning forward; open space above',
      seed: 'speed lines shortening into a forward chevron',
      palette: ['#712841', '#DCB2C1', COVER_ART_PAPER],
      subjects: ['the bend of a running track', 'a racing bicycle', 'swallows in flight', 'a train in motion', 'a relay baton passing between two hands', 'breaking waves'],
      avoid: ['motion-blur photography', 'sports brand marks', 'stopwatches or timers'],
    },
  },
] as const

export function brandById(id: BrandId): BrandDef {
  const b = BRAND_CATALOG.find((x) => x.id === id)
  if (!b) throw new Error(`없는 브랜드: ${id}`)
  return b
}


/** 이 브랜드에서 한 권이 누구 책인가. */
export type RungRole = '기본' | '선행' | '최상위'

/** 대상 문자열(「7세~초1」·「초6~중1」·「고3 상위」)의 **첫** 학교급 — 범위의 어린 쪽. */
function schoolOfLine(line: string): SchoolLevel {
  if (/^\d+세/.test(line)) return '미취학'
  if (line.startsWith('초')) return '초등'
  if (line.startsWith('중')) return '중등'
  return '고등'
}

/** 학교급 서열. 수능은 고등과 같은 학습자(고3)다. 전 학령은 서열 밖. */
function schoolRank(level: SchoolLevel): number {
  switch (level) {
    case '미취학':
      return 0
    case '초등':
      return 1
    case '중등':
      return 2
    case '고등':
    case '수능':
      return 3
    default:
      return -1
  }
}

/**
 * 이 브랜드에서 V 권이 누구 책인가(REVIEW-3 2).
 *
 * - **기본** — `coreLevels` 안.
 * - **최상위** — `coreLevels` **위쪽**으로 벗어났고, 그 V 의 실제 대상(`kr_reality_line`)이 여전히
 *   브랜드 학교급이며, 선행 경로 대상(`kr_advanced_line`)도 그 학교급보다 어리지 않다.
 *   즉 「더 어린 학습자가 앞당겨 읽는 책」이 아니라 「제 학교급 학습자 중 위쪽이 읽는 책」.
 *   예: 고등·수능 브랜드의 V8(실제 고3 상위 · 선행 고1).
 * - **선행** — 그 밖(위로 벗어났는데 실제 대상이 윗 학교급이거나 — Dot V2 = 실제 초2~3 · 선행 7세 —
 *   아래로 벗어난 경우). 「전 학령」 브랜드는 최상위를 두지 않는다.
 */
export function rungRole(brand: BrandDef, vLevel: number): RungRole {
  if (brand.coreLevels.includes(vLevel)) return '기본'
  const rank = schoolRank(brand.schoolLevel)
  if (rank >= 0 && vLevel > Math.max(...brand.coreLevels)) {
    const row = levelRow(vLevel)
    if (schoolRank(schoolOfLine(row.reality)) === rank && schoolRank(schoolOfLine(row.advanced)) >= rank) return '최상위'
  }
  return '선행'
}
