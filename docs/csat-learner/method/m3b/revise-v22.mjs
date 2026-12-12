// docs/csat-learner/method/m3b/revise-v22.mjs
// 기준 v2.1 → v2.2 — INBOX 「즉시 15:45」 2항 + M4B_DIAGNOSIS 처방.
// 유형 문항 15% 넘게 흡수하는 조건은 조건이 아니라 갈래다 → entry.branches[{ask, then_method_index[]}] 로 들머리에서 가른다.
// 입력(읽기 전용): criteria-v2.1.json · scripts/csat/method/m1b/m1b-matrix.json(허용 553문항 — holdout 회차는 id 로 걸러 냄)
// 출력: criteria-v2.2.json · m3b/V22_CHANGES.md (v2.1 덮지 않음 · 재실행 안전)
// 실행: node docs/csat-learner/method/m3b/revise-v22.mjs   (검사 실패면 exit 1, 파일을 쓰지 않는다)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')
const rd = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))
const V21 = rd('docs/csat-learner/method/criteria-v2.1.json')
const M = rd('scripts/csat/method/m1b/m1b-matrix.json')

const HOLDOUT = /(^|[^0-9A-Z])(2026|M2706|M2609|2019|M2106|2023|M2409|2018)#/
const items = Object.entries(M.items).filter(([id]) => !HOLDOUT.test(id))
const ofType = (t) => items.filter(([, v]) => v.type === t)
const has = (v, axis, g) => ((v[axis] || {})[g] || 0) > 0
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0)
const LIMIT = 15

const C = structuredClone(V21)
const T = C.types
const errs = []
const log = {}
const note = (t, s) => (log[t] ||= []).push(s)

// 유형 n 은 matrix 에서 다시 센다
const typeN = {}
for (const t of Object.keys(T)) typeN[t] = ofType(t).length

// ---------- A10 R-CHART 다시 묶기 (M3_VERDICT A10 · VERDICT_COVERAGE.md) ----------
// 도표 재라벨 두 조(m1b/label-chart-A · B, holdout 밖 18문항)가 gate-m1b-final.mjs 로 union → m1b-matrix 에 들어오면
// R-CHART n · 들머리 · 걸음 · 조건 · 오답 물음을 union 잔 낱말(두 조 합집합)에서 다시 센다. 라벨이 없으면 v2.1 그대로.
// 두 조 일치는 m1b/chart-agree.result.json 에서 읽는다 — 낮으면(굵은 <75 · 잔 <70 · 정답 선지 <90) provisional 유지.
const CHART_U = rd('scripts/csat/method/m1b/union-m1b.json')
const chartRebind = (() => {
  const t = 'R-CHART'; const o = T[t]; const N = typeN[t]
  const ids = ofType(t).map(([id]) => id)
  if (N <= o.n) return null
  const fineIds = (f, w) => ids.filter((id) => (CHART_U[id]?.[f] || {})[w] > 0)
  const AG = rd('scripts/csat/method/m1b/chart-agree.result.json')
  const lowF = Object.entries(AG.fields).filter(([, s]) => s.coarse < 75 || s.fine_lenient < 70).map(([f]) => f)
  const low = lowF.length > 0 || AG.answer_option.agree < 90
  const c = (f, w) => { const h = fineIds(f, w); return { n: h.length, ids: h.slice(0, 3) } }
  const ent = c('entry', '확인할 항목·값')
  o.n_v21 = o.n; o.n = N
  o.entry.basis = `entry 맞댈 항목 고르기 ${ent.n}/${N} (잔: 확인할 항목·값 · 두 조 합집합)`
  const hw = ['대소·증감 방향 뒤집음', '적용 범위 좁힘·넓힘', '수량·횟수·기간 값 바꿈', '옆 문장·항목 성분 옮겨 붙임'].map((w) => [w, c('how', w)])
  o.essence.basis = `how 사실 성분 바꾸기 ${N}/${N} · 잔: ${hw.map(([w, x]) => `${w} ${x.n}`).join(' · ')}`
  o.essence.text = '출제자는 도표 값의 크기·증감 방향을 뒤집거나 범위·값을 바꿔 말해 선지를 만든다.'
  const MD = ['도표 값 대소 비교', '묶음 진술 대상별 쪼개 확인']
  o.method.forEach((s, i) => { const x = c('must_do', MD[i]); s.n = x.n; s.ids = x.ids })
  const COND = { '도표가 글로 풀린 표로 주어지면': '평문 표 행·열 다시 짝짓기', '선지가 순위 변화를 말하면': '순위 변화와 값 변화 가르기' }
  for (const k of o.conditions) { const x = c('must_do', COND[k.when]); k.n_v21 = k.n; k.n = x.n; k.ids = x.ids; k.basis = `must_do 잔 「${COND[k.when]}」 ${x.n}/${N}` }
  const ASK = {
    '대소·증감 방향 뒤집음': '선지가 말한 크고 작음·늘고 줆이 도표 값과 같은 방향인가?',
    '적용 범위 좁힘·넓힘': "선지의 '모두·각각·가장' 범위가 도표의 대상 전부에 들어맞는가?",
    '수량·횟수·기간 값 바꿈': "선지의 '~배·차이' 값이 실제 값 계산과 맞는가?",
    '옆 문장·항목 성분 옮겨 붙임': '선지가 짝지은 항목과 값이 도표에서 같은 자리에 있는가?',
  }
  o.lure_questions = hw.filter(([, x]) => x.n).sort((a, b) => b[1].n - a[1].n).map(([w, x]) => ({ ask: ASK[w], group: `how 사실 성분 바꾸기 › 잔: ${w} (정답 선지 기준 — 나머지 선지는 참 진술)`, n: x.n, ids: x.ids }))
  o.weak = `${low ? '두 조 도표 재라벨 일치 낮음 · ' : ''}도표 재라벨 두 조는 원 풀이에 도표 값이 없어 chart-fill 값으로 정답을 직접 판단했다(풀이 말 기반 라벨 아님) · 오답 굵은 갈래가 비어(정답 외 선지는 참 진술) 물음을 how 잔 낱말로 받쳤다 · 한 꼴(entry · must_do 굵은 갈래 하나)`
  o.extra = { ...o.extra, provisional: low, rebind: { n_v21: o.n_v21, n: N, labels: 'scripts/csat/method/m1b/label-chart-A.json · label-chart-B.json → gate-m1b-final.mjs → union-m1b.json → m1b-matrix.json',
    agreement: { answer_option: AG.answer_option.agree, answer_key_match: AG.answer_key_match, fields: AG.fields, items: AG.items, source: 'scripts/csat/method/m1b/chart-agree.result.json' },
    caveat: AG.caveat, provisional_rule: '굵은 <75 · 잔 너그러운 <70 · 정답 선지 일치 <90 이면 provisional' } }
  note(t, `A10 다시 묶기: n ${o.n_v21} → ${N} · 두 조 일치 정답 선지 ${AG.answer_option.agree}% · 칸 굵은/잔 ${Object.entries(AG.fields).map(([f, s]) => `${f} ${s.coarse}/${s.fine_lenient}`).join(' · ')} · ${low ? 'provisional 유지' : 'provisional 해제'} · 주의: 정답을 도표 값으로 직접 판단`)
  return { low }
})()

