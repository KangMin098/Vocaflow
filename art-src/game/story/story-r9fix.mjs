// art-src/game/story/story-r9fix.mjs
// 9회차 ① 의심 10쪽 + 남은 3쪽 정리(그림 채점 r8 상위 고침 3). 새 이야기 그림은 그리지 않는다.
// 이 목록의 쪽은 7·8회차 장면을 덮어쓴다(story-prompts.mjs 가 같은 쪽 id 를 이 장면으로 바꾼다). 형식은 story-r8.mjs 와 같다.
// 원화: cup·book·egg 는 지금 sky-things p5·p6·p8(8회차 재그림) 바이트로 다시 얼렸다 · cat 은 animals p1 그대로 ·
//   momofoot = body-friends p6(모모의 발, 얼림) · pipfoot = feet-go p2(이번에 다시 그려 통과하면 원화가 된다).
import { PIP } from './story-r8.mjs'

const ROOM = 'a simple cozy papercraft room backdrop: plain cream paper wall and a light wooden paper floor'
const TABLE = 'standing on a plain light wooden paper tabletop in front of a plain cream paper wall'
const MEADOW = 'on a simple green paper meadow under a soft paper sky'
const COLD = 'a few short pale-blue paper shiver lines around the body and a faint icy pale-blue tint on the cheeks'
const ONE_ARM = "Pip's OTHER arm is tucked down behind its body so only ONE arm and ONE hand are visible"
const GILLS = 'exactly three feathery gill stalks on EACH side of the head'

export const R9_FIX_MASTERS = {
  cup: { from: 'unit-fit-sky-things/p5', frozen: true },
  book: { from: 'unit-fit-sky-things/p6', frozen: true },
  egg: { from: 'unit-fit-sky-things/p8', frozen: true },
  momofoot: { from: 'unit-fit-body-friends/p6', frozen: true },
  pipfoot: { from: 'unit-fit-feet-go/p2', frozen: false },
}

export const R9_FIX = [
  ['unit-fit-numbers', 3, 3, 'I see three cups.', `exactly THREE copies of the red paper cup master (same flared red cup with the big loop handle) side by side in a row, large and centered, ${TABLE}. Count: three cups only. Empty cups, no saucers, no hands, no other objects.`, ['cup']],
  ['unit-fit-my-room', 5, 5, 'I see my box and a cat!', `the SAME open cardboard box as the box master on the left and the SAME orange striped paper cat as the cat master (same sitting body and same chest fur) sitting on the floor beside it on the right (beside the box, not inside it), ${ROOM}. Only the box and the cat, no other objects.`, ['box', 'cat']],
  ['unit-fit-my-room', 5, 6, 'It is my orange cat!', `the SAME orange striped paper cat as the cat master (same sitting body, same face, same chest fur), sitting, large and centered close-up, ${ROOM}. Only the cat, no box, no other objects.`, ['cat']],
  ['unit-fit-body-friends', 7, 5, 'This is my hand.', `the SAME monkey MOMO as the momo master seen from the chest up, holding ONE open HAND raised beside its face; the hand is the SAME light-brown paper color and texture as Momo's arm and clearly attached to that arm, about the size of Momo's face (not bigger), the hand in the center and the clear focus, against a plain soft cream paper backdrop. No glove, no other characters or objects.`, ['momo']],
  ['unit-fit-body-friends', 7, 7, 'I see my hand and my foot!', `the SAME monkey MOMO as the momo master, full body, sitting on a light wooden paper floor, one HAND held up open and one FOOT stretched forward; the foot is the SAME foot as the momofoot master (same shape, same number of toes, same colors), both the hand and the foot large and clearly visible, against a plain soft cream paper wall. No other characters or objects.`, ['momo', 'momofoot']],
  ['unit-fit-move-together', 10, 3, 'Down, down, down!', `${PIP}, ${GILLS}, full body, dropping DOWN toward the ground: Pip is LOW in the picture just above low rolling green paper hills, body tilted downward, both arms raised straight UP above the head, legs bent ready to land, gills and beanie tips blown UPWARD by the fall, three short vertical paper motion lines ABOVE Pip showing the downward path, a small soft shadow on the grass right below, under a bright blue layered paper sky. Only Pip, no other characters or objects.`, []],
  ['unit-fit-dress-up', 13, 1, 'This is my brown hair.', `the SAME monkey MOMO as the momo master from the shoulders up, the WHOLE head and face visible (both eyes, smile and both ears), seen slightly from above so the curly tuft of BROWN paper hair on top of the head is large and clearly the focus, against a plain soft cream paper backdrop. No hat, no other characters or objects.`, ['momo']],
  ['unit-fit-dress-up', 13, 4, 'I see two yellow shoes.', `exactly TWO yellow shoes forming ONE matching pair: a LEFT shoe and a RIGHT shoe, mirror images of each other, both the SAME rounded yellow sneaker as the shoe master, placed side by side with the toes pointing toward the viewer and slightly outward (the left shoe's toe to the left, the right shoe's toe to the right), large and centered, ${TABLE}. Count: two shoes only. No feet, no other objects.`, ['shoe']],
  ['unit-fit-warm-cold', 15, 4, 'I see the moon, and I am cold.', `${PIP}, ${GILLS}, full body, standing on dark-green paper hills at night looking up at the SAME crescent paper moon as the moon master in a deep blue layered paper night sky, hugging itself tightly because it is cold, with a COLD UNHAPPY face like the chained page (eyebrows down, small wavy frowning mouth, NOT smiling), ${COLD}. Only Pip and the moon, no stars, no other objects.`, ['moon'], 'unit-fit-warm-cold/p2'],
  ['unit-fit-feet-go', 20, 2, 'I see my leg and my foot.', `${PIP}, ${GILLS}, full body standing ${MEADOW} with ONE pink paper LEG stepped forward so the leg and its FOOT are large and clearly the focus in the lower center; the foot is a pink axolotl foot with FOUR small rounded separate toes (not a boot, not a blob), the same pink as the leg. No shoes, no other characters or objects.`, [], 'unit-fit-feet-go/p1'],
  ['unit-fit-feet-go', 20, 3, 'My shoe is blue.', `ONE single shoe, the SAME rounded paper sneaker shape as the shoe master but colored BLUE all over (blue body, blue laces, cream sole), large and centered, ${TABLE}. Only one shoe, no foot inside, no other objects.`, ['shoe']],
  ['unit-fit-hands-help', 19, 2, 'I see my arm and my hand.', `${PIP}, ${GILLS}, upper body FULLY inside the frame with a generous margin (the whole head, all gills and the beanie visible, nothing cut off at any edge), holding ONE pink paper ARM out to the side with its open HAND (same rounded hand shape and pink color as the reference Pip, attached to the arm) large and clearly the focus; ${ONE_ARM}. Plain soft cream paper backdrop. No other characters or objects.`, [], 'unit-fit-hands-help/p1'],
  ['unit-fit-hands-help', 19, 5, 'I see my arm and a cake.', `${PIP}, ${GILLS}, upper body, ONE ARM reaching out toward the SAME cake as the cake master which stands on a small light wooden paper table, arm and cake both large and clear; ${ONE_ARM}. ${ROOM}. Not eating, no candles. Only Pip and the cake, no other objects.`, ['cake']],
]
