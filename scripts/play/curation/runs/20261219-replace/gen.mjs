// scripts/play/curation/runs/20261219-replace/gen.mjs
// 선정표 교체안 → apply.json · changes.json. 입력: targets.json · verify-a/b.json(제외 확인) · cand-input.json · cand-review-1~3.json(보충 확인)
// · judge-codex.json(두 번째 AI 나이대 판정). 읽기만 한다(DB 쓰기는 apply.mjs).
// 실행: node scripts/play/curation/runs/20261219-replace/gen.mjs
import fs from 'node:fs'
import path from 'node:path'

const D = path.resolve('scripts/play/curation/runs/20261219-replace')
const J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))
const AT = '2026-12-19T12:00:00.000Z'
const APPROVAL = 'play-curation-20261219-replace'
const T = new Map(J('targets.json').targets.map((t) => [t.id, t]))
const verify = [...J('verify-a.json').items, ...J('verify-b.json').items].map((x) => ({ ...x, file: J('verify-a.json').items.includes(x) ? 'verify-a.json' : 'verify-b.json' }))
// 조정자 추가분(review-s3 · review-fixes-s1a-s2a · review-s4) — 메인이 직접 확인한 판정
const MAIN = [
  { id: '5d893a79', verdict: 'exclude', reason: 'rights_suspect', why: '6·8쪽 삽화 우하단에 「MINIMAX | Hailuo AI」 생성형 AI 워터마크를 직접 확인 — 원작 삽화가 아닌 AI 생성 그림, CC BY 원저작 근거 약함', pictures_seen: [6, 8] },
  { id: 'ce7fe65c', verdict: 'keep', reason: null, why: '청결 캠페인 이야기(침 뱉기·노상 배변을 말리는 외계인) — 11·12·21쪽 그림은 담백한 선화이고 배변 장면 묘사 없음. 21쪽 "defecate or urinate in public" 문장은 질문·다시 말하기에서 피하면 됨. 발행본, 남김', pictures_seen: [11, 12, 21] },
  { id: '58ea5bac', verdict: 'exclude', reason: 'text_damaged', why: '그림 속 큰 글자 낱말이 본문에서 빠짐 — 1쪽 "animals: and small", 8쪽 "They from branch", 10·11쪽 동사 누락 등 8쪽 이상 문장 깨짐(review-fixes-s1a-s2a 와 DB 글 대조)', pictures_seen: [] },
  { id: '6aa8efc9', verdict: 'exclude', reason: 'text_damaged', why: '12쪽 중 8쪽 문장이 잘림 — 3~5쪽 "the monster looked But Lwando knew she was just", 10쪽 "And bi", 12쪽 "helping them feel" (감정 낱말이 그림 글자로만 있음)', pictures_seen: [] },
  { id: '25abd9d1', verdict: 'exclude', reason: 'text_damaged', why: '"It\'s a...", "going up and...", "It\'s time to..." 처럼 끊기고 동물 이름이 그림에만 있음, 5·7·10쪽 글 없음 — 글만으로 줄거리 불가', pictures_seen: [] },
  { id: '38ceb721', verdict: 'keep_fix', reason: 'text_damaged', why: '대사 누락 3쪽 이상(3쪽 "slowly,", 4쪽 "ge" 잘림, 5쪽 "she says." 대사 없음, 11쪽 빈 쪽) — 보충 후보 부족으로 제외 대신 원문 보정 후 유지', pictures_seen: [] },
  { id: '26a80bc5', verdict: 'keep_fix', reason: 'text_damaged', why: '전 쪽 끝 쪽번호(2/12 등) 찌꺼기, 10·11쪽 수학 설명·문제 쪽 — 보충 후보 부족으로 제외 대신 원문 정리(쪽번호 제거·활동 쪽 제외) 후 유지', pictures_seen: [] },
  { id: '074b7827', verdict: 'keep', reason: null, why: '삽화 8장이 실사 사진(1·4·6쪽 확인, 워터마크 없음). 권리 기록 pass · 시드 pass · 출처 표기에 "illustrated by Anita Mani, Vijay Kumar Sethi … Pratham Books (images), licensed under CC BY 4.0" — 사진 제공자와 CC BY 근거가 원천 표기에 있음, 남김', pictures_seen: [1, 4, 6] },
  { id: '2cc5ebe1', verdict: 'keep', reason: null, why: 'NLB·Tote Board 로고는 출판(National Library Board, Singapore)·후원 표기 — 권리 기록 pass, 출처 표기 "published by National Library Board … CC BY 4.0". 단 시드 권리에 illustrations_excluded:true 가 있어 삽화 사용 근거 확인 필요(보고)', pictures_seen: [] },
  { id: '6a96ff7a', verdict: 'keep', reason: null, why: 'NLB·Tote Board 로고는 출판·후원 표기 — 권리 기록·시드 pass, 출처 표기 "published by National Library Board … CC BY 4.0"', pictures_seen: [] },
].map((x) => ({ ...x, id: [...T.keys()].find((k) => k.startsWith(x.id)), file: 'gen.mjs(main)' }))
const all = [...verify, ...MAIN]

