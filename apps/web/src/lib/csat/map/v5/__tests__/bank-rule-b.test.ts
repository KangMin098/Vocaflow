// apps/web/src/lib/csat/map/v5/__tests__/bank-rule-b.test.ts
// 교재와 칸을 잇는 규칙 B(S37 · `_f/B_SLOT_RULE.md` §2 · v5-canon-1.12).
//   · 정확히 닿는 교재가 있으면 그것만 · 없을 때만 같은 과제의 한 단계 이웃(쉬운 쪽 먼저) · 두 단계 이상 다른 유형이 들면 보이지 않는다
//   · 여러 유형을 묶은 교재는 그 칸 유형의 몫이 절반 이상이면 정확 단 · 미만이면 이웃 단
//   · 그 칸의 정확 교재를 다 풀었으면 이웃을 「다음에 해 볼 수 있는 것」 으로 뒤에 붙인다
//   · 말: 붙는 꼴마다 다른 문구 · 「딱 맞는」 · 「추천」 없음 · 0 일 때 「아직 없어요」 + 앱 밖에서 할 것

import { describe, expect, it } from 'vitest'

import { BANK_NOTE, fitOf, fitSays, itemTypesNearCell, noOfferSays, offerOf, offersForCell, OFFERS_SHOWN, shownTitleOf, weeksAtBase, type BankOffer } from '../bank'
import type { Basis, CellId } from '../definition'
import { productPickOf } from '../plan'

let seq = 0
const offer = (types: string[], over: Record<string, unknown> = {}): BankOffer => {
  seq++
  return offerOf({ id: `11111111-2222-4333-8444-${String(seq).padStart(12, '0')}`, title: `교재 ${seq}`, basis: 'kice3', map_task: types[0] === 'implication' || types[0] === 'blank' ? 'R4' : types[0] === 'order' || types[0] === 'insert' ? 'R2' : 'R3', item_types: types, units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1, ...over })!
}
const K: Basis = 'kice3'

describe('붙는 꼴(fitOf)', () => {
  it('정확 · 한 단계 쉬움 · 한 단계 어려움 · 섞임(몫으로 단을 가른다)', () => {
    expect(fitOf(offer(['topic', 'main_point']), K, 'R3-D2')).toEqual({ fit: 'exact', share: 1, tier: 'exact' })
    expect(fitOf(offer(['title', 'summary']), K, 'R3-D2')).toEqual({ fit: 'harder', share: 0, tier: 'neighbor' })
    expect(fitOf(offer(['topic', 'main_point']), K, 'R3-D3')).toEqual({ fit: 'easier', share: 0, tier: 'neighbor' })
    expect(fitOf(offer(['topic', 'title']), K, 'R3-D2')).toEqual({ fit: 'mixed', share: 0.5, tier: 'exact' })
    expect(fitOf(offer(['topic', 'title', 'summary']), K, 'R3-D2')).toMatchObject({ fit: 'mixed', tier: 'neighbor' })
  })
  it('빈칸(평균 0.551 · R4-D4)은 R4-D3 칸에 「한 단계 어려운 유형」 으로 붙는다 · 함축은 정확', () => {
    expect(fitOf(offer(['blank', 'blank']), K, 'R4-D3')).toMatchObject({ fit: 'harder', tier: 'neighbor' })
    expect(fitOf(offer(['implication']), K, 'R4-D3')).toMatchObject({ fit: 'exact' })
  })
  it('두 단계 이상 다른 유형이 하나라도 들거나 · 기준 · 과제가 다르면 보이지 않는다', () => {
    expect(fitOf(offer(['title', 'summary']), K, 'R3-D1')).toBeNull() // D3 → D1
    expect(fitOf(offer(['topic', 'summary']), K, 'R3-D1')).toBeNull() // 요약 하나가 두 단계
    expect(fitOf(offer(['topic']), 'g1', 'R3-D2')).toBeNull()
    expect(fitOf(offer(['order']), K, 'R3-D2')).toBeNull()
    expect(fitOf(offer(['unknown_type'], { map_task: 'R3' }), K, 'R3-D2')).toBeNull()
  })
})

