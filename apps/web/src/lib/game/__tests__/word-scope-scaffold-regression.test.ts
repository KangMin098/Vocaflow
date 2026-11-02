// apps/web/src/lib/game/__tests__/word-scope-scaffold-regression.test.ts
//
// T-0397 — 공유 훅 useGameWordScope 의 다른 소비자(GamePlayScaffold: 아케이드 스캐폴드 게임 공용) 회귀.
//   계약: 다른 소비자는 기존 맛보기 폴백을 유지한다(읽기 오류 화면은 WordBlitz 만). 다만
//   ① 읽기 거부(throw)로 끝없이 로딩하던 것은 맛보기 폴백으로 끝나고 ② 실패일 때 훅이 주는 문구는 「비었다」가 아니라 사실대로다.
// 실제 play-scaffold · use-word-scope · due-words 를 마운트(하네스: word-scope-harness). 실제 Auth · DB 0.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { authOutage, driver, noForms, readError, rows, sessionMissing, startHarness, USER_A, userOk, type Harness } from './word-scope-harness'

let h: Harness
let d: ReturnType<typeof driver>
beforeAll(async () => {
  h = await startHarness()
  d = driver(h.page, h.origin)
}, 120_000)
afterAll(async () => {
  await h?.close()
  if (h) expect(h.external()).toBe(0)
})

const VOCAB = 'from:vocabularies'

describe('GamePlayScaffold — 기존 맛보기 폴백 유지 · 끝없는 로딩 없음 · 실패 문구는 사실대로', () => {
  it('정상: 내 단어 4개 이상 → 그 단어로 판', async () => {
    await d.open('scaffold')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, rows('s', 4))
    await d.settle('from:shared_dictionary', noForms)
    expect(await d.rendered()).toEqual([{ words: ['s0', 's1', 's2', 's3'] }])
    expect((await d.recorded()).at(-1)).toMatchObject({ demo: false, kind: 'mine', viewerId: USER_A })
  })

  it('단어 읽기 { error } → 예전처럼 맛보기 판(읽기 오류 화면 아님) · 훅 문구는 「불러오지 못해」 · readFailed', async () => {
    await d.open('scaffold')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    expect(await d.rendered()).toEqual([{ words: null }])
    expect(await h.page.getByRole('alert').count()).toBe(0)
    const last = (await d.recorded()).at(-1)!
    expect(last).toMatchObject({ demo: true, readFailed: true, title: '맛보기 단어' })
    expect(String(last.subtitle)).toContain('불러오지 못해')
    expect(String(last.subtitle)).not.toContain('채워지면')
  })

  it('getUser 거부 · 단어 읽기 거부 → 끝없는 로딩이 아니라 맛보기 판', async () => {
    await d.open('scaffold')
    await d.settle('getUser', { reject: 'network' })
    expect(await h.page.getByTestId('loading').count()).toBe(0)
    expect(await d.rendered()).toEqual([{ words: null }])
    await d.unmount()
    await d.open('scaffold')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, { reject: 'socket' })
    expect(await h.page.getByTestId('loading').count()).toBe(0)
    expect((await d.rendered()).at(-1)).toEqual({ words: null })
  })

  it('getUser 장애 → 맛보기(기존 폴백) · 세션 없음 확정 → 맛보기 · 둘 다 readFailed 구분', async () => {
    await d.open('scaffold')
    await d.settle('getUser', authOutage)
    expect((await d.recorded()).at(-1)).toMatchObject({ demo: true, readFailed: true })
    await d.unmount()
    await d.open('scaffold')
    await d.settle('getUser', sessionMissing)
    const last = (await d.recorded()).at(-1)!
    expect(last).toMatchObject({ demo: true, readFailed: false, viewerId: null })
    expect(String(last.subtitle)).toContain('채워지면')
  })

  it('내장 뱅크 게임(minWords 0) → 단어 읽기 0(기존)', async () => {
    await d.open('scaffold', '', false, 0)
    await d.settle('getUser', userOk(USER_A))
    expect(await d.count(VOCAB)).toBe(0)
    expect((await d.rendered()).at(-1)).toEqual({ words: null })
  })

  it('명시 스코프 자료 없음 → 기존 「단어 부족」', async () => {
    await d.open('scaffold', '?set=s9')
    await d.settle('getUser', userOk(USER_A))
    await d.settle('from:shared_word_sets', { value: { data: null, error: null } })
    expect(await h.page.getByTestId('not-enough').count()).toBe(1)
  })
})
