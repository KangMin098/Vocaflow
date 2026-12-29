// packages/library-pipeline/src/ingest/lets-read.test.ts
// Let's Read ingester — 녹화한 실제 /v5/book/preview 응답(__fixtures__/lets-read-books.json, 2026-12-13)으로
// 쪽·삽화 정합, 라이선스 거부, 표기, 표지를 본다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bookUrl, ingestFromLetsRead, letsReadLicense, letsReadRawBook, type LetsReadDetail } from './lets-read'

const NOW = new Date('2026-12-13T00:00:00Z')
const fix = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'lets-read-books.json'), 'utf8')) as {
  books: Record<string, LetsReadDetail>
}
const book = (id: string): LetsReadDetail => structuredClone(fix.books[id]!)
const MY_FISH = '90b97600-dbac-447c-8f9e-9110e11e60a8' // Pratham Books 원작 · CC BY 4.0 · 11쪽
const BEAUTIFUL_DAY = '4f793981-7e0b-467c-aad3-860e4d1a116b' // Book Dash · 글 없는 그림 쪽 · back.jpg
const BROTHERS = '0670ebad-be5d-48ec-bb7e-ce786ed7629d' // Let's Read 원작 · 뒷표지 Questions
const KABUGWASON = '5fb223fa-799b-4f2c-8f63-22bc597ec41c' // CC BY-NC 4.0

function assertAligned(raw: ReturnType<typeof letsReadRawBook>) {
  const paras = raw.raw_content.split('\n\n')
  for (const ill of raw.illustrations ?? []) {
    expect(ill.idx).toBeGreaterThanOrEqual(0)
    expect(ill.idx).toBeLessThan(paras.length)
    if (ill.alt) expect(paras[ill.idx]).toBe(ill.alt)
    else expect(paras[ill.idx]).toBe(' ')
  }
  return paras
}

