// apps/web/src/lib/library/film-book-cast.ts
/** Reviewed portraits shared with the Reader's film illustrations. */
export type FilmPortrait = string | {
  src: string
  canvas: readonly [width: number, height: number]
  region: readonly [left: number, top: number, size: number]
}

const root = '/reading-illustrations/cast'

const odyssey = root + '/the-odyssey-film-2026'
const huck = root + '/the-adventures-of-huckleberry-finn-film-2012'
const tom = root + '/the-adventures-of-tom-sawyer-film-2014'
const pride = root + '/pride-and-prejudice-film-2019'
const expectations = root + '/great-expectations-film-2016'

const filmCasts = new Map<string, Readonly<Record<string, FilmPortrait>>>([
  ['081c63b7-c6f4-4c77-bf4f-fd55b08a734e', {
    odysseus: { src: odyssey + '/ulysses-scheria-v1.webp', canvas: [1024, 1536], region: [8, 125, 500] },
    penelope: { src: odyssey + '/ithaca-palace-after-bath-v1.webp', canvas: [1024, 1536], region: [689, 4, 332] },
    telemachus: { src: odyssey + '/ithaca-palace-after-bath-v1.webp', canvas: [1024, 1536], region: [2, 7, 334] },
    athena: { src: odyssey + '/olympus-v1.webp', canvas: [1024, 1536], region: [57, 0, 410] },
  }],
  ['0aa30fe1-f1b3-4f48-8777-e431b130f920', {
    'huckleberry-finn': huck + '/huckleberry-finn.webp',
    jim: huck + '/jim.webp',
    'tom-sawyer': huck + '/tom-sawyer.webp',
    'pap-finn': huck + '/pap-finn.webp',
  }],
  ['3ad17074-9702-47dc-9271-2c07508a429c', {
    'tom-sawyer': { src: tom + '/tom-polly-v1.webp', canvas: [1024, 1536], region: [40, 0, 420] },
    'aunt-polly': { src: tom + '/tom-polly-v1.webp', canvas: [1024, 1536], region: [532, 0, 450] },
    'huckleberry-finn': { src: tom + '/huck-becky-v1.webp', canvas: [1024, 1536], region: [22, 0, 440] },
    'becky-thatcher': { src: tom + '/huck-becky-v1.webp', canvas: [1024, 1536], region: [536, 0, 460] },
  }],
  ['ac506006-6147-4d23-8dba-72698eb7e9ae', {
    'elizabeth-bennet': { src: pride + '/elder-sisters.webp', canvas: [1536, 1024], region: [120, 18, 580] },
    'jane-bennet': { src: pride + '/elder-sisters.webp', canvas: [1536, 1024], region: [902, 16, 580] },
    'fitzwilliam-darcy': { src: pride + '/gentlemen.webp', canvas: [1536, 1024], region: [915, 0, 570] },
    'mrs-bennet': { src: pride + '/bennet-parents.webp', canvas: [1536, 1024], region: [108, 22, 598] },
  }],
  ['4e5376a7-16e6-4591-ab7f-763b70b862ad', {
    pip: { src: expectations + '/opening-cast.webp', canvas: [1024, 1536], region: [18, 0, 466] },
    'joe-gargery': { src: expectations + '/gargery-family.webp', canvas: [1024, 1536], region: [2, 1, 505] },
    estella: { src: expectations + '/estella-child.webp', canvas: [1024, 1536], region: [22, 0, 461] },
    'miss-havisham': { src: expectations + '/havisham-first-visit.webp', canvas: [1024, 1536], region: [14, 0, 473] },
  }],
])

export function getFilmBookPortraits(bookId: string) {
  return filmCasts.get(bookId)
}
