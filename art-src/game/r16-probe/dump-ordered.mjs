// art-src/game/r16-probe/dump-ordered.mjs
// 화면이 보기를 섞은 뒤(R16 · apps/web/src/lib/play-content/choice-order.ts)의 정답 자리를 낸다. 앱 코드는 읽기만 한다.
//   SRC=<저장소>/apps/web/src ISLAND=1|2 ATTEMPTS=200 [NOSHUFFLE=1] OUT=/tmp/o1.json node --experimental-strip-types --no-warnings --import ./hook.mjs dump-ordered.mjs
// 출력: { island, attempts: [[ [activityId, kind, 보기 수, [정답 자리…]], … ], …] } — 시도 번호 0..ATTEMPTS-1, 코스 차례(유닛·날) 그대로.
import fs from 'node:fs'
const S = process.env.SRC
const island = process.env.ISLAND === '2' ? 2 : 1
const attempts = Math.max(1, Number(process.env.ATTEMPTS ?? 200))
const build = island === 1
  ? (await import('file://' + S + '/lib/play-content/island-one.ts')).buildIslandOne
  : (await import('file://' + S + '/lib/play-content/letter-island.ts')).buildLetterIsland
const { orderActivityChoices, ORDERED_KINDS } = await import('file://' + S + '/lib/play-content/choice-order.ts')
const m = build()
const unitOrder = new Map(m.units.map((u, i) => [u.id, i]))
const courses = [...m.courses].sort((a, b) => unitOrder.get(a.unitId) - unitOrder.get(b.unitId) || a.dayInUnit - b.dayInUnit)
function slots(a) {
  switch (a.kind) {
    case 'listen': case 'listen-find': case 'listen-move': { const c = a.choices.map(w => w.word); return [c.length, [c.indexOf(a.target.word)]] }
    case 'listen-order': { const c = a.choices.map(w => w.word); return [c.length, a.sequence.map(w => c.indexOf(w.word))] }
    case 'listen-color': { const c = a.palette.map(p => p.id); return [c.length, [c.indexOf(a.answer)]] }
    case 'sound-compare': { const c = a.sides ?? ['same', 'different']; return [2, [c.indexOf(a.pair[0].word === a.pair[1].word ? 'same' : 'different')]] }
  }
}
const out = []
for (let attempt = 0; attempt < attempts; attempt++) {
  const row = []
  for (const c of courses) for (const a of c.activities) {
    if (!ORDERED_KINDS.includes(a.kind)) continue
    const shown = process.env.NOSHUFFLE === '1' ? a : orderActivityChoices(a, attempt)
    const [n, g] = slots(shown)
    row.push([a.id, a.kind, n, g])
  }
  out.push(row)
}
fs.writeFileSync(process.env.OUT, JSON.stringify({ island, attempts: out }))
console.log('island', island, 'units', m.units.length, 'courses', m.courses.length, 'attempts', attempts, 'items', out[0].length)
