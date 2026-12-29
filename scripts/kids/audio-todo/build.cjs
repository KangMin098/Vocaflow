// scripts/kids/audio-todo/build.cjs
// 섬 3~6 녹음 할 일 한 파일 — 콘텐츠 세션이 바로 쓰는 목록(53차).
// 입력: 섬 3~6 build-release 의 missing-assets.json(빠진 소리) + story-island 출시 꾸러미(섬 1~6 전부 · 쓰이는 유닛 찾기).
// 같은 글(언어 + 글자)은 한 줄로 묶고, 그 녹음을 둘 경로를 모두 적는다. 급한 차례 = 처음 쓰이는 유닛이 이른 것부터.
//   node scripts/kids/audio-todo/build.cjs   → docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const ROOT = path.resolve(__dirname, '../../..')
const ISLANDS = ['phonics', 'word', 'sentence', 'story']
const OUT = path.join(ROOT, 'docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json')
const BUNDLE = path.join(ROOT, 'scripts/kids/story-island/story-island-release.bundle.json')
const KIND = { guide: 'guide', word: 'word', book: 'sentence', quiz: 'check' }
const KIND_RANK = { guide: 0, word: 1, sentence: 2, check: 3 }

const manifest = JSON.parse(fs.readFileSync(BUNDLE, 'utf8'))
// 유닛 차례: 섬 → 레벨 → 유닛
const unitOrder = new Map()
for (const island of manifest.islands) for (const level of island.levels) for (const u of level.unitIds) unitOrder.set(u, { at: unitOrder.size, island: island.id, level: level.id })
const unitOfCourse = new Map(manifest.courses.map(c => [c.id, c]))

// 경로 → 쓰이는 곳(유닛 · 그 유닛 안 몇째 날, 확인은 날 = 6)
const uses = new Map()
const walk = (v, add) => { if (typeof v === 'string') { if (v.startsWith('/kids/media/')) add(v) } else if (Array.isArray(v)) v.forEach(x => walk(x, add)); else if (v && typeof v === 'object') Object.values(v).forEach(x => walk(x, add)) }
const note = (p, unit, day) => { if (!uses.has(p)) uses.set(p, []); uses.get(p).push({ unit, day }) }
for (const c of manifest.courses) walk(c, p => note(p, c.unitId, c.dayInUnit))
for (const q of manifest.quizzes) walk(q, p => note(p, q.unitId, 6))

const groups = new Map()
const sources = {}
for (const name of ISLANDS) {
  const file = path.join(ROOT, `scripts/kids/${name}-island/missing-assets.json`)
  const raw = fs.readFileSync(file)
  const m = JSON.parse(raw)
  sources[`${name}-island`] = { manifest_sha256: m.manifest_sha256, missing_audio: m.audio.length, file_sha256: crypto.createHash('sha256').update(raw).digest('hex') }
  for (const a of m.audio) {
    const kind = KIND[a.role]
    if (!kind) throw new Error(`모르는 role ${a.role} ${a.path}`)
    const key = `${a.lang}\u0000${a.text.trim()}`
    if (!groups.has(key)) groups.set(key, { kind, lang: a.lang, text: a.text.trim(), kinds: new Set(), paths: new Set(), units: new Map() })
    const g = groups.get(key)
    g.kinds.add(kind)
    g.paths.add(a.path)
    const found = uses.get(a.path) ?? []
    if (!found.length) throw new Error(`꾸러미에서 안 쓰이는 소리 ${a.path}`)
    for (const u of found) {
      const o = unitOrder.get(u.unit)
      if (!o) throw new Error(`섬 차례에 없는 유닛 ${u.unit}`)
      const prev = g.units.get(u.unit)
      if (!prev || u.day < prev) g.units.set(u.unit, u.day)
    }
  }
}

const rows = [...groups.values()].map(g => {
  const kind = [...g.kinds].sort((a, b) => KIND_RANK[a] - KIND_RANK[b])[0]
  const units = [...g.units.entries()].sort((a, b) => unitOrder.get(a[0]).at - unitOrder.get(b[0]).at || a[1] - b[1])
  const [firstUnit, firstDay] = units[0]
  return { kind, lang: g.lang, text: g.text, units: units.map(([u]) => u), first: { island: unitOrder.get(firstUnit).island, unit: firstUnit, day: firstDay }, paths: [...g.paths].sort(), _at: unitOrder.get(firstUnit).at, _day: firstDay }
})
rows.sort((a, b) => a._at - b._at || a._day - b._day || KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.text.localeCompare(b.text))
const items = rows.map((r, i) => { const { _at, _day, ...rest } = r; return { order: i + 1, ...rest } })

const count = k => items.filter(x => x.kind === k).length
const out = {
  schema: 'vocaflow/play-audio-todo@1',
  note: '섬 3~6 녹음 할 일. 같은 글(lang + text)은 한 줄 — 한 번 녹음해 paths 모두에 같은 파일로 둔다. order 가 작을수록 급하다(처음 쓰이는 유닛이 이르다 · 같은 유닛이면 이른 날 · 안내 → 낱말 → 문장 → 확인). kind: guide=안내(ko) · word=낱말 · sentence=책·장면 문장 · check=확인 문제. 아이 화면 글자는 영어만, ko 는 안내 음성뿐. 발음 점수 없음.',
  sources,
  totals: { lines: items.length, paths: items.reduce((n, x) => n + x.paths.length, 0), guide: count('guide'), word: count('word'), sentence: count('sentence'), check: count('check') },
  items,
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
console.log(path.relative(ROOT, OUT), JSON.stringify(out.totals), crypto.createHash('sha256').update(fs.readFileSync(OUT)).digest('hex'))
