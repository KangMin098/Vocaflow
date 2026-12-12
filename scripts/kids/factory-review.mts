// scripts/kids/factory-review.mts
// 콘텐츠 공장 검수 CLI — /admin/play·/admin/quality 와 같은 factoryAction 경로(제작자와 다른 계정 검사·해시 결속 그대로).
// Run (apps/web): pnpm exec tsx --conditions=react-server --tsconfig tsconfig.json ../../scripts/kids/factory-review.mts <command> --draft <uuid> --actor <검수 uuid> ...
//   show                                          현재 개정·상태·명세 요약
//   age_band --decision approved|rejected --notes <20자 이상>
//   assemble                                       (제작 계정) 적합성 판정 뒤 5일·퀴즈 조립
//   publish                                        검수·iPad 가로·세로 미리보기 완료 뒤 발행(서버가 모든 관문 재확인)
//   judge --model claude|codex --notes <20자 이상> --checks word_picture,audio,unique_answers,child_safety,character_style (통과 항목만 나열)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
for (const line of fs.readFileSync(path.join(repository, 'apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const cmd = args[0]
const opt = (n: string) => { const i = args.indexOf(n); if (i < 0 || !args[i + 1]) throw new Error(`필요: ${n}`); return args[i + 1] }
const { factoryAction, getFactoryDraft } = await import('../../apps/web/src/lib/play-factory/server')
const draft = await getFactoryDraft(opt('--draft'))
if (cmd === 'show') {
  console.log(JSON.stringify({ id: draft.id, revision: draft.revision, state: draft.state, created_by: draft.created_by, manifest_sha256: draft.manifest_sha256, review: draft.spec.platformReview ?? null, spec: { id: draft.spec.id, title: draft.spec.title, words: draft.spec.words, days: draft.spec.dayPlans?.map((d) => ({ objective: d.objective, activities: d.activities.map((a) => a.kind) })) } }, null, 2))
  process.exit(0)
}
const actor = opt('--actor')
const base = { id: draft.id, revision: draft.revision }
let result: unknown
if (cmd === 'age_band') result = await factoryAction(actor, { ...base, action: 'age_band', decision: opt('--decision'), notes: opt('--notes') })
else if (cmd === 'publish') result = await factoryAction(actor, { ...base, action: 'publish' })
else if (cmd === 'assemble') result = await factoryAction(actor, { ...base, action: 'assemble', spec: draft.spec })
else if (cmd === 'judge') {
  const pass = new Set(opt('--checks').split(',').map((s) => s.trim()))
  const checks = Object.fromEntries(['word_picture', 'audio', 'unique_answers', 'child_safety', 'character_style'].map((k) => [k, pass.has(k)]))
  result = await factoryAction(actor, { ...base, action: 'judge', model: opt('--model'), notes: opt('--notes'), checks })
} else throw new Error('usage: show|age_band|assemble|judge|publish')
const r = result as { id: string; revision: number; state: string; manifest_sha256?: string }
console.log(`${cmd}: ${r.id} r${r.revision} ${r.state}${r.manifest_sha256 ? ' sha ' + r.manifest_sha256 : ''}`)
