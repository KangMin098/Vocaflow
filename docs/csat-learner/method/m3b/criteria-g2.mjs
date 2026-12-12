// docs/csat-learner/method/m3b/criteria-g2.mjs
// M3 기준조 g2(A 빈칸 · 압축 · 장면) — 숫자는 전부 m1b-matrix.json 에서 다시 센다. 읽기만 한다(재실행 안전).
// 사용: node criteria-g2.mjs            → JSON 을 stdout 으로
//       node criteria-g2.mjs --check    → criteria-g2.json 과 비교 + 동작 문장 · holdout 검사
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../../../..')
const M = JSON.parse(readFileSync(join(root, 'scripts/csat/method/m1b/m1b-matrix.json'), 'utf8'))
const ROOTS = JSON.parse(readFileSync(join(root, 'docs/csat-learner/method/m2b/roots-final.json'), 'utf8')).support1.roots
const GATE = JSON.parse(readFileSync(join(root, 'scripts/csat/method/m1b/gate-m1b-final.result.json'), 'utf8')).summary
const HOLDOUT = ['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018']

const items = Object.entries(M.items)
const of = (t) => items.filter(([, v]) => v.type === t)
const has = (field, g) => ([, v]) => !!(v[field] && v[field][g])
const lureHas = (g) => ([, v]) => Object.values(v.lures).some((o) => o[g])
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0)
const cnt = (t, pred) => of(t).filter(pred).length
const idsOf = (t, pred) => of(t).filter(pred).map(([k]) => k)
function pick(t, pred, want) {
  const pool = idsOf(t, pred)
  // 손으로 고른 예시 중 조건에 맞는 것만 남기고, 모자라면 조건 안 문항에서 앞쪽으로 채운다(1~3개)
  const kept = want.filter((w) => pool.includes(w))
  for (const p of pool) { if (kept.length >= Math.min(2, pool.length)) break; if (!kept.includes(p)) kept.push(p) }
  return kept.slice(0, 3)
}
function step(t, group, text, want) {
  return { step: text, group, n: cnt(t, has('must_do', group)), ids: pick(t, has('must_do', group), want) }
}
function cond(t, pred, when, then, want) {
  const n = cnt(t, pred)
  return { when, n, pct: pct(n, of(t).length), then, ids: pick(t, pred, want) }
}
function ask(t, group, text, want) {
  return { ask: text, group, n: cnt(t, lureHas(group)), ids: pick(t, lureHas(group), want) }
}
const top = (t, field) => Object.entries(M.matrix[t][field]).sort((a, b) => b[1] - a[1])[0]
function twoPath(t) {
  let opts = 0, tp = 0
  for (const [, v] of of(t)) { opts += Object.keys(v.lures).length; tp += v.two_path.length }
  return { opts, tp, pct: pct(tp, opts) }
}
const ce = (t, r) => ROOTS[r].counterexamples.ids.filter((i) => M.items[i]?.type === t)

const out = {}