for (const [t, o] of Object.entries(T)) if (t !== 'X-BLANK2' && typeN[t] !== o.n) errs.push(`유형 n 불일치 ${t}: v2.1 ${o.n} · matrix ${typeN[t]}`)

// ---------- 갈래 명세 ----------
// steps: 숫자 = v2.1 method 자리, 문자열 = 새 걸음. from = 흡수하는 v2.1 조건 when(들).
// pred = m1b-matrix 로 다시 세는 술어(없으면 v2.1 조건 n — 잔 라벨 기반 값). otherwise = 어느 물음에도 「아니오」일 때.
const VAL = '선지 값의 종류를 보고 맞댈 짝을 고른다.'
const notRel = (v) => !has(v, 'must_do', '관계로 방향 정하기')
const SPEC = {
  'R-PURPOSE': { branches: [
    { ask: '용건보다 사정 설명이 더 길게 이어지는가?', from: ['용건 대신 사정 설명이 길게 이어지는 글'], steps: [0, '끝 문장이 사정인지 부탁인지 다시 가른다.'] },
  ], otherwise: [0, 1] },
  'R-CLAIM': { branches: [
    { ask: '필자 판단이 비유로 감싸여 있는가?', from: ['판단이 비유로 감싸인 글'], pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), steps: ['비유를 풀어 필자가 권하는 행동을 정한다.', 0, 2] },
  ], otherwise: [0, 1, 2] },
  'R-GIST': { branches: [
    { ask: '결론 쪽 문장이 비유·추상 말로 적혀 있는가?', from: ['결론이 비유·추상으로 적힌 글'], pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), steps: [0, '비유를 풀어 선지 말과 같은 층위인지 맞댄다.', 1] },
    { ask: '선지가 지문 말을 구도째 바꿔 썼는가?', from: ['선지가 지문 말을 구도째 바꾼 경우'], pred: (v) => has(v, 'how', '말꼴·구도 바꿔 담기'), steps: [0, '주체와 방향만 남겨 지문 결론과 맞댄다.'] },
  ], otherwise: [0, 1, 2] },
  'R-TITLE': { branches: [
    { ask: '선지 제목이 비유나 의문꼴인가?', from: ['제목이 비유·의문꼴인 경우'], pred: (v) => has(v, 'must_do', '층위·비유 옮기기'), steps: [0, '비유를 풀어 그 뜻이 결론과 같은지 맞댄다.'] },
  ], otherwise: [0, 1] },
  'X-TITLE': { branches: [
    { ask: '단락 사이에서 대조로 방향이 바뀌는가?', from: ['단락 사이 대조로 방향이 바뀌는 글'], pred: (v) => has(v, 'must_do', '관계로 방향 정하기'), steps: ['바뀐 뒤 쪽 단락을 기준으로 방향을 맞댄다.', 0] },
  ], otherwise: [0, 1] },
  // 진단 처방 세 갈래: 맞섬 → 방향 먼저 / 빈칸 뒤 받아 이음 → 뒤 문장 맞대기 / 같은 방향 → 재진술 맞대기
  'R-BLANK': { branches: [
    { ask: '이 빈칸 문장에 맞섬이나 부정 표지가 있는가?', from: [], pred: (v) => has(v, 'must_do', '관계로 방향 정하기'), steps: [0, 1] },
    { ask: '빈칸 바로 뒤 문장이 빈칸 말을 받아 잇는가?', from: ['빈칸 바로 뒤 문장이 빈칸 말을 받아 이을 때'], pred: (v) => has(v, 'must_do', '받는 말 잇고 차례 세우기'), steps: ['빈칸 뒤 문장이 받는 말을 보고 빈칸 내용을 정한다.', 1] },
  ], otherwise: { from: ['대조 신호 없이 같은 방향으로만 이어질 때', '빈칸 말이 사례보다 한 층 위(추상·비유)일 때'], pred: notRel, label: '맞섬 없이 같은 방향 → 재진술 맞대기', steps: [1, '빈칸 말이 사례보다 한 층 위면 사례 여러 개를 묶어 올린 말과 맞댄다.', 2] } },
  'X-BLANK': { branches: [
    { ask: '이 빈칸 문장에 맞섬이나 부정 표지가 있는가?', from: ['뜻 옮기기보다 앞뒤 관계가 답을 정할 때'], pred: (v) => has(v, 'must_do', '관계로 방향 정하기'), steps: [0, 1] },
    { ask: '빈칸 바로 뒤 문장이 빈칸 말을 받아 잇는가?', from: ['빈칸 뒤 문장이 빈칸 말을 받아 이을 때'], pred: (v) => has(v, 'must_do', '받는 말 잇고 차례 세우기'), steps: ['빈칸 뒤 문장이 받는 말을 보고 빈칸 내용을 정한다.', 1] },
  ], otherwise: { from: [], pred: notRel, label: '맞섬 없이 같은 방향 → 재진술 맞대기', steps: [1] }, small: 'R-BLANK 와 같은 세 갈래 — 표본 5' },
  'R-SUMMARY': { branches: [
    { ask: '요약문만으로는 두 칸이 받을 성분이 서지 않는가?', from: ['요약문으로 들머리를 세우지 못할 때'], pred: (v) => !has(v, 'entry', '화제·축 세우기'), steps: ['지문 끝 결론 문장에서 칸 성분을 거꾸로 찾는다.', 0, 1] },
  ], otherwise: [0, 1] },
  'R-MOOD': { branches: [
    { ask: '감정 낱말 없이 사건·시간 흐름만 보이는가?', from: ['감정 낱말 대신 사건 연결이나 시간 흐름이 단서일 때'], pred: (v) => !has(v, 'signal', '감정·장면 읽기'), steps: ['사건이 바뀐 지점을 찾고 그 앞뒤를 나눠 감정을 정한다.', 1] },
  ], otherwise: [0, 1] },
  'R-ORDER': { branches: [
    { ask: '단락 머리에 지시어·인물 표지가 없는가?', from: ['지시어·인물 표지가 결정 단서가 아닐 때'], pred: (v) => !has(v, 'signal', '지시·인물 추적하기'), steps: ['연결사·시간 표지·내용 층위를 보고 앞뒤를 가른다.', 1, 2] },
    { ask: '일반 진술과 사례가 단락으로 나뉘어 있는가?', from: ['일반 진술·사례·결론이 단락으로 나뉜 꼴'], steps: ['진술과 사례를 보고 어느 쪽이 먼저 소개되는지 정한다.', 0, 2] },
    { ask: '짝으로 나온 순서 두 문제의 뒤 문제인가?', from: ['짝으로 나온 순서 두 문제의 뒤 문제일 때'], pred: (v) => v.no === 37 && has(v, 'must_do', '관계로 방향 정하기'), steps: [1, 0, 2] },
  ], otherwise: [0, 1, 2] },
  'R-INSERT': { branches: [
    { ask: '지문 흐름이 한 번 꺾이는가?', from: ['흐름이 한 번 꺾이는 지문'], steps: ['꺾이는 자리를 보고 주어진 문장이 꺾기 앞인지 뒤인지 정한다.', 2, 0] },
  ], otherwise: [0, 1, 2] },
  'R-IRRELEVANT': { branches: [
    { ask: '첫 문장에서 축이 바로 서지 않는가?', from: ['축 문장이 처음에 바로 보이지 않는 꼴'], pred: (v) => !has(v, 'entry', '화제·축 세우기'), steps: ['반복되는 낱말을 모아 축을 뒤에서 정한다.', 1] },
    { ask: '표시된 문장들이 모두 같은 소재를 말하는가?', from: ['축만 보고는 벗어난 문장이 가려지지 않을 때'], steps: [0, 1, '빼고 앞뒤를 이어 읽어 지시어·연결사 고리가 남는지 확인한다.'] },
  ], otherwise: [0, 1] },
  'X-ORDER': { branches: [
    { ask: '단락들이 대화로 오가는가?', from: ['대화가 오가는 장면'], steps: ['물음과 대답을 보고 대답 단락이 뒤에 오는지 가른다.', 1] },
    { ask: '시간 낱말보다 인물 심경·장면 변화가 두드러지는가?', from: ['심경·장면 변화가 단서인 꼴'], pred: (v) => has(v, 'signal', '감정·장면 읽기'), steps: ['인물 심경을 보고 바뀌기 전 장면을 앞에 둔다.', 2] },
  ], otherwise: [0, 1, 2] },
  // 일치류: 조건 → 걸음 「선지 값의 종류를 보고 맞댈 짝을 고른다」 + 값 종류별 갈래
  'R-FACT': { lead: VAL, branches: [
    { ask: '선지에 때·차례 말이 들어 있는가?', from: ['선지에 때·차례 말이 들어 있으면'], pred: (v) => has(v, 'signal', '시간 차례 따르기'), steps: ['L', '원문 사건을 시간 줄로 세우고 앞뒤를 가른다.'] },
    { ask: '선지에 반대말 짝이나 부정 표지가 있는가?', from: ['선지가 반대말로 바뀐 꼴이면', '방향만으로 풀리는 선지면'], pred: (v) => has(v, 'how', '낱말 극성 뒤집기'), steps: ['L', '겹친 낱말보다 긍정·부정 방향을 먼저 대 본다.', 0] },
  ], otherwise: ['L', 0] },
  'X-FACT': { lead: VAL, branches: [
    { ask: '선지가 바람·생각을 실제 한 일처럼 말하는가?', from: ['선지가 바람·생각을 실제 일처럼 말하면'], steps: ['L', '원문에서 실제로 한 일인지 마음속 일인지 가른다.'] },
    { ask: "선지에 반대말 짝이나 '않았다·못했다' 표지가 있는가?", from: ['방향만으로 풀리는 선지면', '선지에 반대말 짝이 보이면'], pred: (v) => has(v, 'how', '낱말 극성 뒤집기') || has(v, 'must_do', '관계로 방향 정하기'), steps: ['L', 1, 0] },
  ], otherwise: ['L', 0] },
  'R-NOTICE': { lead: VAL, branches: [
    { ask: "선지나 항목에 '불가·없음' 표지가 있는가?", from: ["선지나 항목에 '불가·없음' 표지가 있으면"], steps: ['L', '허용인지 금지인지 먼저 가른다.', 0] },
    { ask: '선지에 날짜·횟수·기간 숫자가 있는가?', from: ['선지에 날짜·횟수·기간 숫자가 있으면'], steps: ['L', '그 숫자를 같은 항목 값에 대고 같은지 가른다.'] },
    { ask: '선지가 절차 차례를 말하는가?', from: ['선지가 절차 차례를 말하면'], steps: ['L', '안내문 절차를 차례로 세우고 앞뒤를 가른다.'] },
    { ask: '선지 말이 안내문 낱말과 다르게 옮겨졌는가?', from: ['선지가 다른 말로 옮겨졌으면'], pred: (v) => has(v, 'how', '같은 뜻으로 옮기기'), steps: ['L', '낱말 대신 뜻이 같은지 대 본다.', 0] },
  ], otherwise: ['L', 0] },
  'R-CHART': { branches: [
    { ask: '도표가 글로 풀린 표로 주어졌는가?', from: ['도표가 글로 풀린 표로 주어지면'], steps: ['행과 열을 다시 짝지어 값을 찾은 뒤 가른다.', 0] },
    { ask: '선지가 순위 변화를 말하는가?', from: ['선지가 순위 변화를 말하면'], steps: ['순위가 바뀐 것과 값이 바뀐 것을 따로 가른다.', 0] },
  ], otherwise: [0, 1], small: typeN['R-CHART'] > 3 ? `표본 ${typeN['R-CHART']} · 도표 값으로 재라벨` : '표본 3 · 입력 결손 유형' },
  'R-GRAMMAR': { branches: [
    { ask: '밑줄이 짝 구문의 한쪽인가?', from: ['밑줄이 짝 구문의 한쪽이면'], steps: ['짝의 다른 쪽을 찾아 틀이 맞는지 가른다.', 0] },
  ], otherwise: [0, 1, 2] },
  'R-REFER': { branches: [
    { ask: '밑줄이 대사 안에 있는가?', from: ['밑줄이 대사 안에 있으면'], steps: ['말하는 이와 듣는 이를 따라 누구인지 가른다.', 1] },
  ], otherwise: [0, 1], small: '표본 5 — X-REFER 와 함께 볼 것' },
  'X-REFER': { branches: [
    { ask: '밑줄이 감정·장면 서술 속에 있는가?', from: ['밑줄이 감정·장면 서술 속에 있으면'], pred: (v) => has(v, 'signal', '감정·장면 읽기'), steps: ['그 감정을 낳은 앞 사건의 주인을 찾아 가른다.', 1] },
    { ask: '밑줄이 바로 앞 문장 인물을 받는가?', from: ['밑줄이 바로 앞 문장 인물을 받으면'], steps: ['직전 문장 주어부터 대 보고, 장면이 바뀌면 다시 본다.', 1] },
  ], otherwise: [0, 1, 2] },
  'R-VOCAB': { branches: [
    { ask: '네모 안 두 낱말 중 하나를 고르는 꼴인가?', from: ['(A)(B)(C) 네모 안 두 낱말을 고르는 꼴이면'], steps: ['네모마다 앞뒤를 따로 보고 맞는 쪽을 가른다.', 0] },
    { ask: '밑줄 앞뒤만으로 늘림·줄임 방향이 애매한가?', from: ['오답이 방향 뒤집기로 보이지 않을 때'], steps: [2, 1] },
  ], otherwise: [0, 1] },
  'X-VOCAB': { branches: [
    { ask: '밑줄 문장이 글 전체 결론과 닿아 있는가?', from: ['밑줄 문장이 글 전체 결론과 닿아 있으면'], steps: ['결론 문장의 방향을 보고 밑줄을 가른다.', 0] },
    { ask: '밑줄 바로 앞뒤만으로 방향이 서지 않는가?', from: ['방향 뒤집기 오답이 드러나지 않을 때'], steps: [2, 1] },
  ], otherwise: [0, 1] },
}

