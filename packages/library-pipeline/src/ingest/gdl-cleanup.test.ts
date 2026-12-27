// packages/library-pipeline/src/ingest/gdl-cleanup.test.ts
// GDL 본문 정리 — 2026-12-13 AI QA 실측 증상(붙은 낱말 · 부록/뒷장 누수 · 각주 · 「Thisbookbelongsto」)을
// 실제 EPUB(did-you-steal-my-chestnuts · the-magic-block · why-does-a-poori-puff-up · the-boink-mystery)의 쪽 글 그대로 재현한다.
import { describe, expect, it } from 'vitest'
import { gdlRawBook, repairGluedWords, type GdlListBook } from './gdl'
import type { EpubBook } from './_picture-book'

const NOW = new Date('2026-12-13T00:00:00Z')
const item: GdlListBook = {
  post_name: 'did-you-steal-my-chestnuts',
  title: 'Did You Steal My Chestnuts?',
  postLink: 'https://digitallibrary.io/book/did-you-steal-my-chestnuts',
  epubUrl: 'https://content.digitallibrary.io/x.epub',
  license: [{ name: 'CC-BY-4.0', slug: 'cc-by-4-0' }],
}
const img = (n: number) => `content/p${n}.jpg`

function book(pages: string[][]): EpubBook {
  const images = new Map(pages.map((_, i) => [img(i), new Uint8Array([0xff, 0xd8, i])]))
  return {
    title: item.title,
    description: null,
    publisher: null,
    contributors: [],
    pages,
    pageImages: pages.map((_, i) => [{ path: img(i), alt: null }]),
    images,
  }
}

const COVER = ['Did You Steal My Chestnuts?', 'Author: Trương Mỹ Dung']
const BACK = ["This book was made possible by Pratham Books' StoryWeaver platform. Content under Creative Commons licenses …"]

