// scripts/play/bundle/series/merge.mjs
// 계약 판 8 §22 — 두 AI 판정이 일치한 묶음만 남긴다. DB 를 읽거나 쓰지 않는다.
//   node scripts/play/bundle/series/merge.mjs <proposals.json> <judge-a.json> <judge-b.json> <word-count-plan.json> <out-plan.json>
//
// 일치 = 같은 series_id 를 두 판정 모두 accept + 남긴 책 집합이 같음 + 책마다 order 가 같음. 하나라도 다르면 그 묶음 전체를 뺀다(칸을 두지 않는다).
// 판정 파일 검사: 두 판정 모델 이름이 달라야 한다(같은 모델·같은 세션의 자기 검수 거부), 제안의 모든 책을 다뤄야 한다,
// 남긴 책의 order 는 1..n 빈칸 없이, 서로 다른 작품 2개 이상은 판정자 몫(여기서는 남긴 책 2권 이상만 확인).
// 출력 행: { bundle_id, book_id, elements_sha256_before, series: { id, kind, order, name, judged:[{model,at},{model,at}] } }
// elements_sha256_before 는 낱말 수 계획(스냅샷 시점 저장 해시)에서 가져온다 — 판 8 칸은 해시에서 빠져 낱말 수를 먼저 넣어도 그대로다.
import fs from 'node:fs'

export function parseJudge(text) {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  const j = JSON.parse(t)
  if (j?.schema !== 'vocaflow/play-series-judgement@1' || !Array.isArray(j.series) || typeof j.judge_model !== 'string' || !j.judge_model) throw new Error('판정 파일 모양이 아니다')
  return j
}

/** 판정 하나에서 묶음별 남긴 책 → order 지도. 형식이 틀리면 null(그 묶음 불일치로 처리). */
function keptMap(entry, proposal) {
  if (!entry || entry.verdict !== 'accept' || !Array.isArray(entry.members)) return null
  const ids = new Set(proposal.members.map((m) => m.book_id))
  const seen = new Set(entry.members.map((m) => m.book_id))
  if (seen.size !== ids.size || [...ids].some((id) => !seen.has(id))) return null
  const kept = new Map(entry.members.filter((m) => m.keep === true).map((m) => [m.book_id, m.order]))
  const orders = [...kept.values()].sort((a, b) => a - b)
  if (kept.size < 2 || orders.some((o, i) => o !== i + 1)) return null
  return kept
}

export function mergeJudges(proposals, a, b, shaByBundle) {
  if (a.judge_model === b.judge_model) throw new Error(`두 판정의 모델이 같다(${a.judge_model}) — 독립 판정 둘이 필요하다`)
  const ea = new Map(a.series.map((s) => [s.series_id, s]))
  const eb = new Map(b.series.map((s) => [s.series_id, s]))
  const rows = []
  const agreed = []
  const disagreed = []
  for (const p of proposals.proposals) {
    const ka = keptMap(ea.get(p.series_id), p)
    const kb = keptMap(eb.get(p.series_id), p)
    const why = []
    if (!ka) why.push(`A:${ea.get(p.series_id)?.verdict ?? 'missing'}`)
    if (!kb) why.push(`B:${eb.get(p.series_id)?.verdict ?? 'missing'}`)
    if (ka && kb) {
      if (ka.size !== kb.size || [...ka].some(([id, o]) => kb.get(id) !== o)) why.push('membership_or_order_differs')
    }
    if (why.length) { disagreed.push({ series_id: p.series_id, why }); continue }
    agreed.push({ series_id: p.series_id, members: ka.size })
    const judged = [{ model: a.judge_model, at: a.judged_at }, { model: b.judge_model, at: b.judged_at }]
    for (const m of p.members) {
      if (!ka.has(m.book_id)) continue
      const sha = shaByBundle.get(m.bundle_id)
      if (!sha) throw new Error(`해시 없음: ${m.bundle_id}`)
      rows.push({ bundle_id: m.bundle_id, book_id: m.book_id, title: m.title, elements_sha256_before: sha, series: { id: p.series_id, kind: p.kind, order: ka.get(m.book_id), name: p.name, judged } })
    }
  }
  return { rows, agreed, disagreed }
}

if (process.argv[1] && process.argv[1].endsWith('merge.mjs')) {
  const [propPath, aPath, bPath, wcPath, outPath] = process.argv.slice(2)
  if (!outPath) { console.error('사용: merge.mjs <proposals> <judge-a> <judge-b> <word-count-plan> <out-plan>'); process.exit(2) }
  const proposals = JSON.parse(fs.readFileSync(propPath, 'utf8'))
  const a = parseJudge(fs.readFileSync(aPath, 'utf8'))
  const b = parseJudge(fs.readFileSync(bPath, 'utf8'))
  const sha = new Map(JSON.parse(fs.readFileSync(wcPath, 'utf8')).rows.map((r) => [r.bundle_id, r.elements_sha256_before]))
  const { rows, agreed, disagreed } = mergeJudges(proposals, a, b, sha)
  const doc = {
    schema: 'vocaflow/play-series-plan@1',
    judges: [{ model: a.judge_model, at: a.judged_at, file: aPath }, { model: b.judge_model, at: b.judged_at, file: bPath }],
    summary: { proposed: proposals.proposals.length, agreed: agreed.length, disagreed: disagreed.length, rows: rows.length },
    agreed,
    disagreed,
    rows,
  }
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 1) + '\n')
  console.log(JSON.stringify(doc.summary))
}
