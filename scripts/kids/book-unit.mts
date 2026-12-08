// scripts/kids/book-unit.mts
// 어댑트한 책 활동을 기존 유닛의 5일 수업에 넣은 공장 명세를 만들고, 콘텐츠 공장으로 저장·조립한다(제작 계정).
// Run (apps/web): pnpm exec tsx --conditions=react-server --tsconfig tsconfig.json ../../scripts/kids/book-unit.mts \
//   --adaptation ../../scripts/kids/book-adaptations/<slug>.json --unit colors --id <spec id> --title <제목> --actor <제작 uuid> [--commit]
// 1일 차의 기존 book 활동을 이 책으로 바꾼다(다른 날은 원천 유닛 그대로 재사용). 퀴즈는 원천 유닛 퀴즈 재사용.
// 검수(적합성·AI 판정)·패드 미리보기·발행은 기존 /admin/play·/admin/quality 경로에서 다른 계정이 한다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
for (const line of fs.readFileSync(path.join(repository, 'apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const opt = (n: string) => { const i = args.indexOf(n); if (i < 0 || !args[i + 1]) throw new Error(`필요: ${n}`); return args[i + 1] }
const { KIDS_COURSES, KIDS_UNITS } = await import('../../apps/web/src/app/kids/_data/catalog')
const { activityWords } = await import('../../apps/web/src/components/kids/contracts')
const { parsePlayUnitSpec } = await import('../../apps/web/src/lib/play-factory/model')

const adaptation = JSON.parse(fs.readFileSync(path.resolve(opt('--adaptation')), 'utf8'))
const unitId = opt('--unit')
const unit = KIDS_UNITS.find((u) => u.id === unitId || u.id.startsWith(unitId))
if (!unit) throw new Error(`유닛 없음: ${unitId}`)
const courses = unit.courseIds.map((id) => KIDS_COURSES.find((c) => c.id === id)!).filter(Boolean)
if (courses.length !== 5) throw new Error('원천 유닛은 5일이어야 한다')
const book = adaptation.activity
const dayPlans = courses.map((c, day) => {
  const activities = c.activities.map((a) => structuredClone(a))
  if (day === 0) {
    const at = activities.findIndex((a) => a.kind === 'book')
    if (at >= 0) activities[at] = book
    else if (activities.length < 7) activities.push(book)
    else throw new Error('1일 차에 책을 넣을 자리가 없다')
  }
  return { objective: day === 0 ? `${c.title} · 그림책 「${adaptation.title}」 듣기` : c.title, activities }
})
const words = [...new Set([...unit.wordIds, ...dayPlans.flatMap((d) => d.activities.flatMap(activityWords).map((w) => w.word))])]
const spec = parsePlayUnitSpec({
  id: opt('--id'), title: opt('--title'), islandId: 'sound-island', levelId: 'sound-level-1', levelOrder: KIDS_UNITS.length + 1, vLevel: 0,
  sourceUnitId: unit.id, words, sourceRefs: [{ kind: 'book', id: adaptation.book_id }], dayPlans,
})
const out = path.join(repository, 'scripts/kids/book-units', `${spec.id}.json`)
fs.writeFileSync(out, JSON.stringify(spec, null, 2) + '\n')
console.log(`명세: ${out} · 5일 · 낱말 ${words.length}개`)
if (!args.includes('--commit')) process.exit(0)
const { factoryAction } = await import('../../apps/web/src/lib/play-factory/server')
const actor = opt('--actor')
const saved = await factoryAction(actor, { action: 'save', spec }) as { id: string; revision: number }
console.log(`저장: ${saved.id} r${saved.revision}`)
const assembled = await factoryAction(actor, { action: 'assemble', id: saved.id, revision: saved.revision, spec }) as { id: string; revision: number; state: string; manifest_sha256: string }
console.log(`조립: ${assembled.id} r${assembled.revision} ${assembled.state} sha ${assembled.manifest_sha256}`)
