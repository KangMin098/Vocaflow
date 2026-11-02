// apps/web/src/app/(app)/play/wordblitz/__tests__/due-read-failure.test.ts
//
// T-0397 — 실제 /play/wordblitz 페이지 + 실제 useGameWordScope · due-words 를 chromium 에 마운트한다(하네스: lib/game/__tests__/word-scope-harness).
// 「내 복습 큐」 읽기 실패가 「단어장이 비었다」는 맛보기 판이 아니라 읽기 오류 + 수동 재시도가 되는지 본다.
// 이중: 브라우저 Supabase(getUser · from 체인) · 라우터 · 브리핑 · 세션 기록기 · 게임 본체(next/dynamic). 실제 Auth · DB 0.
import fs from 'node:fs'
import { resolve } from 'node:path'

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  authOutage,
  driver,
  noForms,
  readCss,
  readError,
  rows,
  sessionMissing,
  startHarness,
  USER_A,
  USER_B,
  userOk,
  type Harness,
} from '../../../../../lib/game/__tests__/word-scope-harness'

const CSS = readCss()
const SHOTS = process.env.WB_SHOTS ? resolve(process.env.WB_SHOTS) : null
let h: Harness
let d: ReturnType<typeof driver>

beforeAll(async () => {
  h = await startHarness(CSS)
  d = driver(h.page, h.origin)
}, 120_000)
afterAll(async () => {
  await h?.close()
  if (h) expect(h.external()).toBe(0)
})
beforeEach(async () => {
  await h.page.setViewportSize({ width: 1280, height: 900 })
})

const VOCAB = 'from:vocabularies'
const alert = () => h.page.getByRole('alert')
const retryBtn = () => h.page.getByRole('button', { name: '다시 불러오기' })
const resource = async () => {
  const el = h.page.getByTestId('resource')
  return (await el.count()) ? JSON.parse((await el.first().getAttribute('data-resource'))!) : null
}

describe('WordBlitz 「내 복습 큐」 읽기 실패 → 읽기 오류(맛보기 판 아님)', () => {
  it('단어 읽기가 { error } 로 끝나면 게임 0 · 경고 · 재시도', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    expect(await d.games()).toEqual([])
    expect(await alert().innerText()).toContain('복습 단어를 불러오지 못했어요')
    expect(await alert().innerText()).not.toMatch(/PGRST|timeout/)
    expect(await retryBtn().isVisible()).toBe(true)
    expect(await h.page.getByRole('button', { name: '내 단어장으로' }).isVisible()).toBe(true)
  })

  it('getUser 장애(세션 없음이 아닌 오류) → 읽기 오류 · 단어 읽기 0', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', authOutage)
    expect(await d.games()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
    expect(await d.count(VOCAB)).toBe(0)
  })

  it('getUser 거부 → 끝없는 로딩이 아니라 읽기 오류', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', { reject: 'network' })
    expect(await h.page.getByTestId('loading').count()).toBe(0)
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('단어 읽기 거부(throw) → 읽기 오류', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, { reject: 'socket hang up' })
    expect(await h.page.getByTestId('loading').count()).toBe(0)
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('수동 재시도: 새 클라이언트 → getUser → 같은 읽기 한 번 → 내 단어로 게임', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    const before = (await d.log()).length
    await retryBtn().focus()
    await h.page.keyboard.press('Enter')
    await d.tick()
    await d.settle('getUser', userOk(USER_A), 1)
    await d.settle(VOCAB, rows('w', 8), 1)
    await d.settle('from:shared_dictionary', noForms)
    expect((await d.log()).slice(before)).toEqual(['createClient', 'getUser', VOCAB, 'from:shared_dictionary'])
    expect(await d.games()).toEqual([{ words: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7'] }])
    expect((await resource())?.label).toBe('내 복습 단어')
  })

  it('재시도 → 진짜 빈 결과는 기존 맛보기 그대로', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    await retryBtn().click()
    await d.settle('getUser', userOk(USER_A), 1)
    await d.settle(VOCAB, { value: { data: [], error: null } }, 1)
    expect(await d.games()).toEqual([{ words: null }])
    expect((await resource())?.label).toBe('맛보기 단어')
  })

  it('재시도가 또 실패 → 다시 읽기 오류 · 자동 재시도 0', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    await retryBtn().click()
    await d.settle('getUser', userOk(USER_A), 1)
    await d.settle(VOCAB, readError, 1)
    await h.page.waitForTimeout(150)
    expect(await d.count('getUser')).toBe(2)
    expect(await d.games()).toEqual([])
    expect(await retryBtn().isVisible()).toBe(true)
  })

  it('재시도 연타 · Enter 반복 → 읽기 한 번', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    await h.page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('다시 불러오기'))!
      b.click(); b.click(); b.click()
    })
    await h.page.keyboard.press('Enter')
    await d.tick()
    expect(await d.count('getUser')).toBe(2)
  })

  it('재시도 때 사용자가 B → B 의 단어로(판 주인도 B)', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    await retryBtn().click()
    await d.settle('getUser', userOk(USER_B), 1)
    await d.settle(VOCAB, rows('b', 6), 1)
    await d.settle('from:shared_dictionary', noForms)
    const rec = await d.recorded()
    expect(rec.at(-1)?.viewerId).toBe(USER_B)
  })

  it('늦은 옛 응답(StrictMode 이중 effect) 은 반영되지 않는다', async () => {
    await d.open('wordblitz', '', true)
    expect(await d.count('getUser')).toBe(2)
    await d.settle('getUser', userOk(USER_B), 1)
    await d.settle(VOCAB, rows('b', 6), 0)
    await d.settle('from:shared_dictionary', noForms, 0)
    await d.settle('getUser', userOk(USER_A), 0)
    const rec = await d.recorded()
    expect(rec.some((r) => r.viewerId === USER_A)).toBe(false)
    expect(await d.games()).toEqual(expect.arrayContaining([{ words: ['b0', 'b1', 'b2', 'b3', 'b4', 'b5'] }]))
  })

  it('언마운트 뒤 응답은 아무것도 그리지 않는다', async () => {
    await d.open('wordblitz')
    await d.unmount()
    await d.settle('getUser', userOk(USER_A))
    expect(await d.games()).toEqual([])
  })
})

