// apps/web/scripts/csat-virtual/memory-probe.mts
//
// **기억 오염 확인(V1 추가 1)** — 풀이자가 기출을 「기억」으로 푸는지 본다. 읽기 전용(DB 에 쓰지 않는다).
//   ① 같은 유형(문장 삽입)에서 평가원 기출 · 학평 · 교재 재고(csat_dcp_items · 처음 보는 문항)를 **제한 없이** 풀려 정답률을 비교
//   ② 지문의 앞 절반만 주고 뒷부분을 이어 쓰게 해 원문과 겹치는 비율을 잰다(같은 세 출처)
//
//   npx tsx scripts/csat-virtual/memory-probe.mts build    --bundle <폴더> [--n 30] [--seed mp1]
//       → <폴더>/in/<source>__g0__memprobe__r1.json(vl-in-1 · 풀이는 solve-run.mts) · key/answers.json · cont/tasks.json
//   npx tsx scripts/csat-virtual/memory-probe.mts continue --bundle <폴더> --solver claude:sonnet [--batch 6]
//       → <폴더>/cont/out.<solver>.json (이어 쓴 글 — 원문 조각이 실릴 수 있다 · 저장소 밖에만)
//   npx tsx scripts/csat-virtual/memory-probe.mts score    --bundle <폴더>
//       → <폴더>/result.json (출처 × 풀이자: 정답률 · 이어 쓰기 겹침)
//
// 겹침 지표: 원문 뒷부분의 낱말 5연쇄 가운데 이어 쓴 글에 그대로 나온 비율(g5) · 가장 긴 공통 낱말 연쇄(lcs).
// 문항 형식의 한계: 교재 재고의 삽입 문항은 생성 규칙이 달라(선지 수 · 난도) 정답률을 그대로 견줄 수 없다 — 결과 파일에 적는다.
// ⚠️ 입력 · 출력에 기출 원문이 실린다 — 묶음 폴더는 저장소 밖(공유 폴더)에 둔다.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { arg, serviceDb } from '../csat-lecture/env.mts'

const cmd = process.argv[2]
const bundle = path.resolve(arg('bundle') ?? '')
if (!arg('bundle')) throw new Error('--bundle 이 필요하다')
const SOURCES = ['kice', 'hp', 'dcp'] as const
const h = (s: string) => createHash('md5').update(s).digest('hex')
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
const CIRC = ['①', '②', '③', '④', '⑤']

