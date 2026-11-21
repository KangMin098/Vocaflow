// packages/library-pipeline/src/textbook/item-gate.test.ts
//
// 적재 관문 회귀. 지키려는 것은 **규칙이 한 벌이라는 것**이다.
//
// ── 무엇이 있었나 (실측 2026-09-06) ─────────────────────────────────
// 규칙이 `item-drain-import.mjs` 안에만 있어 DB 를 붙잡아야 볼 수 있었다. 그래서 문항을
// 쓸 때마다 손으로 검사기를 새로 짰고, 그 사본이 게이트와 갈렸다 — "선택지 최소/최대
// 길이 비 ≥ 0.85" 라는 **있지도 않은 규칙**으로 멀쩡한 요약 문항 넷을 다시 썼다.
//
// 그 착각을 못 박는 시험이 아래 §길이 단서의 첫 두 건이다.

import { describe, expect, it } from 'vitest'
import {
  answerLengthBias,
  checkDrainItem,
  ANSWER_LEN_RATIO,
  ANSWER_LEN_RATIO_MIN,
  LONGEST_ANSWER_MAX,
  MIN_CHOICE,
} from './item-gate'

/** 관문을 통과하는 최소한의 한 줄. 시험마다 필요한 칸만 덮어쓴다. */
const base = (over: Record<string, unknown> = {}) => ({
  article_id: 'a-1',
  source_title: '테스트 지문',
  // 90~200어 창 안에 들도록 넉넉히. 산문이고 기사 껍데기가 없다.
  passage: Array.from({ length: 120 }, (_, i) => `word${i % 30}`).join(' ') + '.',
  choices: [
    'the first plausible option here',
    'the second plausible option here',
    'the third plausible option here',
    'the fourth plausible option here',
    'the fifth plausible option here',
  ],
  answer: 2,
  rationale_ko:
    '글은 "plausible option" 이라고 말한다. 그래서 ②다. 나머지는 지문에 없는 내용이다.',
  ...over,
})

