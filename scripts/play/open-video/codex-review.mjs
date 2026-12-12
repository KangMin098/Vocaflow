// scripts/play/open-video/codex-review.mjs
//
// **열린 영상 수업 — Codex 독립 검수 러너.**
// 제작(Claude)과 다른 모델·세션이 영상 프레임 장(contact sheet)과 수업 초안을 직접 보고
// 후보(아이 적합·권리 함정)와 수업(자막·멈춤 질문)을 판정한다. 결과는 JSON 하나로만 받는다.
//
// 기본은 미리보기(무엇을 넘길지와 명령만 찍는다). --execute 가 있어야 실제로 codex 를 부른다.
// 실행 기록: <work>/codex-runs.jsonl 에 한 줄(시각 · slug · 세션 · 종료 코드 · 걸린 초 · 입력 SHA).
// 결과: <work>/codex-review.json = 최신 판정(재실행하면 앞 판정을 codex-review-<시각>.json 으로 옮겨 남긴다).
//
// 실행: node scripts/play/open-video/codex-review.mjs --work <dir> --draft <lesson-draft.json> --candidate <candidate.json> [--focus "196-218:butterfly,…"] [--execute]
//   --focus: 제작 점검이 표시한 민감 구간(초) — 구간마다 촘촘한 프레임 장(focus-NN.jpg)을 더 보여 주고 판정 기록에 구간을 남긴다.
//   <work> 는 intake.ts 가 만든 폴더(contact-*.jpg · receipt.json · play.mp4). 자막 대조 장(cuesheet-*.jpg)은 여기서 ffmpeg 로 만든다.
//   codex 실행 파일: 환경 변수 CODEX_BIN(없으면 npm 전역 설치의 codex.exe 를 찾는다).
// 이 러너는 판정만 받는다 — DB 승인·발행은 pilot 스크립트가 검수자 계정으로 따로 한다.

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2)
const arg = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined }
const work = arg('work')
const draftFile = arg('draft')
const candidateFile = arg('candidate')
const execute = args.includes('--execute')
if (!work || !draftFile || !candidateFile) {
  console.error('사용법: --work <dir> --draft <lesson-draft.json> --candidate <candidate.json> [--execute]')
  process.exit(2)
}
const sha256 = value => createHash('sha256').update(value).digest('hex')
const draftText = fs.readFileSync(draftFile, 'utf8')
const candidateText = fs.readFileSync(candidateFile, 'utf8')
const draft = JSON.parse(draftText)
const candidate = JSON.parse(candidateText)
const sheets = fs.readdirSync(work).filter(f => /^contact-\d+\.jpg$/.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0])).map(f => path.join(work, f))
if (!sheets.length) { console.error(`${work} 에 contact-*.jpg 가 없습니다. intake.ts 를 먼저 실행하세요.`); process.exit(2) }
const framesIndex = fs.existsSync(path.join(work, 'receipt.json')) ? JSON.parse(fs.readFileSync(path.join(work, 'receipt.json'), 'utf8')).frames ?? [] : []