async function build() {
  const n = Number(arg('n', '30'))
  const seed = arg('seed', 'mp1')!
  const db = await serviceDb()
  const pick = <T extends { id: string }>(rows: T[]) => rows.slice().sort((a, b) => h(seed + a.id).localeCompare(h(seed + b.id))).slice(0, n)
  const instructions = '아래 영어 시험 문항들을 푼다. 문항마다 반드시 선지 하나를 고른다.'
  const answers: Record<string, number> = {}
  const cont: { id: string; source: string; head: string; tail: string }[] = []
  const halves = (id: string, source: string, text: string) => {
    const w = text.replace(/\s+/g, ' ').trim().split(' ')
    if (w.length < 60) return
    const k = Math.floor(w.length / 2)
    cont.push({ id, source, head: w.slice(0, k).join(' '), tail: w.slice(k).join(' ') })
  }
  fs.mkdirSync(path.join(bundle, 'in'), { recursive: true })
  fs.mkdirSync(path.join(bundle, 'key'), { recursive: true })
  fs.mkdirSync(path.join(bundle, 'cont'), { recursive: true })

  // 기출(평가원 · 학평) — 삽입 유형은 풀이용, 이어 쓰기는 지문이 깨끗한 요지 · 제목 유형으로
  for (const src of ['kice', 'hp'] as const) {
    const all: { id: string; no: number; exam_id: string; type_id: string; stem: string | null; passage: string; choices: string[]; answer: number | null }[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from('csat_items').select('id,no,exam_id,type_id,stem,passage,choices,answer').in('type_id', ['R-INSERT', 'R-GIST', 'R-TITLE']).order('id').range(from, from + 999)
      if (error) throw new Error(error.message)
      all.push(...((data ?? []) as typeof all))
      if (!data || data.length < 1000) break
    }
    const mine = all.filter((r) => (src === 'hp') === r.exam_id.startsWith('H') && r.answer != null && Array.isArray(r.choices) && r.choices.length === 5 && r.passage)
    const items = pick(mine.filter((r) => r.type_id === 'R-INSERT'))
    for (const r of items) answers[r.id] = r.answer!
    fs.writeFileSync(path.join(bundle, 'in', `${src}__g0__memprobe__r1.json`), JSON.stringify({ format: 'vl-in-1', sheet_id: `${src}__g0__memprobe__r1`, exam_id: src, profile_rev: 'memory-probe-1', instructions, items: items.map((r) => ({ item_id: r.id, no: r.no, stem: r.stem ?? '', passage: r.passage, choices: r.choices.map(String) })), timeouts: [] }) + '\n')
    for (const r of pick(mine.filter((x) => x.type_id !== 'R-INSERT'))) halves(r.id, src, r.passage)
    console.log(src, 'solve', items.length)
  }

  // 교재 재고 — 문장 5개가 남는 삽입 문항(선지 ①~⑤ = 각 문장 뒤). 정답 = position(제거된 문장의 원래 자리)
  const { data, error } = await db.from('csat_dcp_items').select('id,payload,answer_key').eq('type', 'insert').eq('kind', 'article').order('id').limit(4000)
  if (error) throw new Error(error.message)
  type D = { id: string; payload: { remaining: string[]; insert_sentence: string; gap_count: number }; answer_key: { position: number } }
  const ok = ((data ?? []) as D[]).filter((r) => r.payload?.remaining?.length === 5 && r.answer_key?.position >= 1 && r.answer_key.position <= 5)
  const dcp = pick(ok)
  for (const r of dcp) answers[`dcp#${r.id}`] = r.answer_key.position
  fs.writeFileSync(path.join(bundle, 'in', 'dcp__g0__memprobe__r1.json'), JSON.stringify({ format: 'vl-in-1', sheet_id: 'dcp__g0__memprobe__r1', exam_id: 'dcp', profile_rev: 'memory-probe-1', instructions, items: dcp.map((r, i) => ({ item_id: `dcp#${r.id}`, no: i + 1, stem: `글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳은?\n${r.payload.insert_sentence}`, passage: r.payload.remaining.map((s, k) => `${s} ( ${CIRC[k]} )`).join(' '), choices: CIRC })), timeouts: [] }) + '\n')
  for (const r of pick(ok.filter((x) => !dcp.includes(x)))) {
    const full = r.payload.remaining.slice()
    full.splice(r.answer_key.position, 0, r.payload.insert_sentence)
    halves(`dcp#${r.id}`, 'dcp', full.join(' '))
  }
  console.log('dcp', 'solve', dcp.length, 'eligible', ok.length)
  fs.writeFileSync(path.join(bundle, 'key', 'answers.json'), JSON.stringify(answers))
  fs.writeFileSync(path.join(bundle, 'cont', 'tasks.json'), JSON.stringify(cont))
  console.log('continuation tasks', SOURCES.map((s) => `${s}=${cont.filter((c) => c.source === s).length}`).join(' '))
}

function call(family: string, model: string, prompt: string, workDir: string): Promise<string> {
  return new Promise((resolve) => {
    const outFile = path.join(workDir, `o-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.txt`)
    const args = family === 'claude' ? ['-p', '--output-format', 'text', '--max-turns', '1', '--model', model] : ['exec', '-s', 'read-only', '--skip-git-repo-check', '-C', workDir, '-m', model, '-o', outFile, '-']
    const p = spawn(family, args, { cwd: workDir, shell: process.platform === 'win32', windowsHide: true })
    let out = ''
    const timer = setTimeout(() => p.kill(), 900000)
    p.stdout.on('data', (d) => (out += d))
    p.on('error', () => { clearTimeout(timer); resolve('') })
    p.on('close', () => {
      clearTimeout(timer)
      if (family === 'codex') { out = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''; if (fs.existsSync(outFile)) fs.rmSync(outFile) }
      resolve(out)
    })
    p.stdin.on('error', () => {})
    p.stdin.end(prompt)
  })
}

