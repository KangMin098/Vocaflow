// art-src/game/story/book-judge.mjs
// 13회차 그림 규칙 3 — 쪽 판정은 작은 모델, 책 한 권의 쪽이 모두 통과한 뒤 큰 모델(기본 모델)로 권 단위 한 번.
// 만들지 않은 Codex CLI(ai_review)가 그 책의 통과 쪽 그림을 한꺼번에 보고 판정표 하나(일곱 항목 + 어드민 항목)로 적는다.
// 출력 judge/book-<sid>.json — 어드민 page-art-codex.json 과 같은 모양(stories[{id,question_ok,consistent,why,pages[{page,match,extra,kid_ok,verdict,why}]}])
//   + 쪽마다 seven(일곱 항목)·image·image_sha256 · _meta(모델·날짜·목록·물음). 어드민은 이 파일을 Codex 판정으로 받아 쓰고 다른 AI 하나만 더 돌린다.
// 같은 그림 sha 들로 이미 판정했으면 다시 하지 않는다(재실행 안전 · 그림이 바뀌면 다시).
// 사용(art-src/game 에서): node story/book-judge.mjs <sid>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ALL_PAGES } from './story-prompts.mjs'
import { listFor, QUESTION, LOOK } from './story-r13-lists.mjs'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sid = process.argv[2]
const pages = ALL_PAGES.filter((p) => p[0] === sid).sort((a, b) => a[2] - b[2])
if (!pages.length || !LOOK[sid]) throw new Error(`목록 없는 책: ${sid}`)
const fileOf = (n) => [`story/${sid}/p${n}.png`, `story/_wip/${sid}/p${n}.png`].find((f) => fs.existsSync(path.join(GAME, f)))
const imgs = pages.map((p) => ({ n: p[2], text: p[3], file: fileOf(p[2]) }))
const missing = imgs.filter((x) => !x.file).map((x) => x.n)
if (missing.length) { console.log(JSON.stringify({ sid, skipped: `아직 없는 쪽 ${missing.join(',')}` })); process.exit(0) }
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(GAME, f))).digest('hex')
imgs.forEach((x) => { x.sha = sha(x.file) })
const out = path.join(GAME, 'judge', `book-${sid}.json`)
if (fs.existsSync(out)) {
  const prev = JSON.parse(fs.readFileSync(out, 'utf8'))
  const same = prev.stories?.[0]?.pages?.every((pg) => imgs.find((x) => x.n === pg.page)?.sha === pg.image_sha256)
  if (same) { console.log(JSON.stringify({ sid, cached: true, verdict: prev.stories[0].verdict })); process.exit(0) }
}
const Q = QUESTION[sid]
const prompt = `너는 이 그림들을 만들지 않은 독립 판정자다. 초등 저학년 영어 그림책 한 권(${sid})의 쪽 그림 ${imgs.length}장을 차례대로 첨부했다(첫째 첨부 = 1쪽 …). 마지막 세 장은 기준 재료(ref-pip · ref-island1 · ref-props, 종이 공예 화풍)다.
쪽마다 문장과 그리기 전 목록:
${imgs.map((x) => { const l = listFor(sid, x.n); return `${x.n}쪽 "${x.text}"\n  보여야 할 것: ${l.must.join(' / ')}\n  없어야 할 것: ${l.not.join(' / ')}` }).join('\n')}
책 머리(같은 물건의 색·모양 — 모든 쪽에서 같아야 한다): ${LOOK[sid].join(' / ')}
책 물음(정본): 「${Q.prompt_ko}」 보기 쪽 ${Q.choicePages.join('·')} · 정답 ${Q.answerPage}쪽 — 정답 쪽에만 「${Q.target}」가 보여야 하고 다른 보기 쪽에는 없어야 한다.

판정표 하나로 본다(4배 확대해 글자·가장자리·개수를 직접 센다):
쪽마다 일곱 항목 seven = { paper(종이 공예), style(빛·카메라·채도가 기준과 같은 세계), pip(핍이 없어야 하는데 없으면 true · 아홀로틀 인물은 핍의 비니·민소매·나침반이 없어야 true), no-text(글자·숫자·로고 없음), original(기존 게임·만화·브랜드·사람과 안 닮음), edges(깨진 조각·잘린 대상·테두리 없음), sentence(문장이 말하는 것만) }
쪽마다 어드민 항목: match(문장과 「보여야 할 것」을 개수·색·관계까지 모두 보여 줌) · extra(「없어야 할 것」이나 문장에 없는 대상·동작이 있으면 true) · kid_ok(아이에게 무섭거나 헷갈리는 것 없음) · gaze_ok(16회차: 시선·몸 방향이 문장의 대상과 맞는가 — 무엇을 보거나 향하는 동작이면 눈·머리·몸이 그 대상 쪽, 보는 사람을 정면으로 보면 false, 동작 대상이 없는 쪽은 true)
책 전체: consistent(같은 물건·인물이 쪽마다 같은 색·모양) · question_ok(물음의 정답 쪽에만 대상이 있음)
JSON 하나만 답한다:
{"question_ok":bool,"consistent":bool,"why":"책 전체 근거 한두 문장(한국어)","pages":[{"page":1,"seven":{"paper":bool,"style":bool,"pip":bool,"no-text":bool,"original":bool,"edges":bool,"sentence":bool},"match":bool,"extra":bool,"kid_ok":bool,"gaze_ok":bool,"why":"한 문장"}]}
명령을 실행하거나 파일을 쓰지 말 것.`
const REF = ['ref/ref-pip.png', 'ref/ref-island1.r2.png', 'ref/ref-props.png']
// 14회차: JUDGE_ENGINE=prepare → 같은 물음·첨부를 _wip/_judgeq/book-<sid>.req.json 으로만 쓰고 끝(Codex 를 부르지 않음)
//   JUDGE_ENGINE=ingest → 그림을 그리지 않은 독립 판정자(하위 에이전트)가 쓴 book-<sid>.ans.json 을 같은 채점으로 읽는다
const ENGINE = process.env.JUDGE_ENGINE || 'codex'
const qBase = path.join(GAME, 'story/_wip/_judgeq', `book-${sid}`)
if (ENGINE === 'prepare') {
  fs.mkdirSync(path.dirname(qBase), { recursive: true })
  fs.writeFileSync(`${qBase}.req.json`, JSON.stringify({ sid, images: [...imgs.map((x) => x.file), ...REF].map((f) => path.join(GAME, f).split(path.sep).join('/')), prompt }, null, 2) + '\n')
  console.log(`요청 ${qBase}.req.json`)
  process.exit(0)
}
const tmp = path.join(GAME, 'story', `.book-judge-${sid}.txt`)
const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, '-o', tmp, ...[...imgs.map((x) => x.file), ...REF].flatMap((f) => ['-i', path.join(GAME, f)]), '-']
const r = ENGINE === 'ingest' ? { status: 0, stderr: '' } : spawnSync('codex', args, { input: prompt, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024, timeout: 1800000 })
const raw = ENGINE === 'ingest' ? (fs.existsSync(`${qBase}.ans.json`) ? fs.readFileSync(`${qBase}.ans.json`, 'utf8') : '') : fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8') : ''
if (ENGINE !== 'ingest') try { fs.rmSync(tmp, { force: true }) } catch {}
let v = null
for (let e = raw.lastIndexOf('}'); e > raw.indexOf('{') && !v; e = raw.lastIndexOf('}', e - 1)) { try { v = JSON.parse(raw.slice(raw.indexOf('{'), e + 1)) } catch {} }
if (!v) { console.error(`권 판정 실패(JSON 없음) exit ${r.status}\n${(r.stderr || '').slice(-800)}`); process.exit(2) }
const SEVEN = ['paper', 'style', 'pip', 'no-text', 'original', 'edges', 'sentence']
const pagesOut = imgs.map((x) => {
  const pg = (v.pages ?? []).find((p) => p.page === x.n) ?? {}
  const ok = SEVEN.every((s) => pg.seven?.[s] === true) && pg.match === true && pg.extra === false && pg.kid_ok === true && pg.gaze_ok === true
  return { page: x.n, match: pg.match ?? null, extra: pg.extra ?? null, kid_ok: pg.kid_ok ?? null, gaze_ok: pg.gaze_ok ?? null, seven: pg.seven ?? null, verdict: ok ? 'pass' : 'fail', why: pg.why ?? '', image: x.file, image_sha256: x.sha, list: listFor(sid, x.n) }
})
const bookOk = v.question_ok === true && v.consistent === true && pagesOut.every((p) => p.verdict === 'pass')
const res = {
  model: ENGINE === 'ingest' ? `${process.env.JUDGE_MODEL || 'independent-agent'} · ai_review` : 'codex-cli default (large) · ai_review',
  reviewed_at: new Date().toISOString(),
  stories: [{ id: sid, verdict: bookOk ? 'pass' : 'fail', question_ok: v.question_ok ?? null, consistent: v.consistent ?? null, why: v.why ?? '', question: Q, look: LOOK[sid], pages: pagesOut }],
  _meta: { judge: ENGINE === 'ingest' ? `${process.env.JUDGE_BY || 'independent-agent'} (ai_review)` : 'codex-cli-independent (ai_review)', table: 'r16-unified(seven+admin+gaze)', note: '쪽 판정(작은 모델)은 judge/story-<sid>-p<n>-r<k>.json' },
}
fs.writeFileSync(out, JSON.stringify(res, null, 2) + '\n')
console.log(JSON.stringify({ sid, verdict: res.stories[0].verdict, question_ok: v.question_ok, consistent: v.consistent, fails: pagesOut.filter((p) => p.verdict !== 'pass').map((p) => p.page) }))
