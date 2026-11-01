// apps/web/src/lib/learner/__tests__/reviewed-article-evidence.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { reviewedArticleEvidence, uniqueReviewedQuotes } from '../reviewed-article-evidence'

const ARTICLE = '9c168596-028f-4517-a2f1-e97c942590a9'
const ITEMS = ['ee5a3e66-ee79-489f-b639-5a74c9b97a71', '417b9e52-a732-40ab-ab07-973c14455533']
const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261028115511_grass_r0_apply_v3.sql'), 'utf8')
const match = sql.match(/'ee5a3e66-ee79-489f-b639-5a74c9b97a71'::uuid, 'title', '((?:[^']|'')*)'::jsonb/)!
const passage: string = JSON.parse(match[1].replaceAll("''", "'")).passage

describe('reviewed Grass evidence is exact revision-bound post-grade annotation data', () => {
  it('uses the approved migration passage bytes, not draft quotes or copied answer keys', () => {
    expect(passage.length).toBe(1527)
    expect(Buffer.byteLength(passage, 'utf8')).toBe(1549)
    expect(createHash('sha256').update(passage, 'utf8').digest('hex')).toBe('91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1')
  })
  it.each(ITEMS)('annotates only the reviewed item %s with both distinct supporting slices', item => {
    const result = reviewedArticleEvidence(ARTICLE, item, passage)!
    expect(result).toEqual({ itemId: item, passageSha256: '91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1', passage, quotes: [passage.slice(474, 615), passage.slice(1127, 1248)] })
    for (const quote of result.quotes) expect(passage.indexOf(quote)).toBe(passage.lastIndexOf(quote))
  })
  it.each([passage + ' ', 'X' + passage.slice(1), passage.replace('Springtime is', 'Springtime  is'), passage.slice(1), '', null])('drift or absent passage never receives optional data', text => {
    expect(reviewedArticleEvidence(ARTICLE, ITEMS[0], text)).toBeUndefined()
  })
  it.each([
    ['267ef969-2a3a-4dc9-b6b7-a85246df543f', ITEMS[0]],
    [ARTICLE, '00000000-0000-4000-8000-000000000099'],
    [null, ITEMS[0]], [ARTICLE, null],
  ])('wrong or absent identities %j/%j are unaffected', (article, item) => {
    expect(reviewedArticleEvidence(article, item, passage)).toBeUndefined()
  })
  it('returns fresh optional data and does not change the passage or registry after caller mutation', () => {
    const first = reviewedArticleEvidence(ARTICLE, ITEMS[0], passage)!
    first.quotes[0] = 'changed by caller'
    expect(reviewedArticleEvidence(ARTICLE, ITEMS[0], passage)?.quotes[0]).toBe(passage.slice(474, 615))
  })
})

describe('UTF16 supporting span safety', () => {
  it('accepts exact nonempty unique slices', () => {
    expect(uniqueReviewedQuotes('alpha beta gamma', [[0, 5], [6, 10]])).toEqual(['alpha', 'beta'])
  })
  it.each([
    [[-1, 5], [6, 10]], [[0, 99], [6, 10]], [[2, 2], [6, 10]], [[4, 3], [6, 10]],
    [[0.5, 5], [6, 10]], [[0, Number.NaN], [6, 10]], [[0, Number.MAX_SAFE_INTEGER + 1], [6, 10]],
    [[0, 5], [0, 5]], [[5, 6], [6, 10]],
  ])('rejects invalid, repeated or blank source spans: %j', (first, second) => {
    expect(uniqueReviewedQuotes('alpha beta gamma', [first as [number, number], second as [number, number]])).toBeUndefined()
  })
  it('rejects repeated source quotes, including overlapping occurrences', () => {
    expect(uniqueReviewedQuotes('alpha beta alpha', [[0, 5], [6, 10]])).toBeUndefined()
    expect(uniqueReviewedQuotes('aaaa beta', [[0, 2], [5, 9]])).toBeUndefined()
  })
  it('does not turn malformed or incomplete span metadata into a partial reference set', () => {
    for (const spans of [null, [], [[0, 5]], [[0, 5], null], [[0, 5, 6], [6, 10]]]) {
      expect(uniqueReviewedQuotes('alpha beta gamma', spans as never)).toBeUndefined()
    }
  })
})

