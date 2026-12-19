// scripts/play/curation/runs/20261219-fill/gen.mjs
// 빈 칸 채우기 + 4단계 비율 교체안 → apply.json · changes.json. 읽기만 한다(DB 쓰기는 apply.mjs).
// 입력: cand-input.json(받은 책 · 권리 검사) · cand-review-1~3.json(Claude 직접 검토 — 그림·본문) · judge-codex.json(Codex 나이대 판정)
//      · slots.json(빈 칸 14 = 20261219-replace 미충원 8 + 이번 제외 6) · ratio.json(비율 교체 대상 — 약한 것으로 기록된 책만, 근거 포함)
// 채택 = 직접 검토 use=true · 권리 문제 없음 · 글 조건 · ready/published · Claude kids + Codex kids(kid_judge_replace_20261219).
// 짝짓기는 20261219-replace/gen.mjs 와 같다(1차 같은 단계, STEM 후보가 STEM 칸 먼저 · 2차 가까운 단계).
// 빈 칸을 다 채우고 남은 채택 4단계 책은 ratio.json 의 약한 책 순서대로 교체한다(약한 책이 없으면 넣지 않는다 — 500 유지).
// 실행: node scripts/play/curation/runs/20261219-fill/gen.mjs
import fs from 'node:fs'
import path from 'node:path'

const D = path.resolve('scripts/play/curation/runs/20261219-fill')
const J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))
const AT = '2026-12-19T18:00:00.000Z'
const APPROVAL = 'play-curation-20261219-fill'
const cin = new Map(J('cand-input.json').items.map((x) => [x.id, x]))
const rev = ['cand-review-1.json', 'cand-review-2.json', 'cand-review-3.json'].filter((f) => fs.existsSync(path.join(D, f))).flatMap((f) => J(f).items.map((x) => ({ ...x, file: f })))
const codex = new Map(J('judge-codex.json').map((x) => [x.id, x]))
const slots = J('slots.json').slots.map((s) => ({ ...s }))
const ratio = J('ratio.json').items

const ops = [], changes = [], use = []
for (const c of cin.values()) {
  const r = rev.find((x) => x.id === c.id)
  const b = codex.get(c.id)
  const why = []
  if (!r) why.push('no_claude_review')
  else if (!r.use) why.push(`claude_review:${r.reason ?? 'use=false'}`)
  if (c.rightsIssues.length) why.push(`rights:${c.rightsIssues.join('|')}`)
  if (!['ready', 'published'].includes(c.status)) why.push(`status:${c.status}`)
  if (!c.textOk) why.push('text_shape')
  if (r && r.kid_band !== 'kids') why.push(`claude_kids:${r.kid_band}`)
  if (b?.verdict !== 'kids') why.push(`codex_kids:${b?.verdict ?? 'none'}`)
  if (why.length) { changes.push({ op: 'reject_candidate', id: c.id, title: c.title, source: c.source, stage_rule: c.plan?.stage_rule, why: why.join(', '), review: r?.why ?? null, codex: b?.reasons ?? null }); continue }
  const judge = { at: AT, agree: 'kids', review: 'ai_review', approval: APPROVAL,
    claude: { actor: 'ai:claude-subagent:fill-review', ai_model: 'claude-opus-5-5', review: 'ai_review', verdict: r.kid_band, reasons: r.why, pictures_seen: r.pictures_seen ?? [], file: `scripts/play/curation/runs/20261219-fill/${r.file}` },
    codex: { actor: 'ai:codex-cli:kid-judge', ai_model: 'codex', model: 'gpt-6.3-astra', review: 'ai_review', verdict: b.verdict, reasons: b.reasons, flag_pages: b.flag_pages ?? [], file: 'scripts/play/curation/runs/20261219-fill/judge-codex.json' } }
  use.push({ r, c, judge })
}

