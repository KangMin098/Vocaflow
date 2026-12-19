// packages/library-pipeline/src/ingest/african-storybook.test.ts
// African Storybook ingester — 녹화한 실제 readbook.php 응답(__fixtures__, 2026-12-13 · 쪽 일부만 남김)으로
// 쪽·삽화 정렬, 라이선스 거부, 깨진 글자 복구, 표기, 표지를 본다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  asbDecodeEntities,
  asbLicenseFromBack,
  asbRawBook,
  ingestFromAfricanStorybook,
  repairMojibake,
} from './african-storybook'

const FIX = join(__dirname, '__fixtures__')
const NOW = new Date('2026-12-13T00:00:00Z')
const read = (id: string) => readFileSync(join(FIX, `african-storybook-${id}.html`), 'utf8')
const ndalo = read('20299') // CC BY 4.0 · 12 본문 쪽 전부 · 작가≠각색자
const zinzin = read('35734') // CC BY 4.0 · 제목이 깨진 글자(엔티티) · 본문 2쪽만 남김
const smell = read('2707') // 「Attribution-Non Commercial 3.0」 — 거부

describe('asbRawBook — 쪽과 삽화', () => {
  const b = asbRawBook(ndalo, '20299', NOW)

  it('표지·뒷표지를 빼고 본문 쪽마다 한 문단, 쪽 순서 그대로', () => {
    const paras = b.raw_content.split('\n\n')
    expect(paras).toHaveLength(12)
    expect(paras[0]).toMatch(/^Meet Ndalo\. He is 10 years old/)
    expect(paras[0]).toContain('reading and writing. How does he do it?') // 쪽 안 <br /> 는 공백으로 이어 붙인다
    expect(paras[1]).toMatch(/^Ndalo sometimes earns R80 a week/)
    expect(paras[11]).toMatch(/^Ndalo never forgets to thank Pendo/)
    expect(b.raw_content).not.toContain('You are free to download')
    expect(b.raw_content).not.toContain('<')
  })

  it('삽화 idx == 문단 idx, 절대 주소, alt == 그 쪽 글', () => {
    const paras = b.raw_content.split('\n\n')
    expect(b.illustrations).toHaveLength(12)
    b.illustrations!.forEach((ill, i) => {
      expect(ill.idx).toBe(i)
      expect(ill.url).toMatch(/^https:\/\/www\.africanstorybook\.org\/illustrations\/pages\/\d+\.png$/)
      expect(ill.alt).toBe(paras[i])
    })
    expect(b.illustrations![0]!.url).toBe('https://www.africanstorybook.org/illustrations/pages/11992.png')
    expect(b.illustrations![1]!.url).toBe('https://www.africanstorybook.org/illustrations/pages/7944.png')
  })

  it('앞표지 그림 = cover_image_url, 본문 삽화에 섞이지 않는다', () => {
    expect(b.cover_image_url).toBe('https://www.africanstorybook.org/illustrations/pages/7945.png')
    expect(b.illustrations![0]!.idx).toBe(0)
  })

  it('끝쪽 번호 문답(「Questions 1. …」 — Bohlale\'s adventure 실측)은 본문이 아니다 · 이야기 속 질문 문장과 앞쪽은 그대로', () => {
    const quiz = ndalo.replace(/(<div id="t-12"[^>]*>)[\s\S]*?(<\/div>)/, '$1Questions 1. How many siblings does Bohlale have? 2. What was in the bottle in her dream?$2')
    const r = asbRawBook(quiz, '20299', NOW)
    expect(r.raw_content.split('\n\n')).toHaveLength(11)
    expect(r.raw_content).not.toMatch(/Questions 1\./)
    expect(r.illustrations!.at(-1)!.idx).toBe(10)
    const asked = ndalo.replace(/(<div id="t-12"[^>]*>)[\s\S]*?(<\/div>)/, '$1Questions filled his head. 1 cow, 2 goats.$2')
    expect(asbRawBook(asked, '20299', NOW).raw_content.split('\n\n')).toHaveLength(12)
    const early = ndalo.replace(/(<div id="t-3"[^>]*>)[\s\S]*?(<\/div>)/, '$1Questions 1. and 2. were on the board.$2')
    expect(asbRawBook(early, '20299', NOW).raw_content.split('\n\n')).toHaveLength(12)
  })

  it('그림만 있는 쪽은 ' + "' '" + ' 자리표시로 idx 를 지킨다', () => {
    // 2쪽(t-2)의 글을 비운다 → 문단 수는 그대로, 해당 문단은 공백, 삽화는 alt 없이 남는다
    const html = ndalo.replace(/(<div id="t-2"[^>]*>)[\s\S]*?(<\/div>)/, '$1$2')
    const r = asbRawBook(html, '20299', NOW)
    const paras = r.raw_content.split('\n\n')
    expect(paras).toHaveLength(12)
    expect(paras[1]).toBe(' ')
    expect(r.illustrations![1]).toEqual({ idx: 1, url: 'https://www.africanstorybook.org/illustrations/pages/7944.png' })
    expect(r.illustrations![2]!.idx).toBe(2)
  })

  it('RawBook 기본 값', () => {
    expect(b.source).toBe('african_storybook')
    expect(b.source_id).toBe('20299')
    expect(b.source_url).toBe('https://www.africanstorybook.org/read/readbook.php?id=20299')
    expect(b.language).toBe('en')
    expect(b.license).toBe('CC BY 4.0')
    expect(b.fetched_at).toBe(NOW)
    expect(b.description).toMatch(/^Ndalo helps his father to look after Pendo/)
  })
})

