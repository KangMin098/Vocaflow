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
import { ALL_PAGES, ALL_MASTERS as MASTERS, pageId, refsFor, isR8 } from './story-prompts.mjs'
import { masterFile } from './story-r8.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const page = ALL_PAGES.find((p) => pageId(p) === id)
if (!page || !k) throw new Error('사용: judge.mjs <page id> <k>')
const [sid, , n, text] = page
// 11회차: 작업 중 시도 그림은 story/_wip/<sid>/ — 통과해도 그 폴더의 p<n>.png 로만 복사하고(원화도 건드리지 않음) promote-wip.mjs 가 옮긴다
const WIPDIR = `story/_wip/${sid}`
const wip = fs.existsSync(path.join(GAME, WIPDIR, `p${n}.r${k}.png`))
const attempt = wip ? `${WIPDIR}/p${n}.r${k}.png` : `story/${sid}/p${n}.r${k}.png`
if (!fs.existsSync(path.join(GAME, attempt))) throw new Error(`없음: ${attempt}`)
const refs = refsFor(page)
const images = [attempt, ...refs]
// 8회차: 다섯째 첨부부터 원화·같은 책 앞 쪽 — 판정자에게 무엇인지 알린다
const extra = refs.slice(3).map((f, i) => `${i + 5}번째 첨부: ${f.startsWith('story/masters/') ? `원화(${path.basename(f, '.png')}) — 이 대상은 원화와 같은 모양·비율·색이어야 한다(문장이 다른 색을 말하면 그 색)` : `같은 책 앞 쪽 통과 그림 ${f} — 같은 인물·대상이 같아 보여야 한다`}`).join('\n')
const brief = fs.readFileSync(path.join(GAME, 'story/JUDGE_BRIEF.md'), 'utf8')
const prompt = `${brief}\n\n---\n판정할 그림: 첫째 첨부 이미지(${attempt}).\n둘째~넷째 첨부: 기준 재료 ${refs.slice(0, 3).join(', ')}.${extra ? `\n${extra}` : ''}\n이 쪽의 문장: "${text}"${isR8(page) ? `\n이 쪽의 장면 설계(무엇이 나와야 하는지 참고 — 판정 기준은 문장): ${page[4]}` : ''}\n\n명령을 실행하거나 파일을 쓰지 말고, 위 형식의 JSON 하나만 답한다.`
const tmp = path.join(GAME, 'story', `.judge-${id}-r${k}.txt`)
// 9회차: 쪽 판정은 작은 모델(JUDGE_MODEL, 예 gpt-6-luna)로 돌릴 수 있다. 비우면 기본 모델.
const JUDGE_MODEL = process.env.JUDGE_MODEL || ''
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', ...(JUDGE_MODEL ? ['-m', JUDGE_MODEL] : []), '-C', GAME, '-o', tmp, ...images.flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const raw = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
try { fs.rmSync(tmp, { force: true }) } catch {} // Windows: 끝난 직후 잠깐 잠겨 EPERM — 판정은 계속(임시 파일만 남음)
const m = raw.match(/\{[\s\S]*\}/)
if (!m) { console.error(`판정 실패(출력 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
// 출력 끝에 Codex 훅 안내 글이 붙어 탐욕 일치가 JSON 밖까지 잡을 때가 있다 — 첫 { 부터 뒤쪽 } 를 줄여 가며 처음 풀리는 JSON 을 쓴다
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error('판정 실패(JSON 해석 불가)'); process.exit(2) }
const c = v.checks ?? {}
const six = ['paper', 'match', 'pip', 'no-text', 'original', 'edges']
const pass = six.every((x) => c[x] === true) && c.sentence === true
const verdict = pass ? 'pass' : 'fail'
const key = pass ? id : `${id}.r${k}`
const out = { [key]: { verdict, checks: c, count: v.count ?? null, fix: pass ? null : v.fix || null, note: v.note ?? '', ...(v.gills !== undefined ? { gills: v.gills } : {}), ...(v.shoes !== undefined ? { shoes: v.shoes } : {}), ...(v.foot !== undefined ? { foot: v.foot } : {}), ...(v.hand !== undefined ? { hand: v.hand } : {}), judged_verdict: v.verdict }, _meta: { judge: 'codex-cli-independent (ai_review)', model: JUDGE_MODEL || 'default', round: `story-r${k}`, date: new Date().toISOString().slice(0, 10) } }
fs.writeFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
if (pass) fs.copyFileSync(path.join(GAME, attempt), path.join(GAME, wip ? `${WIPDIR}/p${n}.png` : `story/${sid}/p${n}.png`))
// 8회차: 새 낱말 원화의 원본 쪽이 통과하면 원화로 복사(얼린 원화는 건드리지 않는다)
if (pass && !wip) for (const [w, m] of Object.entries(MASTERS)) if (!m.frozen && m.from === `${sid}/p${n}`) fs.copyFileSync(path.join(GAME, attempt), path.join(GAME, masterFile(w)))
console.log(JSON.stringify({ id, k, verdict, fix: out[key].fix, note: out[key].note }))
