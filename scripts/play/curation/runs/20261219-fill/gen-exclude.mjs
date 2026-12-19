// scripts/play/curation/runs/20261219-fill/gen-exclude.mjs
// 선정표 제외 표시 6권(2026-12-19 사용자 승인 (B), 삭제 아님) → apply-exclude.json · changes-exclude.json.
// 형식은 20261219-replace/gen2.mjs 와 같다: play_slate_p500.excluded = quality_20261219:<사유> + excluded_basis(키 추가만).
// 근거: 20261219-sourcing/plan.json needs.recommended_exclusions · additional_same_basis_exclusions,
//       적용 직전 library_books.curation_metadata.attribution.text 를 DB 에서 다시 읽어 크레디트 확인(credit_checked).
// 읽기만 한다(DB 쓰기는 apply.mjs --ops apply-exclude.json).
// 실행: node scripts/play/curation/runs/20261219-fill/gen-exclude.mjs
import fs from 'node:fs'
import path from 'node:path'

const D = path.resolve('scripts/play/curation/runs/20261219-fill')
const AT = '2026-12-19T16:00:00.000Z'
const APPROVAL = 'play-curation-20261219-fill'
const PLAN = 'scripts/play/curation/runs/20261219-sourcing/plan.json'
// [id, 제목, 사유, 근거, DB 에서 다시 확인한 크레디트 구절, 칸]
const X = [
  ['ff645f6e-3b02-4bd5-b154-ff1db929ba52', 'Reitumetse teaches her mother about AI', 'rights_suspect',
    '출처 표기에 「illustrated by AI Gemini」 — 삽화가 생성형 AI 산출물로 명시(© African Storybook Initiative 2026). 생성형 그림 제외 기준·AI 산출물의 CC BY 원저작 근거 약함. review-fixes-s4 open_notes 「그림이 AI 생성풍」과 일치(원서 ready 는 그대로)',
    'illustrated by AI Gemini', { stage: 4, type: 'info', stem: false }],
  ['6158b723-82ae-464e-afd2-7ffbc479ea1d', 'Anton goes to school', 'rights_suspect',
    '출처 표기에 「illustrated by AI Gemini」(© African Storybook Initiative 2025) — 생성형 AI 삽화 크레디트. 같은 근거로 제외된 Ama and the Golden River(Hailuo AI)와 일관(원서 ready 는 그대로)',
    'illustrated by AI Gemini', { stage: 3, type: 'story', stem: false }],
  ['8930eb45-b561-4949-8eef-d5e89f31137a', 'Adjoa and the Magic Bubble', 'rights_suspect',
    '출처 표기에 「illustrated by AI Gemini」(© African Storybook Initiative 2026) — 생성형 AI 삽화 크레디트(원서 ready 는 그대로)',
    'illustrated by AI Gemini', { stage: 3, type: 'story', stem: false }],
  ['8bff431a-7376-4213-82af-94bba46c3020', 'Amahi gets a Library', 'rights_suspect',
    '출처 표기에 「illustrated by Evans Korletey-Tene, Meta AI」(© African Storybook Initiative 2026) — 생성형 AI(Meta AI) 삽화 크레디트(원서 ready 는 그대로)',
    'Meta AI', { stage: 3, type: 'story', stem: false }],
  ['d7fbca52-f443-4171-8950-f715744cf912', 'Who is following Orok?', 'rights_suspect',
    '출처 표기에 「illustrated by AI Gemini」(© African Storybook Initiative 2026) — 생성형 AI 삽화 크레디트(원서 ready 는 그대로)',
    'illustrated by AI Gemini', { stage: 2, type: 'story', stem: false }],
  ['475d9b8c-d563-4cca-a37f-599f51363613', 'Why do we need bees?', 'content_unfit',
    '권리는 문제없음(CC BY 4.0 · Pratham Books images). 그러나 Why Do Bees Buzz? 삽화를 재사용한 판으로 본문의 남매가 그림에 없고 맞는 쪽이 5·6·8쪽 정도뿐(글-그림 불일치, review-fixes-s4 open_notes 16). 같은 삽화 책 Why Do Bees Buzz?(0b36c65c, 활성 4단계 info STEM why)와 중복(원서 ready 는 그대로)',
    'Pratham Books (images)', { stage: 4, type: 'info', stem: true }],
]
const ops = [], changes = []
for (const [id, title, reason, why, credit, slot] of X) {
  const marker = `quality_20261219:${reason}`
  ops.push({ id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present', 'play_slate_p500.stage': slot.stage },
    set: { 'play_slate_p500.excluded': marker, 'play_slate_p500.excluded_basis': { at: AT, review: 'ai_review', approval: APPROVAL, reason, why,
      credit_checked: { field: 'library_books.curation_metadata.attribution.text', contains: credit, at: '2026-12-19' }, file: 'scripts/play/curation/runs/20261219-fill/gen-exclude.mjs', source_review: PLAN } } })
  changes.push({ op: 'exclude', id, title, source: 'african_storybook', ...slot, reason: marker, why })
}
fs.writeFileSync(path.join(D, 'apply-exclude.json'), JSON.stringify(ops, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'changes-exclude.json'), JSON.stringify({ at: AT, approval: APPROVAL, review: 'ai_review', changes }, null, 1) + '\n')
console.log(changes.map((c) => `${c.op} ${c.title} st${c.stage} ${c.type}${c.stem ? ' stem' : ''} ${c.reason}`).join('\n'))