describe('그대로 지키는 것', () => {
  it('세션 없음 확정(로그아웃) → 기존 맛보기 판(읽기 오류 아님)', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', sessionMissing)
    expect(await d.games()).toEqual([{ words: null }])
    expect(await alert().count()).toBe(0)
    expect((await resource())?.label).toBe('맛보기 단어')
  })

  it('내 단어 6개 이상 → 그 단어로 게임 · 5개 → 기존 맛보기', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, rows('w', 6))
    await d.settle('from:shared_dictionary', noForms)
    expect(await d.games()).toEqual([{ words: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5'] }])
    await d.unmount()
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, rows('w', 5))
    await d.settle('from:shared_dictionary', noForms)
    expect((await d.games()).at(-1)).toEqual({ words: null })
  })

  it('명시 스코프(?set=) 자료가 없으면 기존 「학습할 단어가 아직 없어요」', async () => {
    await d.open('wordblitz', '?set=s1')
    await d.settle('getUser', userOk(USER_A))
    await d.settle('from:shared_word_sets', { value: { data: null, error: null } })
    expect(await h.page.getByText('이 자료에 학습할 단어가 아직 없어요').isVisible()).toBe(true)
    expect(await alert().count()).toBe(0)
  })

  it('읽기 오류 화면: 44px · 초점 링 · 가로 넘침 0', async () => {
    await d.open('wordblitz')
    await d.settle('getUser', userOk(USER_A))
    await d.settle(VOCAB, readError)
    for (const name of ['다시 불러오기', '내 단어장으로']) {
      const b = h.page.getByRole('button', { name })
      expect(await b.getAttribute('class')).toContain('focus-visible:ring-2')
      if (CSS) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    expect(await h.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 읽기 오류 → 키보드 재시도', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await h.page.setViewportSize({ width, height: 900 })
      await d.open('wordblitz')
      await d.settle('getUser', userOk(USER_A))
      await d.settle(VOCAB, readError)
      await h.page.keyboard.press('Tab')
      expect(await h.page.evaluate(() => document.activeElement?.textContent ?? '')).toContain('다시 불러오기')
      expect(await h.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await h.page.screenshot({ path: resolve(SHOTS!, `pc${width}-read-error-focus.png`) })
      await h.page.keyboard.press('Enter')
      await d.tick()
      await h.page.screenshot({ path: resolve(SHOTS!, `pc${width}-retry-pending.png`) })
      await d.settle('getUser', userOk(USER_A), 1)
      await d.settle(VOCAB, rows('w', 6), 1)
      await d.settle('from:shared_dictionary', noForms)
      expect((await d.games()).at(-1)).toEqual({ words: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5'] })
    }
  })
})
