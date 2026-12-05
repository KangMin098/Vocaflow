// scripts/csat/bundle-drain/M2309/voice-frames.cjs — 파트 간 3회 이상 겹친 틀(여는 둘째 문장 「근데」 · 오답 속말 「그대로네」)을 새로 쓴다
const fs = require('fs')
const path = require('path')
const R = [
  ['M2309#19', '근데 그건 아이 행동이지 아빠 마음이 아니에요.', '그건 아이가 한 일이고, 묻는 건 아빠 속이에요.'],
  ['M2309#24', '근데 그 사람들, 오래 머물지 않아요.', '이름표들은 잠깐 스치고 금세 사라져요.'],
  ['M2309#25', '근데 비슷해 보여도 숫자는 달라요.', '눈대중은 여기서 배신해요. 숫자가 다 다르거든요.'],
  ['M2309#30', '근데 다 맞을 리 없죠.', '다섯 중 하나는 방향이 틀어져 있어요.'],
  ['M2309#22', '「분배 정의, 지문 낱말 그대로네. 이거다.」', '「분배 정의? 본문에서 본 말이야. 이거다.」'],
  ['M2309#41', '「environmentalists, ecocritics. 이름이 그대로 있네.」', '「environmentalists, ecocritics. 본문에서 본 사람들이잖아.」'],
]
function fix(it, id) {
  let n = 0
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach((v, i) => { for (const [rid, a, b] of R) if (rid === id && v === a) { x[i] = b; n++ } ; walk(x[i]) })
    else if (x && typeof x === 'object') Object.values(x).forEach(walk)
  }
  walk(it)
  return n
}
const files = [path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2309.json'), ...[1, 2, 3, 4].map((i) => path.join(__dirname, `voice-part${i}.json`))]
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  let n = 0
  for (const [id, it] of Object.entries(j.items)) n += fix(it, id)
  const ind = f.endsWith('M2309.json') ? 2 : 1
  fs.writeFileSync(f, JSON.stringify(j, null, ind) + '\n')
  console.log(path.basename(f), n)
}
