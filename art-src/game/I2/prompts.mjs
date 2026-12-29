// art-src/game/I2/prompts.mjs
// 섬 2(글자 섬) 넓히기 첫 묶음 — 13회차(사용자 지시 「바다 지도의 섬 2 상징물과 섬 안 지도 배경」). 계획 정본 docs/vocaflow-2.0/PLAY_PAPERCUT_ISLAND2_PLAN.md.
//   island2-landmark : 바다 지도 섬 2(C/map-island-2.png)의 상징물(블록 탑 + 크레용 숲)을 따로 오린 소품 — 섬 안 지도 꼭대기·홈 장식에 쓴다
//                       (섬 1 은 소라가 바다 지도 섬과 안 지도 꼭대기에 같은 모양으로 나온다)
//   island2-level-map: 섬 안 지도 바탕 1536×1024 — island1-level-map(D) 와 같은 틀(다섯 구역 · 자리 30 · 구역 끝 문), 꼭대기에 같은 블록 탑
// 생성 ChatGPT 웹(그림 생성), 판정 Codex CLI(만들지 않은 세션, ai_review) — I2/judge.mjs. 작업 중 시도 그림은 I2/_wip/ (커밋하지 않음).
// 글자 섬 특수 위험(계획 §4): 읽히는 글자·낱말 금지 — 블록 면은 무늬·빈 면, 글자 조각은 쓰지 않는다(판정 no-text 가 가장 많이 떨어뜨릴 곳).
import { STYLE } from '../tools/prompts.mjs'

const head = (size, n = 'three') => `Please create an image (${size}). Use the attached ${n} images as the exact style, material, lighting and camera reference. ${STYLE} `
const NO_LETTERS = 'The blocks have plain faces or simple paper shapes (a star, a circle, a heart) — NEVER letters, numbers or any readable symbols on anything.'

export const ITEMS = [
  {
    id: 'island2-landmark',
    size: 'square 1024x1024',
    refs: ['C/map-island-2.png', 'ref/ref-pip.png', 'ref/ref-props.png'],
    prompt: `${head('square 1024x1024')}The FIRST attached image is the island this landmark comes from: draw ONLY its landmark, the SAME tall tower of five chunky stacked paper toy blocks (from the bottom: big blue, yellow, red, teal-green, small purple, each slightly turned) together with the SAME ring of giant paper crayons standing around its base (pink, orange, yellow, green, blue, purple, red — sharpened tips up), on a small round grassy paper mound with a few paper flowers. Same shapes, colors and proportions as on that island, now seen a little closer. Single object, 35-degree top-down three-quarter game camera, transparent background (PNG with alpha), soft contact shadow only, centered, 8% margin. No island cliffs, no sea, no dock, no path, no characters. ${NO_LETTERS} No text.`,
  },
  {
    id: 'island2-level-map',
    size: 'landscape 1536x1024',
    refs: ['C/map-island-2.png', 'D/island1-level-map.png', 'ref/ref-props.png'],
    prompt: `${head('landscape 1536x1024')}The FIRST attached image is the Letter Island seen from the sea; the SECOND attached image is the level map of a different island — use it ONLY as the layout pattern (camera, path, clearings, gates, sea border), not its contents. A close game-level-map view of the Letter Island, 35-degree camera, filling the frame, framed by calm layered teal paper sea at the edges. One continuous cream paper path starts at a small wooden dock in the lower left and winds upward through FIVE visually distinct zones to the SAME tall stacked toy-block tower with its ring of giant crayons (as on the first attached image) at the top right: (1) sandy beach with little paper sand buckets, (2) a crayon forest of giant standing paper crayons, (3) a meadow of scattered chunky paper toy blocks, (4) a little paper-scrap stream with a paper bridge, (5) a hilltop terrace of folded paper hills under the block tower. Along the path leave 30 evenly spaced empty round flat clearings (six per zone) where stepping stones will be placed later; keep the clearings plain and unobstructed and ON the one main path (no side branches, no dead ends). A small plain paper gate arch stands at the end of each zone, beside the path (not on a clearing). Dawn light. ${NO_LETTERS} No characters, no flags, no text.`,
  },
]
