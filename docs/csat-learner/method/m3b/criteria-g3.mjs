// docs/csat-learner/method/m3b/criteria-g3.mjs
// M3 기준 v2 · g3(B 이음): R-ORDER · R-INSERT · R-IRRELEVANT · X-ORDER
// 읽기만 한다. 모든 숫자·예시 id 를 m1b-matrix.json · union-m1b.json · roots-final.json 에서 다시 센다.
// 실행: node criteria-g3.mjs            → criteria-g3.json 다시 쓰기(재실행 안전 · 같은 입력이면 같은 출력)
//       node criteria-g3.mjs --check    → 기존 json 을 다시 센 값과 대조 + 동작 문장·holdout 검사(파일 안 고침)
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')
const rd = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))
const M = rd('scripts/csat/method/m1b/m1b-matrix.json')
const U = rd('scripts/csat/method/m1b/union-m1b.json')
const RF = rd('docs/csat-learner/method/m2b/roots-final.json')
const GATE = rd('scripts/csat/method/m1b/gate-m1b-final.result.json')
const HOLDOUT = ['2026', 'M2706', 'M2609', '2019', 'M2106']
const OUT = join(HERE, 'criteria-g3.json')

const items = (t) => Object.entries(M.items).filter(([, v]) => v.type === t)
const lureGroups = (v) => new Set(Object.values(v.lures || {}).flatMap((o) => Object.keys(o)))
const fineLures = (v) => new Set(Object.values(v.lures || {}).flatMap((o) => Object.keys(o)))
// 굵은 갈래 받침: field ∈ entry|must_do|how|signal|lures
function coarse(t, field, g) {
  const ids = items(t).filter(([, v]) => (field === 'lures' ? lureGroups(v).has(g) : (v[field] || {})[g])).map(([k]) => k)
  return ids
}
// 잔 낱말 받침(union-m1b): 553 안 문항만
function fine(t, field, w) {
  return Object.entries(U).filter(([k, v]) => M.items[k] && v.type === t &&
    (field === 'lures' ? fineLures(v).has(w) : (v[field] || {})[w])).map(([k]) => k)
}
const pct = (a, b) => Math.round((a / b) * 1000) / 10
const ex = (ids, k = 3) => ids.slice(0, k)
const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])
const ce = (t) => Object.fromEntries(Object.entries(RF.support1.roots).map(([r, v]) =>
  [r, v.counterexamples.ids.filter((i) => M.items[i]?.type === t)]).filter(([, a]) => a.length))
const twoPath = (t) => { const it = items(t).filter(([, v]) => v.two_path.length); return { items: it.map(([k]) => k), options: it.reduce((s, [, v]) => s + v.two_path.length, 0) } }
const notIn = (t, field, g) => items(t).filter(([, v]) => !(v[field] || {})[g]).map(([k]) => k)

function step(text, t, g) { const ids = coarse(t, 'must_do', g); return { step: text, group: g, n: ids.length, ids: ex(ids) } }
function cond(when, then, t, ids) { const n = items(t).length; return { when, n: ids.length, pct: pct(ids.length, n), then, ids: ex(ids) } }
function lq(ask, t, g) { const ids = coarse(t, 'lures', g); return { ask, group: g, n: ids.length, ids: ex(ids) } }
const basis = (t, field, g) => `${field} ${g} ${coarse(t, field, g).length}/${items(t).length}`

