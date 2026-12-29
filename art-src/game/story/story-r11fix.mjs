// art-src/game/story/story-r11fix.mjs
// 11회차 — 어드민 글그림 대조(열리는 책 11차, PLAY_CONTRACT_HANDOFF.md 「요청」 표 2026-12-24 네 줄)의 탈락 쪽을 다시 그린다.
//   breakfast p6·p7: my / our 단서 · move-together p3: Down 이 Up(p1)과 다른 구도 · warm-cold p4: p2 와 같은 파란 모자 · feelings p3: 비구름.
//   warm-cold p2 는 문장이 「my blue hat」이고 이미 파란 모자라 그대로 두고, p4 를 p2 의 모자에 맞춘다(모자 색 하나 = 파랑).
// 이 목록은 같은 쪽의 앞 회차 장면(story-r8 · story-r9fix)을 덮어쓴다(story-prompts.mjs). 형식은 story-r8.mjs 와 같다.
// 그리는 동안의 시도 그림은 story/_wip/<sid>/ 에 둔다(prompts-json --wip) — 통과 후 promote-wip.mjs 로 옮긴다.
import { PIP } from './story-r8.mjs'

const GILLS = 'exactly three feathery gill stalks on EACH side of the head'
const ROUND_FOOT = "feet are smooth rounded stubby pink paper feet with NO toes, exactly like the reference Pip"
const MITTEN = "hands are the same rounded pink paper hands as the reference Pip (not five separate fingers)"
const TABLE_BACK = 'a plain light wooden paper tabletop in front of a plain cream paper wall'

export const R11_FIX_MASTERS = {
  // 케이크 원화는 breakfast p7(옛 그림)에서 얻었다 — p7 을 다시 그려도 원화는 그대로 둔다(feelings p5·p6 이 같은 케이크를 쓴다)
  cake: { from: 'unit-fit-breakfast/p7', frozen: true },
}

export const R11_FIX = [
  ['unit-fit-breakfast', 9, 6, 'Is it my cake?', `${PIP}, ${GILLS}, seen from the waist up, standing just behind ${TABLE_BACK}; RIGHT IN FRONT of Pip on the table, close and large in the lower center, sits the SAME cake as the cake master (one single cake). Pip points to its OWN chest with one hand and looks down at the cake with a curious, wondering face (head tilted a little, eyebrows raised, small open mouth), clearly asking whether this cake is its own. ${MITTEN}. Only Pip and one cake, no plates, no candles, no other characters or objects.`, ['cake']],
  ['unit-fit-breakfast', 9, 7, 'It is our cake!', `${PIP}, ${GILLS}, and the SAME mom as the mom master (light-purple dress, white flower), sitting SIDE BY SIDE close together behind ${TABLE_BACK}, both smiling happily; the SAME cake as the cake master (one single cake) sits in the MIDDLE of the table between them, and BOTH of them hold their hands out toward the same cake together, sharing it. Pip and Mom are about the same distance from the cake. ${MITTEN}. Only Pip, Mom and one cake, no plates, no candles, no other characters or objects.`, ['cake', 'mom']],
  ['unit-fit-move-together', 10, 3, 'Down, down, down!', `${PIP}, ${GILLS}, full body, SLIDING DOWN a long steep green paper hill slope: the slope runs diagonally from the UPPER LEFT corner down to the LOWER RIGHT corner of the picture, Pip sits on the slope about two thirds of the way down, body leaning back, legs stretched forward pointing down the slope, both arms up happily, a big smile; three short paper motion lines along the slope BEHIND Pip (up the slope) show the downward path. Bright blue layered paper sky in the upper right. ${ROUND_FOOT}. Pip is NOT in the air (completely different from a jumping-up page). Only Pip, no sled, no other characters or objects.`, []],
  ['unit-fit-warm-cold', 15, 4, 'I see the moon, and I am cold.', `${PIP.replace('green beanie', 'BLUE beanie')} — Pip wears exactly the SAME BLUE beanie as in the chained page (blue knit with two white stripes and the tiny yellow seashell on top), NOT green. ${GILLS}, full body, standing on dark-green paper hills at night looking up at the SAME crescent paper moon as the moon master in a deep blue layered paper night sky, hugging itself tightly because it is cold, with a cold unhappy face (eyebrows down, small wavy frowning mouth, not smiling), a pale icy-blue paper tint in the air and two tiny paper shiver lines beside the body. ${ROUND_FOOT}. Only Pip and the moon, no stars, no other objects.`, ['moon'], 'unit-fit-warm-cold/p2'],
  // 채점 r10·사용자 11회차 수정 지시: p2 의 손이 다섯 손가락으로 갈라져 ref-pip 의 뭉툭한 손과 달랐다 — 구도(어깨 너머 손 클로즈업)는 그대로 두고 손 모양만 맞춘다
  ['unit-fit-hands-help', 19, 2, 'I see my arm and my hand.', `${PIP}, a close-up seen from over Pip's shoulder (NOT the side-view arm-out pose of the earlier arm page): Pip holds ONE pink paper ARM up in front of itself and looks at its own open HAND, LARGE in the CENTER of the picture, attached to the arm and the same pink as the body. The HAND is EXACTLY the reference Pip's hand: a small soft rounded stubby paw, like a rounded mitten, with only THREE very short rounded nub bumps on its top edge (no long fingers, NOT five separate fingers, no thumb sticking out, no finger gaps deeper than the nubs). Pip's head is at the side edge, only partly in the frame (one cheek, one eye and ${GILLS.replace('EACH side of the head', 'the visible side of the head')}, the green striped beanie partly visible), the other arm not visible. Plain soft cream paper backdrop. No other characters or objects.`, [], 'unit-fit-hands-help/p1'],
  ['unit-fit-feelings', 16, 3, 'I see rain, and I am sad.', `${PIP}, ${GILLS}, full body, looking SAD (small down-turned mouth, one small paper tear), standing on low green paper hills and looking up; ONE soft grey paper RAIN CLOUD floats in the sky above Pip, clearly visible in the upper part of the picture and WHOLLY inside the frame (a clear gap of sky between the cloud and the top and side edges, nothing cut off), and the SAME blue paper raindrops as the rain master fall DOWN FROM that cloud around Pip. ${ROUND_FOOT}. Only Pip, one cloud and the rain, no umbrella, no sun, no other objects.`, ['rain']],
]
