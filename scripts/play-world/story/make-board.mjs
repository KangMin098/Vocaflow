// 콘티(PLAY_WORD_FRIENDS_STORYBOARD.json) → 틀이 읽는 표(motion/story/board.json). 자세 이름과 초는 그대로 옮긴다. 한국어 글은 옮기지 않는다(아이 화면에 한국어 없음).
// node scripts/play-world/story/make-board.mjs <콘티.json> <board.json>
import { readFileSync, writeFileSync } from 'node:fs'
const [src, out] = process.argv.slice(2), S = JSON.parse(readFileSync(src, 'utf8'))
const PLACE = { '배 · 물가': 'shore', '바닷가': 'beach', '하늘 · 구름': 'sky', '꽃밭 · 덤불': 'bush', '텃밭': 'bush', '바닷가 조약돌': 'stones', 'Tam 의 집 문': 'door', '계단': 'stairs', '등대 꼭대기': 'top', '탑 꼭대기': 'top', '언덕': 'hill', '숲 길(별빛)': 'hill', '이름을 잊은 섬 바위 언덕': 'hill', '둥지 둘레': 'bush', '마을 축제 등 달기': 'town', '빈 표지판 섬 마을': 'town', '가게 간판 앞': 'town', '우체통 앞': 'town', '큰 열매 나무 아래': 'bush', '시냇가 돌다리': 'stones', '외치는 섬 숲과 시냇가': 'beach', '비 오는 날 큰 잎 아래': 'bush', '동굴 안': 'door', '빈 그림책 · 책장': 'door', '가장 오래된 방 벽화': 'door', '구름 위 이야기의 성': 'town' }
const act = w => /웃|기뻐|박수|반가|신나|춤|환하/.test(w) ? 'joy' : /인사|갸웃|손을 흔|맞대/.test(w) ? 'hello' : /외치|말하|부른|부르|흉내|소리|읽/.test(w) ? 'say' : /놀라|동그래/.test(w) ? 'wow' : 'hello', need = (m, k) => { if (!(k in m)) throw new Error(`모르는 배경: ${k}`); return m[k] }
const scenes = S.scenes.map(s => ({ id: s.id, island: s.island, kind: s.kind, ...(s.friend ? { friend: s.friend.toLowerCase() } : {}), cuts: s.cuts.map(c => ({
  s: c.seconds, bg: need(PLACE, c.background), ...(c.hero.on ? { pose: c.hero.pose } : {}), ...(c.hero.sequence ? { seq: c.hero.sequence } : {}), ...(c.friend ? { friend: c.friend.name.toLowerCase(), act: act(`${c.friend.gesture ?? ''} ${c.what}`) } : {}),
  ...(c.keeper.length ? { keep: c.keeper.map(k => k.name.toLowerCase()), do: /가리키|가리킨/.test(c.what) ? 'point' : /말|주|펴/.test(c.what) ? 'talk' : 'rest' } : {}), ...(/고요/.test(c.what) && !/고요가 지나/.test(c.what) ? { hum: 1 } : {}), ...(/등불|등대가 켜|불이 켜/.test(c.what) ? { lamp: 1 } : {}), ...(/자란다/.test(c.what) ? { grow: 1 } : {}), ...(c.lines.length ? { lines: c.lines.map(l => [l.who === '{hero}' ? 'hero' : l.who.toLowerCase(), l.en]) } : {}),
})) }))
writeFileSync(out, JSON.stringify(scenes)); console.log(scenes.length, scenes.reduce((n, s) => n + s.cuts.length, 0), scenes.reduce((n, s) => n + s.cuts.reduce((a, c) => a + c.s, 0), 0), JSON.stringify(scenes).length)