// ---------- R-ORDER 단락 머리 걸음 덧붙임(진단 ⓑ M2106#36 — 2차 holdout 재확인 대상) ----------
{
  const s = T['R-ORDER'].method[0]
  s.v21 = s.step
  s.step = '각 단락 첫 문장의 지시어·정관사를 보고 받을 말을 가리고, 앞 단락 끝에서 처음 이름 붙은 말을 풀어 쓰는 머리도 잇는다.'
  s.basis = [s.basis, 'M4B_DIAGNOSIS ⓑ 처방 — 앞 단락 끝 첫 이름 → 풀어 쓰는 머리(표본 1, 2차 holdout 재확인)'].filter(Boolean).join(' · ')
  note('R-ORDER', '단락 머리 걸음에 「앞 단락 끝에서 처음 이름 붙은 말을 풀어 쓰는 머리」 덧붙임')
}

// ---------- 적용 ----------
const count = (t, pred) => { const hit = ofType(t).filter(([, v]) => pred(v)); return { n: hit.length, ids: hit.slice(0, 3).map(([id]) => id) } }
for (const [t, sp] of Object.entries(SPEC)) {
  const o = T[t]
  if (!o) { errs.push(`유형 없음 ${t}`); continue }
  const N = typeN[t]
  const base = o.method.length
  const method = o.method.map((s) => ({ ...s }))
  const newIdx = new Map()
  const addStep = (text, basis) => {
    if (newIdx.has(text)) return newIdx.get(text)
    method.push({ step: text, group: '갈래 걸음', basis })
    newIdx.set(text, method.length - 1)
    return method.length - 1
  }
  let leadIdx = null
  if (sp.lead) leadIdx = addStep(sp.lead, '조건(값 종류: 때·차례 · 반대말 · 허용·금지 · 숫자 · 절차 · 바꿔 씀)을 걸음으로 올림 — M4B_DIAGNOSIS 처방')
  const resolve = (steps, basis) => steps.map((x) => {
    if (x === 'L') return leadIdx
    if (typeof x === 'number') { if (x >= base) errs.push(`${t} method 자리 ${x} 없음`); return x }
    return addStep(x, basis)
  })
  const taken = []
  const take = (whens) => whens.map((w) => {
    const i = o.conditions.findIndex((c) => c.when === w)
    if (i < 0) { errs.push(`조건 없음 ${t}: ${w}`); return null }
    const c = o.conditions.splice(i, 1)[0]; taken.push(c); return c
  }).filter(Boolean)
  const mk = (b) => {
    const cs = take(b.from)
    let n, ids, how
    if (b.pred) {
      const r = count(t, b.pred); n = r.n; ids = r.ids
      const v21 = cs.map((c) => `${c.when} ${c.n}`).join(' · ')
      how = `m1b-matrix 재계산 ${n}/${N}${v21 ? ` (v2.1 조건 ${v21})` : ''}`
    } else {
      n = cs.reduce((a, c) => a + c.n, 0); ids = [...new Set(cs.flatMap((c) => c.ids || []))].slice(0, 3)
      how = cs.some((c) => c.n_v21 != null) ? `union 잔 낱말 재계산(A10) ${n}/${N} (v2.1 조건 ${cs.map((c) => c.n_v21).join('·')})` : `v2.1 조건 n(잔 라벨 기반 — matrix 굵은 갈래로는 가려지지 않음) ${n}/${N}`
    }
    const basis = `갈래 — ${cs.map((c) => `조건 「${c.when}」 → 「${c.then}」`).join(' · ') || '진단 처방 새 갈래'}`
    return { n, pct: pct(n, N), ids, count_basis: how, from_conditions: cs.map((c) => ({ when: c.when, then: c.then, n: c.n, pct: c.pct })), basis }
  }
  const branches = sp.branches.map((b) => { const m = mk(b); return { ask: b.ask, then_method_index: resolve(b.steps, m.basis), ...m } })
  let otherwise
  if (Array.isArray(sp.otherwise)) otherwise = { then_method_index: resolve(sp.otherwise, '기본 갈래') }
  else { const m = mk(sp.otherwise); otherwise = { label: sp.otherwise.label, then_method_index: resolve(sp.otherwise.steps, m.basis), ...m } }
  o.method = method
  o.entry.branches = branches
  o.entry.otherwise = otherwise
  o.entry.branch_rule = '들머리 물음을 위에서부터 묻고 처음 「예」인 갈래의 걸음을 따른다. 모두 아니면 otherwise.'
  if (sp.small) o.entry.branch_note = sp.small
  if (taken.length) o.absorbed_conditions = taken.map((c) => ({ when: c.when, n: c.n, pct: c.pct, why: `유형 ${LIMIT}% 넘게 흡수 — 조건이 아니라 갈래(INBOX 15:45 2항)` }))
  note(t, `갈래 ${branches.length}+기본: ${branches.map((b) => `「${b.ask}」 ${b.n}/${N}(${b.pct}%)`).join(' · ')}${otherwise.n != null ? ` · 기본 ${otherwise.label} ${otherwise.n}/${N}(${otherwise.pct}%)` : ''}`)
  if (taken.length) note(t, `조건 → 갈래 ${taken.length}개 (${taken.map((c) => `${c.when} ${c.pct}%`).join(' · ')})`)
}

