// art-src/game/words-isl3/judge.mjs
// 섬 3 급한 낱말 그림 생성 시트 독립 판정 — 만들지 않은 Codex CLI(다른 세션)가 시트 그림만 보고 칸마다 판정한다(ai_review).
// 사용(art-src/game 에서): node words-isl3/judge.mjs <생성 시트 id> <시도 k>   예: node words-isl3/judge.mjs isl3-gen-1 1
// 입력: words-isl3/_wip/<id>.r<k>.png(ChatGPT 원본) · 기준: 섬 2 기존 시트 두 장(그림체)
// 결과: judge/words-<id>-r<k>.json — 칸마다 pass/fail. 시트 전체 검사(style·grid·no-text)가 통과하면 통과 칸만 내보낼 수 있다(publish.mjs).
// 재실행 안전: 같은 k 를 다시 돌리면 그 판정 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { BATCHES, REFS, REDRAW, sceneOf } from './prompts.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const batch = BATCHES.find((s) => s.id === id)
if (!batch || !k) throw new Error('사용: judge.mjs <생성 시트 id> <k>')
const attempt = `words-isl3/_wip/${id}.r${k}.png`
if (!fs.existsSync(path.join(GAME, attempt))) throw new Error(`없음: ${attempt}`)
// 13회차 그림 규칙 1·2: 다시 그리기 시트는 칸마다 그리기 전 목록(보여야 할 것·없어야 할 것)과 어드민 항목(match·extra·kid_ok)을 함께 본다
const want = batch.words.map((w, i) => `${i + 1}. "${w}" — ${sceneOf(batch, w)}${batch.redraw ? `\n   보여야 할 것: ${REDRAW[w].must.join(' / ')}\n   없어야 할 것: ${REDRAW[w].not.join(' / ')} / 글자·숫자\n   앞 그림이 떨어진 까닭(이번엔 풀려야 함): ${REDRAW[w].why}` : ''}`)
const ADMIN = batch.redraw ? `\n칸마다 어드민 항목도 적는다: match(보여야 할 것을 모두 보이고 그 낱말이 그림만으로 떠오름 — 앞 그림이 떨어진 까닭이 풀렸는가 포함) · extra(없어야 할 것이나 장면에 없는 대상이 있으면 true) · kid_ok(아이에게 무섭거나 헷갈리는 것 없음). 칸 JSON 에 "match":bool,"extra":bool,"kid_ok":bool,"seen":["보인 대상"] 를 더한다. pass 는 (a)~(d) 와 match true·extra false·kid_ok true 가 모두 맞을 때만.` : ''
const prompt = `너는 어린이 영어 낱말 카드 그림의 독립 판정자다. 그림을 만들지 않았다. 첫째 첨부가 판정할 4×4 낱말 그림 시트, 둘째·셋째 첨부는 같은 앱의 기존 낱말 시트(그림체 기준)다.
칸은 왼쪽→오른쪽, 위→아래 차례다. 앞 ${batch.words.length}칸에 다음 장면이 있어야 한다${batch.words.length < 16 ? `(나머지 ${16 - batch.words.length}칸은 비어 있어야 한다)` : ''}:
${want.join('\n')}
칸마다 확인: (a) 장면 글이 말한 것이 모두 보이고 그 낱말이 그림만으로 떠오른다(예: kick 은 공이 발에서 떠나는 순간, alone 은 사람 없이 개 한 마리, goal 은 공 없는 골대, ship 은 돛 없는 배). (b) 장면 글에 없는 것이 크게 끼어들지 않는다. (c) 사람은 기준 시트처럼 단순한 점 눈의 학령기 아이·어른이고 아기가 아니며, 손·팔다리가 이상하게 붙지 않았다. (d) 글자·숫자·간판 글씨가 없다(물결 줄은 괜찮다).
${ADMIN}
시트 전체 확인: style(기준 시트처럼 검은 외곽선 없는 납작한 벡터·밝은 색·그라데이션 없음), grid(4×4 칸이 흰 여백으로 분명히 나뉘고 칸 경계를 넘는 그림이 없다), no-text.
JSON 하나만 답한다: {"cells":[{"word":"${batch.words[0]}","pass":true,${batch.redraw ? '"match":true,"extra":false,"kid_ok":true,"seen":["…"],' : ''}"note":"…","fix":null},…],"sheet":{"style":true,"grid":true,"no-text":true},"verdict":"pass|fail","fix":"실패 칸만 다시 그릴 때 고칠 것(영어 한두 문장, 칸 낱말을 밝혀)","note":"한 줄"}
명령을 실행하거나 파일을 쓰지 말 것.`
const tmp = path.join(GAME, 'words-isl3', `.judge-${id}-r${k}.txt`)
const images = [attempt, ...REFS]
const JUDGE_MODEL = process.env.JUDGE_MODEL || ''
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', ...(JUDGE_MODEL ? ['-m', JUDGE_MODEL] : []), '-C', GAME, '-o', tmp, ...images.flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const raw = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
try { fs.rmSync(tmp, { force: true }) } catch {}
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error(`판정 실패(JSON 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
const cells = (Array.isArray(v.cells) ? v.cells : []).slice(0, batch.words.length)
const s = v.sheet ?? {}
const sheetOk = ['style', 'grid', 'no-text'].every((x) => s[x] === true)
const adminOk = (c) => !batch.redraw || (c?.match === true && c?.extra === false && c?.kid_ok === true)
const passWords = sheetOk ? batch.words.filter((w, i) => cells[i]?.word === w && cells[i]?.pass === true && adminOk(cells[i])) : []
if (batch.redraw) cells.forEach((c, i) => { const w = batch.words[i]; if (c && REDRAW[w]) { c.must_show = REDRAW[w].must; c.must_not_show = REDRAW[w].not; c.why_redraw = REDRAW[w].why } })
const out = { sheet: id, k, verdict: passWords.length === batch.words.length ? 'pass' : 'fail', pass_words: passWords, cells, checks: s, fix: v.fix || null, note: v.note ?? '', judged_verdict: v.verdict, _meta: { judge: 'codex-cli-independent (ai_review)', model: JUDGE_MODEL || 'default', date: new Date().toISOString().slice(0, 10), image: attempt, image_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(GAME, attempt))).digest('hex'), ...(batch.redraw ? { table: 'r13-unified(cell checks+admin match·extra·kid_ok)' } : {}) } }
fs.writeFileSync(path.join(GAME, 'judge', `words-${id}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ id, k, verdict: out.verdict, pass: passWords.length, of: batch.words.length, fail: batch.words.filter((w) => !passWords.includes(w)), fix: out.fix }))
