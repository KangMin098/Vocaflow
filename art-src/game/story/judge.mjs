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
import crypto from 'node:crypto'
import { listFor, QUESTION } from './story-r13-lists.mjs'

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
// 18회차: 같은 책 앞 쪽이 아직 책 폴더에 없으면(둘째 판정 Codex 대기) _wip 의 첫 판정 통과본을 본다
const refs = refsFor(page).map((r) => { const m = /^story\/([\w-]+)\/(p\d+\.png)$/.exec(r); return m && !fs.existsSync(path.join(GAME, r)) && fs.existsSync(path.join(GAME, `story/_wip/${m[1]}/${m[2]}`)) ? `story/_wip/${m[1]}/${m[2]}` : r })
const images = [attempt, ...refs]
// R17: 쪽 목록이 없는 옛 책도 그림 바이트를 판정 요청·결과에 묶는다.
const imageSha = () => crypto.createHash('sha256').update(fs.readFileSync(path.join(GAME, attempt))).digest('hex')
const requestSha = imageSha()
// 8회차: 다섯째 첨부부터 원화·같은 책 앞 쪽 — 판정자에게 무엇인지 알린다
const extra = refs.slice(3).map((f, i) => `${i + 5}번째 첨부: ${f.startsWith('story/masters/') ? `원화(${path.basename(f, '.png')}) — 이 대상은 원화와 같은 모양·비율·색이어야 한다(문장이 다른 색을 말하면 그 색)` : `같은 책 앞 쪽 통과 그림 ${f} — 같은 인물·대상이 같아 보여야 한다`}`).join('\n')
const brief = fs.readFileSync(path.join(GAME, 'story/JUDGE_BRIEF.md'), 'utf8')
// 13회차 규칙 2: 목록이 있는 쪽은 판정표 하나 — 일곱 항목 + 어드민 항목(match·extra·kid_ok·consistent·question_ok). 결과에 그림 sha·모델·항목·목록을 남긴다.
const LIST = listFor(sid, n)
const Q = QUESTION[sid]
// 13회차: 작은 모델이 「오답 보기 쪽」을 거꾸로 읽어 대상 없는 쪽을 question_ok false 로 적었다(u2-p4 r2) — 참·거짓 조건을 그대로 적는다
const qRole = !Q ? '' : Q.answerPage === n ? `이 쪽은 정답 쪽이다 — 「${Q.target}」가 분명히 보이면 question_ok true, 안 보이면 false` : Q.choicePages.includes(n) ? `이 쪽은 오답 보기 쪽이다 — 「${Q.target}」가 보이지 않으면 question_ok true(정상), 보이면 false` : '이 쪽은 물음 보기가 아니다 — 물음과 어긋나는 것이 없으면 question_ok true'
const UNIFIED = !LIST ? '' : [
  '',
  '## 13회차 판정표 하나(일곱 항목 + 어드민 항목)',
  '그리기 전 목록(그림 프롬프트에 넣은 것과 같은 목록):',
  `- 보여야 할 것: ${LIST.must.join(' / ')}`,
  `- 없어야 할 것: ${LIST.not.join(' / ')}`,
  `- 책 머리(같은 책의 같은 물건 색·모양): ${LIST.look.join(' / ')}`,
  ...(Q ? [`책 물음(정본): 「${Q.prompt_ko}」 보기 쪽 ${Q.choicePages.join('·')} · 정답 ${Q.answerPage}쪽. ${qRole}.`] : []),
  // 13회차: 작은 모델이 얼린 원화와 같은 질감(보풀 결 있는 두꺼운 색지)의 쪽을 paper·style 로 거듭 떨어뜨렸다(u5-p2 r1·r2 — 원화 dog 와 같은 결) — 기준을 첨부 그림에 맞춘다
  '질감 기준: 기준 재료와 원화(5번째 첨부부터)는 이미 화풍 판정을 통과한 그림이다. 쪽 그림의 질감·빛·카메라가 그 첨부들과 같은 세계(보풀 결이 보이는 두꺼운 색지 조각)이면 paper·style 은 true 다 — 첨부보다 더 종이답게 그리라고 떨어뜨리지 않는다.',
  // 13회차: 아홀로틀 여왕의 제 꼬리를 「없어야 할 대상」으로 떨어뜨렸다(u4-p3 r2) — 몸의 일부는 extra 가 아니다
  '몸의 일부: 인물·동물의 제 몸(아홀로틀의 꼬리·아가미, 동물의 꼬리·귀·발)은 따로 있는 대상이 아니므로 extra 로 세지 않는다.',
  '어드민 항목(위 일곱 항목과 함께 admin 에 적는다):',
  '- match: 그림이 문장과 목록의 「보여야 할 것」을 모두(개수·색·관계까지) 보여 주는가',
  '- extra: 목록의 「없어야 할 것」이나 문장에 없는 대상·동작이 하나라도 있는가(있으면 true — 실패)',
  '- kid_ok: 초등 저학년에게 무섭거나 헷갈리거나 부적절한 것이 없는가',
  '- consistent: 책 머리의 색·모양, 원화, 앞 쪽 그림과 같은 물건이 같아 보이는가',
  '- question_ok: 책 물음에 대해 이 쪽의 역할(위)이 맞는가',
  // 16회차(사용자 지시): 시선·몸 방향 칸 — u5 p3 고양이가 공 대신 보는 사람을 보는데 두 판정이 통과시켰다
  '- gaze_ok: 시선·몸 방향이 문장(과 목록)의 대상과 맞는가 — 인물·동물이 무엇을 보거나 무엇을 향하는 동작이면(looking at, next to, kick, see, have 등) 눈·머리·몸이 그 대상 쪽으로 향해야 true. 보는 사람(화면 밖)을 정면으로 보면 false. 동작의 대상이 없는 쪽(대상 하나만 있는 쪽)은 true',
  '출력 JSON 에 다음을 더한다: "admin": { "match": bool, "extra": bool, "kid_ok": bool, "consistent": bool, "question_ok": bool, "gaze_ok": bool }, "seen": ["보인 대상과 개수"], "gaze": "누가 어디를 보는지 한 줄"',
].join('\n')
const prompt = `${brief}\n\n---\n판정할 그림: 첫째 첨부 이미지(${attempt}).\n둘째~넷째 첨부: 기준 재료 ${refs.slice(0, 3).join(', ')}.${extra ? `\n${extra}` : ''}\n이 쪽의 문장: "${text}"${isR8(page) ? `\n이 쪽의 장면 설계(무엇이 나와야 하는지 참고 — 판정 기준은 문장): ${page[4]}` : ''}${UNIFIED}\n\n명령을 실행하거나 파일을 쓰지 말고, 위 형식의 JSON 하나만 답한다.`
// 14회차: Codex 를 쓰지 않는 동안 — JUDGE_ENGINE=prepare 는 같은 프롬프트·첨부 목록을 판정 요청 파일로 쓰고 끝낸다,
//   JUDGE_ENGINE=ingest 는 그림을 그리지 않은 판정자(Claude 하위 에이전트 등)가 쓴 답(JSON)을 읽어 아래와 같은 채점·파일 모양으로 남긴다.
//   판정자 이름은 JUDGE_BY, 모델은 JUDGE_MODEL 로 _meta 에 적는다(ai_review).
const ENGINE = process.env.JUDGE_ENGINE || 'codex'
const QDIR = path.join(GAME, 'story/_wip/_judgeq')
const qBase = path.join(QDIR, `story-${sid}-p${n}-r${k}`)
if (ENGINE === 'prepare') {
  fs.mkdirSync(QDIR, { recursive: true })
  fs.writeFileSync(`${qBase}.req.json`, JSON.stringify({ id, k, attempt, image_sha256: requestSha, images: images.map((f) => path.join(GAME, f).split(path.sep).join('/')), prompt: prompt.replace('명령을 실행하거나 파일을 쓰지 말고, 위 형식의 JSON 하나만 답한다.', '위 형식의 JSON 하나만 답한다.') }, null, 2) + '\n')
  console.log(`요청 ${qBase}.req.json`)
  process.exit(0)
}
const tmp = path.join(GAME, 'story', `.judge-${id}-r${k}.txt`)
// 9회차: 쪽 판정은 작은 모델(JUDGE_MODEL, 예 gpt-6-luna)로 돌릴 수 있다. 비우면 기본 모델.
const JUDGE_MODEL = process.env.JUDGE_MODEL || ''
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', ...(JUDGE_MODEL ? ['-m', JUDGE_MODEL] : []), '-C', GAME, '-o', tmp, ...images.flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = ENGINE === 'ingest' ? { status: 0, stderr: '' } : spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 900000 })
if (ENGINE === 'ingest') {
  const reqFile = `${qBase}.req.json`, ansFile = `${qBase}.ans.json`
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  if (req.image_sha256 !== requestSha) throw new Error('판정 요청 그림 SHA 누락 또는 불일치 — 새 요청·독립 재판정 필요')
  if (fs.existsSync(ansFile) && fs.statSync(ansFile).mtimeMs < fs.statSync(reqFile).mtimeMs) throw new Error('판정 답이 새 요청보다 오래됨 — 독립 재판정 필요')
}
const raw = ENGINE === 'ingest' ? (fs.existsSync(`${qBase}.ans.json`) ? fs.readFileSync(`${qBase}.ans.json`, 'utf8') : '') : fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
try { fs.rmSync(tmp, { force: true }) } catch {} // Windows: 끝난 직후 잠깐 잠겨 EPERM — 판정은 계속(임시 파일만 남음)
const m = raw.match(/\{[\s\S]*\}/)
if (!m) { console.error(`판정 실패(출력 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
// 출력 끝에 Codex 훅 안내 글이 붙어 탐욕 일치가 JSON 밖까지 잡을 때가 있다 — 첫 { 부터 뒤쪽 } 를 줄여 가며 처음 풀리는 JSON 을 쓴다
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error('판정 실패(JSON 해석 불가)'); process.exit(2) }
const c = v.checks ?? {}
const six = ['paper', 'match', 'pip', 'no-text', 'original', 'edges']
const ad = v.admin ?? {}
const adminOk = !LIST || (ad.match === true && ad.extra === false && ad.kid_ok === true && ad.consistent === true && ad.question_ok === true && ad.gaze_ok === true)
const pass = six.every((x) => c[x] === true) && c.sentence === true && adminOk
const verdict = pass ? 'pass' : 'fail'
const key = pass ? id : `${id}.r${k}`
if (imageSha() !== requestSha) throw new Error('판정 중 그림 바이트 변경 — 독립 재판정 필요')
const out = { [key]: { verdict, checks: c, count: v.count ?? null, fix: pass ? null : v.fix || null, note: v.note ?? '', ...(v.gills !== undefined ? { gills: v.gills } : {}), ...(v.shoes !== undefined ? { shoes: v.shoes } : {}), ...(v.foot !== undefined ? { foot: v.foot } : {}), ...(v.hand !== undefined ? { hand: v.hand } : {}), judged_verdict: v.verdict, ...(LIST ? { admin: ad, seen: v.seen ?? null, gaze: v.gaze ?? null } : {}) }, _meta: { judge: ENGINE === 'ingest' ? `${process.env.JUDGE_BY || 'independent-agent'} (ai_review)` : 'codex-cli-independent (ai_review)', model: JUDGE_MODEL || 'default', round: `story-r${k}`, date: new Date().toISOString().slice(0, 10), image: attempt, image_sha256: requestSha, ...(LIST ? { table: 'r16-unified(seven+admin+gaze)', list: LIST, question: Q ?? null } : {}) } }
fs.writeFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), JSON.stringify(out, null, 2) + '\n')
if (pass) fs.copyFileSync(path.join(GAME, attempt), path.join(GAME, wip ? `${WIPDIR}/p${n}.png` : `story/${sid}/p${n}.png`))
// 8회차: 새 낱말 원화의 원본 쪽이 통과하면 원화로 복사(얼린 원화는 건드리지 않는다)
if (pass && !wip) for (const [w, m] of Object.entries(MASTERS)) if (!m.frozen && m.from === `${sid}/p${n}`) fs.copyFileSync(path.join(GAME, attempt), path.join(GAME, masterFile(w)))
console.log(JSON.stringify({ id, k, verdict, fix: out[key].fix, note: out[key].note }))
