// docs/csat-learner/method/m3b/criteria-g5.mjs
// M3 기준 v2 · g5(D 관계): R-VOCAB · X-VOCAB. 읽기만 한다 — 파일을 쓰지 않는다(재실행 안전).
// 사용: node criteria-g5.mjs            → 기준 JSON 을 stdout 에 출력
//       node criteria-g5.mjs --check    → criteria-g5.json 과 대조 + 동작 문장 · holdout 검사
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../../..')
const J = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'))
const M = J('scripts/csat/method/m1b/m1b-matrix.json')
const U = J('scripts/csat/method/m1b/union-m1b.json')
const GATE = J('scripts/csat/method/m1b/gate-m1b-final.result.json')
const ROOTS = J('docs/csat-learner/method/m2b/roots-final.json')
const TAKE = readFileSync(resolve(ROOT, 'apps/web/src/lib/csat/takeaway.ts'), 'utf8')

// holdout 회차 — 문자열을 조각으로 만들어 이 파일에도 id 가 그대로 남지 않게 한다
const HOLD = [['20', '26'], ['M27', '06'], ['M26', '09'], ['20', '19'], ['M21', '06']].map((p) => p.join(''))
const holdRe = new RegExp(`(^|[^A-Z0-9])(${HOLD.join('|')})(#|[A-Z]?#)`)

const idsOf = (t) => Object.keys(M.items).filter((k) => M.items[k].type === t)
const has = (i, f, k) => !!(M.items[i][f] && M.items[i][f][k])
const withF = (ids, f, k) => ids.filter((i) => has(i, f, k))
const withU = (ids, f, k) => ids.filter((i) => U[i] && U[i][f] && U[i][f][k])
const lureIds = (ids, k) => ids.filter((i) => Object.values(M.items[i].lures || {}).some((o) => o[k]))
const top = (ids, f) => {
  const c = {}
  for (const i of ids) for (const k in M.items[i][f] || {}) c[k] = (c[k] || 0) + 1
  return Object.entries(c).sort((a, b) => b[1] - a[1])
}
const pct = (a, b) => Math.round((a / b) * 1000) / 10
const ex = (arr, n = 3) => arr.slice(0, n)
const cxOf = (ids) => {
  const s = new Set()
  for (const lvl of ['support1', 'support2']) for (const r of Object.values(ROOTS[lvl].roots)) for (const x of r.counterexamples?.ids || []) s.add(x)
  return ids.filter((i) => s.has(i))
}
const v1 = (() => {
  const m = TAKE.match(/const VOCAB = two\('([^']+)', '([^']+)', '([^']+)'/)
  return { core: m[1], method: m[2], but: m[3] }
})()
const twoPath = (ids) => {
  const items = ids.filter((i) => (M.items[i].two_path || []).length)
  return { items, opts: items.reduce((s, i) => s + M.items[i].two_path.length, 0) }
}