export function build() {
  const out = {}
  // ---------- R-ORDER ----------
  {
    const t = 'R-ORDER', n = items(t).length, tp = twoPath(t)
    const noRef = notIn(t, 'signal', '지시·인물 추적하기')
    const n36 = items(t).filter(([, v]) => v.no === 36).map(([k]) => k)
    const n36dir = n36.filter((k) => M.items[k].must_do['관계로 방향 정하기'])
    const n37 = items(t).filter(([, v]) => v.no !== 36).map(([k]) => k)
    const n37dir = n37.filter((k) => M.items[k].must_do['관계로 방향 정하기'])
    const layer = fine(t, 'must_do', '일반·사례·결론 층위 배열')
    out[t] = {
      n,
      essence: { text: '출제자는 단락 머리가 받을 말을 앞 단락 끝에 숨긴다.', basis: `${basis(t, 'how', '고리 따라 배열하기')} · ${basis(t, 'must_do', '받는 말 잇고 차례 세우기')}` },
      entry: { text: '주어진 글 끝을 읽고 뒤가 받을 말을 정한다.', basis: `${basis(t, 'entry', '받을 말·열 말 정하기')}(잔: 넘기는 말·사건 ${fine(t, 'entry', '넘기는 말·사건').length})` },
      method: [
        step('각 단락 첫 문장의 지시어·정관사를 보고 받을 말을 가린다.', t, '받는 말 잇고 차례 세우기'),
        step('단락 머리 연결사를 보고 앞과 같은 쪽인지 반대쪽인지 정한다.', t, '관계로 방향 정하기'),
        { ...step('이은 차례를 끝까지 읽어 끊긴 고리가 없는지 확인한다.', t, '받는 말 잇고 차례 세우기'), ids: ex(fine(t, 'must_do', '앞 끝 내용 이어받기')) },
      ],
      conditions: [
        cond('지시어·인물 표지가 결정 단서가 아닌 문항', '연결사·시간 표지·내용 층위를 보고 앞뒤를 가른다.', t, noRef),
        cond('일반 진술·사례·결론이 단락으로 나뉜 꼴', '진술과 사례를 보고 어느 쪽이 먼저 소개되는지 정한다.', t, layer),
        { ...cond(`번호대 차이: 37번 쪽(방향 정하기 ${n37dir.length}/${n37.length})`, '두 문항이 짝이면 37번 쪽에서 연결사 방향을 더 따진다.', t, n37dir),
          note: `36번 쪽은 방향 정하기 ${n36dir.length}/${n36.length}` },
      ],
      neighbor: { types: ['R-INSERT', 'X-ORDER'], split: '순서는 단락 셋의 고리 둘을 함께 맞추고, 삽입은 한 문장의 앞뒤 고리 하나를 맞춘다.' },
      lure_questions: [
        lq('단락 첫 지시어를 짚고, 그 대상이 바로 앞 단락에 있는지 본다.', t, '받을 말 없이 잇기'),
        lq('두 단락을 맞바꿔 읽고, 소개보다 설명이 먼저 오는지 따진다.', t, '차례 거꾸로 놓기'),
      ],
      two_path: { items: tp.items.length, options: tp.options, note: '한 오답을 「받을 말 없음」과 「차례 거꾸로」 두 물음으로 거를 수 있다.', ids: ex(tp.items) },
      roots: ['R3', 'R2'], branch: 'B',
      v1: { core: '각 단락은 앞에 올 말을 요구한다.', method: '앞 단락 끝이 남긴 말을 받는 단락을 잇는다.', but: '표지가 없는 단락이면, 처음 소개되는 말과 이미 아는 말을 갈라 앞뒤를 정한다.' },
      why_changed: `v1 은 받는 말 하나만 적었다 — 방향 정하기가 ${coarse(t, 'must_do', '관계로 방향 정하기').length}/${n} 문항에 끼고, 지시·인물 단서가 없는 문항이 ${noRef.length}/${n} 이라 연결사 방향 걸음을 따로 둔다.`,
      weak: `관문 M1b 미통과 칸: ${GATE.summary.fail[t]?.join(' · ') ?? '없음'}(how 잔 낱말 두 조 경계).`,
    }
  }
  // ---------- R-INSERT ----------
  {
    const t = 'R-INSERT', n = items(t).length, tp = twoPath(t)
    const opens = fine(t, 'entry', '뒤에 열 내용')
    const turn = fine(t, 'must_do', '흐름 전환점 찾기')
    out[t] = {
      n,
      essence: { text: '출제자는 한 문장을 빼서 앞뒤 고리에 틈을 남긴다.', basis: `${basis(t, 'how', '빠진 고리 메우기')} · ${basis(t, 'must_do', '받는 말 잇고 차례 세우기')}` },
      entry: { text: '주어진 문장을 읽고 앞에 와야 할 말을 정한다.', basis: `${basis(t, 'entry', '받을 말·열 말 정하기')}(잔: 앞에 요구하는 내용 ${fine(t, 'entry', '앞에 요구하는 내용').length})` },
      method: [
        step('주어진 문장의 지시어를 보고 받을 대상이 있는 자리를 가린다.', t, '받는 말 잇고 차례 세우기'),
        step('지문을 읽으며 앞뒤가 갑자기 끊긴 자리를 찾아 표시한다.', t, '끊긴 자리·딴 문장 가려내기'),
        step('넣을 문장의 연결사를 보고 그 자리 흐름 방향과 맞는지 정한다.', t, '관계로 방향 정하기'),
      ],
      conditions: [
        cond('주어진 문장이 앞보다 뒤를 여는 꼴', '주어진 문장 뒤에 올 말을 보고 다음 문장과 맞는지 가른다.', t, opens),
        cond('흐름이 한 번 꺾이는 지문', '꺾이는 자리를 보고 주어진 문장이 꺾기 앞인지 뒤인지 정한다.', t, turn),
      ],
      neighbor: { types: ['R-ORDER', 'R-IRRELEVANT'], split: '삽입은 빈 고리를 채우고, 무관은 남는 고리를 뺀다 — 같은 고리를 반대로 본다.' },
      lure_questions: [
        lq('주어진 문장의 지시어를 짚고, 그 대상이 이 자리 앞에 있는지 본다.', t, '받을 말 없이 잇기'),
        lq('이 자리 앞뒤 문장을 붙여 읽고, 이미 끊김 없이 이어지는지 본다.', t, '덩이 가르기'),
      ],
      two_path: { items: tp.items.length, options: tp.options, note: '한 오답을 「받을 말 없음」과 「이미 이어진 덩이」 두 물음으로 거를 수 있다.', ids: ex(tp.items) },
      roots: ['R3', 'R2'], branch: 'B',
      v1: { core: '주어진 문장은 앞을 받고, 뒤로 넘긴다.', method: '두 고리가 다 걸리는 자리 하나.', but: '지시어가 받을 대상이 앞에 둘 이상이면, 넣고 읽어 앞 → 주어진 문장 → 뒤가 이어지는지 본다.' },
      why_changed: `v1 은 고리 둘만 적었다 — 끊긴 자리 찾기가 ${coarse(t, 'must_do', '끊긴 자리·딴 문장 가려내기').length}/${n} 문항의 별도 걸음이라 지문 쪽 틈 찾기를 걸음으로 세운다.`,
      weak: `관문 통과. 뒤를 여는 꼴은 잔 낱말 ${opens.length}문항뿐이라 조건 받침이 얇다.`,
    }
  }
  // ---------- R-IRRELEVANT ----------
  {
    const t = 'R-IRRELEVANT', n = items(t).length, tp = twoPath(t)
    const c = ce(t).R3 || []
    const noAxisEntry = notIn(t, 'entry', '화제·축 세우기')
    const sameTopic = fine(t, 'must_do', '같은 소재 다른 측면 가려내기')
    const chainKeep = coarse(t, 'must_do', '받는 말 잇고 차례 세우기')
    out[t] = {
      n,
      essence: { text: '출제자는 같은 소재로 축에서 벗어난 문장을 끼운다.', basis: `${basis(t, 'how', '흐름 밖 문장 만들기')} · ${basis(t, 'must_do', '축 문장 잡기')}` },
      entry: { text: '첫 문장을 읽고 글의 축이 무엇인지 정한다.', basis: basis(t, 'entry', '화제·축 세우기') },
      method: [
        step('첫 문장과 둘째 문장을 보고 글의 축 한 줄을 정한다.', t, '축 문장 잡기'),
        step('번호 문장마다 축의 어느 측면을 말하는지 보고 벗어난 것을 가른다.', t, '끊긴 자리·딴 문장 가려내기'),
      ],
      conditions: [
        cond('축 문장이 처음에 바로 보이지 않는 꼴', '반복되는 낱말을 모아 보고 축을 뒤에서 정한다.', t, noAxisEntry),
        cond('끼운 문장이 같은 소재의 다른 측면인 꼴', '소재 낱말 대신 말하는 측면을 보고 축과 같은지 가른다.', t, sameTopic),
        { ...cond('M2 반례: 오답이 이음 갈래가 아닌 꼴(R3 반례)', '빼고 앞뒤를 이어 읽어 지시어·연결사 고리가 남는지 확인한다.', t, c), note: `받는 말 잇기 걸음 기록 ${chainKeep.length}/${n}` },
      ],
      neighbor: { types: ['R-INSERT', 'R-GIST'], split: '무관은 축에서 벗어난 한 문장을 빼고, 요지는 축 자체를 고른다.' },
      lure_questions: [
        lq('이 문장의 지시어·연결사를 짚고, 앞 문장 말을 받는지 본다.', t, '받을 말 없이 잇기'),
        lq('이 문장의 평가 방향을 보고, 축과 같은 쪽인지 따진다.', t, '방향·극성 뒤집기'),
      ],
      two_path: { items: tp.items.length, options: tp.options, note: '고리 물음과 방향 물음이 같은 오답을 함께 거를 수 있다.', ids: ex(tp.items) },
      roots: ['R1', 'R3'], branch: 'B',
      v1: { core: '소재가 아니라 흐름으로 본다.', method: '빼도 앞뒤가 이어지면 그 문장.', but: '끼어든 문장이 화제 낱말을 그대로 쓰면, 빼고 앞뒤를 바로 이어 읽어 흐름이 남는지 본다.' },
      why_changed: `v1 은 흐름(B)만 적었다 — 축 문장 잡기가 ${coarse(t, 'must_do', '축 문장 잡기').length}/${n}, R3 반례 ${c.length}/${n} 라 축을 먼저 세우는 A 걸음을 앞에 둔다.`,
      weak: `표본 ${n} · A 와 B 사이에 걸린 꼴(R3 반례 ${c.length}). 관문은 통과.`,
    }
  }
  // ---------- X-ORDER ----------
  {
    const t = 'X-ORDER', n = items(t).length, tp = twoPath(t)
    const emo = coarse(t, 'signal', '감정·장면 읽기')
    const qa = fine(t, 'must_do', '질문·응답 잇기')
    const time = coarse(t, 'signal', '시간 차례 따르기')
    out[t] = {
      n,
      essence: { text: '출제자는 사건 단락을 섞어 일이 일어난 차례를 감춘다.', basis: `${basis(t, 'how', '고리 따라 배열하기')} · 잔 사건 뒤따름 잇기 ${fine(t, 'must_do', '사건 뒤따름 잇기').length}/${n}` },
      entry: { text: '(A) 끝 사건을 읽고 다음에 일어날 일을 정한다.', basis: `${basis(t, 'entry', '받을 말·열 말 정하기')}(잔: 넘기는 말·사건 ${fine(t, 'entry', '넘기는 말·사건').length})` },
      method: [
        step('단락 첫 문장의 때·장소 표지를 보고 앞 사건 뒤인지 가른다.', t, '받는 말 잇고 차례 세우기'),
        { ...step('인물 행동 뒤에 그 반응이 오는지 보고 단락 차례를 정한다.', t, '받는 말 잇고 차례 세우기'), ids: ex(fine(t, 'must_do', '행동에 반응 잇기')) },
      ],
      conditions: [
        cond('시간 표지가 결정 단서인 꼴', '시간 낱말을 보고 단락 사이 앞뒤를 먼저 정한다.', t, time),
        cond('대화가 오가는 장면', '물음과 대답을 보고 대답 단락이 뒤에 오는지 가른다.', t, qa),
        cond('심경·장면 변화가 단서인 꼴', '인물 심경을 보고 바뀌기 전 장면을 앞에 둔다.', t, emo),
      ],
      neighbor: { types: ['R-ORDER'], split: '장문 순서는 사건 시간으로, 순서(36~37)는 논리 고리로 잇는다.' },
      lure_questions: [
        lq('두 단락을 맞바꿔 읽고, 반응이 계기보다 먼저 오는지 본다.', t, '차례 거꾸로 놓기'),
        lq('단락 첫 인물·물건 지칭을 짚고, 앞에서 소개됐는지 본다.', t, '받을 말 없이 잇기'),
      ],
      two_path: { items: tp.items.length, options: tp.options, note: '한 오답을 「차례 거꾸로」와 「받을 말 없음」 두 물음으로 거를 수 있다.', ids: ex(tp.items) },
      roots: ['R3'], branch: 'B',
      v1: { core: '이야기 단락은 사건이 일어난 차례로 선다.', method: '인물 · 때 · 장소 표지로 앞뒤를 잇는다.', but: '회상이 끼면, 이야기 속 시간과 단락 순서를 따로 적는다.' },
      why_changed: `v1 과 축은 같다 — 시간 표지 단서 ${time.length}/${n} 외에 질문·응답 ${qa.length} · 심경 ${emo.length} 문항 조건을 더했다. v1 회상 조건은 분포 받침이 없어 뺐다.`,
      weak: `표본 ${n}(장문 한 문항씩). 방향 정하기 ${coarse(t, 'must_do', '관계로 방향 정하기').length}/${n} 은 받침이 얇아 걸음으로 두지 않았다.`,
    }
  }
  return out
}

