// scripts/source-order/paper-filter.mjs
//
// 논문 읽기 주문(P2 골라 읽기 · 지시판 20:16 ②) 준비 — 안 읽은 학술 원천 글에서 도입 · 논의 절의 발췌 후보를 거름 규칙(_paper-filter.mjs)으로 센다.
// 읽기만 한다(DB 쓰기 · 주문 넣기 없음 — 주문은 리드 확인 뒤). 셸의 SUPABASE_ACCESS_TOKEN 읽기 전용 질의(census-db-token.mjs · .env 안 읽음).
// 절 나누기 = census-data.mjs sections() · 인용 꼴 = scripts/csat/lib-plos.mjs CITE_ANY · 권리 = census legallyUsable 과 같은 조건(질의에서).
// 「안 읽은」 = source_ledger 에 그 글이 없음 · 보관 아님 · 본문 있음. 원천마다 id 차례 앞 --per-source 편만 훑는다(전량이 아니다 — 비율로 읽는다).
// 산출(재실행 안전 · 덮어씀): scripts/source-order/work/paper-p2/SUMMARY.json(원천별 수) · ORDER_DRAFT.json(읽기 주문 1건 초안 + 글 id · 문단 번호만 — 본문 없음).
//
//   node scripts/source-order/paper-filter.mjs [--sources plos,europe_pmc,elife] [--per-source 300] [--count 100] [--band top] [--type order_choice] [--whole]
//   --whole: 절 제목 없는 글(초록 · 요약 꼴)의 전문 문단 후보도 묶음에 넣는다(기본은 수만 센다 · 도입 · 논의 규칙 밖이므로).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { CITE_ANY } from '../csat/lib-plos.mjs'
import { MAX_CITES, PAPER_FILTER_REV, paperCandidates, summarize, WINDOW } from './_paper-filter.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] }
const CENSUS = path.resolve(arg('census', 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census'))
const { sections, paragraphs } = await import(pathToFileURL(path.join(CENSUS, 'tools', 'census-data.mjs')).href)
const { readOnlyQuery } = await import(pathToFileURL(path.join(CENSUS, 'tools', 'census-db-token.mjs')).href)

const SOURCES = String(arg('sources', 'plos,europe_pmc,elife')).split(',').map((s) => s.trim()).filter((s) => /^[a-z_]+$/.test(s))
const PER = Math.max(1, Math.min(5000, Number(arg('per-source', 300)) || 300))
const COUNT = Math.max(1, Math.min(5000, Number(arg('count', 100)) || 100))
const BAND = arg('band', 'top')
const TYPE = arg('type', 'order_choice')
const WHOLE = process.argv.includes('--whole')
const OUT = path.join(ROOT, 'scripts/source-order/work/paper-p2')

const RIGHTS = "a.display_only is not true and a.copyright_safe_in_kr = true and a.license_class in ('public_domain','cc0','cc_by','cc_by_sa')"
const results = []
const population = {}
for (const source of SOURCES) {
  const [{ n }] = await readOnlyQuery(`select count(*)::int as n from library_articles a where a.source = '${source}' and a.status <> 'archived' and a.content_hash is not null and ${RIGHTS} and not exists (select 1 from source_ledger l where l.article_id = a.id)`)
  population[source] = n
  const ids = (await readOnlyQuery(`select a.id from library_articles a where a.source = '${source}' and a.status <> 'archived' and a.content_hash is not null and ${RIGHTS} and not exists (select 1 from source_ledger l where l.article_id = a.id) order by a.id limit ${PER}`)).map((r) => r.id)
  for (let i = 0; i < ids.length; i += 25) {
    const part = ids.slice(i, i + 25)
    const rows = await readOnlyQuery(`select a.id, a.source, a.source_id, a.content from library_articles a where a.id in (${part.map((id) => `'${id}'`).join(',')}) and ${RIGHTS}`)
    for (const r of rows) {
      const sec = sections(r.content)
      const sectionsFound = sec.found.some((f) => f === 'intro' || f === 'discussion')
      const { candidates, drops } = paperCandidates(sec.paragraphs, CITE_ANY)
      // 절 제목이 없는 글(europe_pmc · elife 는 초록 · 요약 꼴 2~3천 자)은 전문 문단으로 따로 센다 — 묶음에는 --whole 일 때만.
      const whole = sectionsFound ? null : paperCandidates(paragraphs(r.content), CITE_ANY)
      results.push({ id: r.id, source: r.source, source_id: r.source_id, sectionsFound, candidates: candidates.length || !WHOLE ? candidates : (whole?.candidates ?? []), drops, wholeCandidates: whole?.candidates.length ?? 0 })
      r.content = null // 본문은 메모리에서만 · 바로 놓는다
    }
  }
  console.error(source, 'unread', n, 'scanned', ids.length)
}

const { bySource, picked } = summarize(results, { count: COUNT })
const rule = `route=P2 논문 · 거름 ${PAPER_FILTER_REV}: 도입·논의 절만 · 방법/윤리/자료 가용성/이해충돌 절 제외 · This/These/Such/It/Those/They 시작 문단 제외 · 인용 ${MAX_CITES}개 이상 문단 제외(그 밖은 인용 지운 뒤 길이) · 길이 창 ${WINDOW.min}~${WINDOW.max}`
const sourcesPicked = [...new Set(picked.map((p) => p.source))]
const draft = {
  // source_slot_order 는 원천 하나 — 묶음이 여러 원천이면 원천마다 1건으로 나눠 넣는다(리드 확인 뒤).
  orders: sourcesPicked.map((source) => ({ kind: 'read', band: BAND, type: TYPE, source, target_count: picked.filter((p) => p.source === source).length, note: rule })),
  rule_rev: PAPER_FILTER_REV,
  articles: picked,
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'SUMMARY.json'), JSON.stringify({ rule_rev: PAPER_FILTER_REV, per_source: PER, population_unread: population, bySource }, null, 1) + '\n')
fs.writeFileSync(path.join(OUT, 'ORDER_DRAFT.json'), JSON.stringify(draft, null, 1) + '\n')
console.log(JSON.stringify({ dry_run: true, population_unread: population, bySource: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, { scanned: v.scanned, with_candidates: v.with_candidates, candidates: v.candidates, no_sections: v.no_sections, whole_with_candidates: results.filter((r) => r.source === k && !r.sectionsFound && r.wholeCandidates > 0).length, drops: v.drops }])), picked: picked.length, orders: draft.orders.map((o) => `${o.source} ${o.target_count}`), out: path.relative(ROOT, OUT) }, null, 1))
