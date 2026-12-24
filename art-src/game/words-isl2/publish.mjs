// art-src/game/words-isl2/publish.mjs
// 판정 통과한 섬 2 낱말 그림 칸 시트를 내보낸다(통과한 것만 · 재실행 안전 — 같은 sha 면 그대로).
//   ① _wip/<시트>.r<k>.png(ChatGPT 원본) → words-isl2/<시트>.png(커밋할 원본)
//   ② _wip/<시트>.r<k>.webp(compose.py 합성) → apps/web/public/kids/papercut/words/<시트>.webp
//   ③ 대응표 apps/web/public/kids/papercut/words/isl2-extra.json — 낱말 → { src, x, y, columns: 4, rows: 4 }
//      (letter-island.ts 의 LetterIslandPicture 와 같은 모양 · 앱 세션이 PLAY_WORDS 나 섬 2 그림 순서에 붙인다 — 이 가지는 lib/play-content 를 고치지 않는다)
//   ④ words-isl2/record.json — 프롬프트·판정 파일·원본/출력 sha256
// 사용(art-src/game 에서): node words-isl2/publish.mjs
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { SHEETS, sheetPrompt } from './prompts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const WEB = path.resolve(GAME, '../../apps/web/public/kids/papercut/words')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
fs.mkdirSync(WEB, { recursive: true })

const map = {}
const record = { generated: 'ChatGPT 웹(그림 생성) · 판정 Codex CLI(ai_review, 만들지 않은 세션)', cell: '800×800 시트 · 칸 200px · 그림 상자 180px · 수 칸은 같은 배율(compose.py)', sheets: [] }
for (const s of SHEETS) {
  const ks = fs.readdirSync(path.join(GAME, 'judge')).map((f) => f.match(new RegExp(`^words-${s.id}-r(\\d+)\\.json$`))).filter(Boolean).map((m) => Number(m[1])).sort((a, b) => a - b)
  const k = ks.at(-1)
  const j = k && JSON.parse(fs.readFileSync(path.join(GAME, 'judge', `words-${s.id}-r${k}.json`), 'utf8'))
  if (!j || j.verdict !== 'pass') { console.log(`건너뜀 ${s.id}: 마지막 판정 ${k ? `r${k} ${j.verdict}` : '없음'}`); continue }
  const srcPng = path.join(HERE, '_wip', `${s.id}.r${k}.png`)
  const srcWebp = path.join(HERE, '_wip', `${s.id}.r${k}.webp`)
  fs.copyFileSync(srcPng, path.join(HERE, `${s.id}.png`))
  fs.copyFileSync(srcWebp, path.join(WEB, `${s.id}.webp`))
  s.words.forEach((w, i) => { map[w] = { src: `/kids/papercut/words/${s.id}.webp`, x: i % 4, y: Math.floor(i / 4), columns: 4, rows: 4 } })
  record.sheets.push({ id: s.id, words: s.words, attempt: k, judge: `art-src/game/judge/words-${s.id}-r${k}.json`, prompt: sheetPrompt(s), source_sha256: sha(srcPng), output_sha256: sha(srcWebp) })
}
fs.writeFileSync(path.join(WEB, 'isl2-extra.json'), JSON.stringify(map, null, 2) + '\n')
fs.writeFileSync(path.join(HERE, 'record.json'), JSON.stringify(record, null, 2) + '\n')
console.log(`내보냄 ${record.sheets.length}시트 · 낱말 ${Object.keys(map).length}`)
