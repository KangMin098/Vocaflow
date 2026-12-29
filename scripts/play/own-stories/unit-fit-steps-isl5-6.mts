// scripts/play/own-stories/unit-fit-steps-isl5-6.mts
// 29차(2026-12-27) — 섬 5(문장 섬)·섬 6(이야기 섬) 유닛 맞춤 이야기의 낱말 범위. unit-fit-steps-isl4.mts 와 같은 방식:
//   구현 세션 초안 sentence-island.draft.ts(sentenceIslandDraft) · story-island.draft.ts(storyIslandDraft) 의 유닛별 실제 쓰인 낱말(spec.words)로
//   unit-fit-steps-isl1-6.json(curriculum-plan 근사)의 섬 5·6 부분을 대신한다. 섬 5 는 섬 4 끝(unit-fit-steps-isl4.json 마지막 유닛 learned_through)에서,
//   섬 6 은 섬 5 끝에서 잇는다. 유닛 순서 = 초안 specs 순서(= curriculum-plan.ts 의 그 섬 유닛 순서 · 발행 후보 꾸러미 islands[].levels[].unitIds 와 같은지 확인한다).
//   섬 4 와 다른 것(frame · bundle_words_match 는 기록만 · 사이트 워드는 낱말 범위를 바꾼다):
//     · frame = 그 유닛의 문형/글 갈래(curriculum-plan reader.pattern · focus). 섬 5 는 문형(I like ~. · Can you ~? …), 섬 6 은 글 갈래(인물 찾기 · 까닭 because …).
//     · 사이트 워드: spec.words 에는 사이트 워드가 없다(터뜨리기 sight-pop 풍선은 글자라 activityWords 에 안 잡힌다). 섬 4 범위(unit-fit-steps-isl4.json)는
//       그래서 what · where · how · have · he · she · will · because 같은 섬 4 사이트 워드를 뺀 채였고, 섬 5 문형(I have ~. · Where is ~? · How many ~?)을
//       쓸 수 없게 된다. 이 파일은 초안이 실제로 터뜨리기 정답으로 보여 준 사이트 워드(sight_popped)를 배운 낱말에 넣는다:
//       섬 4 30 유닛에서 터뜨린 것 전부(island4_sight_added)를 섬 5 첫 유닛 앞에, 섬 5 유닛마다 그 유닛에서 터뜨린 것을 그 유닛에. 섬 6 은 사이트 워드가 없다.
//       curriculum-plan sightWords 가운데 초안이 한 번도 터뜨리지 않은 것(예 yesterday · luck)은 넣지 않는다(sight_words 에 기록만).
//     · bundle_words_match = 발행 후보 꾸러미(*-release.bundle.json) units[].wordIds 와 spec.words 가 같은가(unit_words 는 spec.words + sight_popped).
// 실행(통합 가지 apps/web 에서): node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps-isl5-6.mts <출력.json>
// 읽기만(저장소 · DB · 네트워크 없음) · 재실행 안전(출력 파일만 덮어씀).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { sentenceIslandDraft, sentenceIslandRole } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/sentence-island.draft'
import { storyIslandDraft, storyIslandRole } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/story-island.draft'
import { wordIslandDraft } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/word-island.draft'
import { CURRICULUM_UNITS } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/curriculum-plan'

const out = process.argv[2]
if (!out) throw new Error('출력 파일 경로가 필요하다')
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const INTEG = path.resolve(here, '../../../../Vocaflow-play-integration')
const isl4 = JSON.parse(fs.readFileSync(path.join(here, 'unit-fit-steps-isl4.json'), 'utf8')) as { units: { unitInIsland: number; learned_through: string[] }[] }
const end4 = isl4.units.at(-1)?.learned_through
if (!Array.isArray(end4) || end4.length < 500 || isl4.units.length !== 30) throw new Error('섬 4 끝 배운 낱말이 없다(unit-fit-steps-isl4.json)')

type Bundle = { islands: { id: string; levels: { unitIds: string[] }[] }[]; units: { id: string; wordIds: string[] }[] }
const readBundle = (rel: string) => JSON.parse(fs.readFileSync(path.join(INTEG, rel), 'utf8')) as Bundle
const sha = (rel: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(INTEG, rel))).digest('hex')

