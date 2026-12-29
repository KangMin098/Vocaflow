// scripts/play/own-stories/word-friends-storyboard-r40.mjs
// 40차 06:50 ① 이야기 장면 콘티 — PLAY_WORD_FRIENDS_STORY.md §1 의 섬 여는 · 마침 장면 열둘과 레벨 만남 서른을
// 영상으로 만들 수 있게 컷으로 나눈다: 컷 · 초 · 누가 무엇을 · 배경 · 주인공 자세(Codex hero1-motion 키) · 친구 몸짓 · 영어 대사와 말하는 이.
// 섬 1 여는 장면과 첫 만남(Pip)은 Codex 견본 arrive.mp4(9.6초)의 자세 흐름을 따른다(film.cjs scenes.arrive).
// 읽기만 한다(네트워크 없음 · 재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/own-stories/word-friends-storyboard-r40.mjs
import fs from 'node:fs'
const STORY = 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORY.md'
const OUT = 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_STORYBOARD.json'
const md = fs.readFileSync(STORY, 'utf8').replace(/\r\n/g, '\n')
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const F = Object.fromEntries(roster.friends.map((f) => [f.name, f]))
const POSES = ['idle', 'walk', 'prepare', 'air', 'land', 'wave', 'point', 'listen', 'read', 'talk', 'joy', 'curious', 'sit', 'front', 'greet']
const KEEPERS = { Tam: '바다거북 등대지기', Gus: '글자 깃털 부엉이 등대지기', Wen: '조개빛 해마 등대지기', Lok: '이끼 바위 거인 등대지기', Zin: '두 갈래 꼬리 여우 등대지기', Pem: '책장 지느러미 하늘고래 등대지기' }

// 친구마다 한 가지 몸짓(ROSTER nature · looks 에서) — 만남 장면에서 그 친구가 처음 보이는 몸짓.
const SIGN = {
  Pip: '고개를 갸웃하고 들은 소리를 따라 입을 오물거림 · 새싹 귀가 톡 튐', Tug: '앞발로 땅을 쿵 구르고 뿔의 물감이 튐', Mip: '배 아래로 무지개가 흐르며 수줍게 몸을 굴림',
  Tav: '여러 팔로 동시에 거들며 먹물 방울을 퐁 냄', Dov: '소라 나팔을 불어 소리를 똑같이 흉내 냄', Fen: '가만히 서서 귀만 쫑긋, 뿔의 등불이 깜빡',
  Gub: '글자 블록을 하나씩 또박또박 쌓음', Mub: '꽃가루를 동그랗게 모아 굴림', Rup: '연필 부리를 높이 들고 행진', Nok: '마디마디를 이어 글자 줄을 만듦',
  Zig: '빙글 돌고 구두를 들어 올리며 장난스럽게 꾸벅', Fub: '귀의 금방울을 흔들며 손을 먼저 내밂', Bim: '조용히 있다가 등껍질이 무지개로 반짝',
  Teb: '두 손 심벌즈를 마주쳐 짝 소리', Vun: '배의 북을 둥둥 쳐서 모두를 부름', Bix: '킁킁 냄새 맡고 몸을 기울여 들여다본 뒤 손가락으로 가리킴',
  Rok: '바위 위에 먼저 올라 손을 크게 흔듦', Hev: '우산을 펴서 두 친구를 함께 씌움', Lod: '주전자 김을 폴폴 내며 물건을 가지런히 놓음', Mox: '방울을 후 불어 하나씩 띄움',
  Kol: '돋보기로 들여다보고 공책에 적음', Jot: '연을 들고 달리다 우습게 엉덩방아', Zun: '밧줄을 내밀며 같이 하자고 손짓', Tob: '톱니를 돌려 약속하듯 꾸벅',
  Wem: '열쇠 꾸러미로 문을 열고 두 팔 벌려 맞음', Ren: '망토를 펼치며 책을 들고 온몸으로 말함', Lum: '불빛을 들고 안을 들여다봄', Vox: '곧게 서서 고개 들고 크게 부름',
  Wim: '그림자극 무대에서 여러 역을 바꿔 연기', Gav: '등의 등대 섬이 깜빡이며 작게 속삭이듯 몸을 기울임',
}
const BG = { 1: '잿빛 섬 해변(회색 → 색이 돌아옴)', 2: '빈 표지판 섬 마을', 3: '소리 없는 섬 바닷가', 4: '이름을 잊은 섬 바위 언덕', 5: '외치는 섬 숲과 시냇가', 6: '구름 위 이야기의 성' }
const PLACES = [['계단', /계단/], ['탑 꼭대기', /탑 꼭대기|탑 안/], ['등대 꼭대기', /꼭대기/], ['배 · 물가', /배가 닿|배에서|배에 오른|배 한 척|물가/], ['동굴 안', /동굴/], ['숲 길(별빛)', /숲/], ['언덕', /언덕/], ['시냇가 돌다리', /시냇가|돌다리/], ['큰 열매 나무 아래', /열매 나무/],
  ['텃밭', /텃밭/], ['우체통 앞', /우체통/], ['가게 간판 앞', /가게|간판/], ['꽃밭 · 덤불', /꽃밭|덤불/], ['바닷가 조약돌', /조약돌/], ['둥지 둘레', /둥지/], ['비 오는 날 큰 잎 아래', /큰 잎|비 오는/],
  ['마을 축제 등 달기', /축제/], ['가장 오래된 방 벽화', /벽화|오래된 방/], ['탑 꼭대기', /탑/], ['빈 그림책 · 책장', /그림책|빈 책|책장/], ['하늘 · 구름', /하늘|구름/], ['Tam 의 집 문', /Tam 의 집/], ['바닷가', /바닷가|바다/]]

