// art-src/game/story/story-r10fix.mjs
// 10회차 — 그림 채점 r9 상위 고침: ① 핍 발 모양을 ref-pip 의 둥근 발 하나로(발가락 4개로 그린 feet-go p2 와 그 쪽에서 얼린 pipfoot 원화를 다시)
//   ② 의심 2쪽을 앞 쪽과 다른 구도로(dress-up p1 ≈ body-friends p1 · hands-help p2 ≈ hands-help p1).
// 발가락 감사(10회차, 통과 98쪽 눈 확인): 핍이 나오는 쪽 가운데 발가락이 그려진 것은 feet-go p2 하나뿐 — 나머지는 둥근 발. 모모(body-friends)의 발가락 발은 모모 원화라 그대로.
// 이 목록은 같은 쪽의 9회차 장면(story-r9fix.mjs)을 덮어쓴다(story-prompts.mjs). 형식은 story-r8.mjs 와 같다.
import { PIP } from './story-r8.mjs'

const MEADOW = 'on a simple green paper meadow under a soft paper sky'
const GILLS = 'exactly three feathery gill stalks on EACH side of the head'
const ROUND_FOOT = "the foot is EXACTLY like the reference Pip's feet: a smooth, soft, rounded stubby pink paper foot shaped like a little bean, with NO toes, NO toe lines and NO claws, the same pink as the leg"

export const R10_FIX_MASTERS = {
  // pipfoot 은 feet-go p2 가 둥근 발로 다시 통과하면 그 그림으로 다시 얼린다(judge.mjs 가 복사)
  pipfoot: { from: 'unit-fit-feet-go/p2', frozen: false },
}

export const R10_FIX = [
  ['unit-fit-feet-go', 20, 2, 'I see my leg and my foot.', `${PIP}, ${GILLS}, full body standing ${MEADOW}, seen from a low camera slightly to the side, with ONE pink paper LEG stepped forward so the leg and its FOOT are large and clearly the focus in the lower center; ${ROUND_FOOT}. The other foot stays behind and looks the same rounded way. No shoes, no socks, no other characters or objects.`, [], 'unit-fit-feet-go/p1'],
  ['unit-fit-dress-up', 13, 1, 'This is my brown hair.', `the SAME monkey MOMO as the momo master, seen in a THREE-QUARTER side view from slightly above (NOT the straight-on face portrait of the earlier head page), the head placed LOW in the frame and turned a little to the side, one light-brown paper hand gently patting the curly tuft of BROWN paper hair on top of the head; the brown hair tuft is the biggest and clearest thing, filling about half of the picture height in the upper center, face still visible (eyes and smile), against a plain soft cream paper backdrop. No hat, no comb, no other characters or objects.`, ['momo']],
  ['unit-fit-hands-help', 19, 2, 'I see my arm and my hand.', `${PIP}, a close-up seen from over Pip's shoulder (NOT the side-view arm-out pose of the earlier arm page): Pip holds ONE pink paper ARM up in front of itself and looks at its own open HAND, the hand with short rounded paper fingers spread wide, LARGE in the CENTER of the picture, attached to the arm and the same pink as the body; Pip's head is at the side edge, only partly in the frame (one cheek, one eye and the ${GILLS.replace('EACH side of the head', 'the visible side of the head')}, the green striped beanie partly visible), the other arm not visible. Plain soft cream paper backdrop. No other characters or objects.`, [], 'unit-fit-hands-help/p1'],
]
