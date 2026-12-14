// scripts/lcp/sourcing/runs/20261214-play-initial/select.mjs
// 원천 폴더마다 picks.json(AI 선정) → candidates.json 작품 키로 selection.json(request.mjs commit 입력)과
// slate.json(적재 뒤 library_books.curation_metadata.play_slate 로 붙일 섬·서가·유형·재미)을 만든다.
//   node scripts/lcp/sourcing/runs/20261214-play-initial/select.mjs [src,src…]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'scripts/lcp/sourcing/runs/20261214-play-initial/'
const LABEL = { A: 'V0(소리·글자 섬)', B: 'V1(파닉스·낱말 섬)', C: 'V1~V2(문장·이야기 섬)' }
// 두 번째 인자: 회차 이름(예 world) — picks-<회차>.json 을 읽고 <원천>-<회차>-N/ · slate-<회차>.json 에 쓴다.
const ROUND = process.argv[3] ?? ''
const SUF = ROUND ? '-' + ROUND : ''
let bad = 0
for (const src of (process.argv[2] ?? 'african_storybook,gdl,lets_read,book_dash,storyweaver').split(',')) {
  const dir = ROOT + src + '/'
  const cand = JSON.parse(readFileSync(dir + 'candidates.json', 'utf8'))
  const P = JSON.parse(readFileSync(dir + `picks${SUF}.json`, 'utf8'))
  const pool = [...cand.ranked, ...cand.held]
  const picks = []
  const slate = []
  const problems = []
  const seen = new Set()
  for (const p of P.picks) {
    const hit = (e) => e.source === src && String(e.source_id) === String(p.source_id)
    const w = pool.find((w) => hit(w.text_edition)) ?? pool.find((w) => w.other_editions.some(hit))
    if (!w) { problems.push(`${p.source_id} ${p.title}: 후보에 없음`); continue }
    if (!hit(w.text_edition)) { problems.push(`${p.title}: 대표 판본이 ${w.text_edition.source}/${w.text_edition.source_id}`); continue }
    if (seen.has(w.key)) { problems.push(`${p.title}: 같은 작품 중복`); continue }
    if (!LABEL[p.band]) { problems.push(`${p.title}: 섬 ${p.band} 이 A/B/C 가 아님`); continue }
    seen.add(w.key)
    picks.push({
      key: w.key,
      why: `[${p.band} ${LABEL[p.band]} · ${p.shelf}${p.info ? '·정보책' : ''} · ${(p.types ?? []).join('/')} · 재미 ${p.fun}] ${p.why}`,
      rights_basis: { author: w.author ?? '(원천 표기)', author_death_year: null, death_year_source_url: '', license: w.license || 'CC BY 4.0', source_url: w.text_edition.source_url },
      cautions: [
        ...(p.cautions ?? []),
        ...(w.rights.verdict === 'hold' ? [`카탈로그 권리 ${w.rights.reasons?.[0] ?? 'hold'} — 입고기가 책 뒷장 라이선스(CC BY)를 다시 확인하고 아니면 거부`] : []),
        'AI 선정(ai_review) — 사람 검수 아님',
      ],
    })
    slate.push({ source: src, source_id: String(p.source_id), title: p.title, band: p.band, shelf: p.shelf, info: !!p.info, types: p.types ?? [], fun: p.fun, slate: '20261214-play-initial' })
  }
  const keys = new Set(picks.map((p) => p.key))
  const runners = (P.runners_up ?? []).map((x) => {
    const w = pool.find((w) => w.text_edition.source === src && String(w.text_edition.source_id) === String(x.source_id))
    return { key: w?.key ?? `${src}:${x.source_id}`, title: x.title, reason: x.reason ?? '차순위' }
  }).filter((x) => !keys.has(x.key))
  // request.mjs commit 은 한 묶음 최대 20권(MAX_COUNT) — 20권 이하 묶음 폴더(<원천>-1, -2 …)로 나눠 쓴다.
  for (let i = 0, part = 1; i < picks.length; i += 20, part++) {
    const chunk = picks.slice(i, i + 20)
    const out = `${ROOT}${src}${SUF}-${part}/`
    mkdirSync(out, { recursive: true })
    writeFileSync(out + 'candidates.json', JSON.stringify({ ...cand, request: { ...cand.request, count: chunk.length } }))
    const req = JSON.parse(readFileSync(dir + 'request.json', 'utf8'))
    writeFileSync(out + 'request.json', JSON.stringify({ ...req, count: chunk.length }, null, 2) + '\n')
    writeFileSync(out + 'selection.json', JSON.stringify({
      picks: chunk, runners_up: runners, overrode_rank: true,
      override_reason: 'Play 초기 물량 — 적합도 점수 순위가 아니라 재미 최우선 + 섬(A/B/C)·서가·유형 균형으로 골랐다(BRIEF.md).',
    }, null, 2) + '\n')
  }
  writeFileSync(dir + `slate${SUF}.json`, JSON.stringify(slate, null, 2) + '\n')
  if (problems.length) bad++
  const bands = slate.reduce((m, s) => ((m[s.band] = (m[s.band] ?? 0) + 1), m), {})
  console.log(`${src}: picks ${picks.length}/${P.picks.length} ${JSON.stringify(bands)}${problems.length ? '\n  ' + problems.join('\n  ') : ''}`)
}
process.exit(bad ? 1 : 0)
