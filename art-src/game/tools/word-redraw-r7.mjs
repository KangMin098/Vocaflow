// art-src/game/tools/word-redraw-r7.mjs
// 낱말 그림 한 장 다시 그리기(7회차 추가: book) — ChatGPT 웹이 만든 투명 바탕 원본을 낱말 그림 정본 형식(512×512 RGBA, 같은 여백)으로
// 맞추고, 만들지 않은 Codex CLI 가 W/JUDGE_BRIEF.md 일곱 가지(여섯 + confusable)로 판정한다.
// 사용(저장소 루트): node art-src/game/tools/word-redraw-r7.mjs <낱말> <원본 png(GAME 기준)> <시도 꼬리표>
// 결과: W/try-r7/<낱말>.<꼬리표>.512.png · judge/words-<낱말>-r7-<꼬리표>.json · 통과면 W/words/<낱말>.r7.png 와 judge/words-<낱말>-r7.json
// 재실행 안전(덮어씀). 앱 반영(words-build·webp)은 하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const [word, src, tag] = process.argv.slice(2)
if (!word || !src || !tag) throw new Error('사용: word-redraw-r7.mjs <낱말> <원본> <꼬리표>')

// 지금 정본과 같은 틀: 512×512, 대상 높이 ≈ 462(위 21 · 아래 29), 가로 가운데
const SIZE = 512, TOP = 21, BOX_H = 462, BOX_W = 460
// 생성 그림 가장자리의 옅은 번짐(알파 < 48)은 지운다 — 남기면 테두리 안개·여백 어긋남이 된다
const { data, info } = await sharp(path.join(GAME, src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
for (let i = 3; i < data.length; i += 4) if (data[i] < 48) data[i] = 0
const clean = () => sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  if (data[(y * info.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
}
if (x1 < 0) throw new Error('투명 바탕 아님 또는 빈 그림')
const opaqueCorners = [0, info.width - 1, (info.height - 1) * info.width, info.height * info.width - 1].filter((i) => data[i * 4 + 3] > 200).length
if (opaqueCorners >= 3) throw new Error('바탕이 투명하지 않다(모서리 불투명) — 투명 바탕으로 다시 그린다')
const crop = await clean().extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).resize({ width: BOX_W, height: BOX_H, fit: 'inside' }).png().toBuffer({ resolveWithObject: true })
const left = Math.round((SIZE - crop.info.width) / 2)
const top = TOP + Math.round((BOX_H - crop.info.height) / 2)
const outRel = `W/try-r7/${word}.${tag}.512.png`
fs.mkdirSync(path.join(GAME, 'W/try-r7'), { recursive: true })
await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: crop.data, left, top }]).png().toFile(path.join(GAME, outRel))

const brief = fs.readFileSync(path.join(GAME, 'W/JUDGE_BRIEF.md'), 'utf8')
const prompt = `${brief}\n\n---\n판정할 그림: 첫째 첨부(${outRel}) — 낱말 "${word}" 의 그림. 둘째·셋째 첨부: 기준 재료 ref/ref-props.png, ref/ref-island1.r2.png.\n추가 요구(이번 다시 그리기의 이유): 닫힌 두꺼운 빨간 종이 책, 표지에 오려 붙인 단순 종이 무늬(글자 없음), 오른쪽에 크림색 쪽 단면 줄무늬, 리본 책갈피 하나, 살짝 위 정면, 컵·다른 물건 없음 — 이 요구가 어긋나면 match 를 false 로 하고 fix 에 적는다.\n명령을 실행하거나 파일을 쓰지 말고, 형식의 JSON 하나만 답한다: { "${word}": { "verdict", "six": {...}, "confusable", "fix", "note" } }`
const tmp = path.join(GAME, 'W/try-r7', `.judge-${word}-${tag}.txt`)
const imgs = [outRel, 'ref/ref-props.png', 'ref/ref-island1.r2.png']
const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, '-o', tmp, ...imgs.flatMap((f) => ['-i', path.join(GAME, f)]), '-'], { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
const txt = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
fs.rmSync(tmp, { force: true })
const m = txt.match(/\{[\s\S]*\}/)
if (!m) { console.error(`판정 출력 없음 exit ${r.status} ${(r.stderr || '').slice(-600)}`); process.exit(2) }
const parsed = JSON.parse(m[0])
const v = parsed[word] ?? parsed
const six = v.six ?? {}
const pass = ['paper', 'match', 'pip', 'no-text', 'original', 'edges'].every((k) => six[k] === true) && v.confusable === 'no'
const rec = { [word]: { verdict: pass ? 'pass' : 'fail', six, confusable: v.confusable, fix: pass ? '' : v.fix || '', note: v.note || '', attempt_file: outRel, source_file: src }, _meta: { judge: 'codex-cli-independent (ai_review)', round: `words-r7-${tag}`, date: new Date().toISOString().slice(0, 10) } }
fs.writeFileSync(path.join(GAME, `judge/words-${word}-r7-${tag}.json`), JSON.stringify(rec, null, 2) + '\n')
if (pass) {
  fs.copyFileSync(path.join(GAME, outRel), path.join(GAME, `W/words/${word}.r7.png`))
  fs.writeFileSync(path.join(GAME, `judge/words-${word}-r7.json`), JSON.stringify(rec, null, 2) + '\n')
}
console.log(JSON.stringify({ word, tag, verdict: rec[word].verdict, confusable: v.confusable, fix: rec[word].fix, note: rec[word].note }))
