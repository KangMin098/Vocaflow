// scripts/play-world/friends/make-roster.mjs
// 말벗 명단의 정본은 docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json(콘텐츠 세션) 하나다.
// 앱이 읽는 apps/web/src/lib/play-world/friends/roster.json 은 이 스크립트가 정본에서 앱에 필요한 칸만 옮겨 만든다(사연 · 대사 · 한국어 설명은 싣지 않는다).
// 정본을 고친 뒤 `node scripts/play-world/friends/make-roster.mjs` 를 다시 돌린다. 재실행 안전(같은 입력 → 같은 파일).
// 두 파일이 어긋나면 friends.test.ts 의 「정본과 같다」가 실패한다. --check 는 파일을 고치지 않고 다르면 exit 1.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const SOURCE = resolve(root, 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json')
const TARGET = resolve(root, 'apps/web/src/lib/play-world/friends/roster.json')

/** 정본 → 앱 명단(같은 셈을 시험이 다시 한다) */
export function slimRoster(doc) {
  return {
    schema: doc.schema,
    made: doc.made,
    source: 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json',
    friends: (doc.friends ?? []).map(f => ({ no: f.no, name: f.name, island: f.island, level: f.level, level_id: f.level_id, existing_cast: f.existing_cast === true, words: f.words })),
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = JSON.stringify(slimRoster(JSON.parse(readFileSync(SOURCE, 'utf8'))), null, 1) + '\n'
  let now = ''
  try { now = readFileSync(TARGET, 'utf8').replace(/\r\n/g, '\n') } catch { /* 처음 */ }
  if (process.argv.includes('--check')) { if (now !== out) { console.error('roster.json 이 정본과 다르다 — make-roster.mjs 를 다시 돌린다'); process.exit(1) } console.log('roster.json = 정본'); process.exit(0) }
  writeFileSync(TARGET, out)
  console.log(`roster.json ← ${slimRoster(JSON.parse(readFileSync(SOURCE, 'utf8'))).friends.length} friends`)
}