describe('GDL 본문 정리', () => {
  it('원천 xhtml 의 붙은 낱말을 책 안 어휘로 가른다', () => {
    const raw = gdlRawBook(
      item,
      book([
        COVER,
        ['During spring time, Squirrel found a hollow tree for the winter. But the bees were there. He was happy when you came from the tree.'],
        ['Butwhen autumn came, Squirrel discovered some of his chestnuts', 'were missing!', 'Hewas very upset.'],
        ['ThenSquirrel came across a beehive.', 'Heasked, “Didyou steal my chestnuts?”', 'Thebees said in unison.'],
        ['Yes, it sticks.Does the cat stick? The chestnuts had fallen down fromSquirrel’s home.', 'Whenwinter arrived, Squirrel asked.'],
        BACK,
      ]),
      NOW,
    )
    const paras = raw.raw_content.split('\n\n')
    expect(paras[1]).toBe('But when autumn came, Squirrel discovered some of his chestnuts were missing! He was very upset.')
    expect(paras[2]).toBe('Then Squirrel came across a beehive. He asked, “Did you steal my chestnuts?” The bees said in unison.')
    expect(paras[3]).toBe('Yes, it sticks. Does the cat stick? The chestnuts had fallen down from Squirrel’s home. When winter arrived, Squirrel asked.')
  })

  it('실제 낱말은 가르지 않는다(Whenever · Itself · 소문자로 쓰인 Heart · Thereafter)', () => {
    const vocab = new Map([['heart', 1], ['art', 2], ['ever', 3], ['after', 2], ['self', 1], ['you', 4]])
    expect(repairGluedWords('Whenever Itself Heart Thereafter Herself Theory Hello', vocab)).toBe(
      'Whenever Itself Heart Thereafter Herself Theory Hello',
    )
    expect(repairGluedWords('Didyou go? e.g. www.example.org', vocab)).toBe('Did you go? e.g. www.example.org')
  })

  it('각주 줄을 빼고 본문의 각주 표시(*)를 지운다', () => {
    const raw = gdlRawBook(
      item,
      book([COVER, ['He asked Cicada*, “Did you steal my chestnuts?”', '*Cicada : A large insect'], ['The end of the story.'], BACK]),
      NOW,
    )
    expect(raw.raw_content.split('\n\n')[0]).toBe('He asked Cicada, “Did you steal my chestnuts?”')
    expect(raw.raw_content).not.toMatch(/large insect/)
  })

  it('「이 책의 주인」 쪽은 그 쪽 그림째 빠지고 idx 가 문단과 맞는다', () => {
    const raw = gdlRawBook(item, book([COVER, ['Thisbookbelongsto'], ['Page one.'], [], ['Page three.'], BACK]), NOW)
    const paras = raw.raw_content.split('\n\n')
    expect(paras).toEqual(['Page one.', ' ', 'Page three.'])
    expect(raw.illustrations!.map((x) => x.idx)).toEqual([0, 1, 2])
    expect(raw.illustrations![0]!.url).toMatch(/p2\.jpg$/)
  })

  it('책 뒤쪽 「Comprehension Questions」 · 「Think About It!」 · 「Answers:」 쪽은 본문이 아니다(2026-12-19 Peter’s Peanuts · How Heavy is Heavy 실측)', () => {
    const story = ['Peter helped his Uncle Joe.', 'He planted the peanuts.', 'He watched the leaves grow.', 'On Saturday, Peter sold them at his mother’s stall.']
    for (const tail of [
      [['Comprehension Questions 1. How did Peter help his Uncle Joe? 2. What did Peter do?']],
      [['Comprehension Questions', '1. How did Peter help his Uncle Joe?']],
      [['Think About It! 1. How many water bottles?'], ['Answers: 2. 10 kgs 3. They are both equally heavy.']],
    ]) {
      const raw = gdlRawBook(item, book([COVER, ...story.map((s) => [s]), ...tail, BACK]), NOW)
      expect(raw.raw_content.split('\n\n')).toEqual(story)
    }
    // 이야기 속 질문 문장은 그대로
    const asked = gdlRawBook(item, book([COVER, ...story.map((s) => [s]), ['Questions filled his head all night.'], BACK]), NOW)
    expect(asked.raw_content.split('\n\n').at(-1)).toBe('Questions filled his head all night.')
  })

  it('책 뒤쪽 부록(실험 · 사실 · 「CAN YOU FIND OUT?」 · 설명 · • 목록)과 Let’s Read 크레딧은 본문이 아니다', () => {
    const story = ['Aditi and Aarav love pooris.', 'Ma fries them and they puff.', 'Pa made dough.', 'Why are some pooris not puffed?']
    const poori = gdlRawBook(
      item,
      book([
        COVER,
        ...story.map((s) => [s]),
        ['Experiment to get gluten from wheat flour', 'Make dough using wheat flour and water.'],
        ['Pour water on the dough in the bowl.'],
        [],
        ['Poori facts from history', 'Wild wheat originated about 11,000 years ago.'],
        ['CAN YOU FIND OUT?', 'Can pooris be made from rice flour?'],
        BACK,
      ]),
      NOW,
    )
    expect(poori.raw_content.split('\n\n')).toEqual(story)
    expect(poori.illustrations!.map((x) => x.idx)).toEqual([0, 1, 2, 3])

    const magnet = gdlRawBook(
      item,
      book([
        ['The Magic Block'],
        ...story.map((s) => [s]),
        ['The Secret of the Magic Block The magic block in the story is called a bar magnet.'],
        ['Which of these do you think will stick to a magnet?'],
        ["Brought to you by", "Let's Read is an initiative of The Asia Foundation. letsreadasia.org"],
      ]),
      NOW,
    )
    expect(magnet.raw_content.split('\n\n')).toEqual(story)

    const boink = gdlRawBook(
      item,
      book([COVER, ...story.map((s) => [s]), ['Yontrik says...', '• Spit or saliva is a useful liquid.'], ['• Throwing plastic covers clogs drains.'], BACK]),
      NOW,
    )
    expect(boink.raw_content.split('\n\n')).toEqual(story)
  })

  it('크레디트가 표지 뒤 쪽에 있으면 앞 4쪽에서 찾고 그 쪽은 본문에서 뺀다 · 빈 Story Attribution 은 표기에 안 들어간다(dogs-day 실측)', () => {
    const dog: GdlListBook = { ...item, title: "Dog's Day", postLink: 'https://content.digitallibrary.io/en/book/dogs-day/' }
    const pages = [
      ['Pratham Books'],
      ['Level 1'],
      ["Dog's Day Author: Sunando C Illustrator: Sunando C"],
      ['Dog wakes up.'],
      ['Dog runs.'],
      ['Story Attribution: Other Credits: Images Attributions:'],
      ['This book is CC-BY-4.0 licensed'],
    ]
    const raw = gdlRawBook(dog, { ...book(pages), title: "Dog's Day", publisher: 'Pratham Books' }, NOW)
    expect(raw.attribution).toBe(
      "“Dog's Day”. Author: Sunando C · Illustrator: Sunando C. Publisher: Pratham Books. " +
        'Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0',
    )
    expect(raw.attribution).not.toMatch(/Other Credits/)
    expect(raw.author).toBe('Sunando C')
    expect(raw.publication_attribution!.illustrators).toEqual(['Sunando C'])
    expect(raw.raw_content).not.toMatch(/Author:/)
    expect(raw.raw_content.split('\n\n')).toContain('Dog wakes up.')
  })

  it('채워진 Story Attribution 은 그대로 잡는다 · 표지 크레디트는 예전처럼 0쪽에서', () => {
    const raw = gdlRawBook(
      item,
      book([COVER, ['Squirrel ran.'], ['Story Attribution: This story: Chestnuts is written by Trương Mỹ Dung. Other Credits: none']]),
      NOW,
    )
    expect(raw.attribution).toContain('Author: Trương Mỹ Dung')
    expect(raw.attribution).toContain('This story: Chestnuts is written by Trương Mỹ Dung.')
    expect(raw.attribution).not.toMatch(/Other Credits/)
    expect(raw.raw_content).toBe('Squirrel ran.')
  })

  it('앞쪽 절반의 「Did you know」 같은 이야기 쪽은 자르지 않는다', () => {
    const raw = gdlRawBook(item, book([COVER, ['Did you know my cat?'], ['Yes.'], ['No.'], ['Maybe.'], BACK]), NOW)
    expect(raw.raw_content.split('\n\n')).toHaveLength(4)
  })
})