describe('asbRawBook — 표기(CC BY)', () => {
  it('뒷표지의 글 작가·각색·그림·언어·권리자·출처·라이선스를 모두 싣는다', () => {
    const b = asbRawBook(ndalo, '20299', NOW)
    expect(b.author).toBe('Ruth Odondi') // 표지의 Penelope Smith 는 각색자
    const a = b.publication_attribution!
    expect(a.schema).toBe('vocaflow/book-attribution@1')
    expect(a.authors).toEqual(['Ruth Odondi'])
    expect(a.illustrators).toEqual(['Rob Owen'])
    expect(a.publisher).toBe('African Storybook Initiative and Molteno Institute')
    expect(a.license).toBe('CC BY 4.0')
    expect(a.illustrationLicense).toBe('CC BY 4.0')
    expect(a.sources).toEqual([{ title: 'Ndalo and Pendo – The best of friends', url: b.source_url }])
    expect(b.attribution).toBe(a.credit)
    expect(a.credit).toBe(
      'Ndalo and Pendo – The best of friends, written by Ruth Odondi, adapted by Penelope Smith, illustrated by Rob Owen, ' +
        'language: English, © African Storybook Initiative and Molteno Institute, 2017, licensed under CC BY 4.0, ' +
        'African Storybook (https://www.africanstorybook.org/read/readbook.php?id=20299)',
    )
  })
})

describe('asbRawBook — 글자 복구', () => {
  it('제목의 깨진 엔티티(&acirc;&euro;&ldquo;)를 깨끗한 UTF-8 로', () => {
    expect(asbRawBook(ndalo, '20299', NOW).title).toBe('Ndalo and Pendo – The best of friends')
  })

  it('결합 부호 제목(&Igrave;&euro; · &#129;)도 복구해 NFC 로', () => {
    const b = asbRawBook(zinzin, '35734', NOW)
    expect(b.title).toBe('Zìnzìnklézìn')
    expect(b.title).toBe(b.title.normalize('NFC'))
    expect(b.description).toContain('Zìnzìnklézìn')
    expect(b.description).toContain('Bénin Republic')
    expect(b.publication_attribution!.illustrators).toEqual(['Les Enfants De TSEF et de EPP Houeke Honou'])
    expect(b.raw_content.split('\n\n')).toHaveLength(2)
  })

  it('목록 제목의 깨진 꼴도 되돌린다 · 정상 글자는 건드리지 않는다', () => {
    expect(repairMojibake(asbDecodeEntities('Ma&aacute;&sup1;&plusmn;odzi&acirc;&euro;&trade;s kindness'))).toBe('Maṱodzi’s kindness')
    expect(repairMojibake(asbDecodeEntities('Workers&acirc;&euro;&trade; Day'))).toBe('Workers’ Day')
    expect(repairMojibake('Bénin café')).toBe('Bénin café')
    expect(repairMojibake('Women’s Day')).toBe('Women’s Day')
    expect(asbDecodeEntities('a &unknownname; b')).toBe('a &unknownname; b')
  })
})

