// art-src/game/I2/judge.mjs
// 섬 2 첫 묶음 독립 판정 — 만들지 않은 Codex CLI(다른 세션)가 그림만 보고 판정한다(ai_review). Codex 는 판정에만 쓴다.
// 사용(art-src/game 에서): node I2/judge.mjs <id> <시도 k>   예: node I2/judge.mjs island2-level-map 1
// 입력: I2/_wip/<id>.r<k>.png · 기준: 그 항목의 refs(바다 지도 섬 2 · 섬 1 안 지도 · 소품 기준)
// 결과: judge/i2-<id>-r<k>.json — 여섯 가지(paper·match·pip·no-text·original·edges) + fit(쓰임). 모두 참이면 pass.
// 재실행 안전: 같은 k 를 다시 돌리면 그 판정 파일만 덮어쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ITEMS } from './prompts.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const it = ITEMS.find((x) => x.id === id)
if (!it || !k) throw new Error('사용: judge.mjs <id> <k>')
const attempt = `I2/_wip/${id}.r${k}.png`
if (!fs.existsSync(path.join(GAME, attempt))) throw new Error(`없음: ${attempt}`)
const FIT = {
  'island2-landmark': '첫째 기준 그림(바다 지도의 섬 2) 꼭대기의 블록 탑·크레용과 같은 물건으로 보이는가(블록 다섯 층의 색 차례가 대체로 같고 크레용이 둘러섬) · 투명 바탕 단독 소품인가(섬 절벽·바다·부두·길 없음) · 가장자리가 깨끗한가',
  'island2-level-map': '첫째 기준(섬 2)의 섬으로 보이는가(블록 탑·크레용이 오른쪽 위 꼭대기) · 크림 길이 왼쪽 아래 부두에서 한 줄로 이어지는가(갈래·막다른 길 없음) · 다섯 구역이 서로 다르게 보이는가(모래·크레용 숲·블록 들·종이 개울과 다리·종이 언덕) · 길 위의 빈 둥근 자리가 대략 30곳(25~35면 참, 대략 세어 적는다) · 구역 끝 문 아치가 길 옆에 있고 자리를 가리지 않는가',
}[id]
const prompt = `너는 이 그림을 만들지 않은 독립 판정자다. 첫째 첨부가 판정할 그림(${attempt}), 나머지는 기준 그림(${it.refs.join(', ')})이다.
이 그림은 어린이 영어 게임(종이 공예 세계)의 「글자 섬」 ${id === 'island2-landmark' ? '상징물 소품' : '안 지도 바탕'}이다.
일곱 가지를 본다(4배 확대해서 글자·가장자리를 본다):
1 paper — 두꺼운 종이·카드 공예로 보이는가. 2 match — 빛·카메라·채도가 기준 그림과 같은 세계인가. 3 pip — 인물이 없어야 한다(없으면 true).
4 no-text — 글자·숫자·읽히는 기호·로고가 하나도 없는가(블록 면·크레용 몸통 포함 — 글자 섬이라 가장 엄하게 본다).
5 original — 기존 게임·만화·브랜드와 닮지 않았는가. 6 edges — 깨진 조각·잘린 물체·흰 테가 없는가.
7 fit — ${FIT}
JSON 하나만 답한다: {"verdict":"pass|fail","six":{"paper":true,"match":true,"pip":true,"no-text":true,"original":true,"edges":true},"fit":true,"counts":"(지도면 자리 수 등)","fix":"실패면 다시 그릴 때 프롬프트에 넣을 짧은 영어 고침","note":"한두 문장 근거"}
일곱 가지가 모두 참일 때만 pass. 명령을 실행하거나 파일을 쓰지 말 것.`
const tmp = path.join(GAME, 'I2', `.judge-${id}-r${k}.txt`)
const JUDGE_MODEL = process.env.JUDGE_MODEL || ''
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', ...(JUDGE_MODEL ? ['-m', JUDGE_MODEL] : []), '-C', GAME, '-o', tmp, ...[attempt, ...it.refs].flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const raw = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
try { fs.rmSync(tmp, { force: true }) } catch {}
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error(`판정 실패(JSON 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
const six = v.six ?? {}
const ok = ['paper', 'match', 'pip', 'no-text', 'original', 'edges'].every((x) => six[x] === true) && v.fit === true
const out = { [ok ? id : `${id}.r${k}`]: { ...v, verdict: ok ? 'pass' : 'fail', judged_verdict: v.verdict }, _meta: { judge: 'codex-cli-independent (ai_review)', model: JUDGE_MODEL || 'default', attempt, date: new Date().toISOString().slice(0, 10) } }
fs.writeFileSync(path.join(GAME, 'judge', `i2-${id}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ id, k, verdict: ok ? 'pass' : 'fail', counts: v.counts ?? null, fix: v.fix ?? null }))