const RULES = [
  ['sit', /앉는다|앉아|앉은/], ['walk', /오른다|걸어|따라|끈다|내려온다|건너|이끈다|올라/], ['joy', /박수|활짝|펄쩍|기뻐|함께 .*딴다|띄운다/],
  ['read', /읽고|읽는|이름을 읽|글로 정리|편지지/], ['point', /가리키|갖다 댄|등불을 대|대자|꽂|놓는다|따라 그려|펼친다|들어/], ['listen', /귀를|듣고|소리가 없|무음|메아리/],
  ['greet', /꾸벅|인사|코를 맞대/], ['wave', /손을 흔|손짓/], ['front', /자란다|끄덕|감싼다/], ['curious', /갸웃|두리번|본다|바라|만져|멈칫|떠올/],
]
const sec = (s) => s.split(/[–-]/).map(Number)
const lines = (t) => [...t.matchAll(/`\[EN ([^\]]+)\] ([^:]+): "([^"]+)"`/g)].map((m) => ({ at: m[1], who: m[2] === '{hero}' ? '{hero}' : m[2], en: m[3] }))
const clean = (t) => t.replace(/`\[EN [^\]]+\] ([^:]+): "([^"]+)"`/g, '$1 「$2」').replace(/`/g, '').trim()
function poseOf(t, ls, heroIn) {
  if (ls.some((l) => l.who === '{hero}')) return heroIn && /가리키/.test(t) ? 'point' : 'talk'
  for (const [p, re] of RULES) if (re.test(t)) return p
  return heroIn ? 'idle' : 'idle'
}
function placeOf(t, island) { for (const [n, re] of PLACES) if (re.test(t)) return n; return null }

const scenes = []
const isl = [...md.matchAll(/### 섬 (\d) — ([^\n]+)\n([\s\S]*?)(?=\n### 섬 |\n## 2\.)/g)]
for (const [, n, title, body] of isl) {
  const island = Number(n)
  let bg = BG[island]
  const table = (head) => { const m = body.match(new RegExp(`\\*\\*${head}[^\\n]*\\*\\*[^\\n]*\\n\\n\\|[^\\n]+\\n\\|[-| ]+\\n((?:\\|[^\\n]+\\n?)+)`)); return m ? m[1].trim().split('\n').map((r) => r.split('|').slice(1, -1).map((c) => c.trim())) : [] }
  const scene = (id, kind, title2, cutsIn, friend) => {
    let place = bg
    const cuts = cutsIn.map(([range, what, sound], i) => {
      const [a, b] = sec(range)
      const ls = lines(`${what} ${sound ?? ''}`)
      const heroIn = /\{hero\}/.test(what) || ls.some((l) => l.who === '{hero}')
      place = placeOf(what, island) ?? place
      const friendIn = friend && (what.includes(friend) || /말벗/.test(what))
      return {
        cut: i + 1, from: a, to: b, seconds: b - a, what: clean(what), background: place,
        hero: heroIn ? { on: true, pose: poseOf(what, ls, true) } : { on: true, in_text: false, pose: ls.length ? 'listen' : /다음 섬|바다 너머|바다 건너|멀리/.test(what) ? 'point' : 'curious', note: '본문에 없는 컷 — 곁에서 지켜보는 자세' },
        friend: friend ? (friendIn || i === 1 ? { name: friend, gesture: i === 1 ? SIGN[friend] : clean(what).slice(0, 60), ref: F[friend]?.art ? `${F[friend].art.file.split('/').pop()} 윗줄 ${F[friend].art.position}째` : null } : null) : null,
        keeper: Object.keys(KEEPERS).filter((k) => what.includes(k)).map((k) => ({ name: k, who: KEEPERS[k] })),
        sound: sound ? clean(sound).replace(/^[A-Za-z{}]+ 「[^」]+」\s*/, '').trim() || null : null,
        lines: ls,
      }
    })
    scenes.push({ id, island, kind, title: title2, seconds: cuts.at(-1).to, friend: friend ?? null, cuts })
  }
  scene(`i${island}-open`, 'open', `섬 ${island} 여는 장면 — ${title}`, table('여는 장면'))
  for (const [lv, meet] of table('레벨 만남 장면').map((r) => r)) {
    const m = lv.match(/i(\d)-l(\d) · `?(\w+)`?/)
    const parts = [...meet.matchAll(/(\d+–\d+)초 ([\s\S]*?)(?= · \d+–\d+초 |$)/g)].map((x) => [x[1], x[2]])
    scene(`i${m[1]}-l${m[2]}`, 'meet', `${lv.replace(/`/g, '')} 만남`, parts, m[3])
  }
  scene(`i${island}-close`, 'close', `섬 ${island} 마침 장면`, table('마침 장면'))
}

