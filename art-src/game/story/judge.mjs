// art-src/game/story/judge.mjs
// 이야기 쪽 그림 독립 판정 — 만들지 않은 Codex CLI(다른 세션·다른 모델)가 그림 파일만 보고 JUDGE_BRIEF.md 로 판정한다.
// 사용(art-src/game 에서): node story/judge.mjs <page id> <시도 k>
//   예: node story/judge.mjs story-unit-fit-sky-things-p1 1
// 결과: judge/story-<sid>-p<n>-r<k>.json (ledger.mjs 형식: 통과면 키 <id>, 실패면 <id>.r<k>) · 통과면 p<n>.rK.png → p<n>.png 복사.
// 재실행 안전: 같은 k 를 다시 돌리면 그 판정 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { STORY_PAGES, CHAIN, REFS, pageId } from './story-prompts.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const page = STORY_PAGES.find((p) => pageId(p) === id)
if (!page || !k) throw new Error('사용: judge.mjs <page id> <k>')
const [sid, , n, text] = page
const attempt = `story/${sid}/p${n}.r${k}.png`
if (!fs.existsSync(path.join(GAME, attempt))) throw new Error(`없음: ${attempt}`)
const chain = CHAIN[`${sid}-p${n}`]
const images = [attempt, ...REFS, ...(chain ? [`story/${chain}.png`] : [])]
const brief = fs.readFileSync(path.join(GAME, 'story/JUDGE_BRIEF.md'), 'utf8')
const prompt = `${brief}\n\n---\n판정할 그림: 첫째 첨부 이미지(${attempt}).\n둘째~넷째 첨부: 기준 재료 ${REFS.join(', ')}.${chain ? `\n다섯째 첨부: 같은 이야기 앞 쪽 통과 그림 story/${chain}.png (같은 대상 일관성 참고).` : ''}\n이 쪽의 문장: "${text}"\n\n명령을 실행하거나 파일을 쓰지 말고, 위 형식의 JSON 하나만 답한다.`
const tmp = path.join(GAME, 'story', `.judge-${id}-r${k}.txt`)
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, '-o', tmp, ...images.flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const raw = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
fs.rmSync(tmp, { force: true })
const m = raw.match(/\{[\s\S]*\}/)
if (!m) { console.error(`판정 실패(출력 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
const v = JSON.parse(m[0])
const c = v.checks ?? {}
const six = ['paper', 'match', 'pip', 'no-text', 'original', 'edges']
const pass = six.every((x) => c[x] === true) && c.sentence === true
const verdict = pass ? 'pass' : 'fail'
const key = pass ? id : `${id}.r${k}`
const out = { [key]: { verdict, checks: c, count: v.count ?? null, fix: pass ? null : v.fix || null, note: v.note ?? '', judged_verdict: v.verdict }, _meta: { judge: 'codex-cli-independent (ai_review)', round: `story-r${k}`, date: new Date().toISOString().slice(0, 10) } }
fs.writeFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
if (pass) fs.copyFileSync(path.join(GAME, attempt), path.join(GAME, `story/${sid}/p${n}.png`))
console.log(JSON.stringify({ id, k, verdict, fix: out[key].fix, note: out[key].note }))
