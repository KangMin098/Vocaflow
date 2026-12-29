// scripts/source-genre/wikipedia-seed-list.mjs
//
// 씨앗 원천 Wikipedia 100(설계 ★★ 가까움 ④ · 19:25 ④) — 영어 Wikipedia 공개 검색 API 로 인문 · 사회 「좋은 글(Good article) · 알찬 글(Featured article)」
// 제목 · 주소 · 분류(주제)만 모아 seed-origin 꼴 파일을 쓴다. 본문은 받지 않는다(검색 결과의 제목만 · srprop 비움).
// 주제 = CirrusSearch articletopic(ORES) · field 는 주제로 정한다(인문: history · philosophy-and-religion · linguistics / 사회: politics-and-government · society · business-and-economics · education).
// 값: source_kind=web(닫힌 값에 encyclopedia 가 없어 web · basis 에 encyclopedia 표시) · closeness 1 · closeness_tier 4 · public_scope open_access · rights_bundle B(CC BY-SA).
// 전기 · 운동 · 연예 · 교통 주제는 뺀다(개념 · 제도 · 현상 글 위주 — 시험 지문의 설명 · 논증 꼴에 가까운 것).
// 같은 결과를 내도록 검색 순서는 API 의 relevance 순 그대로 · 주제마다 앞에서 PER_TOPIC 편(겹치면 건너뜀).
//
// 실행: node D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/wikipedia-seed-list.mjs [--out <json>] [--total 100]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const argv = process.argv
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d }
const out = path.resolve(opt('out', path.join(ROOT, 'scripts/source-genre/work/seed-origin/wikipedia-100.json')))
const total = Number(opt('total', 100))

const TOPICS = [
  ['history', 'humanities'], ['philosophy-and-religion', 'humanities'], ['linguistics', 'humanities'],
  ['politics-and-government', 'social'], ['society', 'social'], ['business-and-economics', 'social'], ['education', 'social'],
]
const MARKS = [['Featured article', 'featured'], ['Good article', 'good']]
const PER_TOPIC = Math.ceil(total / TOPICS.length)

async function search(q, limit) {
  const u = new URL('https://en.wikipedia.org/w/api.php')
  for (const [k, v] of Object.entries({ action: 'query', list: 'search', srsearch: q, srlimit: String(limit), srprop: '', srnamespace: '0', format: 'json', formatversion: '2' })) u.searchParams.set(k, v)
  const res = await fetch(u, { headers: { 'User-Agent': 'seed-origin-list/1.0 (research script)' } })
  if (!res.ok) throw new Error(`${res.status} ${q}`)
  return (await res.json()).query.search.map((s) => s.title)
}

const seen = new Set()
const items = []
for (const [topic, field] of TOPICS) {
  let got = 0
  for (const [tpl, mark] of MARKS) {
    if (got >= PER_TOPIC) break
    const titles = await search(`hastemplate:"${tpl}" articletopic:${topic} -articletopic:biography -articletopic:sports -articletopic:entertainment -articletopic:transportation`, 50)
    for (const title of titles) {
      if (got >= PER_TOPIC || items.length >= total) break
      if (seen.has(title)) continue
      seen.add(title)
      got++
      items.push({
        title, authors: [], publisher: 'Wikipedia', year: null,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        field, source_kind: 'web', audience_level: 'general', closeness: 1, closeness_tier: 4,
        public_scope: 'open_access', rights_bundle: 'B',
        basis: `encyclopedia · Wikipedia ${mark === 'featured' ? '알찬 글(Featured)' : '좋은 글(Good)'} · articletopic ${topic} · CC BY-SA → 재작업 길만`,
      })
    }
  }
}
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify({ generated: 'wikipedia-seed-list.mjs', rules: '제목 · 주소 · 분류만 · 본문 없음', items }, null, 2))
const by = (k) => items.reduce((o, i) => ({ ...o, [i[k]]: (o[i[k]] ?? 0) + 1 }), {})
console.log(JSON.stringify({ out, items: items.length, field: by('field'), featured: items.filter((i) => i.basis.includes('Featured')).length }))
