// scripts/csat/work-f/a2-c-input.mjs
//
// **작업 F · A-2 — 제3 판정자 C 의 입력 묶음을 만든다(파일만 · DB 접근 없음).**
//
// 입력  <dir>/disagreements.json(필수 — 한쪽만 major · 심각도 갈림) · <dir>/minor-unconfirmed.json(선택 — 한쪽만 minor)
//       <dir>/packets/packet-NN.json(문항 · 분석 원문)        — 둘 다 a2-tally.mjs 가 만든다
// 출력  <dir>/c-input/required/c-packet-NN.{json,md}   C 가 반드시 판정할 것
//       <dir>/c-input/optional-minor/c-packet-NN.{json,md}  리드가 맡기기로 하면 판정할 것
//       <dir>/c-input/C_INSTRUCTIONS.md · c-output.schema.json
//
// C 에게는 **누가 적었는지(A/B)를 숨긴다** — 「지적」 하나와 「다른 검수자는 이 결함을 적지 않았다/심각도를 이렇게 적었다」만 준다.
// 판정은 결함 키 하나에 하나: 그 결함이 실제로 있는가(defect true/false)와 있으면 심각도.
//
// 실행(저장소 루트): node scripts/csat/work-f/a2-c-input.mjs [--dir D:/workspace/projects/_workspace-materials/work-f-data/research/a2] [--per 20]
// 재실행 안전 — c-input/required · optional-minor 의 c-packet 파일을 새로 쓴다(out/C 는 건드리지 않는다).

import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const opt = (n, d) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const DIR = path.resolve(opt('dir', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2'))
const PER = Number(opt('per', '20'))
const OUT = path.join(DIR, 'c-input')
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))

// 기준서(REVIEW_GUIDE.md §3) 결함 코드 정의 — C 가 같은 자로 재게 그대로 싣는다
const CODE_DEF = {
  E0: '근거 칸(quote 또는 reasoning)이 비었다',
  E1: 'quote 가 지문에 있지만 정답을 정하지 못한다(다른 문장이 실제 결정 근거이거나, 그 문장으로는 오답 하나도 배제되지 않는다)',
  E2: 'quote 가 지문·선지에 그대로 없다',
  E3: 'reasoning 이 논리적으로 틀렸거나 다른 답에 닿는다 · 지문에 없는 내용을 근거로 든다',
  E4: '문장 번호 지시가 틀렸다',
  C0: '해설 수가 선지 수와 다르거나 correct 표시 번호가 정답과 다르다',
  C1: '오답 해설이 다른 번호 선지를 설명한다 · 선지 내용과 어긋난다',
  C2: 'how_to_reject 가 배제 근거가 되지 않는다(사실 오류 · 지문 근거 없음 · 왜 틀린지 말하지 않음)',
  C3: 'why_tempting 이 끌리는 이유가 아니다 — 「맞는 진술」 오답의 빈칸은 결함 아님',
  C4: '정답 why_correct 가 비었거나 40자 미만 · 정답을 확정하지 못한다',
  C5: 'trap(함정 이름)이 그 선지의 실제 함정과 맞지 않는다',
  C6: '오답의 how_to_reject 가 비었다',
  H1: '단서가 답을 선언한다(힌트 major · 풀이 단계 minor)',
  H2: '단서가 정답 선지 문장·배열·번호를 그대로 드러낸다(힌트 major · 풀이 단계 minor)',
  H3: '단서가 틀린 방향으로 이끈다 · 지문과 맞지 않는다',
  H4: '단서가 너무 일반적이라 이 문항에서 다음 행동을 정해 주지 못한다',
  L1: '설명 없는 전문 용어·어려운 한자어가 학습자 문장에 있다',
  L2: '한 문장이 200자를 넘거나 겹문장이 세 겹 이상이다',
  L3: '내부 이름·작업 메모가 학습자 문장에 섞였다(학평 [uN] 표기는 화면이 바꿔 보여 주므로 결함 아님)',
  L4: '영어 인용이 길고(20낱말 넘음) 뜻풀이가 없다',
  X1: '위에 없는 결함 — problem 의 설명으로 판단',
}
const DEFAULT_SEV = { E0: 'major', E1: 'major', E2: 'major', E3: 'major', E4: 'minor', C0: 'major', C1: 'major', C2: 'major', C3: 'minor', C4: 'major', C5: 'minor', C6: 'major', H3: 'major', H4: 'minor', L1: 'minor', L2: 'minor', L3: 'major', L4: 'minor' }

