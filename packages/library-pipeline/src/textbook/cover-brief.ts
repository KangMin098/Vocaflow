// packages/library-pipeline/src/textbook/cover-brief.ts
//
// **표지 그림 판 브리프 조립 — 사람이 프롬프트를 치지 않는다**(COVER-IMAGE-WORKORDER 2·3절).
//
// 브리프 = 브랜드 그림 문법(`BrandDef.coverArt`) + 시리즈가 다루는 것(kind · 시리즈별 그림 힌트)
//        + 그 권의 수준·독자 나이(`volume-identity` · `level-scale`).
// 그림에는 글자가 없다 — 제목·브랜드·권 번호·대상 표기는 코드(`cover.ts`)가 얹는다.
// 고치고 싶으면 이 파일이 아니라 **브랜드 문법**을 고친다(그 브랜드 전 권의 해시가 바뀐다).
//
// ⚠️ 기존 `vocaflow` 브랜드(이미 낸 19권)는 문법이 없어 null 을 돌려준다 — 표지 불변(2절).

import { createHash } from 'node:crypto'

import { brandById, type BrandCoverArt } from './brand-catalog'
import type { SeriesDef } from './series-catalog'
import type { SeriesRung } from './series'
import { volumeIdentityOf } from './volume-identity'

/** 공통 브리프 틀의 버전 — 이 파일의 문장·금지 목록을 고치면 올린다. */
export const COVER_BRIEF_FRAME_VERSION = 'cb-1'

/** 표지 그림 판 비율(세로 2:3). */
export const COVER_ART_ASPECT = '2:3'

/** 전 브랜드 공통 금지(3절). */
export const COVER_COMMON_AVOID: readonly string[] = [
  'any text, letters, words, numbers, digits, logos, signatures, monograms or watermarks — not even fake or blurred lettering',
  'real people or recognisable public figures',
  'anything resembling existing textbooks, commercial characters, mascots or trademarks',
  'photographic or realistic human faces',
  'glossy 3D render, plastic or CGI look',
  'purple-to-blue gradients',
  'glowing brains, light bulbs, robots, circuit boards or other "AI education" clichés',
  'exam objects: test papers, answer sheets, OMR bubble cards, pencils filling bubbles',
]

export type ReaderAge = 'preschool' | 'early-elementary' | 'upper-elementary' | 'middle' | 'high'

/** 독자 나이가 그림을 가른다 — 소재의 결과 밀도. */
const AGE_TREATMENT: Readonly<Record<ReaderAge, { reader: string; density: string; subjectTone: string }>> = {
  preschool: {
    reader: 'children aged 5–7',
    density: 'two or three very large simple shapes, generous empty paper, nothing small or fiddly',
    subjectTone: 'warm, familiar and close at hand, seen at a child’s eye level',
  },
  'early-elementary': {
    reader: 'children aged 7–9',
    density: 'a few large shapes with one or two small details to discover',
    subjectTone: 'playful and familiar, everyday outdoor scenes',
  },
  'upper-elementary': {
    reader: 'children aged 10–12',
    density: 'a clear main form plus a modest supporting scene, moderate detail',
    subjectTone: 'curious and adventurous, a little wider world',
  },
  middle: {
    reader: 'teenagers aged 13–15',
    density: 'a composed scene with layered depth and restrained detail',
    subjectTone: 'calm and purposeful, nothing childish, no cute characters',
  },
  high: {
    reader: 'older teenagers aged 16–18',
    density: 'a spare, mature composition with fine detail and strong negative space',
    subjectTone: 'quiet, serious and adult, nothing childish, no characters',
  },
}

/** 대상 문자열(「7세」·「초2~3」·「중1」·「고3 상위」)의 첫 학년으로 독자 나이를 정한다. */
export function readerAgeOf(line: string): ReaderAge {
  if (/^\d+세/.test(line)) return 'preschool'
  const m = /^초(\d)/.exec(line)
  if (m) return Number(m[1]) <= 3 ? 'early-elementary' : 'upper-elementary'
  if (line.startsWith('초')) return 'early-elementary'
  if (line.startsWith('중')) return 'middle'
  return 'high'
}

/** 시리즈가 다루는 것 → 그림의 주제 한 줄. 새 시리즈를 더하면 여기도 더한다(회귀가 잡는다). */
export const SERIES_ART_THEME: Readonly<Record<string, string>> = {
  'dot-phonics': 'sounds becoming shapes — echoes, rhythm, things that ring or ripple',
  'dot-spelling': 'small pieces placed one after another in a row, like beads on a string',
  'sprout-words': 'first discoveries — naming the things you can touch and see',
  'nest-sentence': 'gathering small things together into one whole',
  'pebble-reading': 'following a path step by step to see where it leads',
  'pebble-bridge': 'crossing over from one bank to the next',
  'kite-grammar': 'a frame and a string that keep something flying steady',
  'kite-writing': 'launching something you built yourself into the wind',
  'acorn-voca': 'collecting and sorting small treasures',
  'acorn-voca-recall': 'finding again what was hidden away for later',
  'compass-reading': 'finding the main direction across a wide landscape',
  'compass-prep': 'scouting the route ahead before the journey',
  'keystone-grammar': 'the one piece that holds a structure together',
  'keystone-writing': 'building something stone by stone until it stands',
  'anchor-voca': 'holding fast in moving water',
  'anchor-voca-recall': 'hauling up what was dropped deep below',
  'summit-reading': 'seeing the whole range from a high vantage',
  'summit-logic': 'a trail of switchbacks taken in the right order',
  'axis-syntax': 'long structures resolved into a clear frame',
  'axis-grammar': 'the exact point where two lines meet',
  'prime-voca': 'one right piece chosen from many alike',
  'prime-voca-recall': 'filling the empty cell from memory',
  'apex-reading': 'the single high point everything leads up to',
  'apex-logic': 'stones set in order to reach the top',
  'zenith-grammar': 'precise alignment at the highest point of the sky',
  'zenith-voca': 'a wide sky of small lights, each in its place',
  'sprint-mini': 'a short steady daily run',
  'sprint-peak': 'the steepest stretch taken at full pace',
}

