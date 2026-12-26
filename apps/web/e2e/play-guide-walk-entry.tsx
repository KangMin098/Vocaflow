// apps/web/e2e/play-guide-walk-entry.tsx
// UI FIXTURE ONLY: 실제 GuideBookFlow 를 고정 책 한 권(섬 1 · 세기)으로 그린다. 계정·DB·서버·소리 파일 없음 — 액션은 기기 안에서 답한다.
// 장면: 기본(/) = 처음 읽기(핍이 이끎) · /?fixture=reread = 내 책장에서 다시 열기.
// 액션이 받은 값은 window.__walk 에 남겨 spec 이 확인한다(정답이 아이 쪽 데이터에 없는지 포함).
import { createRoot } from 'react-dom/client'
import { GuideHomeShelf } from '../src/components/kids/guide/GuideHomeShelf'
import { PlayTodayBook } from '../src/components/kids/PlayTodayBook'
import { GuideBookFlow, type GuideFlowActions } from '../src/components/kids/guide/GuideBookFlow'
import type { GuideBook } from '../src/components/kids/guide/guide-types'
import type { GuideView } from '../src/lib/play-content/guide-view'
import { COURSE_2_TO_5, openedSky, skyShelf } from '../src/lib/play-content/__fixtures__/sky-things-open'
import { pickTodayBook, withoutAnswers } from '../src/lib/play-content/book-reads'

const fixture = new URLSearchParams(window.location.search).get('fixture')
const reread = fixture === 'reread'
// /?fixture=voice — 실제 낭독 v2 클립(공개 저장소 · 《Can We Count Our Cats?》 두 문장)으로 두 목소리 재생을 확인한다(S3).
const A = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/9cd66f38-bb3b-4020-b298-19995ceffb0d/'
const clip = (set: 'story' | 'clear', sha: string, seconds: number) => ({ url: `${A}${set}/${sha}.wav`, sha256: sha, seconds })
const VOICE = [
  { text: 'How many cats?', story: clip('story', '792286e0690d11250204ea4f483cfcfb10ebe22484462a4ea279b61ded164c79', 1.36), clear: clip('clear', '0a1e221892e59a653c9bf5bcc5edc3ed9e187720f66aa19fd98d720ceac39633', 1.54) },
  { text: 'No cats here!', story: clip('story', 'b43bc808bc6d8e2246e282cb5bc2cc4e9431bfb327f1b754353eb6207e1a75cb', 1.15), clear: clip('clear', '6c64abbd0a2bcceb8329d084e65f90f8851f1c5c1953980fba619037f783aefb', 1.49) },
]
const childId = 'e2e-walk-child'
// 첫 책이면 누구랑 읽을지 묻는다 — 핍을 기본으로 둬 묻지 않고 핍이 이끈다(테스트 자녀의 기본 설정과 같게)
try { localStorage.setItem(`everyen-play-guide-lead:${childId}`, 'pip') } catch { /* 없으면 묻는 화면에서 핍을 고른다 */ }

const guide: GuideView = {
  bookId: 'walk-book', revision: 1, island: 1, kind: 'find_count', learnKo: '', questionEn: 'How many birds?', options: [2, 3, 4], openPage: 0, evidencePage: 1,
  method: 'tap_count', items: [], cue: { x: 40, y: 45 }, groups: [], countChoices: [2, 3, 4],
  moments: { open: { parentKo: '새가 몇 마리일까요?', parentTipKo: '', en: 'How many birds?', pipKo: '', clip: null }, point: { parentKo: '세어 봐요', parentTipKo: '', en: 'Count the birds.', pipKo: '', clip: null }, link: { parentKo: '집에서 새를 찾아봐요', parentTipKo: '', en: 'Find a bird at home.', pipKo: '', clip: null } },
  linkKind: 'find', materialsKo: null, silent: true,
} as GuideView

const book: GuideBook = {
  id: 'walk-book', title: 'Birds', revision: 1, level: 1, devOnly: true, narrationMissing: false, meet: [], names: [], guide,
  pages: [
    { image: '/kids/ara-1.webp', imageAlt: 'A tree', text: 'Look at the tree.', audio: '/fixture-audio/p1.wav' },
    { image: '/kids/ara-2.webp', imageAlt: 'Birds in the tree', text: 'I see three birds.', audio: '/fixture-audio/p2.wav' },
    { image: '/kids/ara-3.webp', imageAlt: 'Birds fly', text: 'The birds fly away.', audio: '/fixture-audio/p3.wav' },
  ],
} as GuideBook
if (fixture === 'shelf-voice') {
  book.pages = book.pages.slice(0, 2).map(p => ({ ...p, text: 'How many cats? No cats here!', voice: VOICE }))
}
if (fixture === 'voice') { book.twoVoice = true; book.pages[0] = { ...book.pages[0], text: 'How many cats?\n\nNo cats here!', voice: VOICE } as never }
if (fixture === 'focus') {
  book.title = 'The Map'
  book.narrationMissing = true
  book.pages = [{ ...book.pages[2], audio: null, text: 'Ara opens her map. The river bends around the hill. Can you find the bridge?' }]
}

type Walk = { checks: { response: string[]; assisted: boolean }[]; saves: unknown[]; dictations: { kind: string; response: string[] }[]; closed: boolean }
const walk: Walk = { checks: [], saves: [], dictations: [], closed: false }
;(window as unknown as { __walk: Walk; __book: GuideBook }).__walk = walk
;(window as unknown as { __book: GuideBook }).__book = book

