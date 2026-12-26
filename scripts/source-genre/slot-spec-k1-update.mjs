// scripts/source-genre/slot-spec-k1-update.mjs
//
// 자리 규격에 K1 탈락 까닭 되먹임(19:45 · _f/N_K1_FAILS.md) — 유형별 structure_req 에 새 코드를 더하고 basis 에 한 줄을 붙인다.
// 고치는 행: status = 'proposed' 만(confirmed 는 건드리지 않음 · 갱신 조건에도 status = proposed 를 건다).
// length_window 는 바꾸지 않는다(K1 까닭에 길이 탈락이 없음). 이미 코드가 있으면 건너뛴다(재실행 안전).
// 전제: 마이그레이션 20261122232000(새 코드 CHECK). 기본 dry-run(바뀔 행 목록 · 수). --commit 이면 고친다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/slot-spec-k1-update.mjs [--commit]

import { flag, serviceDb } from '../textbook/_bank.mjs'

export const K1_UPDATES = {
  order_choice: { add: ['unique_order_cue'], note: '둘째 차례도 성립해 탈락(k3n-k3ord · k3n-g2ord) → 단락마다 앞 단락 단서 하나' },
  insert: { add: ['single_antecedent_gap'], note: '다른 자리에도 들어가 탈락(k3n-k3ins · k3n-g2ins) → 지시 대상 하나 · 자리 앞뒤 단절' },
  implication: { add: ['no_adjacent_gloss'], note: '비유 앞뒤가 뜻을 풀어 표면 대응 12/14(implfit01) → 앞뒤 풀이 없음' },
  purpose: { add: ['purpose_not_surfaced'], note: '목적 문장 끝 노출로 표면 대응 · 고침(k3n-g2purp) → 목적 문장 그대로 노출 금지' },
  mood: { add: ['single_emotion_cue'], note: '선지 감정어 둘이 맞아 보여 고침(k3n-g2mood · k3mood) → 감정 단서 한 갈래' },
  grammar_choice: { add: ['grammatical_outside_underline'], note: '밑줄 밖 비문으로 탈락(k3n-gram · g2gram) → 밑줄 밖 비문 없음' },
  vocab_choice: { add: ['no_article_clue'], note: '관사 단서로 정답 노출(n-g1-20261122-v2d3) → 형태 단서 없음 · article-clue-check' },
}

const commit = flag('commit')
const db = await serviceDb()
const { data: rows, error } = await db.from('source_slot_spec').select('demand_source, band, item_type, structure_req, basis, status')
  .in('item_type', Object.keys(K1_UPDATES)).order('item_type').order('demand_source').order('band')
if (error) throw error

const plan = []
const skip = { confirmed: 0, already: 0 }
for (const r of rows) {
  if (r.status !== 'proposed') { skip.confirmed++; continue }
  const u = K1_UPDATES[r.item_type]
  const add = u.add.filter((c) => !r.structure_req.includes(c))
  if (!add.length) { skip.already++; continue }
  const basis = `${r.basis} · K1(19:45): ${u.note}`.slice(0, 1000)
  plan.push({ key: { demand_source: r.demand_source, band: r.band, item_type: r.item_type }, structure_req: [...r.structure_req, ...add], basis })
}
let updated = null
if (commit) {
  updated = 0
  for (const p of plan) {
    const { data, error: e } = await db.from('source_slot_spec').update({ structure_req: p.structure_req, basis: p.basis, updated_at: new Date().toISOString() })
      .match(p.key).eq('status', 'proposed').select('item_type')
    if (e) throw e
    updated += data.length
  }
}
const byType = {}
for (const p of plan) byType[p.key.item_type] = (byType[p.key.item_type] ?? 0) + 1
console.log(JSON.stringify({ commit, rows_seen: rows.length, to_update: plan.length, updated, skipped: skip, by_type: byType,
  sample: plan.slice(0, 1).map((p) => ({ ...p.key, structure_req: p.structure_req, basis_tail: p.basis.slice(-90) })) }, null, 1))