describe('한 칸에 보일 교재(offersForCell)', () => {
  it('정확 단이 있으면 이웃은 보이지 않는다', () => {
    const exact = offer(['topic', 'main_point']), harder = offer(['title'])
    expect(offersForCell([harder, exact], K, 'R3-D2').map((o) => o.id)).toEqual([exact.id])
  })
  it('정확 단이 없으면 이웃 — 쉬운 쪽 먼저, 그다음 섞임 · 어려운 쪽', () => {
    // R2-D2(고3 무게 1위 공동) 에는 정확히 닿는 유형이 없다 — 순서 · 문장 넣기(D3) 교재가 「한 단계 어려운 유형」 으로 보인다
    const order = offer(['order', 'insert'])
    const got = offersForCell([order], K, 'R2-D2')
    expect(got.map((o) => [o.fit, o.tier, o.next])).toEqual([['harder', 'neighbor', false]])
    // R3-D2 기준으로 쉬운 이웃(R3-D1 칸에서 보면 주제 · 요지 = 어려운 쪽) — R3-D3 칸: 주제 · 요지는 쉬운 쪽
    const easier = offer(['topic']), mixed = offer(['topic', 'title', 'main_point'])
    expect(offersForCell([mixed, easier], K, 'R3-D3').map((o) => o.fit)).toEqual(['mixed', 'easier'].sort((a, b) => ({ mixed: 1, easier: 2 }[a]! - { mixed: 1, easier: 2 }[b]!)))
  })
  it('같은 교재가 두 번 와도 한 번 · 두 단계 밖은 빠진다 · 안 푼 것 → 기준 범위 안 → 판이 새 것', () => {
    const a = offer(['topic'], { passage_band: 'above' }), b = offer(['topic'], { edition: 2 }), c = offer(['topic'], { edition: 3 }), far = offer(['summary'])
    const got = offersForCell([a, b, a, c, far], K, 'R3-D2', new Set([c.id]))
    expect(got.map((o) => o.id)).toEqual([b.id, a.id, c.id])
    expect(got.find((o) => o.id === c.id)!.finished).toBe(true)
  })
  it('정확 교재를 다 풀었으면 이웃을 「다음에 해 볼 수 있는 것」 으로 뒤에 붙인다', () => {
    const exact = offer(['topic']), harder = offer(['title'])
    const got = offersForCell([exact, harder], K, 'R3-D2', new Set([exact.id]))
    expect(got.map((o) => [o.id, o.next])).toEqual([[exact.id, false], [harder.id, true]])
    expect(fitSays(got[1], 'R3-D2')).toMatch(/^이 칸의 교재를 다 풀었어요\. 다음에 해 볼 수 있는 것 — /)
  })
})

describe('말', () => {
  it('붙는 꼴마다 — 정확은 지금 문구 · 쉬움 · 어려움 · 섞임은 다른 점을 밝힌다 · 「딱 맞는」 · 「추천」 없음', () => {
    const [ex] = offersForCell([offer(['topic', 'main_point'])], K, 'R3-D2')
    const [hard] = offersForCell([offer(['blank', 'blank'])], K, 'R4-D3')
    const [easy] = offersForCell([offer(['topic', 'main_point'])], K, 'R3-D3')
    const [mix] = offersForCell([offer(['topic', 'title'])], K, 'R3-D2')
    expect(fitSays(ex, 'R3-D2')).toBe(BANK_NOTE)
    expect(fitSays(hard, 'R4-D3')).toBe('이 칸에 맞춘 교재는 아직 없어요. 이것은 같은 과제의 한 단계 어려운 유형(빈칸) 교재예요. 많이 틀려도 이 칸의 상태는 바뀌지 않아요. AI 검수만 거쳤어요.')
    expect(fitSays(easy, 'R3-D3')).toBe('이 칸에 맞춘 교재는 아직 없어요. 이것은 같은 과제의 한 단계 쉬운 유형(주제 · 요지) 교재예요. 다 맞혀도 이 칸이 채워진 것은 아니에요 — 칸은 시험 기록으로만 바뀌어요. AI 검수만 거쳤어요.')
    expect(fitSays(mix, 'R3-D2')).toBe('8꼭지 가운데 4꼭지가 이 칸의 유형(주제)이고, 4꼭지는 한 단계 어려운 유형(제목)이에요. AI 검수만 거쳤어요.')
    for (const t of [ex, hard, easy, mix].map((o) => fitSays(o, 'R3-D2'))) expect(t).not.toMatch(/딱 맞|추천/)
  })
  it('0 일 때 — 없다고 말하고 대신 할 것 · 유형 이름은 그 칸에 평균으로 닿는 유형이 있을 때만 · 「준비 중」 약속 없음', () => {
    expect(noOfferSays('R3-D2' as CellId, 8)).toBe('이 칸에 맞는 교재가 아직 없어요. 앱 밖에서 이 칸의 유형(주장 · 요지 · 주제)을 주 8문항 연습하고 「한 것 표시」 를 해요.')
    // R2-D2 는 글의 순서 다섯 선지형(order_choice · B 정본 R2-D1 · R2-D2)이 정확히 닿는다(2026-11-20)
    expect(noOfferSays('R2-D2' as CellId, 6)).toBe('이 칸에 맞는 교재가 아직 없어요. 앱 밖에서 이 칸의 유형(글의 순서)을 주 6문항 연습하고 「한 것 표시」 를 해요.')
    // S49 — 내용 일치(content_match → R-FACT)가 공장 유형이 되어 E2-D1 은 유형 이름을 댄다
    expect(noOfferSays('E2-D1' as CellId, 8)).toBe('이 칸에 맞는 교재가 아직 없어요. 앱 밖에서 이 칸의 유형(내용 일치)을 주 8문항 연습하고 「한 것 표시」 를 해요.')
    expect(noOfferSays('E2-D3' as CellId, 8)).toBe('이 칸에 맞는 교재가 아직 없어요. 앱 밖에서 이 칸의 기출을 주 8문항 연습하고 「한 것 표시」 를 해요.')
    expect(noOfferSays('V2-D4' as CellId, 8)).toContain('이 칸은 어휘 가운데 어려운 편(오답률이 높은 편) 문항들이에요.')
    for (const c of ['R3-D2', 'R2-D2', 'E2-D1'] as CellId[]) expect(noOfferSays(c, 8)).not.toContain('준비 중')
  })
  it('기간은 넣지 않고 보여 주기만(주 4꼭지 기준) · 칸에 한 번에 보이는 교재 셋', () => {
    expect(weeksAtBase(offer(['topic']))).toBe(2)
    expect(weeksAtBase(offer(['topic'], { units: 3 }))).toBe(3)
    expect(OFFERS_SHOWN).toBe(3)
  })
})

