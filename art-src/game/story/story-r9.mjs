// art-src/game/story/story-r9.mjs
// 이야기 쪽 그림 9회차 — 생성 경로를 Codex CLI 내장 이미지 생성으로 바꾼 시범·확장. 장면 형식·공통 스타일 문단·프롬프트는 8회차(story-r8.mjs storyPrompt8) 그대로 쓴다.
// 원문: Vocaflow-play-method-admin scripts/play/own-stories/unit-fit-passed-20261223.json (읽기만). 쪽 문장이 말하는 것만 한 장면에 담는다.
// R9_MASTERS: 다른 책 쪽을 얼린 원화(문, 가족 넷). 시범: 8회차에서 남은 3쪽(hands-help p2·p5, feet-go p3 — story-r8.mjs) + 유닛 6 처음 3쪽.
import { PIP } from './story-r8.mjs'
import { PAGES as SCENES_A } from './scenes-r9-a.mjs'
import { PAGES as SCENES_B } from './scenes-r9-b.mjs'
import { PAGES as SCENES_C } from './scenes-r9-c.mjs'

const SKY = 'a simple papercraft backdrop of soft layered paper sky above low rolling green paper hills'
const MEADOW = 'standing on a simple green paper meadow under a soft paper sky'

/** 9회차에 얼리는 원화(7·8회차 통과 쪽에서) */
export const R9_MASTERS = {
  door: { from: 'unit-fit-my-room/p1', frozen: true },
  family4: { from: 'unit-fit-my-family/p5', frozen: true },
  dad: { from: 'unit-fit-my-family/p2', frozen: true },
  brother: { from: 'unit-fit-my-family/p3', frozen: true },
  sister: { from: 'unit-fit-my-family/p4', frozen: true },
  family5: { from: 'unit-fit-my-family/p6', frozen: true },
  tree: { from: 'unit-fit-big-small/p2', frozen: true },
  mouse: { from: 'unit-fit-big-small/p3', frozen: true },
  car: { from: 'unit-fit-big-small/p4', frozen: true },
  dog: { from: 'unit-fit-animals/p2', frozen: true },
  bird: { from: 'unit-fit-animals/p3', frozen: true },
  cow: { from: 'unit-fit-animals/p4', frozen: true },
  fish: { from: 'unit-fit-animals/p6', frozen: true },
  milk: { from: 'unit-fit-breakfast/p3', frozen: true },
  water: { from: 'unit-fit-breakfast/p5', frozen: true },
}

/** [story id, unitNo, page, text, scene, masters[], chain?] — story-r8.mjs 와 같은 형식 */
const R9_PICNIC = [
  // ── 유닛 6 Pip's First Picnic(첫 소풍)
  ['unit-fit-first-picnic', 6, 1, 'I see the sun.', `the SAME yellow paper sun as the sun master (same petal-ray shape), large in the center of ${SKY}. No clouds, no moon, no stars, no other objects.`, ['sun']],
  ['unit-fit-first-picnic', 6, 2, 'Here is Pip with a yellow bag.', `${PIP}, full body, standing and wearing ONE backpack bag that has the SAME shape as the bag master but is colored YELLOW all over, large and centered, ${MEADOW}. Only Pip and one yellow bag, no other characters or objects.`, ['bag']],
  ['unit-fit-first-picnic', 6, 3, 'I see three cups.', `exactly THREE copies of the red paper cup master side by side in a row, large and centered, standing on the grass of a simple green paper meadow under a soft paper sky. Count: three cups only. Empty cups, no saucers, no picnic cloth, no hands, no other objects.`, ['cup']],
  ['unit-fit-first-picnic', 6, 4, 'Pip can see the rain.', `${PIP}, full body, standing on low green paper hills and looking at the SAME blue paper raindrops as the rain master falling a little way in front of Pip under a soft blue-grey layered paper rainy sky. Only Pip and the rain, no umbrella, no tree, no other objects.`, ['rain']],
  ['unit-fit-first-picnic', 6, 5, 'Pip is at the door.', `${PIP}, full body, standing right in front of the SAME rounded-top wooden paper door as the door master (closed, round knob), door and Pip large and centered, plain cream paper wall and light wooden paper floor. Only Pip and the door, no other characters or objects.`, ['door']],
  ['unit-fit-first-picnic', 6, 6, 'One, two, three, four, and one yellow bag!', `exactly FOUR family axolotls standing side by side, the SAME four as the family4 master (mom in a light-purple dress with a white flower, dad with a brown moustache and teal shirt, brother in a BLUE t-shirt, sister in a YELLOW dress), and ONE backpack bag with the SAME shape as the bag master but colored YELLOW, sitting on the grass in front of them, ${MEADOW}. Count: four family members and one bag only. No Pip, no baby, no other characters or objects.`, ['family4', 'bag']],
]

// 남은 열다섯 편(유닛 12·14·17·18·21~31) — 하위 에이전트 셋이 나눠 쓴 장면(scenes-r9-a/b/c.mjs, 원문 문장 대조 완료)
export const R9_PAGES = [...R9_PICNIC, ...SCENES_A, ...SCENES_B, ...SCENES_C]