// ─── 자막 대조 장 — 자막마다 시작·가운데·끝(멈춤이면 아이 화면이 실제로 멈추는 순간) 프레임 한 줄 ───
// 2초 간격 표본만으로는 자막 구간을 판정할 수 없다(첫 검수에서 시점 착오 지적이 섞였다) — 정확한 시각의 프레임을 따로 뽑는다.
const STOP_FRAME_LEAD = 0.2 // PlayOpenCinema STOP_LEAD_SEC 과 같다
const CUES_PER_SHEET = 4
const FONT = ['C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/segoeui.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(f => fs.existsSync(f)) ?? null
const ffmpeg = list => spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...list], { encoding: 'utf8' })
const gridLayout = (n, cols) => Array.from({ length: n }, (_, i) => {
  const col = i % cols, row = Math.floor(i / cols)
  return `${col ? Array(col).fill('w0').join('+') : '0'}_${row ? Array(row).fill('h0').join('+') : '0'}`
}).join('|')
function cueSheets() {
  const play = path.join(work, 'play.mp4')
  if (!fs.existsSync(play)) { console.error(`${work}/play.mp4 가 없습니다.`); process.exit(2) }
  const dir = path.join(work, 'cue-frames')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  for (const f of fs.readdirSync(work)) if (/^cuesheet-[0-9]+\.jpg$/.test(f)) fs.rmSync(path.join(work, f))
  const cells = draft.cues.flatMap(c => [
    { cue: c.id, kind: 'start', sec: c.atSec + 0.1 },
    { cue: c.id, kind: 'middle', sec: (c.atSec + c.endSec) / 2 },
    { cue: c.id, kind: c.stop ? 'STOP' : 'end', sec: Math.max(c.atSec, c.endSec - STOP_FRAME_LEAD) },
  ]).map(cell => ({ ...cell, sec: Math.round(cell.sec * 100) / 100, file: path.join(dir, `${cell.cue}-${cell.kind}.jpg`) }))
  for (const cell of cells) {
    const r = ffmpeg(['-ss', String(cell.sec), '-i', play, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', '-update', '1', cell.file])
    if (r.status !== 0 || !fs.existsSync(cell.file)) { console.error(`자막 프레임 ${cell.cue} ${cell.sec}s 실패: ${(r.stderr || '').slice(0, 300)}`); process.exit(1) }
  }
  const fontArg = FONT ? `fontfile='${FONT.split(':').join('\\:')}':` : null
  const sheetFiles = []
  for (let k = 0; k * CUES_PER_SHEET * 3 < cells.length; k++) {
    const group = cells.slice(k * CUES_PER_SHEET * 3, (k + 1) * CUES_PER_SHEET * 3)
    const out = path.join(work, `cuesheet-${String(k + 1).padStart(2, '0')}.jpg`)
    const label = c => `${c.cue}_${c.kind}_${c.sec.toFixed(2)}s`
    const parts = group.map((c, i) => `[${i}:v]${fontArg ? `drawtext=${fontArg}text=${label(c)}:x=8:y=h-th-8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5,` : ''}pad=iw+4:ih+4:2:2:color=black[v${i}]`)
    const graph = group.length === 1 ? `${parts[0]};[v0]null[out]` : `${parts.join(';')};${group.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${group.length}:layout=${gridLayout(group.length, 3)}:fill=black[out]`
    const r = ffmpeg([...group.flatMap(c => ['-i', c.file]), '-filter_complex', graph, '-map', '[out]', '-frames:v', '1', '-q:v', '3', '-update', '1', out])
    if (r.status !== 0 || !fs.existsSync(out)) { console.error(`자막 대조 장 실패: ${(r.stderr || '').slice(0, 300)}`); process.exit(1) }
    sheetFiles.push(out)
  }
  return { sheets: sheetFiles, cells: cells.map(({ cue, kind, sec }) => ({ cue, kind, sec })) }
}
const cueSheet = cueSheets()

// ─── 주의 구간 장 — 제작 점검이 아이 적합성 판단이 필요하다고 표시한 구간(--focus "a-b:이름,…")의 촘촘한 프레임 ───
// 일정 간격 접촉 장은 짧은 장면을 건너뛸 수 있다(Big Buck Bunny 나비 장면이 8초 간격 표본에서 판정에 빠졌다).
// 표시는 장면 위치만 알려 준다 — 판정은 검수자가 프레임을 보고 한다. 구간마다 최대 12칸(4×3).
const FOCUS_MAX_CELLS = 12
function parseFocus(raw) {
  if (!raw) return []
  return raw.split(',').map(s => s.trim()).filter(Boolean).map(part => {
    const m = part.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)(?::(.{1,40}))?$/)
    if (!m || Number(m[2]) <= Number(m[1])) { console.error(`--focus 형식: "시작-끝:이름" (초, 끝 > 시작) — ${part}`); process.exit(2) }
    return { from: Number(m[1]), to: Number(m[2]), label: (m[3] ?? '').trim() || `${m[1]}-${m[2]}` }
  })
}
function focusSheets(ranges) {
  if (!ranges.length) return { sheets: [], cells: [] }
  const play = path.join(work, 'play.mp4')
  const dir = path.join(work, 'focus-frames')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  for (const f of fs.readdirSync(work)) if (/^focus-[0-9]+\.jpg$/.test(f)) fs.rmSync(path.join(work, f))
  const fontArg = FONT ? `fontfile='${FONT.split(':').join('\\:')}':` : null
  const sheetFiles = [], allCells = []
  ranges.forEach((range, k) => {
    const span = range.to - range.from
    const n = Math.min(FOCUS_MAX_CELLS, Math.max(2, Math.floor(span) + 1))
    const cells = Array.from({ length: n }, (_, i) => Math.round((range.from + (span * i) / (n - 1)) * 100) / 100)
      .map((sec, i) => ({ focus: k + 1, label: range.label, sec, file: path.join(dir, `f${k + 1}-${String(i).padStart(2, '0')}.jpg`) }))
    for (const cell of cells) {
      const r = ffmpeg(['-ss', String(cell.sec), '-i', play, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', '-update', '1', cell.file])
      if (r.status !== 0 || !fs.existsSync(cell.file)) { console.error(`주의 구간 프레임 ${cell.sec}s 실패: ${(r.stderr || '').slice(0, 300)}`); process.exit(1) }
    }
    const out = path.join(work, `focus-${String(k + 1).padStart(2, '0')}.jpg`)
    const parts = cells.map((c, i) => `[${i}:v]${fontArg ? `drawtext=${fontArg}text=F${c.focus}_${c.sec.toFixed(2)}s:x=8:y=h-th-8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5,` : ''}pad=iw+4:ih+4:2:2:color=black[v${i}]`)
    const graph = `${parts.join(';')};${cells.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${cells.length}:layout=${gridLayout(cells.length, 4)}:fill=black[out]`
    const r = ffmpeg([...cells.flatMap(c => ['-i', c.file]), '-filter_complex', graph, '-map', '[out]', '-frames:v', '1', '-q:v', '3', '-update', '1', out])
    if (r.status !== 0 || !fs.existsSync(out)) { console.error(`주의 구간 장 실패: ${(r.stderr || '').slice(0, 300)}`); process.exit(1) }
    sheetFiles.push(out)
    allCells.push(...cells.map(({ focus, label, sec }) => ({ focus, label, sec })))
  })
  return { sheets: sheetFiles, cells: allCells }
}
const focusRanges = parseFocus(arg('focus'))
const focusSheet = focusSheets(focusRanges)

const schema = {
  type: 'object', additionalProperties: false,
  required: ['reviewer_model', 'reviewer_session', 'framesChecked', 'candidate', 'lesson'],
  properties: {
    reviewer_model: { type: 'string' },
    reviewer_session: { type: 'string' },
    framesChecked: { type: 'integer' },
    candidate: {
      type: 'object', additionalProperties: false,
      required: ['kidFit', 'violenceOrFear', 'logosOrText', 'thirdPartyOrBrand', 'concerns', 'verdict', 'checks'],
      properties: {
        kidFit: { type: 'string', enum: ['fit', 'unfit', 'unsure'] },
        violenceOrFear: { type: 'string', enum: ['none', 'mild', 'significant'] },
        logosOrText: { type: 'string' },
        thirdPartyOrBrand: { type: 'string' },
        concerns: { type: 'array', items: { type: 'string' } },
        verdict: { type: 'string', enum: ['approve', 'revise', 'reject'] },
        checks: { type: 'array', items: { type: 'string' } },
      },
    },
    lesson: {
      type: 'object', additionalProperties: false,
      required: ['verdict', 'cueFindings', 'checks'],
      properties: {
        verdict: { type: 'string', enum: ['approve', 'revise', 'reject'] },
        cueFindings: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['cueId', 'problem'], properties: { cueId: { type: 'string' }, problem: { type: 'string' } } } },
        checks: { type: 'array', items: { type: 'string' } },
      },
    },
  },
}

