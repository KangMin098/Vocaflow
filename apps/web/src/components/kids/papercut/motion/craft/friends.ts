// apps/web/src/components/kids/papercut/motion/craft/friends.ts
// 함께 갈 수 있는 섬 친구. 그 섬을 마치며 만난 친구의 이름만 쓴다(낱말로 배우지 않은 이름이라 따로 둔다).
import { friendOf, type FriendName } from '../rig/friend-rig'
export const friendWords = (islandsDone: number): FriendName[] => [1, 2, 3, 4, 5, 6].filter(i => i <= islandsDone).flatMap(i => { const f = friendOf(i); return f ? [f] : [] })