function rvocab() {
  const ids = idsOf('R-VOCAB'), n = ids.length
  const entry = top(ids, 'entry')[0]
  const dir = withF(ids, 'must_do', '관계로 방향 정하기')
  const axis = withF(ids, 'must_do', '축 문장 잡기')
  const flip = withU(ids, 'must_do', '반대말로 바꿔 넣어 확인')
  const polar = withF(ids, 'how', '낱말 극성 뒤집기')
  const abc = withU(ids, 'how', '(A)(B)(C) 문맥 맞는 낱말 고르기')
  const band = ids.filter((i) => M.items[i].band === '25~28')
  const chain = withF(ids, 'must_do', '받는 말 잇고 차례 세우기')
  const cx = cxOf(ids)
  const lFlip = lureIds(ids, '방향·극성 뒤집기'), lNo = lureIds(ids, '받을 말 없이 잇기')
  const tp = twoPath(ids)
  return {
    n,
    essence: { text: '출제자는 문맥과 거꾸로 가는 낱말 하나를 심어 둔다.', basis: `how 낱말 극성 뒤집기 ${polar.length}/${n}` },
    entry: { text: '밑줄마다 앞뒤가 늘림·줄임 중 어느 쪽을 원하는지 정한다.', basis: `entry ${entry[0]} ${entry[1]}/${n} (${pct(entry[1], n)}%)` },
    method: [
      { step: '밑줄 앞뒤 문장을 보고 글이 가는 방향을 정한다.', group: '관계로 방향 정하기', n: dir.length, ids: ex(dir) },
      { step: '글의 결론 문장을 보고 밑줄이 같은 쪽인지 가른다.', group: '축 문장 잡기', n: axis.length, ids: ex(axis) },
      { step: '밑줄 낱말을 반대말로 바꿔 넣고 어느 쪽이 이어지는지 가른다.', group: '관계로 방향 정하기(잔: 반대말로 바꿔 넣어 확인)', n: flip.length, ids: ex(flip) },
    ],
    conditions: [
      { when: '(A)(B)(C) 네모 안 두 낱말을 고르는 꼴이면', n: abc.length, pct: pct(abc.length, n), then: '네모마다 앞뒤를 따로 보고 맞는 쪽을 가른다.', ids: ex(abc) },
      { when: '밑줄 앞 문장이 지시어로 내용을 넘겨받으면', n: chain.length, pct: pct(chain.length, n), then: '지시어가 받은 말을 찾아 그 방향을 이어서 정한다.', ids: ex(chain) },
      { when: '25~28번대에 놓인 옛 회차 문항이면', n: band.length, pct: pct(band.length, n), then: '번호만 다를 뿐 같은 걸음으로 방향을 가른다.', ids: ex(band) },
      { when: '오답이 방향 뒤집기가 아닌 M2 반례 문항이면', n: cx.length, pct: pct(cx.length, n), then: '방향이 애매하면 반대말을 넣어 앞뒤가 끊기는지 본다.', ids: ex(cx) },
    ],
    neighbor: { types: ['R-GRAMMAR', 'X-VOCAB'], split: '어법은 꼴이 자리에 맞는지, 어휘는 뜻의 방향이 맞는지를 본다.' },
    lure_questions: [
      { ask: '이 낱말의 늘림·줄임이 앞 문장 방향과 같은가?', group: '방향·극성 뒤집기', n: lFlip.length, ids: ex(lFlip) },
      { ask: '이 낱말이 받는 말이 앞 문장에 실제로 있는가?', group: '받을 말 없이 잇기', n: lNo.length, ids: ex(lNo) },
    ],
    two_path: { items: tp.items.length, options: tp.opts, ids: ex(tp.items), note: '한 오답을 방향 물음과 받는 말 물음 두 길로 거를 수 있다.' },
    roots: ['R2'], branch: 'D',
    v1,
    why_changed: `v1 은 「반대말로 바꿔 읽기」가 첫 걸음; v2 는 방향 정하기(${dir.length}/${n})를 먼저, 반대말 넣기(잔 ${flip.length}/${n})는 확인 걸음으로 내렸다.`,
    weak: `관문 M1b 미통과: ${(GATE.summary.fail['R-VOCAB'] || []).join(' · ')} — 오답 물음 칸이 약하다. 반례 ${cx.length}건 · 25~28번대 표본 ${band.length}.`,
  }
}

