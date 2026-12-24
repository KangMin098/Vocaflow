// scripts/play/open-books/decisions-r13.mts
// 열리는 책 13차 ③ — 섬 3 통과 20편 + 섬 2 다시 쓴 4편의 build-r5 선택표(decisions.json · read_aloud 24)를 만든다(쓰기 0 · DB 없음).
//   11차 decisions 와 같은 꼴: 질문 = 이야기 질문 · 판정자 = 그 글이 두 AI 모두 pass 를 받은 회차(prep-r13 judges.json) · pagesSha = 넣을 행(rows.json)의 쪽 글·그림.
// 실행(apps/web): node <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/decisions-r13.mts <plan-dir>
import fs from 'node:fs'
import path from 'node:path'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'

const dir = process.argv[2]
if (!dir) throw new Error('사용: decisions-r13.mts <plan-dir> [--sets <passed.json>:<rows.json>,… --round <표시>]')
// 13차 뒤(섬 3 보류 통과 7편): --sets 로 통과본·넣을 행 짝을, --round 로 표시 회차를 바꾼다. 없으면 13차 24권 그대로.
const opt = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : null }
const SETS = opt('sets')?.split(',').map((x) => x.split(':') as [string, string]) ?? [['passed-isl2-rewrite.json', 'isl2/rows.json'], ['passed-isl3.json', 'isl3/rows.json']]
const ROUND = opt('round') ?? '열리는 책 13차'
const j = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
const judges = j('judges.json').judges as Record<string, { model: string; actor: string; at: string; note: string }[]>
const read_aloud = []
for (const [passed, rows] of SETS) {
  const stories = j(passed).stories as { id: string; title: string; question: unknown }[]
  const rs = j(rows).rows as { id: string; title: string; illustrations: unknown; curation_metadata: { own_story: { story_id: string } } }[]
  for (const s of stories) {
    const r = rs.find((x) => x.curation_metadata.own_story.story_id === s.id)
    if (!r || !judges[s.id]) throw new Error(`행·판정자 없음: ${s.id}`)
    const pagesSha = bookPagesSha(sortedIlls(r.illustrations).map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
    read_aloud.push({ group: 'own', bookId: r.id, title: r.title, pagesSha, usageDevOk: false, question: s.question, question_judges: judges[s.id], text_picture_judges: judges[s.id].map(({ note: _n, ...x }) => x), title_pages: [] })
  }
}
const out = { made_at: '2026-12-24T12:00:00.000Z', round: ROUND, read_aloud, walk: [], failed: [] }
fs.writeFileSync(path.join(dir, 'decisions.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`decisions read_aloud ${read_aloud.length}`)