describe("Let's Read", () => {
  it('글 없는 그림책(stage 0) — 본문 글이 없고 그림 쪽이 2쪽 이상이면 그림 쪽만으로 적재한다', () => {
    const b = book(MY_FISH)
    for (const p of b.pages!) p.extractedLongContentValue = ''
    const raw = letsReadRawBook(b, NOW)
    expect(raw.wordless).toBe(true)
    const paras = assertAligned(raw)
    expect(paras.every((p) => p === ' ')).toBe(true)
    expect(raw.illustrations).toHaveLength(paras.length)
    expect(paras.length).toBeGreaterThanOrEqual(2)
    expect(letsReadRawBook(book(MY_FISH), NOW).wordless).toBeUndefined()
  })

  it('글도 없고 그림 쪽도 2쪽 미만이면 계속 「본문 쪽 없음」으로 멈춘다', () => {
    const b = book(MY_FISH)
    b.pages = b.pages!.slice(0, 1).map((p) => ({ ...p, extractedLongContentValue: '' }))
    expect(() => letsReadRawBook(b, NOW)).toThrow(/본문 쪽 없음/)
    const noImg = book(MY_FISH)
    for (const p of noImg.pages!) { p.extractedLongContentValue = ''; p.imageUrl = null }
    expect(() => letsReadRawBook(noImg, NOW)).toThrow(/본문 쪽 없음/)
  })

  it('글 없는 그림책도 NC 라이선스는 거부한다', () => {
    const b = book(KABUGWASON)
    for (const p of b.pages!) p.extractedLongContentValue = ''
    expect(() => letsReadRawBook(b, NOW)).toThrow(/CC BY·CC0 만/)
  })

  it('쪽마다 한 문단 + 삽화 하나 — idx 가 문단 순서와 맞는다', () => {
    const raw = letsReadRawBook(book(MY_FISH), NOW)
    expect(raw.source).toBe('lets_read')
    expect(raw.source_id).toBe(MY_FISH)
    expect(raw.license).toBe('CC BY 4.0')
    expect(raw.fetched_at).toEqual(NOW)
    const paras = assertAligned(raw)
    expect(paras).toHaveLength(11)
    expect(raw.illustrations).toHaveLength(11)
    expect(paras[0]).toBe('Kicchu woke up early one morning."It is time to catch some fish," he said yawning.')
    expect(paras[10]).toMatch(/^What had happened\?/)
    expect(raw.raw_content).not.toMatch(/<|&nbsp;|&amp;/)
    expect(raw.illustrations![0]).toEqual({
      idx: 0,
      url: 'https://storage.googleapis.com/lets-read-asia/90b97600-dbac-447c-8f9e-9110e11e60a8/image_2.jpg',
      alt: paras[0],
    })
  })

  it('글 없는 그림 쪽은 자리표시로 idx 를 지키고, 앞 표제 쪽·끝 빈 쪽·back.jpg 는 뺀다', () => {
    const raw = letsReadRawBook(book(BEAUTIFUL_DAY), NOW)
    const paras = assertAligned(raw)
    // p-3(글·설명 없는 표제 그림) 제외, p-5…p-16 본문(p-8·p-16 은 그림만), p-17(설명 없음)·p-18 은 끝 정리 규칙대로, back.jpg 제외
    expect(paras[0]).toMatch(/^"What a beautiful day," says Mom\./)
    expect(paras[3]).toBe(' ')
    expect(raw.illustrations!.find((i) => i.idx === 3)).toMatchObject({ url: expect.stringMatching(/\/p-8\.jpg$/) })
    expect(raw.illustrations!.find((i) => i.idx === 3)!.alt).toBeUndefined()
    expect(raw.illustrations!.some((i) => /back\.jpg$/.test(i.url))).toBe(false)
    expect(raw.illustrations!.some((i) => /\/p-3\.jpg$/.test(i.url))).toBe(false)
    expect(raw.illustrations!.some((i) => /\/p-16\.jpg$/.test(i.url))).toBe(true)
    expect(paras.length).toBe(raw.illustrations!.length)
    expect(paras.length).toBe(14) // p-5 … p-18
  })

  it('뒷표지 질문 쪽은 본문이 아니다', () => {
    const raw = letsReadRawBook(book(BROTHERS), NOW)
    const paras = assertAligned(raw)
    expect(paras).toHaveLength(12)
    expect(paras[11]).toBe('We go meet Dany, Sokha, and their older and younger brothers.')
    expect(raw.raw_content).not.toMatch(/Questions|How many brothers/)
    expect(raw.illustrations!.every((i) => /\/Images\/p-\d+\.png$/.test(i.url))).toBe(true)
  })

  it('표기 — 제목·글·그림·출판사·출처 주소·라이선스, 원작 주소가 다른 곳이면 함께', () => {
    const raw = letsReadRawBook(book(MY_FISH), NOW)
    const pa = raw.publication_attribution!
    expect(pa.schema).toBe('vocaflow/book-attribution@1')
    expect(pa.authors).toEqual(['Suraj J Menon'])
    expect(pa.illustrators).toEqual(['Soumya Menon'])
    expect(pa.publisher).toBe('Pratham Books')
    expect(pa.license).toBe('CC BY 4.0')
    expect(raw.attribution).toBe(pa.credit)
    expect(pa.credit).toBe(
      '"My fish!" "No, my fish!" (English), written by Suraj J Menon, illustrated by Soumya Menon, published by Pratham Books, ' +
        "under a CC BY 4.0 license, via Let's Read (The Asia Foundation), " +
        'https://www.letsreadasia.org/book/90b97600-dbac-447c-8f9e-9110e11e60a8?bookLang=4846240843956224, ' +
        'originally published at https://storyweaver.org.in/stories/49-my-fish-no-my-fish.',
    )
    expect(pa.sources.map((s) => s.url)).toEqual([
      'https://www.letsreadasia.org/book/90b97600-dbac-447c-8f9e-9110e11e60a8?bookLang=4846240843956224',
      'https://storyweaver.org.in/stories/49-my-fish-no-my-fish',
    ])
    expect(raw.author).toBe('Suraj J Menon')
    // Let's Read 원작은 원작 주소를 따로 남기지 않는다
    const own = letsReadRawBook(book(BROTHERS), NOW).publication_attribution!
    expect(own.sources).toHaveLength(1)
    expect(own.illustrators).toEqual(['Sorn Srey Nuch', 'May Sak'])
    expect(own.publisher).toBe("The Asia Foundation - Let's Read")
  })

  it('표지 = coverImageUrl, 설명 = description', () => {
    const raw = letsReadRawBook(book(MY_FISH), NOW)
    expect(raw.cover_image_url).toBe(
      'http://storage.googleapis.com/lets-read-asia/assets/images/f5688df2-af13-4ca2-83ea-b2d0a16dfaa3.jpg',
    )
    expect(raw.description).toBe('A funny little story about three friends and three clever fish!')
  })

  it('NC 책은 거부한다(실제 응답)', () => {
    expect(() => letsReadRawBook(book(KABUGWASON), NOW)).toThrow(/CC BY·CC0 만/)
  })

  it('라이선스 없음·Copyright·ND·SA·두 표기 불일치·뒷부분 NC 문구는 거부한다', () => {
    const none = book(MY_FISH)
    none.license = null
    none.masterBookMetaData = { license: null }
    expect(() => letsReadRawBook(none, NOW)).toThrow(/라이선스 표기 없음/)
    for (const term of ['Copyright', 'All rights reserved', 'CC-BY-ND-4.0', 'CC-BY-SA-4.0', 'CC-BY-NC-ND-4.0']) {
      const b = book(MY_FISH)
      b.license = term
      b.masterBookMetaData = { license: term }
      expect(() => letsReadRawBook(b, NOW), term).toThrow(/lets_read/)
    }
    const mismatch = book(MY_FISH)
    mismatch.masterBookMetaData = { license: 'CC-BY-NC-4.0' }
    expect(() => letsReadRawBook(mismatch, NOW)).toThrow(/서로 다르다/)
    const backNc = book(BROTHERS)
    backNc.pages![backNc.pages!.length - 1]!.extractedLongContentValue = 'Illustrations licensed under CC BY-NC 4.0. NonCommercial use only.'
    expect(() => letsReadRawBook(backNc, NOW)).toThrow(/NC·ND/)
  })

  it('license 용어 해석', () => {
    expect(letsReadLicense('CC-BY-4.0')).toBe('CC BY 4.0')
    expect(letsReadLicense('CC-BY-3.0')).toBe('CC BY 3.0')
    expect(letsReadLicense('CC-BY-NC-SA-4.0')).toBe('CC BY-NC-SA 4.0')
    expect(letsReadLicense('CC0')).toBe('CC0 1.0')
    expect(letsReadLicense('Copyright')).toBeNull()
    expect(letsReadLicense('')).toBeNull()
  })

  it('원 출판 주소가 사이트 첫 화면 자리표시(「https://africanstorybook.org/#」)면 그 구절과 (original) 출처를 뺀다(I Like 실측)', () => {
    const base = letsReadRawBook(book(MY_FISH), NOW).publication_attribution!
    const withoutOriginal = base.credit.replace(', originally published at https://storyweaver.org.in/stories/49-my-fish-no-my-fish.', '')
    for (const placeholder of ['https://africanstorybook.org/#', 'https://africanstorybook.org/', 'https://africanstorybook.org', 'https://africanstorybook.org/#/']) {
      const b = book(MY_FISH)
      b.originalUrl = placeholder
      if (b.masterBookMetaData) b.masterBookMetaData.originalUrl = placeholder
      const pa = letsReadRawBook(b, NOW).publication_attribution!
      expect(pa.credit).toBe(withoutOriginal)
      expect(pa.credit).not.toMatch(/originally published|africanstorybook/)
      expect(pa.sources).toHaveLength(1)
      expect(pa.sources.some((s) => /\(original\)/.test(s.title))).toBe(false)
    }
    expect(bookUrl('https://africanstorybook.org/#')).toBeNull()
    expect(bookUrl('https://africanstorybook.org/?id=12')).toBe('https://africanstorybook.org/?id=12')
    expect(bookUrl('https://africanstorybook.org/#/reader/12')).toBe('https://africanstorybook.org/#/reader/12')
    expect(bookUrl('https://storyweaver.org.in/stories/49-my-fish-no-my-fish')).toBe('https://storyweaver.org.in/stories/49-my-fish-no-my-fish')
    expect(bookUrl('ftp://x.org/a')).toBeNull()
  })

  it('작가·출판사가 없으면 표기를 만들 수 없어 멈춘다 · 영어판이 아니면 멈춘다', () => {
    const noPub = book(MY_FISH)
    noPub.collaboratorsByRole = { ...noPub.collaboratorsByRole, PUBLISHER: [] }
    expect(() => letsReadRawBook(noPub, NOW)).toThrow(/출처를 만들 수 없다/)
    const other = book(MY_FISH)
    other.languageId = '5018465005993984'
    expect(() => letsReadRawBook(other, NOW)).toThrow(/영어 판본이 아니다/)
  })

  it('ingestFromLetsRead — 주입 fetch, 접두사 허용, 다른 책 응답은 거부', async () => {
    const seen: string[] = []
    const raw = await ingestFromLetsRead(`lets_read:${MY_FISH}`, {
      fetchPreview: async (id) => {
        seen.push(id)
        return book(MY_FISH)
      },
      now: () => NOW,
    })
    expect(seen).toEqual([MY_FISH])
    expect(raw.fetched_at).toEqual(NOW)
    expect(raw.illustrations).toHaveLength(11)
    await expect(ingestFromLetsRead(MY_FISH, { fetchPreview: async () => book(BROTHERS) })).rejects.toThrow(/요청과 다르다/)
    await expect(ingestFromLetsRead('  ')).rejects.toThrow(/empty source_id/)
    await expect(ingestFromLetsRead(KABUGWASON, { fetchPreview: async () => book(KABUGWASON) })).rejects.toThrow(/CC BY·CC0 만/)
  })
})

