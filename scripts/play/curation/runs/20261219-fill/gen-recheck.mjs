// scripts/play/curation/runs/20261219-fill/gen-recheck.mjs
// 비율 교체로 뺀 6권 재판정(조정자 확인 요청 · 2026-12-19) → apply-recheck.json · changes-recheck.json. 읽기만 한다.
// 같은 시각 원문 정리(커밋 91ece6258 · scripts/play/today-prep/20261219/source-textfix-result.json)가 쪽 글을 고쳤다.
// 고쳐진 현재 쪽 글(DB illustrations.alt, 2026-12-19 재조회) 기준:
//   - 기록된 결함이 해소된 책 → 그 자리는 이미 4단계 책이 채웠으므로 제외는 유지하되 근거를 「비율 교체」로 바로잡는다
//     (marker = rebalance_20261219 — 20261217-rebalance 의 rebalance_20261217 와 같은 꼴, 이전 marker·근거는 excluded_prev 로 남긴다).
//   - 결함이 남은 책 → quality_20261219:text_damaged 유지, 재확인 기록만 더한다.
// 키 삭제 없음 — excluded·excluded_basis 값을 바꾸고 excluded_prev·excluded_recheck 를 더한다(apply.mjs absent = excluded_recheck).
// 실행: node scripts/play/curation/runs/20261219-fill/gen-recheck.mjs && node --tls-max-v1.2 scripts/play/curation/runs/20261219-fill/apply.mjs --ops apply-recheck.json
import fs from 'node:fs'
import path from 'node:path'

const D = path.resolve('scripts/play/curation/runs/20261219-fill')
const AT = '2026-12-19T20:00:00.000Z'
const APPROVAL = 'play-curation-20261219-fill'
const FIX = 'scripts/play/today-prep/20261219/source-textfix-result.json'
const ratio = new Map(JSON.parse(fs.readFileSync(path.join(D, 'ratio.json'), 'utf8')).items.map((x) => [x.id, x]))
const adds = JSON.parse(fs.readFileSync(path.join(D, 'changes.json'), 'utf8')).changes.filter((c) => c.op === 'add' && c.kind === 'ratio')
const byFill = (title) => adds.find((a) => a.fills.startsWith(title))
// [id, 결과(resolved|remains), 재확인 근거]
const X = [
  ['38ceb721-7061-417e-a224-bafe783e78ba', 'resolved', '원문 정리(91ece6258)로 3쪽 “two”... “THREE!”·5쪽 “Again!”·12쪽 “TEACHER!” 대사 등이 복원돼 기록된 대사 누락이 해소됐다(남은 것: 11쪽 글 없는 장면 쪽, 7쪽 “Again” 뒤 쉼표 없음 — 경미).'],
  ['b968a32d-1584-445c-9e26-8d6bd9b556b7', 'resolved', '원문 정리로 2쪽 “Wait for me!”·12쪽 “I had a good day.” 가 바로잡혀 기록된 어순·마침표 결함이 해소됐다(12쪽 중 5쪽은 글 없는 장면 쪽 — 결함 아님).'],
  ['dd23aaed-f90c-48f4-997e-1bacd97f103a', 'resolved', '원문 정리로 “This stone”·“Ga-Mohana really is a Hill of Wonders.” 가 복원돼 기록된 띄어쓰기·끊긴 끝 문장이 해소됐다(글 없는 장면 쪽 2).'],
  ['ea69e739-f365-49dc-af11-7bdbb0c26af3', 'resolved', '원문 정리로 8쪽 “h” 가 그림 속 대사(“I want a Nandi-sized glass submarine …”)로 복원됐다. 끝 쪽 “Draw your dreams here.” 활동 안내 1쪽은 (c) 미적용으로 남았으나 1쪽뿐이라 text_damaged(3쪽 이상) 기준에 못 미친다.'],
  ['26a80bc5-3d73-41ec-a9f2-623f781364e4', 'remains', '원문 정리로 쪽 번호(2/12~)는 지워졌으나 3~7쪽 본문 끝 덧셈식(1+3=4 · 4+5=9 · 9+7=16 · 16+9=25)과 11·12쪽 짝수·홀수 설명·문제 쪽이 (c) 미적용으로 남아 낭독 3쪽 이상이 깨진다 — text_damaged 유지.'],
  ['eb3680ba-b854-4a55-ad6c-01d92c7fc117', 'remains', '원문 정리 대상 밖(source-textfix-result.json 에 없음) — 17쪽·19쪽 문장 중복, “20 /22” 쪽 번호, Uncle Bear/Mr. Bear 혼재가 그대로 남았다 — text_damaged 유지.'],
]
const ops = [], changes = []
for (const [id, outcome, why] of X) {
  const r = ratio.get(id)
  const add = byFill(r.title)
  const prevMarker = `quality_20261219:${r.reason}`
  const recheck = { at: AT, review: 'ai_review', approval: APPROVAL, outcome, why, text_fix: FIX, text_fix_commit: '91ece6258', checked: 'library_books.illustrations.alt 2026-12-19 재조회', slot_filled_by: add ? { id: add.id, title: add.title, stage: add.stage } : null }
  if (outcome === 'resolved') {
    const marker = 'rebalance_20261219'
    ops.push({ id, absent: 'play_slate_p500.excluded_recheck', expect: { 'play_slate_p500.excluded': prevMarker },
      set: {
        'play_slate_p500.excluded': marker,
        'play_slate_p500.excluded_prev': { excluded: prevMarker, why: r.why, file: 'scripts/play/curation/runs/20261219-fill/ratio.json' },
        'play_slate_p500.excluded_basis': { at: AT, review: 'ai_review', approval: APPROVAL, reason: 'ratio_swap', ratio_restore: true, replaced_by: add?.id ?? null,
          why: `4단계 비율 복구 교체 — 원문 결함은 원문 정리(91ece6258)로 해소됐으나 그 자리를 이미 직접 검토·두 AI kids 판정을 통과한 4단계 책(${add?.title})이 채웠다. 품질 사유가 아니라 비율 교체다. ${why}`,
          file: 'scripts/play/curation/runs/20261219-fill/gen-recheck.mjs' },
        'play_slate_p500.excluded_recheck': recheck,
      } })
    changes.push({ op: 'relabel_exclusion', id, title: r.title, stage: r.stage, from: prevMarker, to: marker, replaced_by: add?.title, why })
  } else {
    ops.push({ id, absent: 'play_slate_p500.excluded_recheck', expect: { 'play_slate_p500.excluded': prevMarker }, set: { 'play_slate_p500.excluded_recheck': recheck } })
    changes.push({ op: 'keep_exclusion', id, title: r.title, stage: r.stage, marker: prevMarker, replaced_by: add?.title, why })
  }
}
fs.writeFileSync(path.join(D, 'apply-recheck.json'), JSON.stringify(ops, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'changes-recheck.json'), JSON.stringify({ at: AT, approval: APPROVAL, review: 'ai_review', changes }, null, 1) + '\n')
console.log(changes.map((c) => `${c.op} ${c.title} → ${c.to ?? c.marker} (자리: ${c.replaced_by})`).join('\n'))