const ACTION_VERB = /(가른다|정한다|가린다|확인한다|표시한다|따진다|본다|둔다|더 따진다)\.$/
const OBJECT = /(을|를) /
function check(data) {
  const fresh = build(); const errs = []
  if (JSON.stringify(fresh) !== JSON.stringify(data)) errs.push('json != 다시 센 값')
  const s = JSON.stringify(data)
  for (const h of HOLDOUT) if (new RegExp(`"${h}#`).test(s)) errs.push(`holdout ${h}`)
  for (const [t, v] of Object.entries(data)) {
    const lines = [...v.method.map((m) => m.step), ...v.conditions.map((c) => c.then), ...v.lure_questions.map((q) => q.ask)]
    for (const l of lines) if (!OBJECT.test(l) || !ACTION_VERB.test(l)) errs.push(`${t} 동작 아님: ${l}`)
    for (const x of [...v.method, ...v.conditions, ...v.lure_questions]) if (x.ids.length < 1 || x.ids.length > 3) errs.push(`${t} ids 수`)
    if (v.method.length < 2 || v.method.length > 3) errs.push(`${t} 걸음 수`)
  }
  return errs
}

if (process.argv.includes('--check')) {
  const errs = check(JSON.parse(readFileSync(OUT, 'utf8')))
  console.log(errs.length ? errs.join('\n') : 'OK: 숫자 재계산 일치 · 동작 문장 · holdout 0')
  process.exit(errs.length ? 1 : 0)
} else {
  writeFileSync(OUT, JSON.stringify(build(), null, 2) + '\n')
  console.log('wrote', OUT)
}
