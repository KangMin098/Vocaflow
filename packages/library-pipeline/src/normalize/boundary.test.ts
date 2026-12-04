// packages/library-pipeline/src/normalize/boundary.test.ts
// PG 머리말·꼬리말(상표·라이선스 문구) 제거 회귀 — 현행(2023~) 형식과 구형(THIS … EBOOK + End of) 형식.
// 픽스처는 gutenberg.org 실제 pg*.txt 의 머리말·꼬리말 문구 구조를 그대로 옮기고 본문만 줄였다(2026-12-04 PG 503 으로 재녹화 불가).

import { describe, expect, it } from 'vitest'

import { extractBody } from './boundary'
import { normalizeBook } from './index'

const BODY = `CHAPTER I

THERE ARE HEROISMS ALL ROUND US

Mr. Hungerton, her father, really was the most tactless person upon earth.

CHAPTER II

TRY YOUR LUCK WITH PROFESSOR CHALLENGER

I always liked McArdle, the crabbed, old, round-backed, red-headed news editor.`

const MODERN = `﻿The Project Gutenberg eBook of The Lost World

This ebook is for the use of anyone anywhere in the United States and
most other parts of the world at no cost and with almost no restrictions
whatsoever. You may copy it, give it away or re-use it under the terms
of the Project Gutenberg License included with this ebook or online
at www.gutenberg.org. If you are not located in the United States,
you will have to check the laws of the country where you are located
before using this eBook.

Title: The Lost World

Author: Arthur Conan Doyle

Release date: March 1, 1995 [eBook #139]
                Most recently updated: October 28, 2024

Language: English

Credits: Charles Keller and David Widger


*** START OF THE PROJECT GUTENBERG EBOOK THE LOST WORLD ***

${BODY}

*** END OF THE PROJECT GUTENBERG EBOOK THE LOST WORLD ***



Updated editions will replace the previous one—the old editions will
be renamed.

Creating the works from print editions not protected by U.S. copyright
law means that no one owns a United States copyright in these works,
so the Foundation (and you!) can copy and distribute it in the United
States without permission and without paying copyright
royalties. Special rules, set forth in the General Terms of Use part
of this license, apply to copying and distributing Project
Gutenberg™ electronic works to protect the PROJECT GUTENBERG™
concept and trademark. Project Gutenberg is a registered trademark,
and may not be used if you charge for an eBook, except by following
the terms of the trademark license, including paying royalties for use
of the Project Gutenberg trademark.

START: FULL LICENSE

THE FULL PROJECT GUTENBERG LICENSE

PLEASE READ THIS BEFORE YOU DISTRIBUTE OR USE THIS WORK
`

const LEGACY = `The Project Gutenberg EBook of The Lost World, by Arthur Conan Doyle

This eBook is for the use of anyone anywhere at no cost and with
almost no restrictions whatsoever.  You may copy it, give it away or
re-use it under the terms of the Project Gutenberg License included
with this eBook or online at www.gutenberg.net

Title: The Lost World

*** START OF THIS PROJECT GUTENBERG EBOOK THE LOST WORLD ***

Produced by Charles Keller

${BODY}

End of the Project Gutenberg EBook of The Lost World, by Arthur Conan Doyle

*** END OF THIS PROJECT GUTENBERG EBOOK THE LOST WORLD ***

***** This file should be named 139.txt or 139.zip *****
This and all associated files of various formats will be found in:
        http://www.gutenberg.org/1/3/139/

Section 1.  General Terms of Use and Redistributing Project Gutenberg-tm
electronic works
`

const BOILERPLATE = /Project Gutenberg|trademark|license|royalt|gutenberg\.org|START OF|END OF/i

describe('extractBody — PG 머리말·꼬리말 제거', () => {
  it('현행 형식: 머리말(이용 조건·메타)과 꼬리말(상표·FULL LICENSE)이 모두 빠지고 본문은 그대로', () => {
    const out = extractBody(MODERN)
    expect(out).not.toMatch(BOILERPLATE)
    expect(out.startsWith('CHAPTER I')).toBe(true)
    expect(out.endsWith('news editor.')).toBe(true)
    expect(out).toBe(BODY)
  })

  it('꼬리말의 "START: FULL LICENSE" 를 본문 시작으로 오인하지 않는다', () => {
    const out = extractBody(MODERN)
    expect(out).toContain('Mr. Hungerton')
  })

  it('구형 형식: "End of the Project Gutenberg EBook" 줄에서 끊는다', () => {
    const out = extractBody(LEGACY)
    expect(out).not.toMatch(BOILERPLATE)
    expect(out).toContain('Mr. Hungerton')
    expect(out.startsWith('Produced by')).toBe(true) // 제작자 줄은 남는다 — 학습 본문 밖이지만 상표·라이선스 문구는 아님
  })

  it('normalize 전체 경로에서도 상표·라이선스 문구가 남지 않는다', () => {
    const { body } = normalizeBook({
      source: 'gutenberg',
      source_id: '139',
      source_url: 'https://www.gutenberg.org/cache/epub/139/pg139.txt',
      title: 'The Lost World',
      language: 'en',
      license: 'Public domain in the USA.',
      raw_content: MODERN,
      fetched_at: new Date('2026-12-04T00:00:00Z'),
    })
    expect(body).toContain('Mr. Hungerton')
    expect(body).not.toMatch(/registered trademark|FULL LICENSE|Project Gutenberg/i)
  })
})
