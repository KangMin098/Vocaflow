// apps/web/src/components/kids/papercut/game-art/registry.ts
// 원화 이름(manifest.ts) → 게임 그림 이름표. 이름·viewBox·기준점은 manifest 그대로, 안쪽 그림만 바꿔 끼운다.
// 여기 없는 원화(해·달·별·꽃·덤불·언덕·그루터기·달팽이·나비·개구리·발자국·도장·덮인 책·구름 문)는 임시 SVG가 남는다.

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
  IslandLandmark: { default: 'map-island-1', '1': 'map-island-1', '2': 'map-island-2', '3': 'map-island-3', '4': 'map-island-4', '5': 'map-island-5', '6': 'map-island-6', open: 'map-island-open-sea' },
}
