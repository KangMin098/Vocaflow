// scripts/play/open-books/open-sea-menu-build.mjs
// 열린 바다 항구 차림(콘텐츠 33차 shelf-menu.json)을 앱이 읽는 작은 사본으로 옮긴다.
// 남기는 것: 주제 차례 · 주제×단계 책 id 차례 · 책마다 「읽은 뒤 한 가지」(그림 물음 쪽·영어 물음 · 다시 말하기 틀·도움 낱말).
// 빼는 것: 아는 낱말 비율(고르기 도움 값 — 보상·기록에 넣지 않는다) · 한국어 · 판정 메모. 재실행 안전(같은 입력 → 같은 파일).
// 실행: node scripts/play/open-books/open-sea-menu-build.mjs [입력 shelf-menu.json] [출력 json]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const input = resolve(process.argv[2] ?? resolve(here, 'reviews/r33/shelf-menu.json'))
const output = resolve(process.argv[3] ?? resolve(here, '../../../apps/web/src/lib/play-content/open-sea-menu-r33.generated.json'))
const src = JSON.parse(readFileSync(input, 'utf8'))
if (!Array.isArray(src.menu) || !Array.isArray(src.books)) throw new Error('shelf-menu.json 에 menu[] · books[] 가 없다')

const menu = src.menu.map(theme => ({
  theme: String(theme.theme),
  stages: [1, 2, 3, 4].map(stage => (theme.stages.find(s => s.stage === stage)?.books ?? []).map(b => String(b.bookId))),
}))

const after = {}
let skipped = 0
for (const book of src.books) {
  const q = book.after_read?.picture_q, r = book.after_read?.retell
  const ok = q && Number.isInteger(q.page) && q.page >= 0 && typeof q.en === 'string' && q.en.trim()
    && r && typeof r.frame_en === 'string' && r.frame_en.includes('___')
  if (!ok) { skipped++; continue }
  after[book.bookId] = {
    page: q.page,
    question: q.en.trim(),
    frame: r.frame_en.trim(),
    hints: (Array.isArray(r.hint_words) ? r.hint_words : []).filter(w => typeof w === 'string' && w.trim()).map(w => w.trim()).slice(0, 6),
  }
}

const out = { made: String(src.made ?? ''), source: 'scripts/play/open-books/reviews/r33/shelf-menu.json', kind: String(src.draft?.kind ?? 'ai_draft'), menu, after }
writeFileSync(output, `${JSON.stringify(out, null, 1)}\n`)
console.log(`themes ${menu.length} · menu books ${menu.reduce((n, t) => n + t.stages.flat().length, 0)} · after_read ${Object.keys(after).length} · skipped ${skipped} → ${output}`)