// 섬 1 여는 장면 · 첫 만남 — Codex 견본 arrive.mp4(9.6초) 흐름: idle → curious → prepare → air → land → idle → front → curious → walk → greet → wave → greet → joy.
const ARRIVE = 'D:/workspace/projects/vocaflow/play-codex-out/hero1-motion/arrive.mp4'
const o = scenes.find((s) => s.id === 'i1-open')
o.follows = { sample: ARRIVE, flow: 'idle → curious → prepare → air → land → idle → front → curious → walk-a/b → greet → wave → greet → joy', note: '견본은 9.6초. 여는 장면 40초에 맞춰 같은 순서로 늘린다(자세 바뀜 앞뒤 0.125초 휨 · 착지 반동 · 숨 · 깜박임은 견본 film.cjs 그대로)' }
o.cuts[1].hero = { on: true, pose: 'idle', sequence: [['idle', 0], ['curious', 0.8], ['prepare', 1.8], ['air', 2.2], ['land', 3.0], ['idle', 3.4], ['front', 4.0], ['curious', 4.6], ['walk', 5.7]], note: '배 위 → 모래로 뛰어내림(착지에 모래 튐) → 정면 → 회색 꽃 앞에서 갸웃(견본 0–5.9초)' }
o.cuts[0].hero = { on: true, pose: 'idle', note: '배 위에 서 있다(견본 첫 자세)' }
const p = scenes.find((s) => s.id === 'i1-l1')
p.follows = { sample: ARRIVE, flow: 'walk → greet → wave(색이 번짐) → greet → joy', note: '견본 5.9–9.6초 — Pip 에게 다가가 인사하는 순간 색이 퍼진다' }
const seq = [['curious'], ['walk', 'greet'], ['wave'], ['greet', 'joy']]
p.cuts.forEach((c, i) => { c.hero = { on: true, pose: seq[i]?.at(-1) ?? 'joy', ...(seq[i]?.length > 1 ? { sequence: seq[i].map((x, k) => [x, k ? Math.round(c.seconds / 2) : 0]) } : {}) } })

// 검사: 자세는 열다섯 안 · 장면 길이(S5) · 대사 셋까지
const bad = []
for (const s of scenes) {
  for (const c of s.cuts) for (const x of [c.hero.pose, ...(c.hero.sequence ?? []).map((q) => q[0])]) if (!POSES.includes(x)) bad.push(`${s.id} 컷${c.cut} 자세 ${x}`)
  const cap = s.id === 'i6-close' ? 4 : 3
  const [lo, hi] = s.kind === 'meet' ? [15, 20] : s.id === 'i6-close' ? [60, 60] : [30, 45]
  if (s.seconds < lo || s.seconds > hi) bad.push(`${s.id} 길이 ${s.seconds}초`)
  if (s.cuts.reduce((a, c) => a + c.lines.length, 0) > cap) bad.push(`${s.id} 대사 ${s.cuts.reduce((a, c) => a + c.lines.length, 0)}`)
}
const counts = { scenes: scenes.length, open: scenes.filter((s) => s.kind === 'open').length, close: scenes.filter((s) => s.kind === 'close').length, meet: scenes.filter((s) => s.kind === 'meet').length, cuts: scenes.reduce((a, s) => a + s.cuts.length, 0), lines: scenes.reduce((a, s) => a + s.cuts.reduce((b, c) => b + c.lines.length, 0), 0), seconds: scenes.reduce((a, s) => a + s.seconds, 0), poses: Object.fromEntries(POSES.map((q) => [q, scenes.reduce((a, s) => a + s.cuts.filter((c) => c.hero.on && c.hero.pose === q).length, 0)])), notes: bad }
fs.writeFileSync(OUT, JSON.stringify({
  schema: 'vocaflow/play-word-friends-storyboard@1', made: '2026-12-29 40차', from: STORY, for: '영상 제작(Codex · D1) — 장면마다 컷',
  rules: ['주인공 자세는 Codex hero1-motion 키 열다섯 가운데 하나(walk 는 walk-a/b 를 번갈아). 입 모양 talk 는 견본처럼 open/round/smile 을 돌린다.', '{hero} 는 아이가 고른 주인공(hero-1~4). 성별 말 없음.', '친구 참조 그림은 ROSTER art(첫 모습 윗줄). Ren · Rok 은 닮음 고친 그림이 나온 뒤.', '섬 1~2 는 글 없음 — lines 가 비어 있다. 무섭지 않게(S4).', '대사 소리: 섬 1~3 친구·등대지기는 map-friends-tier1(임시 coral).'],
  counts, scenes,
}, null, 1) + '\n')
console.log(JSON.stringify(counts))