function xvocab() {
  const ids = idsOf('X-VOCAB'), n = ids.length
  const entry = top(ids, 'entry')[0]
  const dir = withF(ids, 'must_do', '관계로 방향 정하기')
  const near = withU(ids, 'must_do', '인접 진술에 방향 맞추기')
  const after = withU(ids, 'must_do', '뒤 진술에 방향 맞추기')
  const flip = withU(ids, 'must_do', '반대말로 바꿔 넣어 확인')
  const polar = withF(ids, 'how', '낱말 극성 뒤집기')
  const axis = withF(ids, 'must_do', '축 문장 잡기')
  const meta = withF(ids, 'must_do', '층위·비유 옮기기')
  const cx = cxOf(ids)
  const lFlip = lureIds(ids, '방향·극성 뒤집기'), lPart = lureIds(ids, '부분을 전체로 올리기')
  const anyLure = ids.filter((i) => Object.values(M.items[i].lures || {}).some((o) => Object.keys(o).length))
  const tp = twoPath(ids)
  return {
    n,
    essence: { text: '출제자는 긴 글 속 낱말 하나를 반대 방향으로 바꿔 둔다.', basis: `how 낱말 극성 뒤집기 ${polar.length}/${n}` },
    entry: { text: '밑줄마다 바로 앞뒤 문장이 원하는 방향을 정한다.', basis: `entry ${entry[0]} ${entry[1]}/${n} (${pct(entry[1], n)}%) · 잔 인접 진술에 방향 맞추기 ${near.length}/${n}` },
    method: [
      { step: '밑줄 바로 앞뒤 문장을 보고 늘림·줄임 방향을 정한다.', group: '관계로 방향 정하기(잔: 인접 진술에 방향 맞추기)', n: near.length, ids: ex(near) },
      { step: '밑줄 뒤에 이어지는 문장을 보고 그 방향이 맞는지 가른다.', group: '관계로 방향 정하기(잔: 뒤 진술에 방향 맞추기)', n: after.length, ids: ex(after) },
      { step: '밑줄 낱말을 반대말로 바꿔 넣고 어느 쪽이 이어지는지 가른다.', group: '관계로 방향 정하기(잔: 반대말로 바꿔 넣어 확인)', n: flip.length, ids: ex(flip) },
    ],
    conditions: [
      { when: '밑줄 문장이 글 전체 결론과 닿아 있으면', n: axis.length, pct: pct(axis.length, n), then: '결론 문장의 방향을 보고 밑줄을 가른다.', ids: ex(axis) },
      { when: '밑줄 낱말이 비유나 한 단계 위 말로 쓰였으면', n: meta.length, pct: pct(meta.length, n), then: '비유를 풀어 본뜻의 방향으로 가른다.', ids: ex(meta) },
      { when: '방향 뒤집기 오답이 드러나지 않는 M2 반례면', n: cx.length, pct: pct(cx.length, n), then: '반대말을 넣어 보고 앞뒤가 끊기는 쪽을 가른다.', ids: ex(cx) },
    ],
    neighbor: { types: ['R-VOCAB', 'X-REFER'], split: '같은 장문에서 지칭은 누구인지, 어휘는 뜻의 방향을 본다.' },
    lure_questions: [
      { ask: '이 낱말의 늘림·줄임이 앞뒤 문장 방향과 같은가?', group: '방향·극성 뒤집기', n: lFlip.length, ids: ex(lFlip) },
      { ask: '이 낱말이 한 사례에만 맞고 글 전체 방향과 어긋나는가?', group: '부분을 전체로 올리기', n: lPart.length, ids: ex(lPart) },
    ],
    two_path: { items: tp.items.length, options: tp.opts, ids: ex(tp.items), note: '두 길 선지 없음' },
    roots: ['R2'], branch: 'D',
    v1,
    why_changed: `v1 은 단문 어휘와 같은 문장; v2 는 긴 글이라 바로 앞뒤(잔 ${near.length}/${n})부터 보고 결론 문장은 조건(${axis.length}/${n})으로 둔다.`,
    weak: `관문 M1b 통과. 굵은 오답 갈래가 있는 문항 ${anyLure.length}/${n} 뿐이라 오답 물음 받침이 얇다 · 반례 ${cx.length}건 · 비유 조건 표본 ${meta.length}.`,
  }
}

const out = { 'R-VOCAB': rvocab(), 'X-VOCAB': xvocab() }

if (!process.argv.includes('--check')) {
  process.stdout.write(JSON.stringify(out, null, 2) + '\n')
} else {
  const errs = []
  const file = readFileSync(resolve(HERE, 'criteria-g5.json'), 'utf8')
  if (JSON.stringify(JSON.parse(file)) !== JSON.stringify(out)) errs.push('criteria-g5.json 이 스크립트 결과와 다르다')
  const self = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  for (const [name, txt] of [['json', file], ['mjs', self]]) if (holdRe.test(txt)) errs.push(`holdout id in ${name}`)
  const allIds = []
  for (const [t, c] of Object.entries(out)) {
    for (const s of c.method) {
      if (!/(보고|넣고)/.test(s.step) || !/(가른다|정한다)\.$/.test(s.step)) errs.push(`${t} step 동작 아님: ${s.step}`)
      allIds.push(...s.ids)
    }
    for (const q of c.lure_questions) {
      if (!/^이 낱말/.test(q.ask) || !/(같은가|있는가|어긋나는가)\?$/.test(q.ask)) errs.push(`${t} ask 동작 아님: ${q.ask}`)
      allIds.push(...q.ids)
    }
    for (const k of c.conditions) { if (!/(가른다|정한다|본다)\.$/.test(k.then)) errs.push(`${t} then: ${k.then}`); allIds.push(...k.ids) }
    for (const x of [...c.method, ...c.conditions, ...c.lure_questions]) if (x.ids.length < 1 || x.ids.length > 3) errs.push(`${t} ids 1~3 아님`)
  }
  for (const i of allIds) if (!M.items[i]) errs.push(`553 밖 id ${i}`)
  console.log(errs.length ? errs.join('\n') : `OK — 숫자 재계산 일치 · 동작 문장 · holdout 0 · id ${allIds.length}개 모두 553 안`)
  process.exit(errs.length ? 1 : 0)
}
