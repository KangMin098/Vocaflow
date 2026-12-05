// scripts/csat/bundle-drain/M2506/build.cjs — 작성본(gen-*.cjs)을 결속(판본 · 지문 해시 · 유형)과 묶어 items.out.json 과 회차 파일로 적는다.
// 실행: node build.cjs [--out-only] [--skip id,id]  · 검사기를 통과하지 못한 문항은 excluded.json 에 적고 --skip 으로 뺀다.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const skipArg = process.argv.indexOf('--skip')
const skip = new Set(skipArg > 0 ? process.argv[skipArg + 1].split(',') : [])

const parts = ['gen-a.cjs', 'gen-b.cjs', 'gen-c.cjs', 'gen-d.cjs'].filter((f) => fs.existsSync(path.join(DIR, f)))
const written = Object.assign({}, ...parts.map((f) => require(path.join(DIR, f))))

const voice = fs.existsSync(path.join(DIR, 'gen-voice.cjs')) ? require(path.join(DIR, 'gen-voice.cjs')) : {}
const FRAMES = ['여기서 많이들 틀려요.', '이 생각이 바로 착각이에요.', '그건 오해예요.', '여기서 속는 사람이 많아요.', '이건 틀린 출발이에요.', '그렇게 헷갈리기 쉬워요.', '그 짐작이 틀려요.', '그건 착각이죠.', '여기서 많이 헷갈려요.', '이렇게 오해하기 쉬워요.', '그러면 속아요.', '그 판단이 틀린 거예요.', '그러면 속는 거예요.', '그건 흔한 오해죠.', '이 짐작은 착각이에요.', '그렇게 가면 틀리죠.', '여기가 헷갈리는 곳이에요.', '그건 틀린 읽기예요.', '그런 오해가 흔해요.', '그 느낌에 속는 경우가 많아요.', '그렇게 풀면 틀려요.', '그건 엉뚱한 착각이에요.', '이게 제일 흔한 착각이에요.', '그 순서가 틀려요.', '여기서 헷갈리면 안 돼요.', '그건 성급한 오해예요.', '그렇게 고르면 틀려요.', '그 계산은 착각이죠.']
const items = {}
for (const id of Object.keys(written).sort((a, b) => +a.split('#')[1] - +b.split('#')[1])) {
  if (skip.has(id)) continue
  const b = bind[id]
  if (!b) throw new Error(`원천에 없음: ${id}`)
  const { note, case_line, noStamp } = written[id]
  const lecture = JSON.parse(JSON.stringify(written[id].lecture))
  const v = voice[id]
  if (v) {
    const h = [...v.head]
    const k = +id.split('#')[1] - 18
    h[0] = '여러분, ' + h[0].replace(/(」) ?[^」]*$/, '$1 ' + FRAMES[k])
    lecture.open.cues[0].s = h
    const tc = lecture.transform.cues
    const ai = tc.findIndex((c) => c.t === 'answer')
    tc[ai - 1].s.push(...v.t)
    if (v.lure) lecture.lures[v.lure[0]].long.cues[1].s.push(v.lure[1])
  }
  items[id] = { type_id: b.type_id, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, ...(noStamp ? { noStamp: true } : {}), note, case_line, lecture }
}
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify({ exam: 'M2506', spec: 'item-v1', items }, null, 2) + '\n')

if (!process.argv.includes('--out-only')) {
  const FILE = path.resolve(DIR, '../../../../apps/web/src/lib/csat/items/M2506.json')
  const cur = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { exam: 'M2506', spec: 'item-v1', items: {} }
  const merged = { ...cur.items, ...items }
  const order = Object.keys(merged).sort((a, b) => +a.split('#')[1] - +b.split('#')[1])
  fs.writeFileSync(FILE, JSON.stringify({ exam: 'M2506', spec: 'item-v1', items: Object.fromEntries(order.map((k) => [k, merged[k]])) }, null, 2) + '\n')
}
console.log(`작성 ${Object.keys(items).length}`)