describe("Let's Read — 2026-12-13 QA 결함(녹화한 실제 응답)", () => {
  const BLAST_OFF = '52077cd2-7fe5-4f1d-8bf8-eff3867a449c' // API 글 자체에 「20 17」 「10 4s atellites」
  const COUNT_LEGS = '10937fd4-86dc-4672-9033-2e8089f4cfe8' // 끝쪽이 그림만(alttext 있음)
  const ANN = '5b07b88f-5740-444e-a801-675ac70523a7' // 연표·「Wonderful Weather Words」·「A Note on the Book」 뒷장

  it('쪼개진 숫자를 잇는다 — 2017 · 104 satellites · 2006', () => {
    const raw = letsReadRawBook(book(BLAST_OFF), NOW)
    expect(raw.raw_content).toContain('in 2017 when it launched 104 satellites from a single rocket')
    expect(raw.raw_content).toContain('in 2006')
    expect(raw.raw_content).not.toMatch(/\b20 17\b|10 4s|atellites\b(?<!satellites)/)
    // 수 세기 그림책의 머리 숫자는 그대로
    expect(raw.raw_content).toContain('12 dreamy constellations')
    assertAligned(raw)
  })

  it('그림만 있는 끝쪽은 \' \' 문단으로 남고 그림 idx 가 문단 수보다 작다', () => {
    const raw = letsReadRawBook(book(COUNT_LEGS), NOW)
    const paras = assertAligned(raw)
    expect(paras.at(-1)).toBe(' ')
    expect(raw.illustrations!.at(-1)!.idx).toBe(paras.length - 1)
  })

  it('끝쪽 뒷장(연표·낱말 풀이·책 소개 글)을 본문에서 뺀다', () => {
    const raw = letsReadRawBook(book(ANN), NOW)
    const paras = assertAligned(raw)
    expect(raw.raw_content).not.toMatch(/A Timeline|Wonderful Weather Words|A Note on the Book|19 18|1918 - Anna/)
    expect(paras.at(-1)).toMatch(/^Anna Mani became one of the wisest weather scientists/)
  })
})