// ---------- 남은 조건 비율을 matrix n 으로 다시 매김 ----------
for (const [t, o] of Object.entries(T)) {
  for (const c of o.conditions) {
    const N = typeN[t] || o.n
    c.pct_v21 = c.pct; c.pct = pct(c.n, N)
    if (c.pct > LIMIT) errs.push(`남은 조건 ${LIMIT}% 초과 ${t}: ${c.when} ${c.n}/${N} (${c.pct}%)`)
  }
}

// ---------- A10 도표 입력 결손 (M3_VERDICT A10 · VERDICT_COVERAGE.md) ----------
// chart-fill 값(holdout 아닌 파일만 연다)은 채워졌지만, 그 문항들의 두 조 라벨(union-m1b)은 「도표 미확인」 자리표뿐이라
// 굵은 갈래로 다시 묶을 받침이 없다 → R-CHART n 은 그대로 두고 결손 사유 · 출처 · 다시 묶는 조건을 extra 에 남긴다.
{
  const FILL = 'scripts/csat/method/m4/chart-fill'
  const HOLD_EXAM = /^(2026|M2706|M2609|2019|M2106|2023|M2409|2018)_/
  const files = readdirSync(join(ROOT, FILL)).filter((f) => f.endsWith('.json') && !HOLD_EXAM.test(f)).sort()
  const U = rd('scripts/csat/method/m1b/union-m1b.json')
  const filled = []; const unlabeled = []
  for (const f of files) {
    const j = rd(`${FILL}/${f}`)
    if (Array.isArray(j.series) && j.series.length && j.verified && !j.partial) filled.push(j.id)
    const u = U[j.id] || {}
    const real = ['entry', 'must_do', 'how'].some((k) => Object.keys(u[k] || {}).some((w) => w !== '도표 미확인'))
    if (!real) unlabeled.push(j.id)
  }
  if (files.length !== 18) errs.push(`chart-fill holdout 밖 파일 ${files.length} ≠ 18`)
  const o = T['R-CHART']
  o.extra = { ...o.extra, provisional: chartRebind ? chartRebind.low : true, input_gap: {
    filled_values: filled.length, files: files.length, labels_missing: unlabeled.length,
    source: `${FILL}/*.json (public.csat_item_chart_data · KICE 문제지 도표 판독 · verified) · 라벨 scripts/csat/method/m1b/union-m1b.json`,
    reason: unlabeled.length
      ? `도표 값 ${filled.length}/${files.length} 은 채워졌으나 두 조 라벨이 ${unlabeled.length}/${files.length} 문항 모두 「도표 미확인」 자리표 — entry·must_do·how·lures 굵은 갈래 받침이 없어 n 을 늘리지 않음`
      : '라벨 있음 — 다시 묶기 가능',
    rebind_when: 'M1b 두 조 라벨(label-A · label-B)을 chart-fill 값을 넣은 입력으로 다시 내고 union → m1b-matrix 를 다시 만든 뒤 이 스크립트를 다시 돌린다',
  } }
  note('R-CHART', `A10 입력: 도표 값 ${filled.length}/${files.length} 채움 · 라벨 없음 ${unlabeled.length}${unlabeled.length ? ' → n 유지 · provisional' : ''}`)
  if (unlabeled.length) o.extra.provisional = true
  for (const t of [...(o.extra.provisional ? ['R-CHART'] : []), 'R-BLANK2', 'X-BLANK2', 'R-REFER']) if (!T[t].extra?.provisional) errs.push(`${t} 잠정 표시 없음(A10)`)
}