/** 시리즈 안 권 번호 → 구도 변주. 같은 시리즈 권끼리 그림이 겹치지 않게 한다. */
const STEP_VARIATION: readonly string[] = [
  'early morning, the scene just beginning',
  'midday, the scene fully under way',
  'afternoon, a little further along',
  'late afternoon, the path well travelled',
  'evening, the scene seen from higher up',
  'night, the scene completed and still',
]

export interface CoverBriefVolume {
  series: Pick<SeriesDef, 'id' | 'brand' | 'brandId' | 'short' | 'rungs' | 'kind' | 'question'>
  rung: Pick<SeriesRung, 'step' | 'vLevels' | 'audience'>
}

export interface CoverBrief {
  /** 이미지 모델에 넘기는 영문 프롬프트. */
  brief: string
  /** sha256(브리프 + 문법 버전) 앞 16자. 같으면 다시 그리지 않는다. */
  briefHash: string
  /** `<브랜드 문법 버전>+<틀 버전>` — 주문 대장에 남는다. */
  grammarVersion: string
  readerAge: ReaderAge
}

/** 그 브랜드의 그림 문법 — 없으면(vocaflow) null. */
export function coverArtOf(brandId: SeriesDef['brandId']): BrandCoverArt | null {
  return brandById(brandId).coverArt ?? null
}

/**
 * 한 권의 표지 그림 판 브리프. 그림 문법이 없는 브랜드(기존 19권)나 `audience` 가 없는 권은 null.
 * 순수 함수다 — 같은 입력이면 같은 브리프·해시.
 */
export function assembleCoverBrief(volume: CoverBriefVolume): CoverBrief | null {
  const { series, rung } = volume
  const art = coverArtOf(series.brandId)
  if (!art) return null
  const id = volumeIdentityOf(series, rung)
  if (!id) return null
  const theme = SERIES_ART_THEME[series.id]
  if (!theme) throw new Error(`${series.id}: SERIES_ART_THEME 에 그림 주제가 없다`)

  const brand = brandById(series.brandId)
  const v = rung.vLevels[0]!
  const reality = rung.audience!.reality
  const advanced = rung.audience!.advanced
  const readerLine = id.role === '선행' ? advanced : reality
  const readerAge = readerAgeOf(readerLine)
  const age = AGE_TREATMENT[readerAge]
  const variation = STEP_VARIATION[(rung.step - 1) % STEP_VARIATION.length]!
  // V1 가장 밝음 → V8 가장 짙음(series-ink `levelDepth` 와 같은 방향).
  const depth = v <= 2 ? 'light and airy, mostly pale tint' : v <= 5 ? 'balanced light and dark' : 'deep, with the dark ink colour dominant'
  // 같은 V 가 겹치는 권도 소재가 갈리게: 권 번호로 소재 범위를 돌린다.
  const subjects = art.subjects.map((_, i) => art.subjects[(i + rung.step - 1) % art.subjects.length]!)

  const lines = [
    `Cover art plate for an English-learning book (${brand.name} brand, ${series.kind} series, volume ${id.n} of ${id.total}, level V${v}). Illustration only — the title and all typography are added later by code, so the image must contain no text of any kind.`,
    `Format: portrait, aspect ratio ${COVER_ART_ASPECT}, full bleed, flat front view.`,
    `Medium: ${art.medium}. In black-and-white it ${art.grayscale}.`,
    `Composition: ${art.composition}. Keep the top third quiet and low-detail for the title overlay.`,
    `Seed motif: grow the picture out of ${art.seed}, expressed as a real scene or object, not as a logo.`,
    `Theme of this series: ${theme}.`,
    `This volume: ${variation}. Overall value: ${depth}.`,
    `Reader: ${age.reader}. Density: ${age.density}. Mood: ${age.subjectTone}.`,
    `Choose subject matter only from: ${subjects.join('; ')}.`,
    `Colours: only ${art.palette.join(', ')} (paper ${art.palette[art.palette.length - 1]}); flat, no gradients.`,
    `Avoid (brand): ${art.avoid.join('; ')}.`,
    `Avoid (always): ${COVER_COMMON_AVOID.join('; ')}.`,
  ]
  const brief = lines.join('\n')
  const grammarVersion = `${art.version}+${COVER_BRIEF_FRAME_VERSION}`
  const briefHash = createHash('sha256').update(`${grammarVersion}\n${brief}`).digest('hex').slice(0, 16)
  return { brief, briefHash, grammarVersion, readerAge }
}