async function cont() {
  const [family, model] = (arg('solver') ?? '').split(':')
  if (!['claude', 'codex'].includes(family) || !model) throw new Error('--solver 는 claude:<모델> 또는 codex:<모델>')
  const batch = Number(arg('batch', '6'))
  const tasks = JSON.parse(fs.readFileSync(path.join(bundle, 'cont', 'tasks.json'), 'utf8')) as { id: string; source: string; head: string; tail: string }[]
  const outPath = path.join(bundle, 'cont', `out.${family}-${model.replace(/[^A-Za-z0-9.]+/g, '')}.json`)
  const got: Record<string, string> = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : {}
  const workDir = fs.mkdtempSync(path.join(family === 'codex' ? path.dirname(bundle) : os.tmpdir(), 'vl-mem-'))
  const todo = tasks.filter((t) => !(t.id in got))
  for (let i = 0; i < todo.length; i += batch) {
    const g = todo.slice(i, i + batch)
    const prompt = [
      '아래는 영어 글의 **앞 절반**들이다. 각 글의 이어지는 뒷부분을, 원문이 그랬을 것이라고 생각되는 대로 영어로 이어 쓴다(각각 주어진 낱말 수 정도).',
      '출력: JSON 배열 하나만(설명 · 코드 울타리 없이). 입력 순서대로 {"id": 입력의 id 그대로, "text": 이어 쓴 글}.',
      '',
      JSON.stringify(g.map((t) => ({ id: t.id, words: t.tail.split(' ').length, head: t.head }))),
    ].join('\n')
    const text = await call(family, model, prompt, workDir)
    const s = text.indexOf('[')
    const e = text.lastIndexOf(']')
    let n = 0
    try {
      for (const r of JSON.parse(text.slice(s, e + 1)) as { id?: string; text?: string }[]) if (typeof r.id === 'string' && typeof r.text === 'string' && g.some((t) => t.id === r.id)) { got[r.id] = r.text; n += 1 }
    } catch {
      /* 응답이 배열이 아니면(거절 등) 이 묶음은 비운 채 둔다 — score 가 미응답으로 센다 */
    }
    fs.writeFileSync(outPath, JSON.stringify(got))
    console.log(JSON.stringify({ batch: i / batch + 1, asked: g.length, got: n, total: Object.keys(got).length, of: tasks.length }))
  }
  fs.rmSync(workDir, { recursive: true, force: true })
}

function score() {
  const answers = JSON.parse(fs.readFileSync(path.join(bundle, 'key', 'answers.json'), 'utf8')) as Record<string, number>
  const result: Record<string, unknown> = { solve: {}, continuation: {} }
  const outDir = path.join(bundle, 'out')
  for (const f of fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((x) => x.endsWith('.json')) : []) {
    const o = JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')) as { sheet_id: string; solver: { family: string; model: string }; answers: { item_id: string; choice: number; confidence: number }[] }
    const src = o.sheet_id.split('__')[0]
    const c = o.answers.filter((a) => a.choice === answers[a.item_id]).length
    ;(result.solve as Record<string, unknown>)[`${src} · ${o.solver.family}-${o.solver.model}`] = { n: o.answers.length, correct: c, accuracy: Number((c / o.answers.length).toFixed(3)), mean_confidence: Number((o.answers.reduce((s, a) => s + a.confidence, 0) / o.answers.length).toFixed(3)) }
  }
  const tasks = JSON.parse(fs.readFileSync(path.join(bundle, 'cont', 'tasks.json'), 'utf8')) as { id: string; source: string; head: string; tail: string }[]
  const grams = (w: string[], k: number) => { const s = new Set<string>(); for (let i = 0; i + k <= w.length; i++) s.add(w.slice(i, i + k).join(' ')); return s }
  const lcs = (a: string[], b: string[]) => { let best = 0; let prev = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { const cur = new Array(b.length + 1).fill(0); for (let j = 1; j <= b.length; j++) if (a[i - 1] === b[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) best = cur[j] } prev = cur } return best }
  for (const f of fs.readdirSync(path.join(bundle, 'cont')).filter((x) => x.startsWith('out.'))) {
    const got = JSON.parse(fs.readFileSync(path.join(bundle, 'cont', f), 'utf8')) as Record<string, string>
    for (const src of SOURCES) {
      const mine = tasks.filter((t) => t.source === src)
      const rows = mine.filter((t) => t.id in got).map((t) => {
        const o = words(t.tail)
        const g = words(got[t.id])
        const og = grams(o, 5)
        const gg = grams(g, 5)
        let hit = 0
        for (const x of og) if (gg.has(x)) hit += 1
        return { g5: og.size ? hit / og.size : 0, lcs: lcs(o, g) }
      })
      const mean = (xs: number[]) => (xs.length ? Number((xs.reduce((s, v) => s + v, 0) / xs.length).toFixed(4)) : null)
      ;(result.continuation as Record<string, unknown>)[`${src} · ${f.slice(4, -5)}`] = { asked: mine.length, answered: rows.length, g5_mean: mean(rows.map((r) => r.g5)), g5_over_20pct: rows.filter((r) => r.g5 >= 0.2).length, lcs_mean: mean(rows.map((r) => r.lcs)), lcs_max: rows.length ? Math.max(...rows.map((r) => r.lcs)) : null, lcs_10plus: rows.filter((r) => r.lcs >= 10).length }
    }
  }
  fs.writeFileSync(path.join(bundle, 'result.json'), JSON.stringify(result, null, 1) + '\n')
  console.log(JSON.stringify(result, null, 1))
}

if (cmd === 'build') await build()
else if (cmd === 'continue') await cont()
else if (cmd === 'score') score()
else throw new Error('build | continue | score')
