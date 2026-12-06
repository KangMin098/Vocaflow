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
import reviewedscp3930 from './public-samples/scp-3930-ch1.json'
import reviewedscp6001 from './public-samples/scp-6001-ch1.json'
import reviewedscp3812 from './public-samples/scp-3812-ch1.json'
import reviewedscp7999 from './public-samples/scp-7999-ch1.json'
import reviewedscp3001 from './public-samples/scp-3001-ch1.json'
import reviewedscp3000 from './public-samples/scp-3000-ch1.json'
import reviewedscp1425 from './public-samples/scp-1425-ch1.json'
import reviewedscp2718 from './public-samples/scp-2718-ch1.json'
import reviewedscp3008 from './public-samples/scp-3008-ch1.json'
import reviewedscp4000 from './public-samples/scp-4000-ch1.json'
import reviewedscp049 from './public-samples/scp-049-ch1.json'
import reviewedscp7000 from './public-samples/scp-7000-ch1.json'
import reviewedscp5000 from './public-samples/scp-5000-ch1.json'
import reviewedscp3333 from './public-samples/scp-3333-ch1.json'
import reviewedscp2935 from './public-samples/scp-2935-ch1.json'
import reviewedAosa from './public-samples/aosa-ch1.json'
import reviewedGreenComet from './public-samples/green-comet-ch1.json'
import reviewedScp2264 from './public-samples/scp-2264-ch1.json'
import reviewedScp093 from './public-samples/scp-093-ch1.json'
import reviewedCodeV2 from './public-samples/code-v2-ch1.json'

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
  ['01b5b37c-f62f-4039-9705-12acbd8341c1', reviewedscp3930],
  ['2107060d-a01c-457d-8da1-69b2cafc202f', reviewedscp6001],
  ['2e461da2-a917-4966-bfc9-db1e5442c603', reviewedscp3812],
  ['3050838e-b62a-4f80-b86b-10b3871c75db', reviewedscp7999],
  ['3a407855-6f93-4d60-aa53-47a77ce0675c', reviewedscp3001],
  ['3ca7fe44-b41d-5263-ab2d-a7cefc822e27', reviewedscp3000],
  ['5866ce8c-de38-41ca-8adf-2100237267cf', reviewedscp1425],
  ['8211f810-0a54-401e-bdab-b22c49d2abbe', reviewedscp2718],
  ['94cdccaa-5630-4601-b931-0d5da31d1da5', reviewedscp3008],
  ['bf8a2582-5b27-4584-87fb-73ffa4cc6db7', reviewedscp4000],
  ['c684fba7-2503-4b76-bf57-31783fdfc206', reviewedscp049],
  ['e815046c-ea64-4614-a0b5-3a893eb6493b', reviewedscp7000],
  ['ea00705c-f037-4827-a805-bb001784b10c', reviewedscp5000],
  ['f5f980f2-0201-434b-94e7-1ba3f03f0571', reviewedscp3333],
  ['fad32faa-e2df-47ce-bbf9-f290349cdde8', reviewedscp2935],
  ['9e5e497e-f7bd-47ec-820d-2a52003311a6', reviewedAosa],
  ['f53c0724-fb53-4c1a-af77-17ff1a05a532', reviewedGreenComet],
  ['80c53d3f-1032-46b4-b100-95ada467ca23', reviewedScp2264],
  ['d8d90b3a-443c-4a17-8f31-040d29e039c2', reviewedScp093],
  ['e3691325-9f31-4265-9f6f-62568d27d4c8', reviewedCodeV2],
])

/** Named, reviewed sample edition. The API checks current published/rights gates before serving it. Never accepts a personal text ID. */
export function publicBookSample(bookId: string): ChapterContent | null {
  const sample = samples.get(bookId)
  if (!sample || sample.chapter_idx !== 1 || createHash('sha256').update(sample.content).digest('hex') !== sample.content_hash) return null
  return sample
}