const session = arg('session') ?? `codex-ov-${draft.slug}-${randomUUID().slice(0, 8)}`
const prompt = [
  '너는 everyEn Play(한국 초등 7~10세 영어 학습 앱)의 독립 검수자다. 제작자(Claude)와 다른 모델이다. 제작 판단을 따라 하지 말고 첨부한 프레임 장을 직접 보고 판정한다.',
  '파일 쓰기·셸·웹·MCP 도구를 쓰지 않는다. 판단 자료는 이 프롬프트와 첨부 이미지뿐이다. 최종 응답은 주어진 JSON 스키마의 객체 하나(한국어 문장)로만 낸다.',
  `reviewer_model="codex", reviewer_session=${JSON.stringify(session)}. framesChecked 에는 실제로 본 프레임 칸 수를 적는다.`,
  `첨부 이미지는 두 종류다. ① contact-*.jpg ${sheets.length}장: 영상 전체에서 일정 간격으로 뽑은 프레임을 4×4 로 이어 붙인 장(왼쪽 위부터 시간순, 칸↔초 대응은 아래 frames 목록). ② cuesheet-*.jpg ${cueSheet.sheets.length}장: 자막 하나가 한 줄(3칸) — 그 자막 구간의 start·middle·end 프레임이고, 멈춤 질문이 있는 자막은 셋째 칸이 STOP(아이 화면이 실제로 멈추는 순간)이다. 칸 아래 글자 = 자막 ID·종류·초. 자막·멈춤 판정은 ② 를 기준으로 한다. 표본이므로 사이 장면과 음성은 보지 못했다는 한계를 checks 에 적는다.`,
  ...(focusSheet.sheets.length ? [`③ focus-*.jpg ${focusSheet.sheets.length}장: 제작 점검이 「아이 적합성 판단이 필요하다」고 위치만 표시한 구간의 촘촘한 프레임(구간마다 4열, 칸 아래 글자 = F구간번호_초; 칸↔구간 대응은 아래 focus 목록). 표시는 판단이 아니다 — 이 장면들을 직접 보고 candidate 판정(kidFit·violenceOrFear·verdict)에 반영하고, 구간마다 무엇을 보았고 왜 괜찮은지/아닌지를 candidate.checks 에 한 줄씩 적는다. 영상은 이 장면들까지 포함해 아이에게 전편 그대로 재생된다(자막이 없는 구간도 재생된다).`] : []),
  '① candidate: 이 영상을 아이에게 원본 그대로(전편) 보여 줘도 되는가 — 폭력·잔혹(약한 동물을 해치는 장면 포함)·공포·위험 행동(따라 할 수 있는 것)·성인 소재(술 등)·광고·외부 링크 유도·로고/상표 노출·제3자 저작물 표시를 본다. 라이선스 근거(CC BY 공식 문구 — 버전은 candidate 정보에 적힌 것)는 아래 candidate 정보를 근거로 형식만 확인한다.',
  '② lesson: 각 자막(cue)이 그 시간 구간 화면과 맞는가, 멈춤 질문(stop)이 STOP 프레임만 보고 답할 수 있는가, 정답이 하나뿐인가 — 오답 보기 낱말이 가리키는 대상(예: 보기 dog 이면 강아지, 보기 green 이면 물음이 묻는 그 대상의 초록색)이 STOP 프레임에서도 참이라 정답이 둘이 되지 않는가(보기 낱말은 화면 글자로 나오지 않고 아이 화면의 단추로만 보인다), 한국어 물음이 자연스러운가, 영어 문장이 쉬운가. cueFindings 에는 고쳐야 할 실제 문제가 있는 cue 만 넣는다(문제없는 cue 는 넣지 않는다).',
  'verdict: 문제 없으면 approve, 고칠 것이 있으면 revise, 쓰면 안 되면 reject. approve 에도 checks 에 확인 근거를 3개 이상 적는다.',
  '--- candidate ---', candidateText,
  '--- lesson draft ---', draftText,
  '--- frames (contact sheet 칸 순서 = 이 목록 순서) ---', JSON.stringify(framesIndex.map(f => f.sec)),
  '--- cue frames (cuesheet 칸 순서 = 이 목록 순서, 한 줄 3칸) ---', JSON.stringify(cueSheet.cells),
  ...(focusSheet.cells.length ? ['--- focus frames (focus 장 칸 순서 = 이 목록 순서) ---', JSON.stringify(focusSheet.cells)] : []),
].join('\n')
const images = [...sheets, ...cueSheet.sheets, ...focusSheet.sheets]

