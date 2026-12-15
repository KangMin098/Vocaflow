// apps/web/src/lib/design/editorial-art.ts
import type { FacetId } from '@/lib/framework/axes'

const ROOT = '/illustrations/tines/'
/** 한 화풍(잉크+수채) 원화 — docs/design/compare/platform-benchmark.md §9. 값이 '/' 로 시작하면 ROOT 를 붙이지 않는다. */
// v2(2026-12-15): 성장 v2 와 같은 학생 — 화면 사이 인물 연속성. ChatGPT 생성 · 글자 없음 검수
const WATERCOLOR_VAULT = '/art/vault-hero-v2.webp'
// v2(2026-12-15): 사람이 등장하는 첫 장면 — 감성 축 격차(§11). ChatGPT 생성 · 글자 없음 검수
const WATERCOLOR_GROWTH = '/art/growth-hero-v2.webp'
// v2(2026-12-15): 같은 학생의 아침 책상 — 홈·단어장·성장 인물 연속. ChatGPT 생성 · 글자 없음 검수
const WATERCOLOR_JOURNEY = '/art/journey-hero-v2.webp'
// 2026-12-15: 짝 맞추기 장면 — 낱말카드(recall)와 같은 그림을 쓰던 중복 해소. 같은 학생 · ChatGPT 생성 · 글자 없음 검수
const WATERCOLOR_PAIRFLIP = '/art/pairflip-hero.webp'
// 2026-12-15: 따라 말하기 장면 — 받아쓰기(listen)와 같은 그림을 쓰던 중복 해소. 같은 학생 · ChatGPT 생성 · 글자 없음 검수
const WATERCOLOR_ECHO = '/art/echo-hero.webp'
const at = (file: string) => (file.startsWith('/') ? file : ROOT + file)

/** Decorative PC artwork. Content covers, answer illustrations and small icons stay independent. */
export const PRACTICE_EDITORIAL_ART: Record<FacetId, string> = {
  recognize: `${ROOT}scene-recall-v5.png`,
  spell: `${ROOT}scene-produce-v5.png`,
  sound: `${ROOT}scene-listen-v5.png`,
  build: `${ROOT}scene-build-v5.png`,
  use: `${ROOT}scene-reason-v5.png`,
  fluency: `${ROOT}scene-fluency-v5.png`,
}

const REVISIONS: Record<string, string> = {
  'scene-library-v4': 'scene-library-v5.png',
  'scene-vault-v4': WATERCOLOR_VAULT,
  'scene-growth-v4': WATERCOLOR_GROWTH,
  'scene-journey-v4': WATERCOLOR_JOURNEY,
}

const MODULE_SCENES: Record<string, string> = {
  'tile-read': 'scene-library-v5.png',
  'tile-books': 'scene-library-v5.png',
  'tile-textbooks': 'scene-library-v5.png',
  'tile-vault': WATERCOLOR_VAULT,
  'tile-decks': WATERCOLOR_VAULT,
  'tile-dashboard': WATERCOLOR_GROWTH,
  'tile-hub': WATERCOLOR_JOURNEY,
  'tile-about': 'scene-journey-v5.png',
  'tile-flashcard': 'scene-recall-v5.png',
  'tile-pairflip': WATERCOLOR_PAIRFLIP,
  'tile-wordblitz': 'scene-fluency-v5.png',
  'tile-spellforge': 'scene-produce-v5.png',
  'tile-dictation': 'scene-listen-v5.png',
  'tile-echo': WATERCOLOR_ECHO,
  'tile-quiz': 'scene-reason-v5.png',
}

/** A known module's decorative role; unknown/3B artwork is deliberately left to its caller. */
export function editorialModuleArtwork(tile: string): string | undefined {
  return Object.hasOwn(MODULE_SCENES, tile) ? at(MODULE_SCENES[tile]) : undefined
}

/** Call only in existing PC illustration slots; never rewrite arbitrary content URLs. */
export function editorialScene(scene: string): string {
  return Object.hasOwn(REVISIONS, scene) ? at(REVISIONS[scene]) : `${ROOT}${scene}.webp`
}

/** A failed video's decorative poster, only after learner/desktop scope has been established. */
export function editorialPoster(src: string): string {
  const stem = src.startsWith(ROOT) && src.endsWith('.webp') ? src.slice(ROOT.length, -5) : null
  return stem && Object.hasOwn(REVISIONS, stem) ? editorialScene(stem) : src
}
