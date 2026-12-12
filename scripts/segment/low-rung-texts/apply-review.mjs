// scripts/segment/low-rung-texts/apply-review.mjs — 독립 검수(review.json) 반영. draft.mjs 를 고쳐 쓴다(재실행 안전: 이미 바뀐 문구는 그대로 둔다).
import fs from 'node:fs'
import { drafts } from './draft.mjs'

const fixes = {
  6: [['The cake gets big in the hot box.', 'We wait and wait for the cake.']],
  10: [['It is snow.', 'It is snowing.'], ['snow man', 'snowman']],
  16: [
    ['Then Dad turns the water on me!', 'Then Dad gets me wet with the water!'],
    ['I take the water and turn it on him.', 'I get some water and get him wet too.'],
  ],
  18: [['Then I put the ground back on top.', 'Then I cover it up.']],
  22: [[/\n\nEvery morning, I look at the nest[\s\S]*$/, '']],
  23: [['My cake has a lot of sweet white on top.', 'My cake has a lot of cream on top.']],
  25: [['a big cover from', 'a big sheet from'], ['the cover over', 'the sheet over']],
  26: [['My hands hold on hard.', 'I hold on with both hands.']],
  28: [
    ['Slowly, the leaves get to be a big hill.', 'Slowly, the hill of leaves gets bigger.'],
    ['Dad puts one more big load on top.', 'Dad puts a lot more on top.'],
  ],
  29: [['Not mine, too.', 'Not mine, either.']],
  30: [['by the door of the farm house', 'near the farmhouse']],
}
const changed = new Set()
const next = drafts.map((d, i) => {
  const n = i + 1
  let body = d.body.replace(/\bcan not\b/g, "can't")
  for (const [a, b] of fixes[n] ?? []) body = body.replace(a, b)
  if (body !== d.body) changed.add(n)
  return { ...d, body, review_applied: true }
})
fs.writeFileSync(
  'draft.mjs',
  '// scripts/segment/low-rung-texts/draft.mjs\n// 낮은 칸 읽기 글 30편 원고(파일럿 · 독립 검수 review.json 반영). measure.mjs 가 이 원고를 재서 texts.json 을 만든다.\nexport const drafts = ' +
    JSON.stringify(next, null, 1) +
    '\n',
)
console.log('changed', [...changed].join(','))