describe('asbRawBook — 라이선스 거부', () => {
  it('「Attribution-Non Commercial 3.0」(띄어 쓴 NC) 은 throw', () => {
    expect(() => asbRawBook(smell, '2707', NOW)).toThrow(/NC·ND·SA/)
    expect(asbLicenseFromBack(smell)).toBeNull()
  })

  it('ND · SA · 저작권 유보 · 모르는 조건 · 표기 없음 · 두 줄 상충 — 모두 throw', () => {
    const swap = (line: string) => ndalo.replace('Creative Commons: Attribution 4.0', line)
    expect(() => asbRawBook(swap('Creative Commons: Attribution-NoDerivatives 4.0'), '20299', NOW)).toThrow()
    expect(() => asbRawBook(swap('Creative Commons: Attribution-ShareAlike 4.0'), '20299', NOW)).toThrow()
    expect(() => asbRawBook(swap('All rights reserved'), '20299', NOW)).toThrow()
    expect(() => asbRawBook(swap('Creative Commons: Attribution Plus 4.0'), '20299', NOW)).toThrow(/라이선스를 읽지 못했다/)
    expect(() => asbRawBook(swap(''), '20299', NOW)).toThrow(/라이선스를 읽지 못했다/)
    expect(() =>
      asbRawBook(swap('Creative Commons: Attribution 4.0<br>Creative Commons: Attribution 3.0'), '20299', NOW),
    ).toThrow(/라이선스를 읽지 못했다/)
  })

  it('그림에 다른 제한 조건이 붙으면 throw', () => {
    const html = ndalo.replace(
      'Creative Commons: Attribution 4.0',
      'Creative Commons: Attribution 4.0<br>Illustrations: Creative Commons Attribution-NonCommercial 4.0',
    )
    expect(() => asbRawBook(html, '20299', NOW)).toThrow()
  })

  it('뒷표지가 그림 사용을 말하지 않으면 throw(그림 권리 미확인)', () => {
    const html = ndalo.replace(' and use the illustrations as long as you attribute', ' as long as you attribute')
    expect(() => asbRawBook(html, '20299', NOW)).toThrow(/그림/)
  })

  it('뒷표지 없음 · 쪽 없음(빈 읽기 화면) · 영어 아님 — throw', () => {
    const noBack = ndalo.replace(/<div class="swiper-slide"><div class="backcover_wrapper[\s\S]*?(?=\n\s*<\/div>\s*<\/div>\s*<div id="go-back")/, '')
    expect(() => asbRawBook(noBack, '20299', NOW)).toThrow(/뒷표지 없음/)
    expect(() => asbRawBook('<div class="swiper-wrapper" id="storyReader"></div><div id="go-back"></div>', '192001', NOW)).toThrow(/쪽이 없다/)
    expect(() => asbRawBook(ndalo.replace('Language - </span> English', 'Language - </span> isiZulu'), '20299', NOW)).toThrow(/영어/)
  })
})

describe('ingestFromAfricanStorybook', () => {
  it('주입한 fetch 로 id 를 넘기고 RawBook 을 만든다', async () => {
    const seen: string[] = []
    const b = await ingestFromAfricanStorybook(' african_storybook:20299 ', {
      fetchHtml: async (id) => {
        seen.push(id)
        return ndalo
      },
      now: () => NOW,
    })
    expect(seen).toEqual(['20299'])
    expect(b.illustrations).toHaveLength(12)
  })

  it('숫자가 아닌 id 는 받기 전에 멈춘다', async () => {
    await expect(ingestFromAfricanStorybook('abc', { fetchHtml: async () => ndalo })).rejects.toThrow(/숫자 id/)
  })

  it('글 없는 그림책(stage 0) — 글 쪽이 하나도 없고 그림 쪽이 2쪽 이상이면 그림 쪽만으로 적재한다', () => {
    const blank = ndalo.replace(/(<div[^>]*class="[^"]*\bpage-text-story\b[^"]*"[^>]*>)[\s\S]*?(<\/div>)/gi, '$1$2')
    const b = asbRawBook(blank, '20299', NOW)
    expect(b.wordless).toBe(true)
    expect(b.license).toBe('CC BY 4.0')
    const paras = b.raw_content.split('\n\n')
    expect(paras.every((p) => p === ' ')).toBe(true)
    expect(b.illustrations!.length).toBeGreaterThanOrEqual(2)
    expect(b.illustrations!.map((i) => i.idx)).toEqual(paras.map((_, i) => i))
    expect(b.illustrations!.every((i) => i.alt === undefined)).toBe(true)
    // 글 있는 책은 wordless 표시가 없다
    expect(asbRawBook(ndalo, '20299', NOW).wordless).toBeUndefined()
  })
})
