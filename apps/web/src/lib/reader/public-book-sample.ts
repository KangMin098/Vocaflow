// apps/web/src/lib/reader/public-book-sample.ts
import 'server-only'
import { createHash } from 'node:crypto'
import type { ChapterContent } from '@/lib/library/reader-queries'
import { SCARLET_BOOK_ID } from './illustrated-pages'
import scarlet from './public-samples/scarlet-ch1.json'
import ozma from './public-samples/ozma-of-oz-ch1.json'
import magicCity from './public-samples/the-magic-city-ch1.json'
import northangerAbbey from './public-samples/northanger-abbey-ch1.json'
import anneOfAvonlea from './public-samples/anne-of-avonlea-ch1.json'
import farFromMaddingCrowd from './public-samples/far-from-the-madding-crowd-ch1.json'
import enchantedCastle from './public-samples/the-enchanted-castle-modern-fantasy-ch1.json'
import lilithModernFantasy from './public-samples/lilith-modern-fantasy-ch1.json'
import reviewedAntimemeticsOriginalFirstCycle from './public-samples/antimemetics-original-first-cycle-ch1.json'
import reviewedDearBrutus from './public-samples/dear-brutus-ch1.json'
import reviewedHyacinthHalvey from './public-samples/hyacinth-halvey-ch1.json'
import reviewedPlayboyWesternWorld from './public-samples/playboy-western-world-ch1.json'
import reviewedScp1730 from './public-samples/scp-1730-ch1.json'
import reviewedSpreadingTheNews from './public-samples/spreading-the-news-ch1.json'
import reviewedSuppressedDesires from './public-samples/suppressed-desires-ch1.json'
import reviewedTheProposalWest from './public-samples/the-proposal-west-ch1.json'
import reviewedTheWoodBeyondTheWorld from './public-samples/the-wood-beyond-the-world-ch1.json'
import reviewedTicklessTime from './public-samples/tickless-time-ch1.json'
import reviewedTrifles from './public-samples/trifles-ch1.json'
import reviewedTroll from './public-samples/troll-ch1.json'

const samples: ReadonlyMap<string, ChapterContent> = new Map<string, ChapterContent>([
  [SCARLET_BOOK_ID, { chapter_idx: 1, chapter_title: 'Mr. Sherlock Holmes', ...scarlet, word_count: scarlet.content.trim().split(/\s+/).length }],
  ['8e299351-da9c-47ab-827d-9badd9084fd4', ozma],
  ['b2069d6f-a058-42ad-898a-f194841d219c', magicCity],
  ['492ba39d-e4ed-4242-847c-8f18416d6a76', northangerAbbey],
  ['ce538c3a-e7d2-4c34-8630-49a2226b178e', anneOfAvonlea],
  ['a1400815-1c2a-4fae-a966-cf449f0fd043', farFromMaddingCrowd],
  ['180e6369-a980-46a1-b579-a9df3a08ba54', enchantedCastle],
  ['377e188e-c8e7-4c55-9ce8-5eb31ec124dd', lilithModernFantasy],
  ['8cd9f3d4-6330-405a-bff9-3020f6c6a434', reviewedAntimemeticsOriginalFirstCycle],
  ['36941bfa-3402-420e-9b28-231f673f885a', reviewedDearBrutus],
  ['dbd48718-95ee-41d6-99d6-b7a02bf019df', reviewedHyacinthHalvey],
  ['b515ae15-64b4-4d2f-980d-71cb7ff206ef', reviewedPlayboyWesternWorld],
  ['256011a9-2ef5-49c4-9977-01d2ad2c9f4e', reviewedScp1730],
  ['5bcb38b8-6eb2-4032-8a89-87140008b36d', reviewedSpreadingTheNews],
  ['d0aaf9d3-9037-40ed-825f-71d393355a89', reviewedSuppressedDesires],
  ['44a74f66-c2e2-4522-83e6-e6715a7184ad', reviewedTheProposalWest],
  ['7a154ba3-57f1-45c6-b09a-d456bb5de9d1', reviewedTheWoodBeyondTheWorld],
  ['542103a0-3523-455c-90cc-2c9e30e8352b', reviewedTicklessTime],
  ['939dd962-129b-4742-bf52-462756b47917', reviewedTrifles],
  ['b77e2202-2a55-4ef8-a29b-358fd75b8f93', reviewedTroll],
])

/** Named, reviewed sample edition. The API checks current published/rights gates before serving it. Never accepts a personal text ID. */
export function publicBookSample(bookId: string): ChapterContent | null {
  const sample = samples.get(bookId)
  if (!sample || sample.chapter_idx !== 1 || createHash('sha256').update(sample.content).digest('hex') !== sample.content_hash) return null
  return sample
}