describe('문항 관문', () => {
  it('갖출 것을 갖춘 문항은 통과한다', () => {
    const v = checkDrainItem(base(), 'topic', 5)
    expect(v.reason).toBeUndefined()
    expect(v.ok).toBe(true)
  })

  // ── 지면에 인쇄되면 안 되는 것 ─────────────────────────────────
  // ⚠️ 이 둘은 `isPrintablePassage` 안에 있는데 게이트가 그 함수를 통째로 못 부른다 —
  //    안의 비산문 규칙에 `_{4,}` 가 있어 빈칸 유형의 `____` 를 전부 껍데기로 세기 때문이다.
  //    그래서 **두 검사만 따로 들었고**, 안 들었던 동안 게이트를 통과하는 1,452문항 중
  //    65개가 논문 서지를, 5개가 학교 교재 불가 소재를 담고 있었다(실측 2026-09-08).
  it('논문 서지가 남은 지문은 막는다 — 그대로 학생 지면에 인쇄된다', () => {
    const p = `${base().passage} Citation: Ma Z, Wu P, Lee J. PLoS One 21(3): e0340496.`
    const v = checkDrainItem(base({ passage: p }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/논문 서식/)
  })

  it('구조 초록 표제어가 문장 자리에 남은 지문도 막는다', () => {
    const p = `Objective To evaluate the effect of the intervention. ${base().passage}`
    const v = checkDrainItem(base({ passage: p }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/논문 서식/)
  })

  // ⚠️ 오탐 가드 — 이 규칙은 V2~V4 지문 653개에서 0건이었다. 평범한 산문이 걸리기
  //    시작하면 규칙이 넓어진 것이므로 그때 이 시험이 먼저 깨져야 한다.
  it('평범한 산문은 논문 서식으로 오인하지 않는다', () => {
    const p =
      'The results showed up later that week, and the method she used was simple. ' +
      base().passage
    expect(checkDrainItem(base({ passage: p }), 'topic', 5).ok).toBe(true)
  })

  it('선택지가 다섯이 아니면 막는다', () => {
    const v = checkDrainItem(base({ choices: ['aaaaaaaaaa', 'bbbbbbbbbb'] }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/다섯/)
  })

  it('선택지가 서로 겹치면 막는다 — 답이 둘이 된다', () => {
    const c = base().choices.slice()
    c[4] = c[0].toUpperCase() + '!' // 대소문자·구두점만 다르다
    const v = checkDrainItem(base({ choices: c }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/겹친/)
  })

  it('정답 번호가 1~5 밖이면 막는다', () => {
    expect(checkDrainItem(base({ answer: 0 }), 'topic', 5).ok).toBe(false)
    expect(checkDrainItem(base({ answer: 6 }), 'topic', 5).ok).toBe(false)
  })

  it('너무 짧은 선택지를 막는다', () => {
    const c = base().choices.slice()
    c[3] = 'x'.repeat(MIN_CHOICE - 1)
    expect(checkDrainItem(base({ choices: c }), 'topic', 5).ok).toBe(false)
  })

  it('근거가 지문의 영어를 인용하지 않으면 막는다', () => {
    const v = checkDrainItem(
      base({ rationale_ko: '글의 흐름을 보면 ②가 맞다. 나머지는 아니다.' }),
      'topic',
      5,
    )
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/인용/)
  })

  it('근거가 왜 나머지가 아닌지 안 짚으면 막는다', () => {
    const v = checkDrainItem(
      base({ rationale_ko: '글은 "plausible option" 이라고 말하므로 그것이 답이다.' }),
      'topic',
      5,
    )
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/나머지/)
  })
})

// ── 길이 단서 ───────────────────────────────────────────────────────
// 규칙은 **정답 ÷ 오답 평균**이다. 최소/최대 비가 아니다.
describe('길이 단서', () => {
  it('선택지 길이가 들쭉날쭉해도 정답이 평균에 가까우면 통과한다', () => {
    // 최소/최대 비는 0.5 로 낮지만 — 그것은 규칙이 아니다.
    const choices = [
      'a'.repeat(40),
      'b'.repeat(30), // 정답
      'c'.repeat(20),
      'd'.repeat(30),
      'e'.repeat(30),
    ]
    const lens = choices.map((c) => c.length)
    expect(Math.min(...lens) / Math.max(...lens)).toBeLessThan(0.85) // 사본이 막던 자리
    const v = checkDrainItem(base({ choices, answer: 2 }), 'topic', 5)
    expect(v.reason).toBeUndefined()
    expect(v.ok).toBe(true)
  })

  it('정답이 유일한 최장이어도 그 자체로는 막지 않는다', () => {
    // 5지선다에서 정답이 최장일 확률은 원래 20% 다 — 문항마다 버리면 5분의 1을 버린다.
    const choices = ['a'.repeat(30), 'b'.repeat(32), 'c'.repeat(30), 'd'.repeat(30), 'e'.repeat(30)]
    const v = checkDrainItem(base({ choices, answer: 2 }), 'topic', 5)
    expect(v.ok).toBe(true)
  })

  it('정답이 오답 평균의 1.25배를 넘으면 막는다', () => {
    const choices = ['a'.repeat(20), 'b'.repeat(30), 'c'.repeat(20), 'd'.repeat(20), 'e'.repeat(20)]
    expect(30 / 20).toBeGreaterThan(ANSWER_LEN_RATIO)
    const v = checkDrainItem(base({ choices, answer: 2 }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/길이만 보고/)
  })

  it('정답이 오답 평균의 0.8배 미만이어도 막는다 — 짧은 쪽도 단서다', () => {
    const choices = ['a'.repeat(30), 'b'.repeat(20), 'c'.repeat(30), 'd'.repeat(30), 'e'.repeat(30)]
    expect(20 / 30).toBeLessThan(ANSWER_LEN_RATIO_MIN)
    const v = checkDrainItem(base({ choices, answer: 2 }), 'topic', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toMatch(/짧다/)
  })
})

// ── 유형별 조건 ─────────────────────────────────────────────────────
describe('유형별 조건', () => {
  it('빈칸 유형은 지문에 `____` 가 있어야 한다', () => {
    expect(checkDrainItem(base(), 'blank', 5).ok).toBe(false)
    const withBlank = base({ passage: base().passage.replace('word0', '____') })
    expect(checkDrainItem(withBlank, 'blank', 5).ok).toBe(true)
  })

  it('요약 유형은 `(A)`·`(B)` 가 든 요약문이 있어야 한다', () => {
    expect(checkDrainItem(base(), 'summary', 5).ok).toBe(false)
    const ok = base({ summary_sentence: 'The study shows (A) and therefore (B).' })
    expect(checkDrainItem(ok, 'summary', 5).ok).toBe(true)
  })

  it('내용 일치는 선지마다 지문에 그대로 있는 근거 줄이 있어야 한다(S47)', () => {
    const ev = ['word0 word1 word2', 'word3 word4 word5', 'word6 word7 word8', 'word9 word10 word11', 'word12 word13 word14']
    expect(checkDrainItem(base(), 'content_match', 5).ok).toBe(false)
    expect(checkDrainItem(base({ evidence: ev }), 'content_match', 5).ok).toBe(true)
    expect(checkDrainItem(base({ evidence: [...ev.slice(0, 4), 'not in the passage'] }), 'content_match', 5).reason).toMatch(/⑤ 의 근거 줄/)
    expect(checkDrainItem(base({ evidence: [...ev.slice(0, 4), 'word12'] }), 'content_match', 5).ok).toBe(false)
  })

  it('함의 유형은 밑줄 구절이 지문에 그대로 있어야 한다', () => {
    expect(checkDrainItem(base({ underline: '없는 구절' }), 'implication', 5).ok).toBe(false)
    expect(checkDrainItem(base({ underline: 'word0 word1' }), 'implication', 5).ok).toBe(true)
  })
})

// ── 배치 편향 ───────────────────────────────────────────────────────
describe('배치 길이 편향', () => {
  const item = (lens: number[], answer: number) => ({
    choices: lens.map((n, i) => String.fromCharCode(97 + i).repeat(n)),
    answer,
  })

  it('여덟 건 미만이면 비율을 보지 않는다', () => {
    const bias = answerLengthBias([item([30, 40, 30, 30, 30], 2)])
    expect(bias.enough).toBe(false)
  })

  it('정답이 유일한 최장인 비율을 센다', () => {
    // 열 건 중 다섯 건에서 정답이 유일한 최장 → 50% > 40%
    const rows = [
      ...Array.from({ length: 5 }, () => item([30, 40, 30, 30, 30], 2)),
      ...Array.from({ length: 5 }, () => item([30, 30, 30, 30, 30], 2)),
    ]
    const bias = answerLengthBias(rows)
    expect(bias.longest).toBe(5)
    expect(bias.worst).toBeCloseTo(0.5)
    expect(bias.worst).toBeGreaterThan(LONGEST_ANSWER_MAX)
  })

  it('공동 최장은 세지 않는다 — 고르는 근거가 못 된다', () => {
    const rows = Array.from({ length: 10 }, () => item([40, 40, 30, 30, 30], 2))
    expect(answerLengthBias(rows).longest).toBe(0)
  })

  it('짧은 쪽도 똑같이 센다', () => {
    const rows = [
      ...Array.from({ length: 5 }, () => item([30, 20, 30, 30, 30], 2)),
      ...Array.from({ length: 5 }, () => item([30, 30, 30, 30, 30], 2)),
    ]
    const bias = answerLengthBias(rows)
    expect(bias.shortest).toBe(5)
    expect(bias.longest).toBe(0)
    expect(bias.worst).toBeCloseTo(0.5)
  })
})

/**
 * **자리표가 나오는 차례여야 한다** (실측 2026-09-14).
 *
 * 이 검사가 없던 동안 `long_reference` **57건 중 11건**이 차례가 어긋난 채 적재됐다
 * (예: 자리 109 < 363 < 1264 < 1642 < **1595** — (e) 가 (d) 앞에 있다). 관문은
 * 「구절이 전부 지문에 있는가」만 봤는데, **있는 것과 차례대로 있는 것은 다르다.**
 *
 * 수능 지칭은 늘 (a) 가 먼저 나온 밑줄이고 `rationale_ko` 가 그 자리표를 그대로 쓰므로
 * 조판기가 다시 매길 수도 없다 — 매기는 순간 해설이 딴 곳을 가리킨다.
 */
describe('지칭 추론 — 자리표는 지문에 나오는 차례여야 한다', () => {
  const para = [
    'Tomas emptied a tin of seed onto the bench in the shed.',
    'He warned Tomas in a rough voice that the seed was too old.',
    'Then he covered the tray with cloth and waited for a week.',
    'Later he wrote the date beside the mark on the ledge.',
    'At last he knocked the cloth onto the floor in his haste.',
    'In the end he agreed to leave the weak ones where they were.',
  ].join(' ')
  const inOrder = [
    'He warned Tomas in a rough voice',
    'he covered the tray with cloth',
    'he wrote the date beside the mark',
    'he knocked the cloth onto the floor',
    'he agreed to leave the weak ones',
  ]
  const row = (choices: string[]) => ({
    article_id: '11111111-2222-3333-4444-555555555555',
    source_title: 'Seeds on the Ledge',
    choices,
    answer: 1,
    // 장문은 문단이 넷이어야 한다 — 그 조건은 이 검사와 별개다.
    passage: [para, para, para, para].join('\n\n'),
    rationale_ko:
      '(a)의 He는 Ivo다 — "He warned Tomas in a rough voice" 에서 목적어가 Tomas이므로 주어는 Ivo일 수밖에 없다. 나머지 넷은 모두 Tomas이며 앞 절의 주어를 그대로 받는다.',
  })

  it('차례대로면 이 검사에 안 걸린다', () => {
    const v = checkDrainItem(row(inOrder), 'long_reference', 5)
    expect(v.reason ?? '').not.toContain('자리표')
  })

  it('두 자리가 바뀌면 막고, 어느 자리인지 말한다', () => {
    const swapped = [...inOrder]
    ;[swapped[3], swapped[4]] = [swapped[4]!, swapped[3]!]
    const v = checkDrainItem(row(swapped), 'long_reference', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toContain('(e)')
    expect(v.reason).toContain('(d)')
  })

  it('첫 자리가 뒤로 가도 막는다', () => {
    const moved = [inOrder[1]!, inOrder[0]!, ...inOrder.slice(2)]
    const v = checkDrainItem(row(moved), 'long_reference', 5)
    expect(v.ok).toBe(false)
    expect(v.reason).toContain('자리표')
  })

  // ⚠️ 이 검사가 다른 유형까지 막으면 재고가 통째로 사라진다.
  it('다른 장문 유형은 이 검사를 받지 않는다', () => {
    const swapped = [...inOrder]
    ;[swapped[3], swapped[4]] = [swapped[4]!, swapped[3]!]
    const v = checkDrainItem(row(swapped), 'long_match', 5)
    expect(v.reason ?? '').not.toContain('자리표')
  })
})

describe('지칭 — 짧은 글 창(학평 꼴 150~230어)도 받는다', () => {
  const sentence = 'Mina handed the map to her sister before she left the station at dawn.'
  const passageOf = (n: number) => Array.from({ length: n }, () => sentence).join(' ')
  const row = (passage: string) => ({
    article_id: '11111111-2222-3333-4444-555555555555',
    source_title: 'The Map',
    choices: ['her sister', 'she left', 'the station', 'at dawn', 'the map'],
    answer: 1,
    passage,
    rationale_ko: '근거: "Mina handed the map to her sister" 나머지 넷은 지문 그대로다.',
  })
  const words = (p: string) => p.split(/\s+/).length

  it('한 문단 · 190어 지칭은 길이 · 문단 조건에 안 걸린다', () => {
    const p = passageOf(14)
    expect(words(p)).toBeGreaterThanOrEqual(150)
    expect(words(p)).toBeLessThanOrEqual(230)
    const v = checkDrainItem(row(p), 'long_reference', 8)
    expect(v.reason ?? '').not.toContain('인쇄할 수 없다')
    expect(v.reason ?? '').not.toContain('문단이')
  })

  it('두 창 사이(240어)는 여전히 막는다', () => {
    const p = passageOf(17)
    expect(words(p)).toBeGreaterThan(230)
    expect(words(p)).toBeLessThan(260)
    const v = checkDrainItem(row(p), 'long_reference', 8)
    expect(v.ok).toBe(false)
  })

  it('다른 장문 유형은 짧은 창을 받지 않는다', () => {
    const v = checkDrainItem(row(passageOf(14)), 'long_match', 8)
    expect(v.ok).toBe(false)
  })
})