// ── R-BLANK ──
{
  const t = 'R-BLANK', n = of(t).length
  const [hg, hn] = top(t, 'how'); const [eg, en] = top(t, 'entry'); const tp = twoPath(t)
  const r2ce = ce(t, 'R2')
  out[t] = {
    n,
    essence: { text: '지문 여러 곳의 말을 한 말로 합쳐 빈칸에 비운다.', basis: `how ${hg} ${hn}/${n}` },
    entry: { text: '빈칸 문장을 보고 빈칸이 받을 성분과 방향을 정한다.', basis: `entry ${eg} ${en}/${n} (${pct(en, n)}%)` },
    method: [
      step(t, '관계로 방향 정하기', '빈칸 앞뒤 대조·부정 말을 보고 빈칸 쪽 방향을 정한다.', ['2024#31', 'M2509#34']),
      step(t, '재진술 대응·합치기', '빈칸과 같은 뜻을 말한 지문 문장을 찾아 맞댄다.', ['M2109#31', '2025#32']),
      step(t, '축 문장 잡기', '글의 축 문장을 보고 빈칸이 그 축의 어느 쪽인지 가른다.', ['M2209#31']),
    ],
    conditions: [
      cond(t, has('must_do', '층위·비유 옮기기'), '빈칸 말이 사례보다 한 층 위(추상·비유)일 때',
        '사례 여러 개를 묶어 한 층 올린 말과 맞댄다.', ['M2606#31']),
      cond(t, has('must_do', '받는 말 잇고 차례 세우기'), '빈칸 바로 뒤 문장이 빈칸 말을 받아 이을 때',
        '뒤 문장이 받는 말을 보고 빈칸 내용을 정한다.', ['2020#34', 'M1809#33']),
      cond(t, ([k, v]) => r2ce.includes(k), '대조 신호 없이 같은 방향으로만 이어질 때(M2 R2 반례)',
        '방향 정하기를 건너뛰고 재진술 맞대기로 가른다.', r2ce.slice(0, 3)),
      cond(t, ([, v]) => v.band === '35~40', '35~40번대에 놓인 빈칸일 때',
        '글 전체 재진술을 보고 빈칸 범위를 넓게 잡는다.', ['2014A#35']),
    ],
    neighbor: { types: ['R-SUMMARY', 'R-IMPLY'], split: '요약은 두 칸을 결론 방향에, 함축은 밑줄 비유를 풀어 맞댄다; 빈칸은 한 칸을 앞뒤 문장에 맞댄다.' },
    lure_questions: [
      ask(t, '방향·극성 뒤집기', '선지를 넣어 읽고 지문 방향과 같은 쪽인지 가른다.', ['2024#31', 'M2509#32']),
      ask(t, '지문 밖에서 끌어오기', '선지 화제를 보고 지문에 나온 화제인지 가른다.', ['2014A#35', 'M2406#31']),
    ],
    two_path: { options: tp.opts, two_path: tp.tp, pct: tp.pct, note: '한 오답을 방향 물음과 화제 물음 두 물음으로 거를 수 있다.' },
    roots: ['R1', 'R2'], branch: 'A',
    v1: { core: '빈칸은 지문에 이미 있는 말을 다시 말한 자리.', method: '넣어 읽어 그 말과 같은 뜻인지 본다.', but: '빈칸 문장에 부정 · 양보가 있으면, 그 틀이 뜻을 뒤집는지 먼저 정한다.' },
    why_changed: `v1 의 「부정·양보면」 조건을 첫 걸음(방향 정하기 ${cnt(t, has('must_do', '관계로 방향 정하기'))}/${n})으로 올리고, 재진술 맞대기(${cnt(t, has('must_do', '재진술 대응·합치기'))}/${n})를 둘째로 둔다.`,
    weak: `관문 M1b 미통과(${GATE.fail[t].join(' · ')}) — how 칸 · essence basis 약함. 35~40번대 ${cnt(t, ([, v]) => v.band === '35~40')}문항 · 차례 잇기 ${cnt(t, has('must_do', '받는 말 잇고 차례 세우기'))}문항 표본 적음.`,
  }
}

// ── R-BLANK2 ──
{
  const t = 'R-BLANK2', n = of(t).length
  const [eg, en] = top(t, 'entry'); const [hg, hn] = top(t, 'how')
  out[t] = {
    n,
    essence: { text: '두 빈칸에 서로 다른 관계 말을 비워 둔다.', basis: `must_do 관계로 방향 정하기 ${cnt(t, has('must_do', '관계로 방향 정하기'))}/${n} · how ${hg} ${hn}/${n}` },
    entry: { text: '두 빈칸 앞뒤 문장을 보고 칸마다 관계를 정한다.', basis: `entry ${eg} ${en}/${n}` },
    method: [
      step(t, '관계로 방향 정하기', '칸 앞뒤 두 문장을 보고 같은 쪽인지 반대쪽인지 가른다.', ['2014A#36', '2014B#37']),
      step(t, '층위·비유 옮기기', '칸 뒤 문장이 예시인지 결론인지 보고 층을 가른다.', ['2014B#36']),
    ],
    conditions: [
      cond(t, lureHas('받을 말 없이 잇기'), '한 칸만 맞고 다른 칸이 앞 말을 못 받을 때',
        '두 칸 쌍을 보고 둘 다 맞는 쌍인지 가른다.', ['2014A#36', '2014B#37']),
    ],
    neighbor: { types: ['R-BLANK', 'X-BLANK'], split: '두 칸 쌍의 둘째 칸에서 갈린다; 낱말 한 칸은 R-BLANK 걸음을 쓴다.' },
    lure_questions: [
      ask(t, '부분을 전체로 올리기', '선지 쌍의 둘째 칸을 보고 그 칸 관계에도 맞는지 가른다.', ['2014A#36', '2014B#36']),
      ask(t, '받을 말 없이 잇기', '연결 말 뒤 문장을 보고 앞 말을 받는지 가른다.', ['2014B#37']),
    ],
    two_path: { options: twoPath(t).opts, two_path: twoPath(t).tp, pct: twoPath(t).pct, note: 'two_path 선지 없음.' },
    roots: ['R2'], branch: 'D',
    v1: { core: '두 빈칸은 각자 다른 조건을 건다.', method: '두 칸이 다 맞는 쌍만 남긴다.', but: '한 칸이 먼저 확정돼도 끝내지 않고, 다른 칸의 조건을 그 쌍에 대 본다.' },
    why_changed: `v1 은 두 칸 조건만 말했다 — 칸 조건이 관계 방향(${cnt(t, has('must_do', '관계로 방향 정하기'))}/${n})이라는 것을 걸음으로 적는다.`,
    weak: `표본 ${n}문항(2014 두 회차뿐) — 분포 근거 약함. R2 뿌리 ${ROOTS.R2.types[t]}문항 · R1 ${ROOTS.R1.types[t]}문항 받침.`,
  }
}