const actions: GuideFlowActions = {
  explore: async (_id, response) => {
    walk.saves.push(response)
    return { findCorrect: true, reallyCorrect: true, writingMatched: true, evidence: { find: [1, 2, 3], really: [3] } }
  },
  check: async (_b, _r, response, assisted) => { walk.checks.push({ response, assisted }); return { correct: response.join() === '3', checked: '3' } },
  save: async (_b, _r, patch) => { walk.saves.push(patch); return null },
  resume: async () => null,
  dictation: async (_b, _r, kind, response) => { walk.dictations.push({ kind, response }); return { correct: true } },
}

if (fixture === 'stem') {
  book.title = 'A Field Trip'
  const lines = ['Ara reads a book.', 'She takes a photo.', 'She checks the map.']
  book.pages = book.pages.map((p, i) => ({ ...p, text: lines[i], imageAlt: lines[i], audio: null }))
  book.narrationMissing = true
  book.exploration = {
    revision: 1, island: 6,
    wonder: { en: 'What could help Ara find her way?', choices: [1, 2, 3], count: 1, pictures: true },
    story: 'Read about Ara’s field trip.',
    find: { en: 'Put the scenes in story order.', choices: [2, 3, 1], count: 3, pictures: true },
    really: { en: 'Which tool shows Ara the way?', choices: [2, 3], count: 1, pictures: true },
    write: 'Say and write how Ara finds her way.', lines: 1,
  }
}
const host = document.getElementById('root')!
host.setAttribute('data-fixture-only', 'no-db')
const today = fixture === 'today' || fixture === 'today-alone' || fixture === 'today-long'
const story = fixture === 'today-long' || fixture === 'shelf-long' ? Array.from({ length: 18 }, (_, i) => book.pages[i % book.pages.length]) : book.pages.slice(0, 2)
const early = fixture === 'today'
let failHistory = fixture === 'collection-retry'
const collection: GuideBook[] = fixture === 'collection' || failHistory ? [
  { ...book, id: 'silent', title: 'A Walk Outside', narrationMissing: true, pages: book.pages.map(p => ({ ...p, audio: null })) },
  { ...book, id: 'story', title: 'At the Museum', guide: { ...guide, island: 4 }, twoVoice: true, clearMissing: true,
    pages: [{ ...book.pages[1], text: VOICE[0].text, voice: [{ ...VOICE[0], clear: null }] }] },
  { ...book, id: 'full', title: 'On My Way', pages: book.pages.slice(2) },
] : []
// /?fixture=sky · sky-meet — 13차: 유닛 맞춤 이야기 sky-things 실제 꾸러미 + 시험 안 낭독 자리(play-audio.test). sky-meet 은 blue 를 모르는 아이 + point_only 미리 만나기.
const sky = fixture === 'sky' || fixture === 'sky-meet'
/** spec 이 play-audio.test 에 채우는 1초 무음 wav(8kHz·8bit)의 sha256 — 해시 대조를 지나 실제로 재생되게 */
const SILENT_WAV_SHA = 'dd9165ab3909873fc83f23fb627ce58f8ad2623d8847dbfcecb8df034ac46131'
const skyServer = sky ? pickTodayBook(skyShelf(openedSky({ premeetBlue: fixture === 'sky-meet', clipSha: SILENT_WAV_SHA })), { learnedWords: fixture === 'sky-meet' ? COURSE_2_TO_5.filter(w => w !== 'blue') : COURSE_2_TO_5, readBookIds: [], now: new Date('2026-12-23T03:00:00Z'), island: 1 }) : null
if (sky && !skyServer) throw new Error('sky-things 가 골라지지 않았다')
createRoot(host).render(skyServer ? <PlayTodayBook childId={childId} pick={withoutAnswers(skyServer)} onRecord={async (id, mode, responses) => { walk.saves.push({ id, mode, responses }) }}
  onCheck={async (_id, index) => ({ answer: skyServer.book.questions[index].answer })} /> : collection.length || fixture === 'shelf' || fixture === 'shelf-long' || fixture === 'shelf-voice' ? <GuideHomeShelf childId={childId} actions={{
  ...actions, books: async () => collection, mail: async () => [], linkDone: async () => null,
  readBooks: async () => {
    if (failHistory) { failHistory = false; throw new Error('history offline') }
    return collection.map(b => b.id)
  },
  rereads: async () => [{ id: book.id, title: book.title, level: 1, cover: story[0].image, pages: story.map(p => ({ ...p, audio: p.audio! })) }],
}} /> : today ? <PlayTodayBook childId={childId} pick={{
  book: {
    id: book.id, title: book.title, cover: book.pages[0].image, level: early ? 1 : 5,
    pages: story.map(p => ({ ...p, audio: p.audio! })),
    questions: book.pages.map(p => ({ prompt: 'Which picture?', promptAudio: p.audio!, choices: book.pages.slice(0, 2).map(({ image, imageAlt }) => ({ image, imageAlt })), answer: '' })),
  }, coverage: 1, levelShortage: false, independentEligible: !early, mode: early ? 'aloud' : 'alone',
}} onRecord={async (id, mode, responses) => { walk.saves.push({ id, mode, responses }) }}
  onCheck={async () => ({ answer: book.pages[0].image })} /> :
  <GuideBookFlow book={book} childId={childId} actions={actions} explore={fixture === 'stem'} reread={reread} onClose={() => { walk.closed = true; host.setAttribute('data-closed', 'true') }} />)