const items = new Map()
for (const f of fs.readdirSync(path.join(DIR, 'packets')).filter((x) => /^packet-\d+\.json$/.test(x)).sort()) {
  for (const it of readJson(path.join(DIR, 'packets', f)).items) items.set(it.item_id, it)
}

function claimSides(d) {
  const sides = [d.A, d.B].filter(Boolean)
  if (sides.length === 1) return { claims: sides[0].entries, other: '다른 검수자는 이 결함을 적지 않았다' }
  // 심각도 갈림 — 둘 다 적었다. 큰 쪽을 「지적」으로, 작은 쪽을 「다른 판단」으로(이름 없이)
  const [hi, lo] = sides.sort((x, y) => (x.severity === 'major' ? -1 : 1) - (y.severity === 'major' ? -1 : 1))
  return { claims: hi.entries, other: `다른 검수자도 같은 결함을 적었으나 심각도를 ${lo.severity} 로 보았다: ${lo.entries.map((e) => `[${e.where}] ${e.problem}`).join(' / ')}` }
}

function bundle(list, sub, label) {
  const dir = path.join(OUT, sub)
  fs.mkdirSync(dir, { recursive: true })
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('c-packet-'))) fs.rmSync(path.join(dir, f))
  // 같은 문항의 결함은 같은 묶음에 — 문항 순서로 정렬 후 PER 개 결함씩 끊되 문항 중간에서 끊지 않는다
  const byItem = new Map()
  for (const d of list) {
    if (!byItem.has(d.item_id)) byItem.set(d.item_id, [])
    byItem.get(d.item_id).push(d)
  }
  const groups = []
  let cur = []
  for (const [, ds] of [...byItem.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (cur.length && cur.length + ds.length > PER) { groups.push(cur); cur = [] }
    cur.push(...ds)
  }
  if (cur.length) groups.push(cur)
  const index = []
  groups.forEach((g, gi) => {
    const no = String(gi + 1).padStart(2, '0')
    const qs = g.map((d) => {
      const it = items.get(d.item_id)
      const { claims, other } = claimSides(d)
      return {
        pair_id: d.pair_id,
        item_id: d.item_id,
        analysis_version: d.analysis_version,
        key: d.key,
        code: d.code,
        code_definition: CODE_DEF[d.code],
        default_severity: DEFAULT_SEV[d.code] ?? '힌트면 major · 풀이 단계면 minor(H1 · H2) / 검수자 판단(X1)',
        claim: claims.map((e) => ({ where: e.where, severity: e.severity, problem: e.problem, fix: e.fix ?? null })),
        other_reviewer: other,
      }
    })
    const ids = [...new Set(g.map((d) => d.item_id))]
    const body = { bundle: `${sub}/c-packet-${no}`, label, items: ids.map((id) => {
      const it = items.get(id)
      return { item_id: id, analysis_version: it.analysis_version, exam: it.exam, no: it.no, type_id: it.type_id, type_name: it.type_name, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer, answers: it.answers, analysis: it.analysis, hint: it.hint }
    }), questions: qs }
    fs.writeFileSync(path.join(dir, `c-packet-${no}.json`), JSON.stringify(body, null, 2))
    fs.writeFileSync(path.join(dir, `c-packet-${no}.md`), renderMd(body))
    index.push({ file: `${sub}/c-packet-${no}`, questions: qs.length, items: ids.length })
  })
  return index
}

