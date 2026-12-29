// art-src/game/words-isl2/judge.mjs
// 섬 2 낱말 그림 칸 시트 독립 판정 — 만들지 않은 Codex CLI(다른 세션)가 시트 그림만 보고 칸마다 판정한다(ai_review).
// 사용(art-src/game 에서): node words-isl2/judge.mjs <시트 id> <시도 k>   예: node words-isl2/judge.mjs isl2-extra-1 1
// 입력: words-isl2/_wip/<시트>.r<k>.sheet.png(compose.py 가 만든, 실제로 내보낼 합성 시트의 흰 바탕 미리보기) · 기준: 섬 2 기존 시트 두 장(그림체)
// 결과: judge/words-<시트>-r<k>.json — 모든 칸 pass 이고 시트 전체 검사 통과면 verdict pass
// 재실행 안전: 같은 k 를 다시 돌리면 그 판정 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { SHEETS, REFS, COLORS, NUMBERS } from './prompts.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const sheet = SHEETS.find((s) => s.id === id)
if (!sheet || !k) throw new Error('사용: judge.mjs <시트 id> <k>')
const attempt = `words-isl2/_wip/${id}.r${k}.sheet.png`
if (!fs.existsSync(path.join(GAME, attempt))) throw new Error(`없음: ${attempt}`)
const want = sheet.words.map((w, i) => {
  const c = COLORS.find(([x]) => x === w)
  return `${i + 1}. ${w} — ${c ? `한 가지 색(${c[1].split(' (')[0]}) 물감 덩어리 하나만` : `같은 노란 별 정확히 ${NUMBERS.find(([x]) => x === w)[1]}개`}`
})
const prompt = `너는 어린이 영어 낱말 카드 그림의 독립 판정자다. 그림을 만들지 않았다. 첫째 첨부가 판정할 4×4 낱말 그림 시트, 둘째·셋째 첨부는 같은 앱의 기존 낱말 시트(그림체 기준)다.
시트의 칸은 왼쪽→오른쪽, 위→아래 차례다. 앞 ${sheet.words.length}칸에 다음이 있어야 하고${sheet.words.length < 16 ? ` 나머지 ${16 - sheet.words.length}칸은 비어 있어야 한다` : ''}:
${want.join('\n')}
칸마다 확인: (a) 색 칸 — 그 색 하나가 분명하고 다른 색(그림자·같은 색의 진한 면은 허용)이나 다른 물건이 없다, 다른 색 칸과 같은 모양이다. 흰색 칸은 흰 덩어리가 회색 테두리로 흰 바탕에서 구분된다. (b) 수 칸 — 별을 하나씩 세어 정확히 그 개수이고, 별이 모두 같은 모양·크기·색이며 겹치지 않는다. (c) 글자·숫자·얼굴이 없다.
시트 전체 확인: style(기준 시트처럼 검은 외곽선 없는 납작한 벡터·밝은 색·그라데이션 없음), grid(4×4 칸이 흰 여백으로 분명히 나뉘고 칸 경계를 넘는 그림이 없다), background(순백 바탕), no-text.
JSON 하나만 답한다: {"cells":[{"word":"red","pass":true,"count":null,"note":"…"},…],"sheet":{"style":true,"grid":true,"background":true,"no-text":true},"verdict":"pass|fail","fix":"실패면 다음 시도에서 고칠 것(영어 한두 문장)","note":"한 줄"}
수 칸의 count 에는 네가 센 별 개수를 적는다. 명령을 실행하거나 파일을 쓰지 말 것.`
const tmp = path.join(GAME, 'words-isl2', `.judge-${id}-r${k}.txt`)
const images = [attempt, ...REFS]
const JUDGE_MODEL = process.env.JUDGE_MODEL || ''
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', ...(JUDGE_MODEL ? ['-m', JUDGE_MODEL] : []), '-C', GAME, '-o', tmp, ...images.flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const raw = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
try { fs.rmSync(tmp, { force: true }) } catch {}
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error(`판정 실패(JSON 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
const cells = Array.isArray(v.cells) ? v.cells : []
const s = v.sheet ?? {}
const cellsOk = cells.length >= sheet.words.length && sheet.words.every((w, i) => cells[i]?.pass === true && (!NUMBERS.some(([x]) => x === w) || Number(cells[i].count) === NUMBERS.find(([x]) => x === w)[1]))
const pass = cellsOk && ['style', 'grid', 'background', 'no-text'].every((x) => s[x] === true)
const out = { sheet: id, k, verdict: pass ? 'pass' : 'fail', cells, checks: s, fix: pass ? null : v.fix || null, note: v.note ?? '', judged_verdict: v.verdict, _meta: { judge: 'codex-cli-independent (ai_review)', model: JUDGE_MODEL || 'default', date: new Date().toISOString().slice(0, 10) } }
fs.writeFileSync(path.join(GAME, 'judge', `words-${id}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ id, k, verdict: out.verdict, fix: out.fix, note: out.note }))
