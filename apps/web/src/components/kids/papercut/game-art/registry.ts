// apps/web/src/components/kids/papercut/game-art/registry.ts
// 원화 이름(manifest.ts) → 게임 그림 이름표. 이름·viewBox·기준점은 manifest 그대로, 안쪽 그림만 바꿔 끼운다.
// 여기 없는 원화(달·덤불·언덕·그루터기·개구리·덮인 책)는 임시 SVG가 남는다 — 그런 원화가 보이는 화면은 SCENE_ART 에 그림이 없으니 켜지지 않는다.

/** 핍 상태 → 자세 그림 */
export const PIP_POSE: Record<string, string> = {
  idle: 'pip-pose-idle',
  point: 'pip-pose-point',
  show: 'pip-pose-wave',
  cheer: 'pip-pose-cheer',
  shake: 'pip-pose-nope',
  look: 'pip-pose-think',
  listen: 'pip-pose-listen',
  // 상태가 아닌 자세 — 화면이 pose 로 직접 고른다
  'walk-a': 'pip-pose-walk-a',
  'walk-b': 'pip-pose-walk-b',
  sleepy: 'pip-pose-sleepy',
  read: 'pip-pose-read',
  wave: 'pip-pose-wave',
  think: 'pip-pose-think',
  // 입 모양(말하는 동안 lipsync.ts 가 돌린다) — idle 몸에 입만 다른 그림
  'mouth-a': 'pip-mouth-a',
  'mouth-o': 'pip-mouth-o',
  'mouth-e': 'pip-mouth-e',
}

export const ART_KEYS: Record<string, Record<string, string>> = {
  PipFigure: { default: 'pip-pose-idle', ...PIP_POSE },
  HornBird: { default: 'prop-hornbird' },
  Megaphone: { default: 'prop-megaphone' },
  Crayon: { default: 'prop-crayon' },
  OpenBook: { default: 'prop-openbook' },
  Conch: { default: 'prop-conch' },
  PipHouse: { default: 'home-piphouse' },
  TreeBookHouse: { default: 'home-bookhouse' },
  PondPlayground: { default: 'home-playground' },
  Boat: { default: 'map-boat' },
  CloudPuff: { default: 'map-cloud-a', '0': 'map-cloud-a', '1': 'map-cloud-b', '2': 'map-cloud-c' },
  Stepstone: { default: 'node-next', next: 'node-next', now: 'node-now', done: 'node-done', locked: 'node-locked' },
  Flag: { default: 'flag-a', '0': 'flag-a', '1': 'flag-b', '2': 'flag-c' },
  // 하루 마침 도장·별, 활동 틀의 발자국(진행·앞 장면) — 판정 통과 그림(prop-stamp · prop-star · prop-footprint)
  Stamp: { default: 'prop-stamp' },
  PaperStar: { default: 'prop-star' },
  Footprint: { default: 'prop-footprint' },
  // 3차(섞임 0): 홈·하루 마침·활동 틀의 남은 자리. 빈 별은 같은 별 그림을 흐리게(CSS), 구름 문은 구름 그림
  EmptyStar: { default: 'prop-star' },
  CloudDoor: { default: 'map-cloud-a' },
  PaperSun: { default: 'prop-sun' },
  Flower: { default: 'prop-flower' },
  GrassTuft: { default: 'prop-grass' },
  Snail: { default: 'prop-snail' },
  PaperSnail: { default: 'prop-snail' },
  Butterfly: { default: 'prop-butterfly' },
  BookMound: { default: 'prop-bookmound' },
  IslandLandmark: { default: 'map-island-1', '1': 'map-island-1', '2': 'map-island-2', '3': 'map-island-3', '4': 'map-island-4', '5': 'map-island-5', '6': 'map-island-6', open: 'map-island-open-sea' },
}