describe('은행 조회 유형 · 계획 줄의 fit', () => {
  it('정확 + 한 단계 이웃 유형으로 한 번에 찾는다(과제가 같은 것만)', () => {
    expect(itemTypesNearCell('R4-D3' as CellId).sort()).toEqual(['blank', 'implication'])
    expect(itemTypesNearCell('R2-D2' as CellId).sort()).toEqual(['insert', 'order', 'order_choice'])
    expect(itemTypesNearCell('R3-D1' as CellId).sort()).toEqual(['claim', 'main_point', 'topic'])
    expect(itemTypesNearCell('E2-D1' as CellId)).toEqual(['content_match']) // S49
    expect(itemTypesNearCell('E2-D3' as CellId)).toEqual([])
  })
  it('계획 줄의 product.fit — 닫힌 값만 받고, 없는 옛 줄도 읽는다', () => {
    const id = '11111111-2222-4333-8444-555555555555'
    expect(productPickOf({ id, title: 't', lessonsPerWeek: 4, fit: 'harder' })).toEqual({ id, title: 't', lessonsPerWeek: 4, fit: 'harder' })
    expect(productPickOf({ id, title: 't', lessonsPerWeek: 4, fit: 'perfect' })).toEqual({ id, title: 't', lessonsPerWeek: 4 })
    expect(productPickOf({ id, title: 't', lessonsPerWeek: 4 })).toEqual({ id, title: 't', lessonsPerWeek: 4 })
  })
})

describe('같은 칸 같은 이름의 권(V 21:05)', () => {
  it('이름이 같은 권이 둘이면 「 · n권」 을 판 · id 차례로 붙이고, 하나뿐인 이름은 그대로', () => {
    const a = offer(['topic', 'main_point'], { title: '고3 주제 2주' })
    const b = offer(['topic', 'main_point'], { title: '고3 주제 2주' })
    const c = offer(['topic', 'main_point'], { title: '고3 요지 2주' })
    // 받은 차례 = RPC 의 연 차례(edition · created_at · id) — 먼저 연 권(a)이 1권, id 가 앞서도 나중에 연 권(b)은 2권(V 09:15)
    const late = { ...b, id: '00000000-0000-4000-8000-000000000000' }
    const shown = offersForCell([a, late, c], K, 'R3-D2')
    expect(shown.map((o) => o.title).sort()).toEqual(['고3 요지 2주', '고3 주제 2주 · 1권', '고3 주제 2주 · 2권'])
    expect(shown.find((o) => o.id === a.id)!.title).toBe('고3 주제 2주 · 1권')
    expect(shown.find((o) => o.id === late.id)!.title).toBe('고3 주제 2주 · 2권')
    // 판이 앞서면 판이 먼저
    const old = offersForCell([a, { ...late, edition: a.edition - 1 }], K, 'R3-D2')
    expect(old.find((o) => o.id === late.id)!.title).toBe('고3 주제 2주 · 1권')
    expect(a.title).toBe('고3 주제 2주') // 받은 행은 고치지 않는다
  })
  it('shownTitleOf — 저장할 이름도 목록과 같은 번호(V 08:45 · 카드 제목에서 「 · 2권」 이 빠지던 것)', () => {
    const a = offer(['topic', 'main_point'], { title: '고3 주제 2주' })
    const b = offer(['topic', 'main_point'], { title: '고3 주제 2주' })
    const shown = offersForCell([a, b], K, 'R3-D2')
    expect(shownTitleOf([a, b], K, 'R3-D2', b.id)).toBe(shown.find((o) => o.id === b.id)!.title)
    expect(shownTitleOf([a], K, 'R3-D2', a.id)).toBe('고3 주제 2주')
    expect(a.title).toBe('고3 주제 2주')
  })
})
