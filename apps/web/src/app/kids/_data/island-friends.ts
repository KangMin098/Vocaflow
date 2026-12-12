// apps/web/src/app/kids/_data/island-friends.ts
// 섬 친구 도감(설계서 PLAY_EXPANSION_DESIGN: 레벨 승급마다 섬 친구 1명).
// 얻은 친구는 저장하지 않고 승급 평가 영수증(4/5 이상)에서 매번 계산한다. 원작 캐릭터·자체 원화만 쓴다.
import type { PlayAssessmentReceipt } from './expansion'

export const PROMOTION_PASS_SCORE = 4

export interface IslandFriend {
  id: string
  islandId: string
  levelId: string
  /** 아이에게 보이는 짧은 이름 */
  name: string
  /** 보호자·화면 읽기용 한 줄 소개 */
  about: string
  image: string
}

export const ISLAND_FRIENDS: readonly IslandFriend[] = [
  { id: 'friend-sound-1', islandId: 'sound-island', levelId: 'sound-level-1', name: '소라 거북 토토', about: '소라를 귀에 대고 첫 소리를 들어요.', image: '/kids/media/friends/friend-sound-1.webp' },
  { id: 'friend-sound-2', islandId: 'sound-island', levelId: 'sound-level-2', name: '아침 소라게 모니', about: '찻잔 집에 아침 해를 싣고 하루를 시작해요.', image: '/kids/media/friends/friend-sound-2.webp' },
  { id: 'friend-sound-3', islandId: 'sound-island', levelId: 'sound-level-3', name: '잎모자 퍼피', about: '잎 모자를 쓰고 바깥 세상을 날아다녀요.', image: '/kids/media/friends/friend-sound-3.webp' },
  { id: 'friend-sound-4', islandId: 'sound-island', levelId: 'sound-level-4', name: '꽃 나누는 마나', about: '하트 꽃을 친구와 함께 나눠요.', image: '/kids/media/friends/friend-sound-4.webp' },
  { id: 'friend-sound-5', islandId: 'sound-island', levelId: 'sound-level-5', name: '메달 문어 오리', about: '모래 메달을 걸고 섬을 한 바퀴 돌았어요.', image: '/kids/media/friends/friend-sound-5.webp' },
]

/** 섬 여섯 개의 자리(설계서 섬 6 × 레벨 5). 아직 원화·레벨이 없는 섬은 빈 자리로만 보인다. */
export const FRIEND_ISLANDS = ['sound-island', 'letter-island', 'phonics-island', 'word-island', 'sentence-island', 'story-island'] as const
export const FRIENDS_PER_ISLAND = 5

/** 승급 평가를 통과한(4/5 이상) 레벨의 친구만. 배치 평가로 건너뛴 레벨은 친구를 주지 않는다. */
export function earnedFriendIds(assessments: readonly Pick<PlayAssessmentReceipt, 'kind' | 'levelId' | 'score'>[]): Set<string> {
  const passed = new Set(assessments.filter(a => a.kind === 'promotion' && a.score >= PROMOTION_PASS_SCORE).map(a => a.levelId))
  return new Set(ISLAND_FRIENDS.filter(friend => passed.has(friend.levelId)).map(friend => friend.id))
}
