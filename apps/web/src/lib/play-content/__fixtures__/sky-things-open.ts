// apps/web/src/lib/play-content/__fixtures__/sky-things-open.ts
// 시험 전용(13차): sky-things 실제 꾸러미(sky-things.bundle.json)에 「개발에 열린 판」의 칸을 시험 안에서만 채운다.
// 쪽 글 = 삽화 글(alt), 문장 낭독 자리 = 시험 주소(https://play-audio.test/…). 실제 소리·DB 에는 쓰지 않는다.
import fixture from './sky-things.bundle.json'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'

export const SKY_ID = fixture.bundle.book_id
export const SKY_TITLE = fixture.book.title
export const skyIlls = fixture.book.illustrations
/** 어드민 unit-fit-steps n 2~5(sky-things-v0-02~05)의 배운 낱말 — 같은 10개. */
export const COURSE_2_TO_5 = ['sun', 'moon', 'rain', 'star', 'book', 'cup', 'hat', 'egg', 'red', 'blue']
export const skyClip = (page: number) => `https://play-audio.test/sky-things/clear/p${String(page).padStart(2, '0')}s1.wav`

export interface SkyOpenOptions {
  /** 이 쪽 문장의 낭독(clear)을 비운다 — 낭독이 아직 없는 문장 */
  skipClear?: number
  /** 시험용 미리 만나기 칸: blue(4쪽)를 가르치는 낱말 + point_only */
  premeetBlue?: boolean
  /** 문장 낭독판(narration_v2)을 통째로 뺀다 */
  noV2?: boolean
  /** 문장 클립 sha256(기본 a×64 — 해시 대조를 하는 실제 재생 캡처에서는 시험 wav 의 해시를 준다) */
  clipSha?: string
}

/** 지금 DB 판 그대로(낭독·쪽 글 없음). */
export const skyDbRow = fixture.bundle as unknown as ShelfBundleRow
export const skyBook = fixture.book as unknown as ShelfBook

/** 시험 안 열린 판(어드민이 개발에 열 때 채울 칸). */
export function openedSky(options: SkyOpenOptions = {}): ShelfBundleRow {
  const e = structuredClone(fixture.bundle.elements) as Record<string, unknown>
  const pages = skyIlls.map((ill, i) => ({ page: i + 1, text: ill.alt, words: ill.alt.toLowerCase().match(/[a-z]+/g) ?? [] }))
  e.page_words = pages
  e.narration = pages.map(p => ({ set: 'clear', page: p.page, audio: skyClip(p.page), seconds: 2, ...(options.clipSha ? { sha256: options.clipSha } : {}) }))
  if (!options.noV2) {
    e.narration_v2 = {
      schema: 'vocaflow/play-narration@2',
      direction: { schema: 'vocaflow/play-narration@2', title: fixture.book.title, sentences: [] },
      sentences: pages.map(p => ({ id: `p${String(p.page).padStart(2, '0')}s1`, page: p.page, text: p.text, start: 0, speaker: 'narrator',
        ...(options.skipClear === p.page ? {} : { clear: { url: skyClip(p.page), sha256: options.clipSha ?? 'a'.repeat(64), seconds: 2 } }) })),
    }
  }
  e.release = 'dev'
  e.dev_gates = ['read_aloud']
  if (options.premeetBlue) {
    e.premeet = { ...(e.premeet as object), words: [{ page: 4, word: 'blue', layer: 'story', clips: ['word/blue', `word/blue@${SKY_ID}`] }] }
    e.read_aloud = { ...(e.read_aloud as object), point_only: ['blue'] }
  }
  return { ...fixture.bundle, elements: e } as unknown as ShelfBundleRow
}

/** 개발 열림으로 진열 */
export const skyShelf = (row: ShelfBundleRow = openedSky()) => todayBookShelf([row], [skyBook], { devOpen: new Set([SKY_ID]) })
