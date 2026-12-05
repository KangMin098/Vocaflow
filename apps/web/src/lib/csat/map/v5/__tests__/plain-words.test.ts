// apps/web/src/lib/csat/map/v5/__tests__/plain-words.test.ts
import { describe, expect, it } from 'vitest'

import { bookTitle, GLOSS, PLAIN, plain, plainText, V2_GLOSS_LINE } from '../plain-words'

describe('쉬운 말 표', () => {
  it('옛말마다 다른 쉬운 말', () => {
    for (const [k, v] of Object.entries(PLAIN)) expect(v).not.toBe(k)
    expect(plain('칸')).toBe('자리')
  })
  it('처음 풀이는 자리가 유형 하나와 난도 한 단계임을 밝힌다', () => {
    expect(GLOSS.칸).toContain('유형 하나와 난도 한 단계')
    expect(V2_GLOSS_LINE).toContain('채울 자리')
  })
})

describe('물음 8 — 남은 어려운 말', () => {
  it('자료 부족 · 기준표 · 배분 · 찍음 여부 · 원장 구간 · AI 검수', () => {
    expect(plainText('판단할 자료 부족')).toBe('판단할 문항이 모자람')
    expect(plainText('기준표')).toBe('등급별 필요 자리 표')
    expect(plainText('주차 배분(주마다 어느 칸을 할지 나눈 것)')).toBe('주마다 나눈 것')
    expect(plainText('지금 시간으로는 배분하지 못했어요')).toBe('지금 시간으로는 나누지 못했어요')
    expect(plainText('들어가고(배분), 진행')).toBe('들어가고, 진행')
    expect(plainText('찍음 여부 모름')).toBe('찍었는지 모름')
    expect(plainText('원장 구간')).toBe('지문 길이 단계')
    expect(plainText('맞춘 교재예요. AI 검수만 거쳤어요.')).toBe('맞춘 교재예요. AI 가 먼저 살펴본 교재예요.')
    expect(plainText('사람이 아니라 AI 검수만 거쳤어요.')).toBe('사람이 아니라 AI 가 먼저 살펴봤어요.')
  })
})

describe('N 15:45 물음 8 남은 말', () => {
  it('찍음 표시 · 평균 난도 · 원장 구간 · BANK_NOTE', () => {
    expect(plainText('찍음 표시를 받지 않은 기록이라 섞였을 수 있어요')).toBe('찍었는지 표시하지 않은 시험 결과라 섞였을 수 있어요')
    expect(plainText('이 칸에 맞춘 것으로 추정한 교재예요(유형의 평균 난도로 맞췄어요). AI 검수만 거쳤어요.')).toBe('이 자리에 맞춘 것으로 추정한 교재예요(이 유형 문제가 보통 얼마나 어려운지로 맞췄어요). AI 가 먼저 살펴본 교재예요.')
    expect(plainText('흐름 2주(원장 구간)')).toBe('흐름 2주')
    expect(plainText('무관한 문장 2주 · 2권째(원장 토막) — 무관한 문장')).toBe('무관한 문장 2주 · 2권째 — 무관한 문장')
    expect(bookTitle('무관한 문장 2주(원장 구간)')).toBe('무관한 문장 2주')
    expect(bookTitle('빈칸 연습 1')).toBe('빈칸 연습 1')
    expect(bookTitle('고2 · 상황 · 의도 — 심경 2주(설계 글)')).toBe('고2 · 상황 · 의도 — 심경 2주')
    expect(bookTitle('고3 · 연결 · 흐름 — 문장 넣기 2주(설계 글 2)')).toBe('고3 · 연결 · 흐름 — 문장 넣기 2주') // V 10:15
    // DB 이름의 「 · 2권째」 꼬리는 떼고 화면이 같은 칸 차례로 「 · n권」 을 붙인다(V 22:45 — 1권은 꼬리 없어 둘이 다른 이름으로 보였다)
    expect(bookTitle('고3 · 수능 글의 순서 — 주어진 글 뒤 (A)(B)(C) 2주 · 2권째')).toBe('고3 · 수능 글의 순서 — 주어진 글 뒤 (A)(B)(C) 2주')
  })
})

describe('V 18:53 꼭지 끝 글', () => {
  it('「칸의 상태는 응답지를 넣어야 바뀌어요」 에 칸 · 응답지가 남지 않는다', () => {
    const out = plainText('교재 풀이는 계획의 진행(꼭지 완료 수)에만 쓰고, 칸의 상태는 응답지를 넣어야 바뀌어요.')
    expect(out).not.toMatch(/칸|응답지/)
  })
})
