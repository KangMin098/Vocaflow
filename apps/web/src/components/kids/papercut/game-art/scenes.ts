// apps/web/src/components/kids/papercut/game-art/scenes.ts
// 화면 단위 그림 스위치(그림 보완 지시 §1) — 한 화면은 「필요한 그림 전부」가 통과했을 때만 새 그림으로 바뀐다.
// 하나라도 모자라면 그 화면 전체가 임시 SVG로 남는다(한 화면에 두 스타일이 섞이지 않게).
// GAME_ASSETS 는 원장(ledger)에서 판정 통과한 그림만 담는다(tools/build-webp.cjs) — 여기 있으면 통과한 그림이다.
import { GAME_ASSETS } from './assets.generated'

export type ArtSceneName = 'home' | 'sea' | 'island' | 'choose' | 'complete' | 'book' | 'tree' | 'speak' | 'write'

const PIP_CORE = ['pip-pose-idle', 'pip-pose-point', 'pip-pose-wave', 'pip-pose-cheer', 'pip-pose-nope', 'pip-pose-think', 'pip-pose-listen'] as const
const PIP_WALK = ['pip-pose-walk-a', 'pip-pose-walk-b'] as const

/** 화면마다 필요한 그림 — 임시 SVG 자리 전부를 대신할 수 있어야 한다. */
export const SCENE_ART: Record<ArtSceneName, readonly string[]> = {
  // 홈: 먼·가운데·앞 층, 건물 셋, 책 받침, 활동 물건 다섯, 길 위 자리, 구름·배, 핍
  home: [
    'home1-far', 'home1-mid', 'home1-front',
    'home-piphouse', 'home-bookhouse', 'home-playground', 'home-bookstand',
    'prop-hornbird', 'prop-crayon', 'prop-conch', 'prop-megaphone', 'prop-openbook',
    'node-done', 'node-now', 'node-next', 'node-locked',
    'map-cloud-a', 'map-cloud-b', 'map-cloud-c', 'map-boat',
    ...PIP_CORE, ...PIP_WALK,
    // 하늘 해·별(빈 별은 별 그림을 흐리게)·풀·꽃·달팽이·나비·책 언덕
    'prop-sun', 'prop-star', 'prop-grass', 'prop-flower', 'prop-snail', 'prop-butterfly', 'prop-bookmound',
    // 3차: 평면 조각 대신(무지개·지금 고리) · 오늘의 책 빈 책
    // 지금 고리(prop-ring)는 네 번 모두 가장자리 판정 탈락(임시) — 그림이 없으면 꽃·풀 그림으로 두른다(PaperHome NowRing). 필요 목록에서 뺀다
    'prop-rainbow', 'prop-bookblank', 'paper-grain',
  ],
  // 바다: 배경(빈 자리 일곱), 섬 여섯 + 열린 바다, 구름 셋(잠긴 섬 덮개), 배, 핍, 홈 단추의 집
  sea: [
    'map-sea-bg7',
    'map-island-1', 'map-island-2', 'map-island-3', 'map-island-4', 'map-island-5', 'map-island-6', 'map-island-open-sea',
    'map-cloud-a', 'map-cloud-b', 'map-cloud-c', 'map-boat',
    'pip-pose-idle', 'pip-pose-wave', 'home-piphouse',
  ],
  // 섬 안: 끊김 없는 길 배경(둥근 자리 없음 · 문 다섯은 배경에 그려짐), 자리 넷, 깃발 셋, 걷는 핍, 배(바다로)
  island: [
    'island1-path-map',
    'node-done', 'node-now', 'node-next', 'node-locked',
    'flag-a', 'flag-b', 'flag-c',
    'pip-pose-idle', 'pip-pose-point', 'pip-pose-cheer', ...PIP_WALK,
    'map-boat',
  ],
  // 듣고 고르기: 그루터기 무대, 나팔새, 핍(듣기·기뻐·갸웃), 발자국·집, 느린 듣기 달팽이, 맞힌 뒤 하늘에 피는 해·꽃
  choose: ['stage-stump-island1', 'prop-hornbird', 'prop-footprint', 'home-piphouse', ...PIP_CORE, 'prop-snail', 'prop-sun', 'prop-flower', 'paper-grain'],
  // 하루 마침: 새벽 층 셋, 펼친 책, 도장·별, 핍 기뻐하기, 집, 꽃, 구름
  complete: ['home1-far', 'home1-mid', 'home1-front', 'prop-openbook', 'prop-stamp', 'prop-star', 'home-piphouse', 'pip-pose-cheer', 'pip-pose-wave', 'prop-flower', 'map-cloud-a', 'paper-grain'],
  // 책 읽기: 책 무대, 나팔새, 핍 읽기·가리키기, 발자국·집, 느린 듣기 달팽이
  book: ['stage-book-island1', 'prop-hornbird', 'prop-footprint', 'home-piphouse', 'pip-pose-read', 'pip-pose-point', 'prop-snail', 'paper-grain'],
  // 3차 §3: 따라 말하기 시작(동굴 무대) · 따라 쓰기 시작(책상 무대) — 활동 본문은 소유 밖(KidsApp 활동 부품), 시작 화면만 같은 방식
  speak: ['stage-cave-island1', 'prop-megaphone', 'prop-footprint', 'home-piphouse', ...PIP_CORE, 'prop-snail'],
  write: ['stage-desk-island1', 'prop-crayon', 'prop-footprint', 'home-piphouse', ...PIP_CORE, 'prop-snail'],
  // 영어 나무(3차 §3): 같은 나무의 계단 여섯 · 가지 표시 물건 넷 · 열매 · 숫자 꼬리표 · 나무 아래 집 넷 · 돌아가기 집 · 뒷배경
  tree: ['home1-far', 'home1-mid', 'home1-front', 'tree-stage-1', 'tree-stage-2', 'tree-stage-3', 'tree-stage-4', 'tree-stage-5', 'tree-stage-6', 'prop-hornbird', 'prop-megaphone', 'prop-openbook', 'prop-crayon', 'prop-fruit', 'prop-tag', 'house-friends', 'house-room', 'house-garden', 'house-market', 'home-piphouse'],
}

const HAVE = GAME_ASSETS as Record<string, unknown>

/** 그 화면에 아직 없는(통과 안 한) 그림 이름 */
export function sceneMissing(name: ArtSceneName, have: Record<string, unknown> = HAVE): string[] {
  return SCENE_ART[name].filter(key => !(key in have))
}

/** 그 화면의 그림이 다 모였는가 */
export function sceneReady(name: ArtSceneName, have: Record<string, unknown> = HAVE): boolean {
  return sceneMissing(name, have).length === 0
}
