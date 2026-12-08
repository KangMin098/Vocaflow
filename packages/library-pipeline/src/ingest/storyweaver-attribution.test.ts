// packages/library-pipeline/src/ingest/storyweaver-attribution.test.ts
// StoryWeaver 책 — 뒷장에서 구조화 출처를 만들고, Readalong 낭독(CC BY-NC-ND)은 수집하지 않는다(2026-12-08 설계 §5).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ingestFromStoryWeaver, storyweaverAttribution } from './storyweaver'
import { mergeAttributionMetadata } from './_picture-book'

const back = (t: string) => ({ pageType: 'BackCoverPage', html: `<div><p>${t}</p></div>` })
const STORY =
  'Story Attribution: This story: Tell Me, What is a Drone? is written by Shabnam Minwalla . © Pratham Books , 2019. Some rights reserved. Released under CC BY 4.0 license.'
const ILLU =
  'Illustration Attribution: Cover page: A drone, by Ruchi Bakshi Sharma © Pratham Books, 2019. Some rights reserved. Released under CC BY 4.0 license. Page 2: A girl looking up, by Ruchi Bakshi Sharma © Pratham Books, 2019. Some rights reserved. Released under CC BY 4.0 license. Page 3: Sky, by Alexander Lee and Mira Das © Pratham Books, 2019. Some rights reserved. Released under CC BY 4.0 license.'
const OTHER = 'Other Credits: This book was made possible by Oracle India.'
const book = { title: 'Tell Me, What is a Drone?', license: 'CC BY 4.0', sourceUrl: 'https://storyweaver.org.in/stories/62772-tell-me-what-is-a-drone' }

describe('storyweaverAttribution', () => {
  it('reads writers, illustrators, publisher and donor into the platform notice schema', () => {
    const a = storyweaverAttribution([back(`${STORY} ${OTHER} ${ILLU}`)], book)!
    expect(a).toMatchObject({
      schema: 'vocaflow/book-attribution@1',
      license: 'CC BY 4.0',
      authors: ['Shabnam Minwalla'],
      illustrators: ['Ruchi Bakshi Sharma', 'Alexander Lee', 'Mira Das'],
      publisher: 'Pratham Books',
      donors: ['Oracle India'],
      sources: [{ title: book.title, url: book.sourceUrl }],
    })
    expect(a.credit).toBe(
      'Tell Me, What is a Drone? (English), written by Shabnam Minwalla, illustrated by Ruchi Bakshi Sharma, Alexander Lee, Mira Das, published by Pratham Books, under a CC BY 4.0 license, first released on StoryWeaver.',
    )
  })
  it('keeps names containing "and" whole', () => {
    const a = storyweaverAttribution([back('Story Attribution: This story: X is written by Sandra Andrews . © Pratham Books , 2019. Released under CC BY 4.0 license.')], book)!
    expect(a.authors).toEqual(['Sandra Andrews'])
  })
  it('returns null when the writer or publisher cannot be read', () => {
    expect(storyweaverAttribution([back('Story Attribution: Released under CC BY 4.0 license.')], book)).toBeNull()
    expect(storyweaverAttribution([back('Story Attribution: This story is written by X . Released under CC BY 4.0 license.')], book)).toBeNull()
  })
})

describe('ingestFromStoryWeaver — notice and readalong', () => {
  afterEach(() => vi.unstubAllGlobals())
  const payload = (backText: string) => ({
    data: {
      slug: '62772-tell-me-what-is-a-drone',
      authors: [{ name: 'Shabnam Minwalla' }],
      isAudio: true,
      audioPath: 'https://storyweaver.org.in/audio/readalong.mp3',
      pages: [
        { pageType: 'FrontCoverPage', html: '<p>Tell Me, What is a Drone?</p>' },
        { pageType: 'StoryPage', html: '<div class="page"><p>A drone is a clever machine.</p></div>' },
        { pageType: 'BackCoverPage', html: `<p>${backText}</p>` },
      ],
    },
  })
  const stub = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })))

  it('never stores the readalong audio address and attaches the structured notice', async () => {
    stub(payload(`${STORY} ${ILLU}`))
    const b = await ingestFromStoryWeaver('62772-tell-me-what-is-a-drone')
    expect(b.audio_url).toBeUndefined()
    expect(JSON.stringify(b)).not.toContain('readalong.mp3')
    expect(b.publication_attribution?.authors).toEqual(['Shabnam Minwalla'])
    expect(b.attribution).toBe(b.publication_attribution?.credit)
    const merged = mergeAttributionMetadata({ age_band: 'kids' }, b)!
    expect(merged.age_band).toBe('kids')
    expect(merged.publication_attribution).toEqual(b.publication_attribution)
  })
  it('stops for review when the notice cannot be built', async () => {
    stub(payload('Story Attribution: This story is written by X . Released under CC BY 4.0 license.'))
    await expect(ingestFromStoryWeaver('62772-tell-me-what-is-a-drone')).rejects.toThrow(/출처를 만들 수 없다/)
  })
})

describe('storyweaverAttribution — translated edition (2026-12 back-page format)', () => {
  const pages = [
    { pageType: 'BackInnerCoverPage', html: "<p>This book was made possible by Pratham Books' StoryWeaver platform. Content under Creative Commons licenses can be downloaded. Story Attribution: This story: Smile Please! is translated by Manisha Chaudhry . The © for this translation lies with Pratham Books , 2007. Some rights reserved. Released under CC BY 4.0 license. Based on Original story: ' वह हँस दिया ' , by Sanjiv Jaiswal 'Sanjay' . © Pratham Books , 2007. Some rights reserved. Released under CC BY 4.0 license. Other Credits: This book has been published on StoryWeaver by Pratham Books. Images Attributions: Cover page: Fawn running , by Ajit Narayan © Pratham Books, 2007. Released under CC BY 4.0 license.</p>" },
    { pageType: 'BackInnerCoverPage', html: "<p>This book was made possible by Pratham Books' StoryWeaver platform. Images Attributions: Page 11: Mother and fawn , by Ajit Narayan © Pratham Books, 2007. Released under CC BY 4.0 license. Disclaimer: https://www.storyweaver.org.in/terms_and_conditions</p>" },
  ]
  it('credits translator, original author, illustrator and publisher without boilerplate names', () => {
    const a = storyweaverAttribution(pages, { title: 'Smile Please!', license: 'CC BY 4.0', sourceUrl: 'https://storyweaver.org.in/stories/2-smile-please' })!
    expect(a.translators).toEqual(['Manisha Chaudhry'])
    expect(a.authors).toEqual(["Sanjiv Jaiswal 'Sanjay'"])
    expect(a.illustrators).toEqual(['Ajit Narayan'])
    expect(a.publisher).toBe('Pratham Books')
    expect(a.donors).toEqual([])
    expect(a.credit).toBe("Smile Please! (English), translated by Manisha Chaudhry from the original story 'वह हँस दिया' by Sanjiv Jaiswal 'Sanjay', illustrated by Ajit Narayan, published by Pratham Books, under a CC BY 4.0 license, first released on StoryWeaver.")
  })
})