// ── X-BLANK ──
{
  const t = 'X-BLANK', n = of(t).length
  const [eg, en] = top(t, 'entry'); const [hg, hn] = top(t, 'how'); const tp = twoPath(t)
  const r1ce = ce(t, 'R1')
  out[t] = {
    n,
    essence: { text: '긴 글의 결론을 한 말로 합쳐 빈칸에 비운다.', basis: `how ${hg} ${hn}/${n}` },
    entry: { text: '빈칸 문장을 보고 글의 어느 결론을 받는지 정한다.', basis: `entry ${eg} ${en}/${n}` },
    method: [
      step(t, '관계로 방향 정하기', '빈칸 앞 대조 말을 보고 빈칸 쪽 방향을 정한다.', ['2015#42', '2016#42']),
      step(t, '재진술 대응·합치기', '두 문단의 같은 뜻 문장을 찾아 빈칸과 맞댄다.', ['2014A#42', 'M1809#42']),
    ],
    conditions: [
      cond(t, has('must_do', '받는 말 잇고 차례 세우기'), '빈칸 뒤 문장이 빈칸 말을 받아 이을 때',
        '뒤 문장이 받는 말을 보고 빈칸 내용을 정한다.', idsOf(t, has('must_do', '받는 말 잇고 차례 세우기')).slice(0, 1)),
      cond(t, ([k]) => r1ce.includes(k), '뜻 옮기기보다 관계가 답을 정할 때(M2 R1 반례)',
        '빈칸 앞뒤 관계 말을 보고 방향부터 정한다.', r1ce.slice(0, 1)),
    ],
    neighbor: { types: ['R-BLANK', 'X-TITLE'], split: '제목은 글 전체를, 빈칸은 한 문장 자리를 맞댄다.' },
    lure_questions: [
      ask(t, '방향·극성 뒤집기', '선지를 넣어 읽고 결론 방향과 같은 쪽인지 가른다.', ['2015#42']),
      ask(t, '한 성분 바꾸기', '선지 성분 하나씩을 보고 지문 말과 같은지 가른다.', ['2014A#42']),
    ],
    two_path: { options: tp.opts, two_path: tp.tp, pct: tp.pct, note: '한 오답을 방향 물음과 성분 물음 두 물음으로 거를 수 있다.' },
    roots: ['R1', 'R2'], branch: 'A',
    v1: out['R-BLANK'].v1,
    why_changed: `R-BLANK 와 같은 v1 을 썼다 — 41~45 장문에서 방향 정하기 ${cnt(t, has('must_do', '관계로 방향 정하기'))}/${n} · 재진술 ${cnt(t, has('must_do', '재진술 대응·합치기'))}/${n} 를 두 문단 맞대기로 적는다.`,
    weak: `표본 ${n}문항 · 관문 M1b 미통과(${GATE.fail[t].join(' · ')}).`,
  }
}

