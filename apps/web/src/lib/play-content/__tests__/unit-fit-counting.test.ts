// apps/web/src/lib/play-content/__tests__/unit-fit-counting.test.ts
// 58차 — 섬 3~6 유닛 맞춤 이야기가 아는 낱말 관문에 막히던 셈 셋: 사이트 낱말(sight-pop 정답) · 규칙 굴절꼴 · 소리 없는 책의 이름.
// 그리고 개발 열림 소리 없는 책(silent)은 또렷한 벌 낭독 없이도 들으며 읽기(95%)를 연다 — 운영(소리 있는 책)은 그대로.
import { describe, expect, it } from 'vitest'
import { activityReadWords, activityWords, type KidsActivity } from '@/components/kids/contracts'
import { bookListenRead, knownLemmas, regularForms } from '../listen-read'
import { pickTodayBook, type TodayBook } from '../book-reads'
import { bundleToTodayBook, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'

const now = new Date('2026-12-28T09:00:00Z')
const page = (text: string) => ({ image: '/p.webp', imageAlt: 'p', text, audio: '/a.mp3' })
const book = (id: string, text: string, extra: Partial<TodayBook> = {}): TodayBook => ({ id, title: id, level: 5, cover: '/c.webp', pages: [page(text)], questions: [], ...extra })
const words = (n: number) => Array.from({ length: n }, (_, i) => `w${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}x`)

describe('activityReadWords — 사이트 낱말 정답도 배운 낱말(책 맞춤 셈 전용)', () => {
  const sight = { id: 's', kind: 'sight-pop', instruction: '', instructionAudio: '/kids/media/x.wav', audio: '/kids/media/for.wav', bubbles: ['for', 'not', 'too'], answer: 'For' } as unknown as KidsActivity
  it('정답 낱말만(소문자) — 거품 오답은 세지 않는다', () => {
    expect(activityReadWords(sight)).toEqual(['for'])
  })
  it('activityWords(복습·사전 관문·소리 자산 목록)는 그대로 비어 있다', () => {
    expect(activityWords(sight)).toEqual([])
  })
  it('낱말 꼴이 아닌 정답은 넣지 않는다', () => {
    expect(activityReadWords({ ...sight, answer: 'for now' } as KidsActivity)).toEqual([])
  })
})

describe('knownLemmas — 배운 낱말의 규칙 굴절꼴', () => {
  it('lemmaOf 가 어긋나던 꼴(cookies · goes · says)을 배운 낱말로 잡는다', () => {
    const known = knownLemmas(['cookie', 'go', 'say'])
    for (const lemma of ['cooky', 'goe', 'says']) expect(known.has(lemma), lemma).toBe(true)
  })
  it('-ed · -ing · 겹자음 · y→ies', () => {
    expect(regularForms('stop')).toEqual(expect.arrayContaining(['stops', 'stopped', 'stopping']))
    expect(regularForms('bake')).toEqual(expect.arrayContaining(['baked', 'baking']))
    expect(regularForms('cry')).toEqual(expect.arrayContaining(['cries', 'cried', 'crying']))
    expect(regularForms('hop')).not.toContain('hoped')
  })
  it('두 글자 낱말은 다른 낱말이 되는 꼴을 만들지 않는다(a → as · be → bed · us → uses)', () => {
    const known = knownLemmas(['a', 'be', 'us'])
    for (const other of ['as', 'bed', 'uses', 'use']) expect(known.has(other), other).toBe(false)
  })
  it('책 낱말을 깎지 않는다 — 모르는 낱말은 그대로 모름', () => {
    const choice = bookListenRead(book('b', 'cookies jumped goes jelly'), ['cookie', 'jump', 'go'], 5)
    expect(choice.pressWords).toEqual(['jelly'])
  })
})

describe('소리 없는 책(56차 §69) — 이름 · 들으며 읽기 개발 길', () => {
  const ills = [{ idx: 0, url: 'https://s/0.webp', alt: 'Tom sees a bag.' }, { idx: 1, url: 'https://s/1.webp', alt: 'Tom has a red cup.' }]
  const sb: ShelfBook = { id: 'u1', title: 'Tom', illustrations: ills }
  const solo_read = { version: 1, bands: ['5-6'], questions: [{ prompt_ko: '가방', choices: [0, 1], answer: 0, evidence: { basis: 'text', quote: 'Tom sees a bag.', illustration: 0 } }], question_judges: [], text_picture_judges: [], usage_judges: [], point_only: [], sound: 'waiting' }
  const row = (over: Record<string, unknown> = {}): ShelfBundleRow => ({ book_id: 'u1', status: 'draft', revision: 1, elements: { level: 5, release: 'dev', dev_gates: ['solo_read'], solo_read, premeet: { words: [], met: [], names: ['Tom'] }, ...over } as never })
  it('이름(premeet.names)을 싣는다 — 이름은 모르는 낱말로 세지 않는다', () => {
    const b = bundleToTodayBook(row(), sb, { devOpen: new Set(['u1']) })!
    expect(b).toMatchObject({ silent: true, names: ['Tom'] })
    expect(bookListenRead(b, ['see', 'bag', 'has', 'red', 'cup'], 5).pressWords).toEqual([])
  })
  it('개발 소리 없는 책은 95~98% 에서 들으며 읽기 · 같은 비율의 소리 있는 책(또렷한 벌 없음)은 열지 않는다', () => {
    const all = words(100)
    const text = all.join(' ')
    const learned = all.slice(0, 96)
    expect(bookListenRead(book('s', text, { silent: true }), learned, 5)).toMatchObject({ mode: 'listen_read', ratio: 0.96 })
    expect(bookListenRead(book('p', text), learned, 5).mode).toBeNull()
    expect(bookListenRead(book('s', text, { silent: true }), all.slice(0, 94), 5).mode).toBeNull()
    const pick = pickTodayBook([book('s', text, { silent: true })], { learnedWords: learned, readBookIds: [], now, island: 5 })
    expect(pick).toMatchObject({ reading: 'listen_read', mode: 'together', independentEligible: false })
  })
  it('운영(devOpen 없음)에서는 소리 없는 책이 만들어지지 않는다', () => {
    expect(bundleToTodayBook(row(), sb)).toBeNull()
  })
})