const pairs = []
// STEM 칸 보존을 유형보다 앞세운다(직전 교체는 유형 2·STEM 1 — 이번 후보는 대부분 story 라 STEM 이야기가 STEM 정보 칸을 잡게 한다).
const score = (s, u) => (s.stage === u.r.stage ? 0 : 10 * Math.abs(s.stage - u.r.stage)) + (s.type === u.r.type ? 0 : 2) + (s.stem === !!u.r.stem ? 0 : 3)
// 4단계 후보를 먼저(비율), 그 안에서 STEM 먼저 — 같은 단계 칸만 1차, 가까운 단계 2차.
const queue = [...use].sort((a, b) => b.r.stage - a.r.stage || Number(!!b.r.stem) - Number(!!a.r.stem))
const free = [...slots]
for (const exact of [true, false]) {
  // 2차(가까운 단계)는 낮은 단계 후보부터 — 4단계 여분은 비율 교체에 남긴다.
  const order = exact ? queue : [...queue].sort((a, b) => a.r.stage - b.r.stage)
  for (const u of order.filter((x) => !pairs.some((p) => p.u === x))) {
    const cands = free.filter((s) => !exact || s.stage === u.r.stage)
    if (!cands.length) continue
    cands.sort((a, b) => score(a, u) - score(b, u))
    free.splice(free.indexOf(cands[0]), 1)
    pairs.push({ u, s: cands[0], kind: 'fill' })
  }
}
// 비율 교체 — 남은 채택 4단계 책만, ratio.json 의 약한 책과 1:1(근거가 기록된 책만).
const left4 = queue.filter((x) => !pairs.some((p) => p.u === x) && x.r.stage === 4)
const swaps = []
for (const u of left4) {
  const w = ratio[swaps.length]
  if (!w) break
  swaps.push({ u, w })
  pairs.push({ u, s: { id: w.id, title: w.title, stage: w.stage, type: w.type, stem: w.stem }, kind: 'ratio' })
  const marker = `quality_20261219:${w.reason}`
  ops.push({ id: w.id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present', 'play_slate_p500.stage': w.stage },
    set: { 'play_slate_p500.excluded': marker, 'play_slate_p500.excluded_basis': { at: AT, review: 'ai_review', approval: APPROVAL, reason: w.reason, why: w.why, ratio_restore: true, replaced_by: u.c.id,
      file: 'scripts/play/curation/runs/20261219-fill/ratio.json', source_review: w.source_review } } })
  changes.push({ op: 'exclude', id: w.id, title: w.title, stage: w.stage, type: w.type, stem: w.stem, reason: marker, why: w.why, ratio_restore: true })
}
for (const { u, s, kind } of pairs) {
  const { r, c, judge } = u
  ops.push({ id: c.id, absent: 'kid_judge_replace_20261219', set: { kid_judge_replace_20261219: judge } })
  if (c.age_band == null) ops.push({ id: c.id, age_band: 'kids' })
  const v = { at: AT, stem: !!r.stem, type: r.type, shelf: r.shelf, stage: r.stage, review: 'ai_review', approval: APPROVAL, stem_loop: r.stem ? r.stem_loop : null,
    basis: `fill_20261219:${r.file}+codex${kind === 'ratio' ? '+ratio' : ''}`, fills: s.id }
  ops.push({ id: c.id, absent: 'play_slate_p500', ready_kids: true, set: { play_slate_p500: v } })
  changes.push({ op: 'add', kind, id: c.id, title: c.title, source: c.source, status: c.status, word_count: c.word_count, stage: r.stage, type: r.type, stem: !!r.stem, stem_loop: r.stem ? r.stem_loop : null, shelf: r.shelf,
    fills: `${s.title} (st${s.stage} ${s.type}${s.stem ? ' stem' : ''})`, why: r.why })
}
const spare = queue.filter((x) => !pairs.some((p) => p.u === x)).map((x) => ({ id: x.c.id, title: x.c.title, stage: x.r.stage, type: x.r.type, stem: !!x.r.stem }))
fs.writeFileSync(path.join(D, 'apply.json'), JSON.stringify(ops, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'changes.json'), JSON.stringify({ at: AT, approval: APPROVAL, review: 'ai_review', slots: slots.length, filled: pairs.filter((p) => p.kind === 'fill').length, ratio_swaps: swaps.length,
  unfilled: free, spare_adopted: spare, rejected: changes.filter((c) => c.op === 'reject_candidate').length, changes }, null, 1) + '\n')
const cnt = (xs, f) => xs.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {})
console.log({ candidates: cin.size, adopted: use.length, filled: pairs.filter((p) => p.kind === 'fill').length, ratio: swaps.length, unfilled: free.length, spare: spare.length, ops: ops.length })
console.log('adopted', cnt(use, (u) => `${u.r.stage}:${u.r.type}${u.r.stem ? ':stem' : ''}`))
console.log('filled', cnt(pairs, (p) => `${p.kind} ${p.u.r.stage}:${p.u.r.type}${p.u.r.stem ? ':stem' : ''} → ${p.s.stage}:${p.s.type}${p.s.stem ? ':stem' : ''}`))
console.log('unfilled', cnt(free, (s) => `${s.stage}:${s.type}${s.stem ? ':stem' : ''}`), 'spare', spare.map((s) => `${s.title} st${s.stage}`))
