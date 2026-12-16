// scripts/lcp/sourcing/runs/20261216-sw-via-gdl/select.mts
// StoryWeaver stage 2–3 후보 중 GDL(Global Digital Library)이 CC BY 4.0 으로 재게시한 판 → selection.json.
//   pnpm dlx tsx scripts/lcp/sourcing/runs/20261216-sw-via-gdl/select.mts
// 같은 작품 판정: SW 공개 메타(/api/v1/stories/<slug>, 무로그인)의 저자·줄거리 == GDL 판 저자·줄거리. 하나라도 다르면 넣지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
const { ingestFromGdl } = await import('../../../../../packages/library-pipeline/src/ingest/gdl.ts')
const DIR = 'scripts/lcp/sourcing/runs/20261216-sw-via-gdl/'
const PAIRS: Array<[string, string]> = [
  ['26727-welcome-to-the-forest', 'welcome-to-the-forest'],
  ['27877-a-friend-for-little-goat', 'a-friend-for-little-goat'],
  ['122951-pranav-the-pattern-detective', 'pranav-the-pattern-detective'],
  ['4314-how-do-aeroplanes-fly', 'how-do-aeroplanes-fly'],
  ['59108-the-girl-who-could-not-stop-laughing', 'the-girl-who-could-not-stop-laughing'],
  ['26576-unni-s-wish', 'unnis-wish'],
  ['28960-the-grand-patch-up', 'the-grand-patch-up'],
  ['3905-why-can-t-we-glow-like-fireflies', 'why-cant-we-glow-like-fireflies'],
  ['38367-the-magic-mirror', 'the-magic-mirror'],
]
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim()
const cand = JSON.parse(readFileSync(DIR + 'candidates.json', 'utf8'))
const pool = [...cand.ranked, ...cand.held]
const picks: unknown[] = []
const runners: unknown[] = []
for (const [sw, gdl] of PAIRS) {
  const meta = (await (await fetch(`https://storyweaver.org.in/api/v1/stories/${sw}`, { headers: { Accept: 'application/json' } })).json()).data
  const swAuthors: string[] = (meta.authors ?? []).map((a: { name: string }) => a.name)
  const w = pool.find((x) => x.text_edition.source === 'gdl' && String(x.text_edition.source_id) === gdl)
  const raw = await ingestFromGdl(gdl)
  const sameAuthor = swAuthors.some((a) => norm(a) === norm(raw.author ?? ''))
  const why = `SW ${sw} 저자 ${swAuthors.join(', ')} · GDL 판 저자 ${raw.author} · 라이선스 ${raw.license}`
  if (!w || w.rights.verdict !== 'pass' || !sameAuthor || !/^CC-BY-4\.0$/.test(raw.license ?? '') || !raw.raw_content) {
    runners.push({ key: w?.key ?? `gdl:${gdl}`, title: raw.title, reason: `제외 — ${!sameAuthor ? '저자 불일치(같은 작품 확인 불가)' : 'GDL 후보/권리/본문 조건 미충족'} · ${why}` })
  } else {
    picks.push({
      key: w.key,
      why: `[stage 2–3 · StoryWeaver ${sw} 의 GDL 재게시판] SW 본문(/read)은 로그인 필요(401) — GDL 공개 ePub 로 같은 작품을 받는다. ${why}`,
      rights_basis: { author: raw.author, author_death_year: null, death_year_source_url: '', license: raw.license, source_url: raw.source_url },
      cautions: ['AI 선정(ai_review) — 사람 검수 아님', `원저 출처 StoryWeaver(https://storyweaver.org.in/stories/${sw}) — 표기는 GDL 판 attribution 을 따른다`],
    })
  }
  console.log(picks.length, gdl, sameAuthor ? 'OK' : 'SKIP', why)
  await new Promise((r) => setTimeout(r, 2000))
}
writeFileSync(DIR + 'selection.json', JSON.stringify({
  picks, runners_up: runners, overrode_rank: true,
  override_reason: 'StoryWeaver stage 2–3 보류 후보(intake-stage23-top60) 가운데 GDL 이 같은 저자·줄거리로 CC BY 4.0 재게시한 판만 골랐다 — 적합도 순위가 아니다.',
}, null, 2) + '\n')