// ── X-BLANK2 ──
out['X-BLANK2'] = {
  n: of('X-BLANK2').length,
  essence: { text: '장문 두 빈칸에 서로 다른 관계 말을 비워 둔다.', basis: '553 안 문항 0 — R-BLANK2 · X-BLANK 형제에서 빌림' },
  entry: { text: '두 빈칸 앞뒤 문장을 보고 칸마다 관계를 정한다.', basis: `형제 entry 빈칸 조건 세우기 ${cnt('R-BLANK2', has('entry', '빈칸 조건 세우기')) + cnt('X-BLANK', has('entry', '빈칸 조건 세우기'))}/${of('R-BLANK2').length + of('X-BLANK').length}` },
  method: [
    { ...step('R-BLANK2', '관계로 방향 정하기', '칸 앞뒤 두 문장을 보고 같은 쪽인지 반대쪽인지 가른다.', ['2014A#36']), from: 'R-BLANK2' },
    { ...step('X-BLANK', '재진술 대응·합치기', '두 문단의 같은 뜻 문장을 찾아 칸마다 맞댄다.', ['2014A#42']), from: 'X-BLANK' },
  ],
  conditions: [
    { ...cond('R-BLANK2', lureHas('받을 말 없이 잇기'), '한 칸만 맞고 다른 칸이 앞 말을 못 받을 때',
      '두 칸 쌍을 보고 둘 다 맞는 쌍인지 가른다.', ['2014B#37']), from: 'R-BLANK2' },
  ],
  neighbor: { types: ['R-BLANK2', 'X-BLANK'], split: '두 칸 쌍인지 한 칸인지에서 갈린다.' },
  lure_questions: [
    { ...ask('R-BLANK2', '부분을 전체로 올리기', '선지 쌍의 둘째 칸을 보고 그 칸 관계에도 맞는지 가른다.', ['2014A#36']), from: 'R-BLANK2' },
  ],
  roots: ['R2'], branch: 'D',
  v1: out['R-BLANK2'].v1,
  why_changed: '문항 0 — 형제 걸음을 빌려 적고 v1 과 같은 뜻을 걸음꼴로만 바꾼다.',
  weak: '표본 0 — 형제(R-BLANK2 · X-BLANK) 걸음 빌림. M4 holdout 전에 확인할 근거 없음.',
}

// ── R-SUMMARY ──
{
  const t = 'R-SUMMARY', n = of(t).length
  const [eg, en] = top(t, 'entry'); const [hg, hn] = top(t, 'how'); const tp = twoPath(t)
  out[t] = {
    n,
    essence: { text: '글의 결론 두 성분을 다른 낱말로 바꿔 요약문에 비운다.', basis: `how ${hg} ${hn}/${n}` },
    entry: { text: '요약문을 먼저 보고 두 칸이 받을 성분을 정한다.', basis: `entry ${eg} ${en}/${n} (${pct(en, n)}%)` },
    method: [
      step(t, '재진술 대응·합치기', '칸마다 지문의 대응 문장을 찾아 같은 뜻인지 맞댄다.', ['2022#40', 'M2509#40']),
      step(t, '관계로 방향 정하기', '칸 낱말의 늘림·줄임 방향을 보고 지문 방향과 가른다.', ['2021#40', 'M2209#40']),
    ],
    conditions: [
      cond(t, has('must_do', '축 문장 잡기'), '지문 결론이 한 문장으로 모이지 않을 때',
        '축 문장을 먼저 잡고 칸을 그 축에 맞댄다.', ['2015#40', '2016#40']),
      cond(t, ([, v]) => !Object.keys(v.entry || {}).length, '요약문으로 들머리를 세우지 못할 때',
        '지문 끝 결론 문장에서 칸 성분을 거꾸로 찾는다.', ['2021#40', 'M2606#40']),
    ],
    neighbor: { types: ['R-GIST', 'R-BLANK'], split: '요지는 한 문장 전체를, 요약은 두 칸 성분 방향을 맞댄다.' },
    lure_questions: [
      ask(t, '방향·극성 뒤집기', '칸 낱말의 좋고 나쁨을 보고 지문 평가와 같은지 가른다.', ['M2206#40', '2024#40']),
      ask(t, '한 성분 바꾸기', '칸 하나씩을 보고 대응 문장 말과 같은 뜻인지 가른다.', ['2022#40', 'M2509#40']),
    ],
    two_path: { options: tp.opts, two_path: tp.tp, pct: tp.pct, note: '한 오답을 방향 물음과 성분 물음 두 물음으로 거를 수 있다.' },
    roots: ['R1'], branch: 'A',
    v1: { core: '요약문 두 칸은 글의 결론을 줄인 것.', method: '칸마다 원문 말의 방향을 맞댄다.', but: '낱말이 원문과 같아도, 극성이나 한정이 바뀌었으면 맞지 않는다.' },
    why_changed: `v1 의 방향 맞대기 앞에 대응 문장 찾기(${cnt(t, has('must_do', '재진술 대응·합치기'))}/${n})를 첫 걸음으로 둔다.`,
    weak: `관문 M1b 미통과(${GATE.fail[t].join(' · ')}) — essence basis 약함. 들머리 미기록 ${cnt(t, ([, v]) => !Object.keys(v.entry || {}).length)}문항.`,
  }
}