type Spec = { id: string; title: string; words: string[]; dayPlans: { objective: string; activities: unknown[] }[] }
/** 초안이 터뜨리기(sight-pop) 정답으로 실제 보여 준 사이트 워드(소문자). */
const popped = (spec: Spec) => [...new Set(spec.dayPlans.flatMap((d) => (d.activities as { kind: string; answer?: string }[]).filter((a) => a.kind === 'sight-pop' && typeof a.answer === 'string').map((a) => a.answer!.toLowerCase())))]
const learned = new Set(end4.map((w) => w.toLowerCase()))
const island4Sight = [...new Set((wordIslandDraft().specs as Spec[]).flatMap(popped))].filter((w) => !learned.has(w)).sort()
for (const w of island4Sight) learned.add(w)
function islandUnits(island: 5 | 6, islandId: string, specs: Spec[], role: (w: string) => string, bundleFile: string) {
  const bundle = readBundle(bundleFile)
  const order = bundle.islands.find((i) => i.id === islandId)?.levels.flatMap((l) => l.unitIds) ?? []
  if (order.join() !== specs.map((s) => s.id).join()) throw new Error(`섬 ${island}: 초안 유닛 순서가 발행 후보 꾸러미와 다르다`)
  const bundleWords = new Map(bundle.units.map((u) => [u.id, [...u.wordIds].sort().join()]))
  return specs.map((spec, i) => {
    const plan = CURRICULUM_UNITS.find((u) => u.id === spec.id)
    if (!plan) throw new Error(`${spec.id}: curriculum-plan 에 없다`)
    const sight = popped(spec)
    const words = [...new Set([...spec.words.map((w) => w.toLowerCase()), ...sight])]
    const fresh = words.filter((w) => !learned.has(w))
    for (const w of words) learned.add(w)
    const review = spec.dayPlans.some((d) => d.objective.includes('되짚기') || d.objective.includes('다시')) && fresh.length === 0
    return {
      island, unitInIsland: i + 1, unit: spec.id, title: spec.title, kind: plan.kind, review,
      frame: plan.reader?.pattern ?? null, focus: plan.focus,
      sight_words: [...(plan.sightWords ?? [])],
      new_words: fresh,
      sight_popped: sight,
      roles: Object.fromEntries(fresh.map((w) => [w, sight.includes(w) ? 'sight' : role(w)])),
      unit_words: words,
      bundle_words_match: bundleWords.get(spec.id) === [...spec.words].sort().join(),
      learned_through: [...learned].sort(),
    }
  })
}
const units5 = islandUnits(5, 'sentence-island', sentenceIslandDraft().specs as Spec[], sentenceIslandRole, 'scripts/kids/sentence-island/sentence-island-release.bundle.json')
const end5 = learned.size
const units6 = islandUnits(6, 'story-island', storyIslandDraft().specs as Spec[], storyIslandRole, 'scripts/kids/story-island/story-island-release.bundle.json')
const SOURCES = [
  'apps/web/src/lib/play-content/sentence-island.draft.ts', 'apps/web/src/lib/play-content/sentence-island-words.ts',
  'apps/web/src/lib/play-content/story-island.draft.ts', 'apps/web/src/lib/play-content/story-island-words.ts',
  'apps/web/src/lib/play-content/curriculum-plan.ts', 'apps/web/src/lib/play-content/word-island.draft.ts',
  'scripts/kids/sentence-island/sentence-island-release.bundle.json', 'scripts/kids/story-island/story-island-release.bundle.json',
]
const payload = {
  source: 'sentence-island.draft.ts sentenceIslandDraft() · story-island.draft.ts storyIslandDraft() spec.words (통합 가지 · 초안 · 발행 없음)',
  source_sha256: Object.fromEntries(SOURCES.map((f) => [f, sha(f)])),
  island4_steps_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(here, 'unit-fit-steps-isl4.json'))).digest('hex'),
  island4_end_learned: end4.length,
  island4_sight_added: island4Sight,
  island5_end_learned: end5,
  island6_end_learned: learned.size,
  course_sentence_frames: { n: 'Look at the <word>.', v: 'I can <word>.', a: 'It is <word>.' },
  made_at: new Date().toISOString(),
  units: [...units5, ...units6],
}
fs.writeFileSync(out, JSON.stringify(payload, null, 1) + '\n')
const sum = (us: typeof units5) => ({ units: us.length, new_total: us.reduce((a, u) => a + u.new_words.length, 0), review: us.filter((u) => u.review).map((u) => u.unit), kind_review: us.filter((u) => u.kind === 'review').map((u) => u.unit), bundle_mismatch: us.filter((u) => !u.bundle_words_match).map((u) => u.unit) })
console.log(JSON.stringify({ out, island4_end: end4.length, island4_sight_added: island4Sight.length, island5: { ...sum(units5), end: end5 }, island6: { ...sum(units6), end: learned.size } }, null, 1))