const REMAINING_REVIEWED_ITEMS = [
  {
    "articleId": "267ef969-2a3a-4dc9-b6b7-a85246df543f",
    "itemId": "b69f287f-7d20-4770-8b88-8dfe0050ad0f",
    "type": "title",
    "payload": {
      "choices": [
        "The House Where Lincoln Went to Think",
        "Five Kilometers by Horse Each Morning",
        "How Washington Escaped the Summer Heat",
        "The Soldiers' Home and Its Wide Grounds",
        "Guarding a President During a Long War"
      ],
      "passage": "About five kilometers from the White House in Washington, D.C., stands an historic building closely linked to one of America’s most famous presidents: Abraham Lincoln. The building, known as President Lincoln's Cottage, is where Lincoln spent about one-fourth of his time while in office. And he made some very important decisions while there. Summertime can get very hot in Washington, D.C. So, President Lincoln used a country house to escape the worst of the heat. Each morning and evening, Lincoln rode between the two houses on horseback, unguarded. The trip took about thirty minutes. The large house he rode to was on the grounds of the Soldiers’ Home. The house stood on much higher ground than the White House, so the wind kept it cooler. It was also quiet -- a place to think. Lincoln spent much of his time there writing.",
      "stem_ko": "다음 글의 제목으로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a",
    "spans": [
      [
        289,
        343
      ],
      [
        748,
        832
      ]
    ]
  },
  {
    "articleId": "267ef969-2a3a-4dc9-b6b7-a85246df543f",
    "itemId": "b72011b0-91e1-46bc-bf35-d2ef20f1aaea",
    "type": "topic",
    "payload": {
      "choices": [
        "the design of American presidential homes",
        "a quiet house where Lincoln did his thinking",
        "how horses were used in the 1860s",
        "the history of the Soldiers' Home grounds",
        "why summers in Washington are so very hot"
      ],
      "passage": "About five kilometers from the White House in Washington, D.C., stands an historic building closely linked to one of America’s most famous presidents: Abraham Lincoln. The building, known as President Lincoln's Cottage, is where Lincoln spent about one-fourth of his time while in office. And he made some very important decisions while there. Summertime can get very hot in Washington, D.C. So, President Lincoln used a country house to escape the worst of the heat. Each morning and evening, Lincoln rode between the two houses on horseback, unguarded. The trip took about thirty minutes. The large house he rode to was on the grounds of the Soldiers’ Home. The house stood on much higher ground than the White House, so the wind kept it cooler. It was also quiet -- a place to think. Lincoln spent much of his time there writing.",
      "stem_ko": "다음 글의 주제로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a",
    "spans": [
      [
        289,
        343
      ],
      [
        748,
        832
      ]
    ]
  },
  {
    "articleId": "9eb7e569-b9de-40ab-b45d-5e4eb1a77626",
    "itemId": "f236272e-e139-4a08-af64-dad4e59b76f5",
    "type": "title",
    "payload": {
      "choices": [
        "How to Finish Every Project on Time",
        "Taking On More Than We Can Handle",
        "Why Busy People Are the Happiest",
        "The Joy of Many Hobbies at Once",
        "A Word From VOA Learning English"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Today we talk about our busy lives. Many people have family and work responsibilities. We might have religious or community activities. Taking care of our health is also important. And let’s not forget about our personal projects, our interests, and our friendships. With everything on our plate, it is easy to feel overwhelmed, overextended, and overcommitted. However, if we try to do too much, we may spread ourselves too thin. This expression means we have taken on too much. We are pushed to the limit. People who are spread too thin, take on too many jobs, projects, or goals. The heavy load requires more energy or attention than they possess. If we work on many projects simultaneously, or at the same time, it is possible that none will get done well, if they get done at all.",
      "stem_ko": "다음 글의 제목으로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "e24ba5a765e25ff6b8ce8dfa727de80be185b22a10364511080c526fe975a2a7",
    "spans": [
      [
        423,
        568
      ],
      [
        712,
        846
      ]
    ]
  }
] as const

describe('remaining reviewed material descriptors', () => {
  it.each(REMAINING_REVIEWED_ITEMS)('remaining reviewed item $itemId has both exact references', item => {
    expect(createHash('sha256').update(item.payload.passage, 'utf8').digest('hex')).toBe(item.passageSha256)
    expect(reviewedArticleEvidence(item.articleId, item.itemId, item.payload.passage)).toEqual({ itemId: item.itemId, passageSha256: item.passageSha256, passage: item.payload.passage, quotes: item.spans.map(([s, e]) => item.payload.passage.slice(s, e)) })
  })
  it.each(REMAINING_REVIEWED_ITEMS)('remaining reviewed item $itemId rejects wrong identities and revision drift', item => {
    expect(reviewedArticleEvidence('00000000-0000-4000-8000-000000000099', item.itemId, item.payload.passage)).toBeUndefined()
    expect(reviewedArticleEvidence(item.articleId, '00000000-0000-4000-8000-000000000099', item.payload.passage)).toBeUndefined()
    expect(reviewedArticleEvidence(item.articleId, item.itemId, 'X' + item.payload.passage.slice(1))).toBeUndefined()
    expect(reviewedArticleEvidence(item.articleId, item.itemId, item.payload.passage + ' ')).toBeUndefined()
  })
})

// DishUp public-input.exact.json SHA 05541f45…cc15da: one article, two distinct item passages.
const DISHUP_REVIEWED_ITEMS = [
  {
    "articleId": "62fd54db-ce5d-479a-b897-f0732c0da664",
    "itemId": "6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7",
    "type": "blank",
    "payload": {
      "choices": [
        "we serve on a very special plate",
        "we eat only on holidays",
        "we are known for making well",
        "we learned from our parents",
        "we cook for the first time"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Food is a popular subject with many people around the world. It is fun to talk about our favorite dishes. It is even more fun to share a favorite dish with others. Today we talk about the word “dish.” A dish can be the object on which you serve food. But, a dish can also mean a specially prepared food. Do you have a signature dish? Our signature is how we sign our names. So, a signature dish is a dish ____. In a way, it identifies us. My signature dish is sweet potato rosemary dinner rolls. I am often asked to make them, especially for holiday parties.",
      "stem_ko": "다음 빈칸에 들어갈 말로 가장 알맞은 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "99e4ccc6a796aff23b3f43612ff23e8874fa3a695d2b2df2ee5f1bdea1ace03a",
    "spans": [
      [
        395,
        434
      ],
      [
        557,
        619
      ]
    ]
  },
  {
    "articleId": "62fd54db-ce5d-479a-b897-f0732c0da664",
    "itemId": "f48c06f0-fa00-4a1c-bd95-256836c0f2d7",
    "type": "content_match",
    "payload": {
      "choices": [
        "dish 는 음식을 담아 내는 그릇을 가리킬 수 있다",
        "dish 는 조리된 음식도 뜻한다",
        "signature 는 본래 이름을 쓰는 방식을 가리킨다",
        "대표 요리는 어떤 면에서 그 사람을 드러낸다",
        "글쓴이의 대표 요리는 고구마 로즈메리 수프다"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Food is a popular subject with many people around the world. It is fun to talk about our favorite dishes. It is even more fun to share a favorite dish with others. Today we talk about the word “dish.” A dish can be the object on which you serve food. But, a dish can also mean a specially prepared food. Do you have a signature dish? Our signature is how we sign our names. So, a signature dish is a dish we are known for making well. In a way, it identifies us. My signature dish is sweet potato rosemary dinner rolls.",
      "stem_ko": "글의 내용과 일치하지 않는 것은?",
      "underline": null,
      "choice_language": "ko",
      "summary_sentence": null
    },
    "passageSha256": "559abaea8877e4358ef8d461caadf809d60b472c52ad3e2c08c80c3e3a8388eb",
    "spans": [
      [
        435,
        495
      ],
      [
        524,
        580
      ]
    ]
  }
] as const

describe('DishUp reviewed descriptors are bound per item passage', () => {
  const [blank, contentMatch] = DISHUP_REVIEWED_ITEMS
  it('uses two distinct exact passages for the same article', () => {
    expect(blank.articleId).toBe(contentMatch.articleId)
    expect(blank.payload.passage).not.toBe(contentMatch.payload.passage)
    for (const item of DISHUP_REVIEWED_ITEMS) expect(createHash('sha256').update(item.payload.passage, 'utf8').digest('hex')).toBe(item.passageSha256)
  })
  it('returns the frozen exact supporting quotes', () => {
    expect(reviewedArticleEvidence(blank.articleId, blank.itemId, blank.payload.passage)?.quotes).toEqual(['Our signature is how we sign our names.', 'I am often asked to make them, especially for holiday parties.'])
    expect(reviewedArticleEvidence(contentMatch.articleId, contentMatch.itemId, contentMatch.payload.passage)?.quotes).toEqual(['So, a signature dish is a dish we are known for making well.', 'My signature dish is sweet potato rosemary dinner rolls.'])
  })
  it.each(DISHUP_REVIEWED_ITEMS)('DishUp $itemId has both exact references', item => {
    expect(reviewedArticleEvidence(item.articleId, item.itemId, item.payload.passage)).toEqual({ itemId: item.itemId, passageSha256: item.passageSha256, passage: item.payload.passage, quotes: item.spans.map(([s, e]) => item.payload.passage.slice(s, e)) })
  })
  it('crossing the two passages yields no support', () => {
    expect(reviewedArticleEvidence(blank.articleId, blank.itemId, contentMatch.payload.passage)).toBeUndefined()
    expect(reviewedArticleEvidence(contentMatch.articleId, contentMatch.itemId, blank.payload.passage)).toBeUndefined()
  })
  it.each(DISHUP_REVIEWED_ITEMS)('DishUp $itemId rejects wrong identities, whitespace and revision drift', item => {
    const p = item.payload.passage
    expect(reviewedArticleEvidence('9c168596-028f-4517-a2f1-e97c942590a9', item.itemId, p)).toBeUndefined()
    expect(reviewedArticleEvidence(item.articleId, '00000000-0000-4000-8000-000000000099', p)).toBeUndefined()
    for (const drift of [p + ' ', ' ' + p, p.replace('signature dish', 'signature  dish'), p.replace(/\n/, '\r\n'), 'X' + p.slice(1), p.slice(0, -1)]) {
      if (drift !== p) expect(reviewedArticleEvidence(item.articleId, item.itemId, drift)).toBeUndefined()
    }
  })
  it('malformed spans over the DishUp passage give no partial set', () => {
    const p = blank.payload.passage
    expect(uniqueReviewedQuotes(p, [[395, 434]])).toBeUndefined()
    expect(uniqueReviewedQuotes(p, [[395, 434], [557, 620]])).toBeUndefined()
    expect(uniqueReviewedQuotes(p, [[395, 434], [395, 434]])).toBeUndefined()
  })
})