// ---------- 메타 ----------
C._meta = {
  ...V21._meta,
  version: '2.2',
  from: 'criteria-v2.1.json',
  script: 'docs/csat-learner/method/m3b/revise-v22.mjs',
  applied: 'INBOX 2026-12-06 15:45 2항 · M4B_DIAGNOSIS 처방(R-BLANK 세 갈래 · 일치류 값 종류 걸음 · R-ORDER 머리 걸음 · 조건 흡수 16곳)',
  condition_limit_pct: LIMIT,
  keys: [...new Set([...(V21._meta.keys || []), 'entry.branches', 'entry.otherwise', 'absorbed_conditions'])],
  learner_fields: [...new Set([...(V21._meta.learner_fields || []), 'entry.branches[].ask'])],
}

// ---------- 검사 ----------
const BAD = /반례|R[1-4](?![0-9])|M[0-9]b?(?![0-9])|표본|관문|번호|\d+\s*~\s*\d+|문항|two_path|받침|%|갈래|홀드아웃|holdout/
const keys = Object.keys(T)
if (keys.length !== 26) errs.push(`유형 수 ${keys.length} ≠ 26`)
for (const [t, o] of Object.entries(T)) {
  const br = o.entry.branches || []
  const fields = [['essence.text', o.essence.text], ['entry.text', o.entry.text], ...(o.entry.alt ? [['entry.alt.text', o.entry.alt.text]] : []),
    ...br.map((b, i) => [`entry.branches[${i}].ask`, b.ask]),
    ...o.method.map((s, i) => [`method[${i}].step`, s.step]),
    ...o.conditions.flatMap((c, i) => [[`conditions[${i}].when`, c.when], [`conditions[${i}].then`, c.then]]),
    ...o.lure_questions.map((q, i) => [`lure_questions[${i}].ask`, q.ask])]
  for (const [k, s] of fields) {
    if (typeof s !== 'string' || !s.trim()) errs.push(`${t} ${k} 빈 칸`)
    else if (BAD.test(s)) errs.push(`${t} ${k} 금지 낱말: ${s}`)
  }
  for (const q of o.lure_questions) if (!/\?$/.test(q.ask)) errs.push(`${t} lure ask 물음꼴 아님: ${q.ask}`)
  for (const b of br) {
    if (!/\?$/.test(b.ask)) errs.push(`${t} branch ask 물음꼴 아님: ${b.ask}`)
    if (!b.then_method_index.length) errs.push(`${t} 갈래 걸음 0: ${b.ask}`)
  }
  for (const b of [...br, ...(o.entry.otherwise ? [o.entry.otherwise] : [])])
    for (const i of b.then_method_index) if (!Number.isInteger(i) || !o.method[i]) errs.push(`${t} then_method_index ${i} 없음`)
  if (!/^출제자는 .+만든다\.$/.test(o.essence.text)) errs.push(`${t} 본질 목소리: ${o.essence.text}`)
  if (!o.method.length) errs.push(`${t} 걸음 0`)
}
const out = JSON.stringify(C, null, 2) + '\n'
const hold = out.match(new RegExp(HOLDOUT.source, 'g'))
if (hold) errs.push(`holdout id ${hold.length}건: ${[...new Set(hold)].slice(0, 5).join(' ')}`)

