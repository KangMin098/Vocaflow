// scripts/lcp/sourcing/runs/20261217-sw-via-gdl/select.mts
// StoryWeaver queued 24권(API 429 · 재시도 안 함) 중 이미 지원하는 CC BY 미러(GDL · Book Dash)에 같은 작품이 있는 것 → selection.json.
//   pnpm dlx tsx scripts/lcp/sourcing/runs/20261217-sw-via-gdl/select.mts
// 같은 작품 판정: DB 의 SW 메타(curation_metadata.storyweaver.authors) 저자 == 미러 판 저자 · 제목 일치. StoryWeaver 는 호출하지 않는다.
// GDL 영어 목록 1,313권 제목 대조 결과 24권 중 Thato's Birthday Surprise 1권만 있음(GDL·Book Dash 둘 다) — 원 출판사 Book Dash 판을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs'
const { ingestFromBookDash } = await import('../../../../../packages/library-pipeline/src/ingest/book-dash.ts')
const DIR = 'scripts/lcp/sourcing/runs/20261217-sw-via-gdl/'
const PAIRS: Array<[string, string, string[]]> = [
  ['24770-thato-s-birthday-surprise', 'thatos-birthday-surprise', ['Corinne  Lamoral-Rosmarin', 'Jodi  Houareau']],
]
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim()
const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const pool = [...cand.ranked, ...cand.held]
const picks: unknown[] = []
const runners: unknown[] = []
for (const [sw, id, swAuthors] of PAIRS) {
  const w = pool.find((x) => x.text_edition.source === 'book_dash' && String(x.text_edition.source_id) === id)
  const raw = await ingestFromBookDash(id)
  const a = norm(raw.author ?? '')
  const sameAuthor = swAuthors.some((s) => a.includes(norm(s)))
  const why = `SW ${sw} 저자 ${swAuthors.join(', ')} · Book Dash 판 저자 ${raw.author} · 라이선스 ${raw.license}`
  console.log(why)
  if (!w || w.rights.verdict !== 'pass' || !sameAuthor || !/CC[- ]BY[- ]4\.0|^CC BY 4\.0$/i.test(raw.license ?? '') || /NC|ND/.test(raw.license ?? '') || !raw.raw_content) {
    runners.push({ key: w?.key ?? `book_dash:${id}`, title: raw.title, reason: `제외 — ${!sameAuthor ? '저자 불일치' : '후보/권리/본문 조건 미충족'} · ${why}` })
  } else {
    picks.push({
      key: w.key,
      why: `[StoryWeaver ${sw} queued(API 429)의 원 출판사 Book Dash 판] 같은 작품(GDL 에도 재게시) · ${why}`,
      rights_basis: { author: raw.author, author_death_year: null, death_year_source_url: '', license: raw.license, source_url: raw.source_url },
      cautions: ['AI 선정(ai_review) — 사람 검수 아님', `StoryWeaver 판 https://storyweaver.org.in/stories/${sw} — 표기는 Book Dash 판 attribution 을 따른다`],
    })
  }
}
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks, runners_up: runners, overrode_rank: true,
  override_reason: 'StoryWeaver queued 24권 중 지원 CC BY 미러에 같은 저자로 있는 판만 골랐다 — 적합도 순위가 아니다.',
}, null, 2) + '\n')
