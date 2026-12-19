// scripts/play/curation/runs/20261219-replace/gen2.mjs
// 2차 제외 — 조정자 전달 s3 검수 반영(커밋 68301eb64, today-prep/20261219/review-fixes-s3.json) 근거로 2권을 더 뺀다 → apply-2.json · changes-2.json.
// 1차(apply.json)는 이미 적용됨 — 보충 후보 풀이 비어 이번 2칸은 채우지 않는다. 발행 상태는 그대로(선정표 키만 더함).
// 실행: node scripts/play/curation/runs/20261219-replace/gen2.mjs && node --tls-max-v1.2 scripts/play/curation/runs/20261219-replace/apply.mjs --ops apply-2.json
import fs from 'node:fs'
import path from 'node:path'
const D = path.resolve('scripts/play/curation/runs/20261219-replace')
const T = new Map(JSON.parse(fs.readFileSync(path.join(D, 'targets.json'), 'utf8')).targets.map((t) => [t.id, t]))
const AT = '2026-12-19T14:00:00.000Z'
const APPROVAL = 'play-curation-20261219-replace'
const X = [
  ['4922e16a-0030-4027-afeb-4843e414758a', 'content_unfit', '설명형 논픽션으로 쪽 글이 길고(쪽당 400~1,075자, 전체 약 1,600낱말) 3단계에 어렵다(hypertext·CERN·Internet 정의), p5 한 문장 416자, 글 있는 삽화 여러 쪽이 거의 빈 여백 — verify-b 의 4단계 재판정 권고 대신 review-fixes-s3 근거로 제외(원서 발행은 그대로)'],
  ['ce7fe65c-ca85-444d-ba99-61c9dab36354', 'content_unfit', '코 파기(2쪽)·침 뱉기(4·6쪽)·노상 용변(9·10·16·18·21쪽)·paan 침(14쪽) 표현이 여러 쪽 본문에 흩어져 질문 회피로 해결되지 않고 낭독에 남는다. 11쪽 등 글 있는 삽화가 펼침면 조각(거의 빈 여백) — 1차 남김 판단을 뒤집어 제외(원서 발행은 그대로)'],
]
const ops = [], changes = []
for (const [id, reason, why] of X) {
  const t = T.get(id)
  const marker = `quality_20261219:${reason}`
  ops.push({ id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present' },
    set: { 'play_slate_p500.excluded': marker, 'play_slate_p500.excluded_basis': { at: AT, review: 'ai_review', approval: APPROVAL, reason, why, file: 'scripts/play/curation/runs/20261219-replace/gen2.mjs', source_review: 'scripts/play/today-prep/20261219/review-fixes-s3.json' } } })
  changes.push({ op: 'exclude', id, title: t.title, status: t.status, source: t.source, stage: t.slate.stage, type: t.slate.type, stem: t.slate.stem, reason: marker, why, unfilled: true })
}
fs.writeFileSync(path.join(D, 'apply-2.json'), JSON.stringify(ops, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'changes-2.json'), JSON.stringify({ at: AT, approval: APPROVAL, review: 'ai_review', changes }, null, 1) + '\n')
console.log(changes.map((c) => `${c.op} ${c.title} st${c.stage}`))