const inputSha = sha256(prompt + images.map(f => sha256(fs.readFileSync(f))).join(''))
const schemaFile = path.join(os.tmpdir(), `ov-schema-${randomUUID()}.json`)
const outFile = path.join(os.tmpdir(), `ov-out-${randomUUID()}.json`)
fs.writeFileSync(schemaFile, JSON.stringify(schema))

function codexBin() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN
  const base = path.join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe')
  return fs.existsSync(base) ? base : 'codex'
}
const cmd = [codexBin(), 'exec', '--skip-git-repo-check', '-s', 'read-only', '-C', path.resolve(work), '--output-schema', schemaFile, '-o', outFile, ...images.flatMap(f => ['-i', path.resolve(f)]), '-']

if (!execute) {
  console.log(JSON.stringify({ mode: 'preview', slug: draft.slug, session, sheets: sheets.length, cueSheets: cueSheet.sheets.length, focusSheets: focusSheet.sheets.length, focus: focusRanges, frames: framesIndex.length, inputSha, command: cmd.join(' ') }, null, 2))
  process.exit(0)
}

const started = Date.now()
const run = spawnSync(cmd[0], cmd.slice(1), { input: prompt, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 20 * 60 * 1000 })
const seconds = Math.round((Date.now() - started) / 1000)
fs.appendFileSync(path.join(work, 'codex-runs.jsonl'), JSON.stringify({ at: new Date().toISOString(), slug: draft.slug, session, exit: run.status, seconds, inputSha }) + '\n')
if (run.status !== 0 || !fs.existsSync(outFile)) {
  console.error(`codex 실패(exit ${run.status}): ${(run.stderr || '').slice(-2000)}`)
  process.exit(1)
}
const result = JSON.parse(fs.readFileSync(outFile, 'utf8'))
// 세션은 이번 요청에서 새로 만든 값이라 그대로 돌아와야 이번 실행의 답이다. 모델 칸은 Codex 가 스스로 적은 이름을 그대로 남긴다(실행 파일이 codex 임은 cmd 로 고정).
if (result.reviewer_session !== session) { console.error(`검수 결과의 세션이 요청과 다릅니다(요청 ${session} · 응답 ${String(result.reviewer_session).slice(0, 80)}).`); process.exit(1) }
if (typeof result.reviewer_model !== 'string' || !/codex|gpt/i.test(result.reviewer_model)) { console.error(`검수 결과의 모델 이름을 확인하세요(${String(result.reviewer_model).slice(0, 80)}).`); process.exit(1) }
const record = { ...result, inputSha, draftSha256: sha256(draftText), candidateSha256: sha256(candidateText), sheets: images.map(f => path.basename(f)), focus: focusRanges, seconds }
// 최신 판정은 언제나 codex-review.json — 앞 판정은 지우지 않고 codex-review-<앞 판정 시각>.json 으로 옮겨 남긴다.
const target = path.join(work, 'codex-review.json')
if (fs.existsSync(target)) fs.renameSync(target, path.join(work, `codex-review-${fs.statSync(target).mtimeMs | 0}.json`))
fs.writeFileSync(target, JSON.stringify(record, null, 2))
console.log(JSON.stringify({ wrote: target, candidate: result.candidate.verdict, lesson: result.lesson.verdict, framesChecked: result.framesChecked, cueFindings: result.lesson.cueFindings.length }, null, 2))
