import fs from 'node:fs'
const { made_at, summary: S, rows } = JSON.parse(fs.readFileSync('./narration-progress-isl23.json', 'utf8'))
const est = (r) => r.status === '낭독 중' ? (r.est_no_fail === r.est_with_fix_ratio ? `${r.est_no_fail} run` : `${r.est_no_fail} run (고침 넣으면 ${r.est_with_fix_ratio})`) : r.status.startsWith('막힘') ? '어림 못함' : '—'
const why = (r) => r.blocked ? r.blocked_why.join('·') : r.status === '막힘(배치 길)' ? `배치 길 책 — 대화형 run 이 건너뜀 · 고침 ${r.batch_lane_queued_fix}${r.batch_lane_fix_why.length ? ` (${r.batch_lane_fix_why.join('·')})` : ''}` : ''
const L = []
L.push('# 섬 2·3 유닛 맞춤 이야기 — 개발 안 열린 책 낭독 진행 · 남은 날(23차-2)', '')
L.push(`만든 때 ${made_at} · 읽기만(DB 조회 · 대기열/장부 파일 읽기 · 쓰기 0). 스크립트 \`narration-progress-isl23.mjs\` · 숫자 \`narration-progress-isl23.json\`.`, '')
L.push('## 표 — 열리지 않은 책', '')
L.push('| 섬·유닛 | 제목 | book_id | 문장 수 | 클립 있는 문장 clear / story | 대기 요청 production / fix | 막힘 | 예상 끝나는 날 | 상태 |', '|---|---|---|---|---|---|---|---|---|')
for (const r of rows.filter((r) => r.status !== '열림')) {
  if (!r.book_id) { L.push(`| 섬${r.island}-${r.unitNo} | ${r.title} | — | — | — | — | — | — | 이야기 없음(설계 예외 · 22차) |`); continue }
  const qp = r.queued_production + r.batch_lane_queued_production, qf = r.queued_fix + r.batch_lane_queued_fix
  L.push(`| 섬${r.island}-${r.unitNo} | ${r.title}${r.unitNo === 8 && r.island === 2 ? ' (21차 내림)' : ''} | ${r.book_id.slice(0, 8)} | ${r.sentences} | ${r.clip_clear} / ${r.clip_story} | ${qp} / ${qf} | ${why(r) || '—'} | ${est(r)} | ${r.status} |`)
}
const tot = (isl) => { const n = rows.filter((r) => r.island === isl && r.book_id && r.status !== '열림'); const s = (k) => n.reduce((a, r) => a + (r[k] || 0), 0); const c = (st) => rows.filter((r) => r.island === isl && r.status === st).length
  return `| 섬 ${isl} | ${rows.filter((r) => r.island === isl).length} | ${c('열림')} | ${n.length} | ${c('낭독 중')} | ${c('막힘(배치 길)')} | ${c('이야기 없음(설계 예외)')} | ${s('sentences')} | ${s('clip_clear')} (빠짐 ${s('sentences') - s('clip_clear')}) | ${s('queued_production')} / ${s('queued_fix')} | ${s('batch_lane_queued_fix')} |` }
L.push('', '## 합계', '', '| 섬 | 유닛 | 열림 | 안 열린 책 | 낭독 중 | 막힘(배치 길) | 이야기 없음 | 안 열린 책 문장 | clear 클립 있는 문장 | 대화형 대기 production / fix | 배치 길 대기 fix |', '|---|---|---|---|---|---|---|---|---|---|---|', tot(2), tot(3))
L.push('', '## 어림의 가정(실측 아님)', '')
L.push(`- 첫 run = **${S.start_run}**(한도 날 2026-12-24 몫은 이미 다 씀 — 생산 70 + 고침 20). 하루 ${S.per_day}요청 · 생산·고침 한 줄 · 차례 = \`book-order.json\`(sha ${S.files.book_order_sha.slice(0, 8)}…) 비교기 → priority → added → id(실행기 \`pickToday\` 와 같은 정렬). 무리(group) 몫·429·받아 적기 멈춤은 넣지 않음.`)
L.push(`- 대기열 queued 전체 ${S.queued_all_states_incl_test} = 대화형 run 이 보낼 것 ${S.queued_total} + 배치 길 책 요청 ${S.batch_lane_queued_excluded}(\`run.mjs:69\` 가 건너뜀) + 시험 1. 대화형 ${S.queued_total} 은 실패 없으면 ${S.last_day_no_fail} run, 실측 고침 비율 ${S.fix_ratio} 를 곱하면 ${S.last_day_with_fix_ratio} run 에 끝.`)
L.push('- 「예상 끝나는 날」= 그 책의 마지막 대기 요청이 보내지는 run 날(17:00 시작). 통과해 클립이 생긴 뒤에도 publish(꾸러미 narration_v2) → 관문 → 개발 발행은 따로(승인) — 그날 열린다는 뜻이 아님.')
L.push('- 「고침 넣으면」= 요청마다 실측 고침 비율만큼 몫을 더 쓴다고 본 날. 실제 실패한 문장의 다시 하기 횟수는 모름.')
L.push('- story 0: 이 책들은 또렷한 벌(clear)만 요청됨 — 이야기 벌(story) 요청은 대기열에 없다(열린 책도 story 0 · 관문은 clear 만 봄).')
L.push('', '## 막힘(배치 길) — 날짜를 못 냄', '')
L.push('- 19차 책 길 판정(보완 10.2, `q.book_lanes` lane=batch · 12-24 23:17)으로 배치 길에 놓인 책이다. 대화형 run 은 배치 길 책의 요청(고침 포함)을 보내지 않으므로 하루 90 셈에 들어가지 않는다. 대기열 blocked 상태는 0.')
L.push('- 23차 표의 「섬 2·3 유닛 맞춤 이야기는 처음부터 대화형이라 해당 없음」과 다르다 — 지금 대기열 파일에서는 섬 2·3 57편 중 34편이 batch(열린 11 · 안 열린 23), 대화형 23.')
L.push('- 풀려면 ① 배치 실행을 다시 걸거나 ② 그 책들을 대화형 길로 옮겨야 한다(대기열 파일 쓰기 · 결정 필요). ②로 옮기면 차례상 섬 2·3 요청(대화형 41 + 배치 32 = 73)이 앞쪽(앞에 16요청)이라 계산상 12-25 run 한 번(89/90)에 들어간다 — 실패 없을 때.')
fs.writeFileSync('./narration-progress-isl23.md', L.join('\n') + '\n')
