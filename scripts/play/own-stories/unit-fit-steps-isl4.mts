// scripts/play/own-stories/unit-fit-steps-isl4.mts
// 29차(2026-12-27) — 섬 4 유닛 맞춤 이야기의 낱말 범위. 구현 세션 초안 word-island.draft.ts(wordIslandDraft) 의 유닛별 실제 쓰인 낱말로
// unit-fit-steps-isl1-6.json(curriculum-plan 근사)의 섬 4 부분을 대신한다. 섬 1~3 끝 배운 낱말은 그 파일 island_end_learned.island3 그대로.
// 실행(통합 가지 apps/web 에서): node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json <이 파일> <출력.json>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { wordIslandDraft, wordIslandRole } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/word-island.draft'

const out = process.argv[2]
if (!out) throw new Error('출력 파일 경로가 필요하다')
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const base = JSON.parse(fs.readFileSync(path.join(here, 'unit-fit-steps-isl1-6.json'), 'utf8'))
const end3: string[] = base.steps.filter((s: { island: number }) => s.island === 3).at(-1)?.learned
if (end3?.length !== base.island_end_learned.island3) throw new Error('섬 3 끝 배운 낱말 수가 파일 기록과 다르다')
if (!Array.isArray(end3) || end3.length < 300) throw new Error('섬 3 끝 배운 낱말이 없다')

const draft = wordIslandDraft()
const learned = new Set(end3.map((w) => w.toLowerCase()))
const units = draft.specs.map((spec, i) => {
  const words = spec.words.map((w) => w.toLowerCase())
  const fresh = words.filter((w) => !learned.has(w))
  for (const w of words) learned.add(w)
  const review = spec.dayPlans.some((d) => d.objective.includes('되짚기') || d.objective.includes('다시')) && fresh.length === 0
  return {
    island: 4, unitInIsland: i + 1, unit: spec.id, title: spec.title, review,
    new_words: fresh,
    roles: Object.fromEntries(fresh.map((w) => [w, wordIslandRole(w)])),
    unit_words: words,
    learned_through: [...learned].sort(),
  }
})
const src = path.resolve(here, '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/word-island.draft.ts')
const payload = {
  source: 'word-island.draft.ts wordIslandDraft() spec.words (통합 가지 · 초안 · 발행 없음)',
  source_sha256: crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'),
  island3_end_learned: end3.length,
  made_at: new Date().toISOString(),
  units,
}
fs.writeFileSync(out, JSON.stringify(payload, null, 1) + '\n')
console.log(JSON.stringify({ out, units: units.length, new_total: units.reduce((a, u) => a + u.new_words.length, 0), end: learned.size, review: units.filter((u) => u.review).map((u) => u.unit) }))
