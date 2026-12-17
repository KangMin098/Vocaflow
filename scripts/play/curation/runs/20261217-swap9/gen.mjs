// scripts/play/curation/runs/20261217-swap9/gen.mjs
// 선정표 9권 교체안 → apply.json · changes.json. 대상 9권 중 Under My Bed 는 내용 판단으로 남긴다(8권 교체).
// 실행: node scripts/play/curation/runs/20261217-swap9/gen.mjs
import fs from 'node:fs'
import path from 'node:path'
const D = path.resolve('scripts/play/curation/runs/20261217-swap9')
const T = JSON.parse(fs.readFileSync(path.join(D, 'targets.json'), 'utf8')).targets
const P = JSON.parse(fs.readFileSync(path.join(D, 'pool.json'), 'utf8'))
const AT = '2026-12-17T18:00:00.000Z'
const APPROVAL = 'play-curation-20261217-swap9'
const ops = [], changes = []
const EXCL = {
  '8e715a86': ['content_quality_20261217_swap9', '군대·전쟁·아버지 구타 장면, 본문이 쪽마다 잘린 조각 — 초등에 무겁고 읽기 흐름 깨짐'],
  '543cbe15': ['content_quality_20261217_swap9', '주인공 사망·장례 결말, 같은 쪽 본문 중복·문법 오류 — 초등에 무겁고 품질 낮음'],
  'e0cdb440': ['content_quality_20261217_swap9', '기근·아사(첫 죽음)·부패 서술, 앞뒤 잘린 조각 — 초등에 무겁고 정보책 형식 아님'],
  '3ea0de22': ['thin_text_20261217_swap9', '글 있는 쪽 8/14 · 35낱말 — 꾸러미 재료 부족'],
  '64cadb30': ['thin_text_20261217_swap9', '25낱말 — 꾸러미 재료 부족(발행 상태는 그대로)'],
  '40006440': ['thin_text_20261217_swap9', '글 있는 쪽 2/6 — 꾸러미 재료 부족'],
  '1cf94b85': ['thin_text_20261217_swap9', '1쪽 — 꾸러미 재료 부족'],
  '3b459e9f': ['thin_text_20261217_swap9', '글 있는 쪽 2/9 — 꾸러미 재료 부족'],
}
for (const t of T) {
  const e = EXCL[t.id.slice(0, 8)]
  if (!e) { changes.push({ op: 'keep', id: t.id, title: t.title, why: '본문 직접 읽음: 밤에 침대 밑 호랑이로 착각한 것이 노란·검은 스웨터였다는 가벼운 이야기, 엄마가 물을 줌 — 초등 적합, 이미 꾸러미 있음' }); continue }
  const op = { id: t.id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present' }, set: { 'play_slate_p500.excluded': e[0] } }
  if (t.status !== 'published') op.not_published = true
  ops.push(op)
  changes.push({ op: 'exclude', id: t.id, title: t.title, status: t.status, stage: t.slate.stage, type: t.slate.type, stem: t.slate.stem, reason: e[0], why: e[1] })
}
const ADD = [
  ['c7232226', 1, 'story', false, null, '이야기'], ['f82c355f', 1, 'story', false, null, '이야기'],
  ['6a2a278a', 1, 'info', false, null, '과학·자연'], ['0f7b5b0c', 2, 'info', false, null, '과학·자연'],
  ['b9a594ec', 4, 'story', false, null, '생활'], ['2ec1e781', 4, 'story', false, null, '이야기'], ['ab0ae0d8', 4, 'story', false, null, '이야기'],
  ['df514a71', 4, 'info', true, 'investigate', '생활'],
]
for (const [pre, stage, type, stem, loop, shelf] of ADD) {
  const p = P.find((x) => x.id.startsWith(pre))
  if (!p || p.agree !== 'kids' || p.dupTitle || !p.textOk) throw new Error(`bad pool ${pre}`)
  const v = { at: AT, stem, type, shelf, stage, review: 'ai_review', approval: APPROVAL, stem_loop: loop, basis: p.cand ? `candidates:${p.cand.run}+swap9` : 'pool_kid_judge_ai_agree_kids+word_count_v1+swap9' }
  ops.push({ id: p.id, absent: 'play_slate_p500', ready_kids: true, set: { play_slate_p500: v } })
  changes.push({ op: 'add', id: p.id, title: p.title, source: p.source, word_count: p.word_count, stage, type, stem })
}
fs.writeFileSync(path.join(D, 'apply.json'), JSON.stringify(ops, null, 1))
fs.writeFileSync(path.join(D, 'changes.json'), JSON.stringify({ changes }, null, 1))
console.log(changes.map((c) => [c.op, c.title, c.stage, c.type].join(' ')))