describe("Let's Read — 2026-12-19 뒷장 누수(선정표 낭독 글 검사)", () => {
  const withTail = (texts: string[]): LetsReadDetail => {
    const d = book(MY_FISH)
    const last = Math.max(...d.pages!.map((p) => p.pageNum))
    texts.forEach((t, k) => d.pages!.push({ pageNum: last + 1 + k, extractedLongContentValue: t, imageUrl: `https://storage.googleapis.com/lets-read-asia/x/tail_${k}.jpg`, imageName: `tail-${k}.jpg`, deleted: false }))
    return d
  }
  const base = () => letsReadRawBook(book(MY_FISH), NOW).raw_content.split('\n\n').length

  it('Comprehension Questions · 출판사 소개 · ACR GCD 후원 안내 쪽은 본문이 아니다(Transport·Trees·About Birds 실측 글)', () => {
    const raw = letsReadRawBook(withTail([
      'Comprehension Questions 1. What different types of transport can you see? 2. What transport do you use?',
      'Bilum Books publishes quality educational resources for schools in Papua New Guinea.',
      'This product is made possible through the support of the All Children Reading: A Grand Challenge for Development (ACR GCD) Founding Partners (the United States Agency for International Development [USAID], World Vision, and the Australian Government) in collaboration with the Global Book Alliance.',
    ]), NOW)
    const paras = assertAligned(raw)
    expect(paras).toHaveLength(base())
    expect(raw.raw_content).not.toMatch(/Comprehension|Bilum Books|All Children Reading|\[USAID\]/)
  })

  it('후원 안내가 홀로 끝에 붙어도(「This work was created with the support …」) · 비영리 출판사 소개도 뺀다', () => {
    const one = letsReadRawBook(withTail(['This work was created with the support of the All Children Reading: A Grand Challenge for Development (ACR GCD) Founding Partners.']), NOW)
    expect(assertAligned(one)).toHaveLength(base())
    const two = letsReadRawBook(withTail(['Pum Anh Lao is a nonprofit, social enterprise that publishes children’s books and promotes reading.']), NOW)
    expect(assertAligned(two)).toHaveLength(base())
  })

  it('끝쪽 요리법 부록과 헌사는 뺀다(Dum Dum-a-Dum Biryani! · City of Stories 실측 글)', () => {
    const recipe = letsReadRawBook(withTail([
      "Cook with Basha and Sainabi! Guess what! Ammi agreed to share her recipe with us! Ingredients (for a biryani that serves 4) : - Basmati rice - 1 1/ 2 cups - Ghee - 4 tbsp",
      'Answers: 1. 6 onions 2. 9 florets',
    ]), NOW)
    expect(assertAligned(recipe)).toHaveLength(base())
    expect(recipe.raw_content).not.toMatch(/Ingredients|tbsp|Answers/)
    const dedication = letsReadRawBook(withTail(['Dedication by Rukmini Banerji For all the young people of Pratham who work with children.']), NOW)
    expect(assertAligned(dedication)).toHaveLength(base())
    const quiz = letsReadRawBook(withTail(['Think About It! 1. How many water bottles weigh as much as you?', 'Answers: 2. 10 kgs 3. They are both EQUALLY heavy.']), NOW)
    expect(assertAligned(quiz)).toHaveLength(base())
  })

  it('본문 앞쪽의 같은 낱말(questions · ingredients)은 뒷장으로 보지 않는다', () => {
    const d = book(MY_FISH)
    d.pages![2]!.extractedLongContentValue = 'She asked many questions. Grandma wrote the ingredients on a card.'
    const raw = letsReadRawBook(d, NOW)
    expect(raw.raw_content).toContain('She asked many questions.')
    expect(assertAligned(raw)).toHaveLength(base())
  })
})

describe('repairSplitNumbers', () => {
  it('연도·경계 밀림만 잇고 수 세기·서수·시각은 두다', async () => {
    const { repairSplitNumbers } = await import('./_picture-book')
    expect(repairSplitNumbers('23 August, 19 18 - born')).toBe('23 August, 1918 - born')
    expect(repairSplitNumbers('after 35 0y ears')).toBe('after 350 years')
    expect(repairSplitNumbers('17 18 19 20')).toBe('17 18 19 20')
    expect(repairSplitNumbers('the 10 4th time')).toBe('the 10 4th time')
    expect(repairSplitNumbers('at 10:15 20 cats')).toBe('at 10:15 20 cats')
  })
})