// ── R-MOOD ──
{
  const t = 'R-MOOD', n = of(t).length
  const [eg, en] = top(t, 'entry'); const [hg, hn] = top(t, 'how'); const tp = twoPath(t)
  const noEmo = ([, v]) => !v.signal['감정·장면 읽기']
  out[t] = {
    n,
    essence: { text: '인물의 처음과 끝 감정을 감정 낱말 둘로 바꿔 묻는다.', basis: `how ${hg} ${hn}/${n}` },
    entry: { text: '처음 장면을 보고 인물의 처음 감정을 정한다.', basis: `entry ${eg} ${en}/${n} (${pct(en, n)}%)` },
    method: [
      step(t, '감정 단서 읽기', '처음 장면의 반응 표현을 보고 감정의 좋고 나쁨을 정한다.', ['M2406#19', '2025#19']),
      step(t, '감정 단서 읽기', '바뀌는 사건 뒤 반응 표현을 보고 끝 감정 방향을 가른다.', ['M2306#19']),
    ],
    conditions: [
      cond(t, noEmo, '감정 낱말 대신 사건 연결이나 시간 흐름이 단서일 때',
        '사건이 바뀐 지점을 찾고 그 앞뒤를 나눠 감정을 정한다.', ['2025#19', 'M2006#19']),
      cond(t, ([, v]) => v.band === '35~40', '19번 자리가 아닌 번호대에 놓일 때',
        '같은 걸음을 쓰되 지문 길이만큼 처음 장면을 넓게 잡는다.', ['2014A#40']),
    ],
    neighbor: { types: ['R-GIST', 'R-IMPLY'], split: '요지는 필자 주장을, 심경은 인물 감정의 처음과 끝 쌍을 맞댄다.' },
    lure_questions: [
      ask(t, '방향·극성 뒤집기', '선지 두 감정의 좋고 나쁨을 보고 지문 방향과 가른다.', ['M2306#19', '2025#19']),
      ask(t, '차례 거꾸로 놓기', '선지 감정 순서를 보고 지문 처음·끝 차례와 가른다.', idsOf(t, lureHas('차례 거꾸로 놓기')).slice(0, 2)),
    ],
    two_path: { options: tp.opts, two_path: tp.tp, pct: tp.pct, note: '한 오답을 방향 물음과 차례 물음 두 물음으로 거를 수 있다.' },
    roots: ['R1'], branch: 'A',
    v1: { core: '사건이 바뀌는 지점에서 감정이 바뀐다.', method: '앞뒤 감정 표현을 따로 모아 맞댄다.', but: '마지막 문장이 회상이나 남의 감정이면, 인물 자신의 반응 표현만 센다.' },
    why_changed: `v1 과 걸음은 같다 — 감정 낱말이 없는 ${cnt(t, noEmo)}/${n} 문항을 조건으로 따로 적는다.`,
    weak: `관문 M1b 통과. 들머리 미기록 ${cnt(t, ([, v]) => !Object.keys(v.entry || {}).length)}문항 · 35~40번대 ${cnt(t, ([, v]) => v.band === '35~40')}문항.`,
  }
}

// ── 검사 ──
function check(obj) {
  const errs = []
  const OBJ = /(을|를|에서|과|와)\s/  // 대상
  const JUDGE = /(가른다|정한다|맞댄다|지운다|찾는다|잡는다)\.$/ // 판단
  for (const [t, v] of Object.entries(obj)) {
    for (const s of [...v.method.map((x) => x.step), ...v.lure_questions.map((x) => x.ask), ...v.conditions.map((x) => x.then), v.entry.text]) {
      if (!OBJ.test(s) || !JUDGE.test(s)) errs.push(`${t}: 동작 아님 「${s}」`)
    }
  }
  const s = JSON.stringify(obj)
  for (const h of HOLDOUT) if (s.includes(`"${h}#`) || s.includes(`${h}#`)) errs.push(`holdout ${h}`)
  return errs
}

const json = JSON.stringify(out, null, 2) + '\n'
if (process.argv.includes('--check')) {
  const file = readFileSync(join(here, 'criteria-g2.json'), 'utf8')
  const errs = check(out)
  if (file.replace(/\r\n/g, '\n') !== json) errs.push('criteria-g2.json ≠ 재계산')
  const fs = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  for (const h of HOLDOUT.slice(0, 5)) if (new RegExp(`['"]${h}#`).test(fs)) errs.push(`script holdout ${h}`)
  console.log(errs.length ? errs.join('\n') : 'OK — 숫자 재계산 일치 · 동작 문장 · holdout 0')
  process.exit(errs.length ? 1 : 0)
} else process.stdout.write(json)