const ops = [], changes = []
const freed = []
for (const v of all) {
  const t = T.get(v.id)
  if (!t) throw new Error(`no target ${v.id}`)
  if (v.verdict !== 'exclude') { changes.push({ op: v.verdict, id: t.id, title: t.title, status: t.status, stage: t.slate.stage, type: t.slate.type, stem: t.slate.stem, why: v.why, file: v.file }); continue }
  const marker = `quality_20261219:${v.reason}`
  ops.push({ id: t.id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present' },
    set: { 'play_slate_p500.excluded': marker, 'play_slate_p500.excluded_basis': { at: AT, review: 'ai_review', approval: APPROVAL, reason: v.reason, why: v.why, pictures_seen: v.pictures_seen ?? [], file: `scripts/play/curation/runs/20261219-replace/${v.file === 'gen.mjs(main)' ? 'gen.mjs' : v.file}` } } })
  changes.push({ op: 'exclude', id: t.id, title: t.title, status: t.status, source: t.source, stage: t.slate.stage, type: t.slate.type, stem: t.slate.stem, reason: marker, why: v.why })
  freed.push({ id: t.id, title: t.title, stage: t.slate.stage, type: t.slate.type, stem: !!t.slate.stem })
}

// 보충 — 직접 검토 use=true · 권리 깨끗(pool) · 두 AI kids(기존 합의 또는 이번 Claude 검토 + Codex)
const cin = new Map(J('cand-input.json').items.map((x) => [x.id, x]))
const rev = ['cand-review-1.json', 'cand-review-2.json', 'cand-review-3.json'].flatMap((f) => J(f).items.map((x) => ({ ...x, file: f })))
const codex = new Map(J('judge-codex.json').map((x) => [x.id, x]))
const use = []
for (const r of rev.filter((x) => x.use)) {
  const c = cin.get(r.id)
  if (!c) throw new Error(`no cand ${r.id}`)
  let judge = null
  if (c.judge_agree !== 'kids') {
    const b = codex.get(r.id)
    if (r.kid_band !== 'kids' || b?.verdict !== 'kids') { changes.push({ op: 'skip_candidate', id: r.id, title: r.title, why: `two-AI not both kids: claude=${r.kid_band} codex=${b?.verdict}` }); continue }
    judge = { at: AT, agree: 'kids', review: 'ai_review', approval: APPROVAL,
      claude: { actor: 'ai:claude-subagent:replace-review', ai_model: 'claude-opus-5-5', review: 'ai_review', verdict: r.kid_band, reasons: r.why, file: `scripts/play/curation/runs/20261219-replace/${r.file}` },
      codex: { actor: 'ai:codex-cli:kid-judge', ai_model: 'codex', review: 'ai_review', verdict: b.verdict, reasons: b.reasons, flag_pages: b.flag_pages ?? [] } }
  }
  use.push({ r, c, judge })
}
// 같은 단계·유형·STEM 칸 → 같은 단계 → 가까운 단계 순으로 빈 칸에 짝짓는다(기록용).
const slots = [...freed]
const pairs = []
const score = (s, u) => (s.stage === u.r.stage ? 0 : 10 * Math.abs(s.stage - u.r.stage)) + (s.type === u.r.type ? 0 : 2) + (s.stem === !!u.r.stem ? 0 : 1)
const queue = [...use].sort((a, b) => Number(!!b.r.stem) - Number(!!a.r.stem) || b.r.stage - a.r.stage)
// 1차: 같은 단계 칸만(STEM 후보가 먼저 STEM 칸을 잡는다) · 2차: 남은 후보를 가까운 단계 칸에
for (const exact of [true, false]) {
  for (const u of queue.filter((x) => !pairs.some((p) => p.u === x))) {
    const cands = slots.filter((s) => !exact || s.stage === u.r.stage)
    if (!cands.length) continue
    cands.sort((a, b) => score(a, u) - score(b, u))
    slots.splice(slots.indexOf(cands[0]), 1)
    pairs.push({ u, s: cands[0] })
  }
}
for (const { u, s } of pairs) {
  const { r, c, judge } = u
  if (judge) {
    ops.push({ id: c.id, absent: 'kid_judge_replace_20261219', set: { kid_judge_replace_20261219: judge } })
    if (c.age_band == null) ops.push({ id: c.id, age_band: 'kids' })
  }
  const v = { at: AT, stem: !!r.stem, type: r.type, shelf: r.shelf, stage: r.stage, review: 'ai_review', approval: APPROVAL, stem_loop: r.stem ? r.stem_loop : null,
    basis: `replace_20261219:${r.file}${judge ? '+codex' : '+kid_judge_ai'}`, fills: s.id }
  ops.push({ id: c.id, absent: 'play_slate_p500', ready_kids: true, set: { play_slate_p500: v } })
  changes.push({ op: 'add', id: c.id, title: c.title, source: c.source, status: c.status, word_count: c.word_count, stage: r.stage, type: r.type, stem: !!r.stem, shelf: r.shelf, fills: `${s.title} (st${s.stage} ${s.type}${s.stem ? ' stem' : ''})`, why: r.why })
}
const gaps = slots.map((s) => ({ id: s.id, title: s.title, stage: s.stage, type: s.type, stem: s.stem }))
fs.writeFileSync(path.join(D, 'apply.json'), JSON.stringify(ops, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'changes.json'), JSON.stringify({ at: AT, approval: APPROVAL, review: 'ai_review', excluded: freed.length, added: pairs.length, unfilled: gaps, changes }, null, 1) + '\n')
const cnt = (xs, f) => xs.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {})
console.log({ excluded: freed.length, added: pairs.length, unfilled: gaps.length, ops: ops.length })
console.log('freed', cnt(freed, (s) => `${s.stage}:${s.type}${s.stem ? ':stem' : ''}`))
console.log('added', cnt(pairs, (p) => `${p.u.r.stage}:${p.u.r.type}${p.u.r.stem ? ':stem' : ''}`))
console.log('unfilled', cnt(gaps, (s) => `${s.stage}:${s.type}${s.stem ? ':stem' : ''}`))
