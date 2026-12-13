// packages/library-pipeline/src/ingest/faded-page.test.ts
// 픽스처는 fadedpage.com 201410E7.txt(2026-12-05)의 머리말·앞붙이·꼬리 구조를 그대로 옮기고 본문만 줄였다.
import { describe, expect, it } from 'vitest'
import { parseFadedPageText } from './faded-page'

const para = 'Mr. Jones, of the Manor Farm, had locked the hen-houses for the night, but was too drunk to remember to shut the pop-holes. '.repeat(14)
// 장 하나가 1,500자를 넘어야 본문 시작으로 본다(faded-page.ts — 목차의 「CHAPTER I」 줄을 건너뛰려고).
const FIXTURE = `
* A Distributed Proofreaders Canada Ebook *

This work is in the Canadian public domain, but may be
under copyright in some countries.

Title: Animal Farm
Author: Orwell, George [Blair, Eric Arthur] (1903-1950)
Date of first publication: 1945
Faded Page ebook#201410E7

This ebook was produced by Al Haines

ANIMAL FARM

CONTENTS
CHAPTER I
CHAPTER II

COPYRIGHT, 1946, BY
HARCOURT, BRACE AND COMPANY, INC.

CHAPTER I

${para}

CHAPTER II

${para}

[End of Animal Farm, by George Orwell]
`

describe('parseFadedPageText', () => {
  it('머리 메타를 읽고 앞붙이·꼬리를 뗀다', () => {
    const p = parseFadedPageText(FIXTURE.replace(/\n/g, '\r\n'))
    expect(p.title).toBe('Animal Farm')
    expect(p.author).toBe('George Orwell')
    expect(p.author_birth_year).toBe(1903)
    expect(p.author_death_year).toBe(1950)
    expect(p.first_published).toBe(1945)
    expect(p.translators).toEqual([])
    expect(p.body.startsWith('CHAPTER I')).toBe(true)
    expect(p.body).toContain('CHAPTER II')
    expect(p.body).not.toMatch(/COPYRIGHT|produced by|CONTENTS|\[End of/)
  })

  it('번역자 줄을 모은다', () => {
    const p = parseFadedPageText(FIXTURE.replace('Date of first', 'Translator: Garnett, Constance (1861-1946)\nDate of first'))
    expect(p.translators).toEqual(['Constance Garnett'])
  })

  it('머리 블록이 없으면 거부한다', () => {
    expect(() => parseFadedPageText('Title: X\n\n' + para)).toThrow(/머리 블록/)
  })
})