if (errs.length) { console.error('검사 실패:\n' + errs.join('\n')); process.exit(1) }

// ---------- 쓰기 ----------
writeFileSync(join(ROOT, 'docs/csat-learner/method/criteria-v2.2.json'), out)
const remain = keys.flatMap((t) => T[t].conditions.map((c) => `${t} 「${c.when}」 ${c.n}/${typeN[t] || T[t].n}(${c.pct}%)`))
const md = ['# 기준 v2.1 → v2.2 바뀐 점', '',
  '재현: `node docs/csat-learner/method/m3b/revise-v22.mjs` (입력 criteria-v2.1.json · m1b-matrix.json 허용 ${items.length}문항, v2.1 은 덮지 않음). 근거: INBOX 2026-12-06 15:45 2항 · M4B_DIAGNOSIS 처방.', '',
  '## 규칙', '',
  `- 유형 문항의 ${LIMIT}% 넘게 흡수하던 조건은 모두 **갈래**로 올렸다: \`entry.branches[{ask, then_method_index[]}]\` — 학습자가 들머리에서 위부터 묻고 처음 「예」인 갈래의 걸음을 따른다. 모두 아니면 \`entry.otherwise\`.`,
  '- 갈래 비율은 m1b-matrix 굵은 갈래로 가려지는 것은 다시 셌고(`count_basis` 「m1b-matrix 재계산」), 굵은 갈래로 가려지지 않는 것은 v2.1 조건 n(잔 라벨 기반)을 matrix 유형 n 으로 나눴다(`count_basis` 에 명시).',
  '- 흡수한 조건은 `absorbed_conditions` 와 갈래의 `from_conditions` 에 원문 그대로 남겼다. 새 걸음은 `method[]` 끝에 `group: 갈래 걸음` 으로 붙였다.',
  '- 검사: 26유형 · 학습자 칸(갈래 ask 포함) 금지 낱말 0 · 오답 물음/갈래 물음 「…?」 · 본질 「출제자는 … 만든다」 · holdout id 0 · **남은 조건마다 유형 비율 ≤15%** · then_method_index 가 실제 걸음을 가리킴.', '',
  '## 진단 처방 반영', '',
  '- R-BLANK 세 갈래: 「이 빈칸 문장에 맞섬이나 부정 표지가 있는가?」 → 방향 먼저 / 「빈칸 바로 뒤 문장이 빈칸 말을 받아 잇는가?」 → 뒤 문장 맞대기 / 아니면 같은 방향 → 재진술 맞대기(한 층 위 조건은 이 갈래 걸음에 합침). X-BLANK 도 같은 세 갈래(표본 5).',
  '- R-FACT · X-FACT · R-NOTICE: 조건(때·차례 · 반대말 · 바람/생각 · 허용·금지 · 숫자 · 절차 · 바꿔 씀)을 걸음 「선지 값의 종류를 보고 맞댈 짝을 고른다.」 + 값 종류별 갈래로 올렸다. 일치류 조건은 0 이 됐다.',
  '- R-ORDER: 단락 머리 걸음에 「앞 단락 끝에서 처음 이름 붙은 말을 풀어 쓰는 머리도 잇는다」를 덧붙였다(근거 표본 1 — 2차 holdout 에서 재확인).',
  '- 진단 표 16곳(R-GIST · R-TITLE · X-TITLE · R-BLANK 둘 · R-MOOD · R-ORDER 둘 · R-IRRELEVANT · R-FACT · R-NOTICE · R-CHART 둘 · R-REFER · X-REFER · X-VOCAB) 모두 갈래로 올렸고, 15~30% 조건(R-PURPOSE · R-CLAIM · R-SUMMARY · R-INSERT · R-GRAMMAR · R-VOCAB · X-ORDER · X-FACT 등)도 같은 규칙으로 올렸다.', '',
  '## 유형별', '', '| 유형 | 바뀐 점 |', '|---|---|',
  ...keys.map((t) => `| ${t} | ${(log[t] || []).join(' · ') || '변경 없음'} |`), '',
  '## 남은 조건(모두 ≤15%)', '', ...(remain.length ? remain.map((s) => `- ${s}`) : ['- 없음']), '',
  '## 주의', '',
  '- 갈래 비율은 기준을 만든 허용 문항 기준이다. 학습자가 들머리 물음으로 실제로 같은 갈래를 고르는지는 2차 holdout(관문 M4b)에서 잰다.',
  '- 「짝으로 나온 순서 두 문제의 뒤 문제인가?」(R-ORDER)는 지문 특징이 아니라 문제 자리 물음이다 — 2차 holdout 에서 이 갈래가 다른 갈래와 손이 다른지 확인한다.', '']
writeFileSync(join(HERE, 'V22_CHANGES.md'), md.join('\n'))
console.log(`OK 26유형 · criteria-v2.2.json · V22_CHANGES.md 작성 · 남은 조건 ${remain.length}개`)