function renderMd(body) {
  const circ = ['①', '②', '③', '④', '⑤']
  const L = [`# 제3 판정 묶음 ${body.bundle}`, '', `${body.label} · 판정할 결함 ${body.questions.length}개 · 문항 ${body.items.length}개`, '', '판정 방법은 `../C_INSTRUCTIONS.md`, 출력 형식은 `../c-output.schema.json`.', '']
  for (const it of body.items) {
    const a = it.analysis
    L.push('---', '', `## ${it.item_id} (분석 v${it.analysis_version}) · ${it.exam?.label ?? ''} ${it.no}번 · ${it.type_id} ${it.type_name ?? ''}`, '')
    L.push(`정답: ${(it.answers?.length ? it.answers : [it.answer]).map((n) => circ[n - 1] ?? n).join(', ')}`, '', `**발문** ${it.stem ?? ''}`, '', '```text', (it.passage ?? '').trim(), '```', '')
    ;(Array.isArray(it.choices) ? it.choices : []).forEach((c, j) => L.push(`${circ[j]} ${typeof c === 'string' ? c : JSON.stringify(c)}`))
    L.push('', '**분석(판정 대상 판본)**', '', `- answer_locus.quote: ${a.answer_locus?.quote ?? '(없음)'}`, `- answer_locus.reasoning: ${a.answer_locus?.reasoning ?? '(없음)'}`, `- measured_ability: ${a.measured_ability ?? ''}`, `- design_intent: ${a.design_intent ?? ''}`)
    for (const c of a.choice_analysis ?? []) {
      if (c.verdict === 'correct') L.push(`- choice_analysis[n=${c.n}] 정답 · why_correct: ${c.why_correct ?? '(없음)'}`)
      else L.push(`- choice_analysis[n=${c.n}] 오답 [${c.trap ?? '-'}] · why_tempting: ${c.why_tempting ?? '(없음)'} · how_to_reject: ${c.how_to_reject ?? '(없음)'}`)
    }
    ;(a.solve_procedure ?? []).forEach((s, j) => L.push(`- solve_procedure[${j + 1}]: ${s.step ?? ''}${s.on_fail ? ` — on_fail: ${s.on_fail}` : ''}`))
    if (it.hint) for (const s of it.hint.steps) L.push(`- hint.steps[n=${s.n}]: ${s.text}`)
    L.push('', '### 판정할 결함', '')
    for (const q of body.questions.filter((x) => x.item_id === it.item_id)) {
      L.push(`#### ${q.pair_id}`, '', `- 코드 ${q.code}: ${q.code_definition} (기본 심각도: ${q.default_severity})`)
      for (const c of q.claim) {
        L.push(`- 지적 [${c.where}] (${c.severity}): ${c.problem}`)
        if (c.fix) L.push(`  - 제안: ${c.fix.field} → ${c.fix.proposed}`)
      }
      L.push(`- ${q.other_reviewer}`, '')
    }
  }
  return L.join('\n')
}

const required = readJson(path.join(DIR, 'disagreements.json'))
const minor = fs.existsSync(path.join(DIR, 'minor-unconfirmed.json')) ? readJson(path.join(DIR, 'minor-unconfirmed.json')) : []
const idxR = bundle(required, 'required', '필수 — 한 검수자만 major 로 적었거나 심각도가 갈린 결함')
const idxM = bundle(minor, 'optional-minor', '선택 — 한 검수자만 minor 로 적은 결함(리드가 맡기기로 한 경우에만)')
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ required: idxR, optional_minor: idxM, required_pairs: required.length, optional_pairs: minor.length }, null, 2))
console.log(`필수 ${required.length}개 → ${idxR.length}묶음 · 선택(minor) ${minor.length}개 → ${idxM.length}묶음 · ${OUT}`)
