// apps/web/src/components/kids/PlaySpaces.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Published local story art retains its full authored aspect ratio. */
import { flatArt } from '@/lib/play-content/flat-art'
import { PlaySticker } from './PlaySticker'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Sticker, ArrowLeft, BookOpen, Check, Ear, Fish, Grid2X2, Heart, Images, Mail, Mic, Music2, Newspaper, Puzzle, RotateCcw, ScanText, AudioLines, BookType, GalleryHorizontal, FolderTree, CircleDot, Blocks, Replace, Shapes, Spline, TextCursorInput, HandHeart, SpellCheck, SpellCheck2, Sun, Volume2, X, Star, Users, Armchair } from 'lucide-react'
import { KidsFigure } from './KidsFigure'
import { PaperWord } from './PaperWord'
import { PlayBuddy } from './PlayBuddy'
import { KidsActivityView } from './Activities'
import { reviewActivity } from './PlayReview'
import { PlayStoryTheater } from './PlayStoryTheater'
import { PlayOpenCinema } from './PlayOpenCinema'
import { PLAY_STORIES, playStoryWordsAllowed, type PlayStory } from '@/lib/play-content/stories'
import type { KidsActivity, KidsUnit, KidsWord } from './contracts'
import { projectPlayChantUnits } from '@/lib/play-content/chants'
import { SIGHT_WORD_LIST, sightPopActivity } from '@/lib/play-content/sight-words'
import { caseMatchPractice } from '@/lib/play-content/case-match'
import { initialSortPractice } from '@/lib/play-content/initial-sort'
import { orderByInterest, readInterests } from '@/lib/play-content/interests'
import { learnedListenPractice, minimalPairPractice, soundComparePractice } from '@/lib/play-content/minimal-pairs'
import { PlayDuoGame } from './PlayDuoGame'
import { PlayOpenRoom, roomWords } from './PlayOpenRoom'
import { wordSortActivity, letterTilesActivity, missingLetterActivity, oddOneOutActivity, readMatchActivity, sentenceBuildActivity, wordChangeActivity, readPickActivity, rhymeMatchActivity, sceneOrderActivity, sentenceBlankActivity, sentencePictureActivity, spellPickActivity } from '@/lib/play-content/letter-frames'
import { PlayChantLibrary } from './PlayChantLibrary'
import { PlayGhostRun, PlayGift } from './PlayGhostRun'
import { PlayBurst } from './PlayBurst'
import { PlayGiftShelf } from './PlayGiftShelf'
import { runMoment } from '@/lib/play-content/run-moment'
import { easeActivity, fitEasy, ghostPoint, readGhost, recommendForSkill, recommendMode } from '@/lib/play-content/ghost-run'
import type { Skill } from '@/lib/play-content/growth'
import { PlayCombo } from './PlayCombo'
import { track } from '@/lib/analytics/client'
import type { PlayLibraryBook } from './PlayLibrary'
import type { PlayPraise } from '@/app/kids/_data/expansion'
import './PlaySpaces.css'
import type { PlayMagazine } from '@/app/kids/_data/magazine'
import './play-magazine.css'
import { autoCueSrc, startCueSrc } from '@/lib/play-content/guide-cue'

export type PlaySpaceKind = 'theater' | 'chant' | 'words' | 'games' | 'stickers' | 'inbox'
export interface PlaySpacesProps { kind: PlaySpaceKind; stories?: readonly PlayStory[]; words: KidsWord[]; units?: KidsUnit[]; currentUnitId?: string | null; books: PlayLibraryBook[]; completedUnitIds: string[]; praise: PlayPraise[]; play: (src: string) => void; stop: () => void; onClose: () => void; onOpenPraise?: (id: string) => Promise<void>; audioRecovery?: ReactNode; magazine?: PlayMagazine; onMagazine?: () => void; playingAudio?: string | null; audioPosition?: () => number; focusSkill?: Skill | null; childId?: string }
/** 사전 예문: 이 낱말이 나오는 책 쪽(그림 + 낭독 소리), 서로 다른 책에서 최대 2쪽. */
export function wordBookPages(books: readonly PlayLibraryBook[], word: string, limit = 2): { key: string; image: string; imageAlt: string; audio: string }[] {
  const pages: { key: string; image: string; imageAlt: string; audio: string }[] = []
  for (const book of books) {
    const page = book.activity.pages.find(item => item.words.some(entry => entry.word === word))
    if (page && !pages.some(item => item.image === page.image)) pages.push({ key: `${book.activity.id}:${page.image}`, image: page.image, imageAlt: page.imageAlt, audio: page.audio })
    if (pages.length >= limit) break
  }
  return pages
}
/** 사전 유닛 묶음: 지금 유닛을 먼저, 그다음 유닛 순서. 어느 유닛에도 없는 낱말은 「다른 낱말」로. 빈 묶음은 뺀다. */
export function groupWordsByUnit(words: readonly KidsWord[], units: readonly KidsUnit[] | undefined, currentUnitId?: string | null): { id: string; title: string; words: KidsWord[] }[] {
  if (!units?.length) return [{ id: 'all', title: '', words: [...words] }]
  const ordered = [...units.filter(unit => unit.id === currentUnitId), ...units.filter(unit => unit.id !== currentUnitId)]
  const placed = new Set<string>()
  const groups = ordered.map(unit => {
    const list = words.filter(word => unit.wordIds.includes(word.word) && !placed.has(word.word))
    list.forEach(word => placed.add(word.word))
    return { id: unit.id, title: unit.title, words: list }
  })
  const rest = words.filter(word => !placed.has(word.word))
  return [...groups, { id: 'other', title: '다른 낱말', words: rest }].filter(group => group.words.length > 0)
}
// Landscape pads only: visible titles are English (islands 1–3 show no Korean); the dialog keeps the Korean name for screen readers.
const SPACE = { theater: { Icon: Images, label: '그림 이야기 극장', title: 'Theatre' }, chant: { Icon: Music2, label: '낱말 챈트', title: 'Chants' }, words: { Icon: BookOpen, label: '내 단어', title: 'My words' }, games: { Icon: Fish, label: '놀이터', title: 'Games' }, stickers: { Icon: Sticker, label: '스티커북', title: 'Stickers' }, inbox: { Icon: Mail, label: '우편함', title: 'Mail' } }
const guide = (kind: PlaySpaceKind) => `/kids/media/expansion/space-${kind}.wav`
/** 놀이터 글자 놀이 한 장. 3~5글자 낱말만 들어온다(letterWords). */
type LetterMode = 'missing-letter' | 'letter-tiles' | 'spell-pick' | 'read-pick' | 'word-change'
function letterPractice(mode: LetterMode, word: KidsWord, step: number, known: ReadonlySet<string>, pool: readonly KidsWord[] = []): KidsActivity {
  const id = `playground-${mode}-${step}`
  return (mode === 'missing-letter' ? missingLetterActivity(word, id, guide('games')) : mode === 'letter-tiles' ? letterTilesActivity(word, id, guide('games')) : mode === 'spell-pick' ? spellPickActivity(word, id, guide('games'), known) : mode === 'read-pick' ? readPickActivity(word, pool, id, guide('games')) : wordChangeActivity(word, pool, id, guide('games'))) ?? { id, kind: 'repeat', target: word, instruction: '듣고 말해 봐요.', instructionAudio: guide('games') }
}
/** 책 장면 고르기 문항: 도서관 책 쪽 최대 5개(책 순서·앞쪽부터), 보기는 같은 책 장면을 먼저, 부족하면 다른 책 장면. */
export function scenePractice(books: readonly PlayLibraryBook[], limit = 5): KidsActivity[] {
  // wordArt 쪽은 빈 무대 위에 낱말 그림을 겹쳐 그린다 — 그림 한 장만으로는 장면이 안 보여 보기로 쓰지 않는다.
  const scenic = (page: PlayLibraryBook['activity']['pages'][number]) => !('wordArt' in page && page.wordArt)
  const pages = books.flatMap(book => book.activity.pages.filter(scenic).map(page => ({ page, book })))
  const out: Extract<KidsActivity, { kind: 'sentence-picture' }>[] = []
  for (const { page, book } of pages) {
    if (out.length >= limit) break
    const same = book.activity.pages.filter(other => scenic(other) && other.image !== page.image)
    const others = same.length >= 2 ? same : [...same, ...pages.map(item => item.page).filter(other => other.image !== page.image)]
    const activity = sentencePictureActivity(page, others, `playground-scene-${out.length}`, guide('theater'))
    if (activity && !out.some(item => item.answer === activity.answer)) out.push(activity)
  }
  return out
}

type DrillMode = 'initial-sort' | 'case-match' | 'learned-read' | 'learned-say' | 'sound-compare' | 'learned-listen' | 'minimal-pair' | 'sentence-picture' | 'scene-order' | 'sentence-blank' | 'rhyme-match' | 'odd-one-out' | 'sentence-build' | 'read-match' | 'word-sort' | 'sight-pop'
/** 놀이터 문장·이야기 놀이 묶음(각 최대 5장). 책 장면은 wordArt 쪽을 빼고, 빈칸은 문장(line)이 있는 쪽만. 기록·별 없음. */
export function drillPractice(books: readonly PlayLibraryBook[], words: readonly KidsWord[], limit = 5, learned: readonly KidsWord[] = []): Record<DrillMode, KidsActivity[]> {
  const scenic = (page: PlayLibraryBook['activity']['pages'][number]) => !page.wordArt
  const order = books.map((book, index) => sceneOrderActivity(book.activity.pages.filter(scenic), `playground-order-${index}`, guide('theater'))).flatMap(item => item ? [item as KidsActivity] : []).slice(0, limit)
  const blank = books.flatMap(book => book.activity.pages).map((page, index) => sentenceBlankActivity(page, words, `playground-blank-${index}`, guide('theater'))).flatMap(item => item ? [item as KidsActivity] : []).slice(0, limit)
  const rhyme = words.map((word, index) => rhymeMatchActivity(word, words, `playground-rhyme-${index}`, guide('games'))).flatMap(item => item ? [item as KidsActivity] : []).slice(0, limit)
  const odd = [...new Map(Array.from({ length: limit * 2 }, (_, index) => oddOneOutActivity(words, `odd-${index}`, `playground-odd-${index}`, guide('games'))).flatMap(item => item ? [[item.answer + item.choices.map(word => word.word).join(), item] as const] : [])).values()].slice(0, limit).map((item, index) => ({ ...item, id: `playground-odd-${index}` }) as KidsActivity)
  const build = books.flatMap(book => book.activity.pages).map((page, index) => sentenceBuildActivity(page, `playground-build-${index}`, guide('theater'))).flatMap(item => item ? [item as KidsActivity] : []).slice(0, limit)
  const match = Array.from({ length: Math.min(limit, Math.floor(words.length / 3)) }, (_, index) => readMatchActivity(words.slice(index * 3, index * 3 + 3), `playground-match-${index}`, guide('games'))).flatMap(item => item ? [item as KidsActivity] : [])
  const sort = [...new Map(Array.from({ length: limit * 2 }, (_, index) => wordSortActivity(words, `sort-${index}`, `playground-sort-${index}`, guide('games'))).flatMap(item => item ? [[item.groups.map(group => group.id).join(), item] as const] : [])).values()].slice(0, limit).map((item, index) => ({ ...item, id: `playground-sort-${index}` }) as KidsActivity)
  // 소리가 확인된 자주 쓰는 낱말만(목록이 비면 놀이가 나오지 않는다)
  const sight = SIGHT_WORD_LIST.slice(0, limit).map((word, index) => sightPopActivity(word, SIGHT_WORD_LIST, `playground-sight-${index}`, guide('games'))).flatMap(item => item ? [item as KidsActivity] : [])
  return { 'initial-sort': initialSortPractice(words, 'playground-initial', guide('games'), limit), 'case-match': caseMatchPractice('playground-case', guide('games'), limit), 'learned-read': learned.flatMap((word, index) => { const item = learned.length >= 3 ? readPickActivity(word, learned, `playground-read-${index}`, guide('games')) : null; return item ? [item as KidsActivity] : [] }).slice(0, limit), 'learned-say': learned.filter(item => item.audio).slice(0, limit).map((target, index): KidsActivity => ({ id: `playground-say-${index}`, kind: 'repeat', target, instruction: '그림을 보고 듣고 소리 내어 말해 봐요.', instructionAudio: guide('games') })), 'sound-compare': soundComparePractice('playground-compare', guide('games'), limit), 'learned-listen': learnedListenPractice(learned, 'playground-learned', guide('games'), limit), 'minimal-pair': minimalPairPractice('playground-pair', guide('games'), limit), 'sight-pop': sight, 'word-sort': sort, 'sentence-build': build, 'read-match': match, 'sentence-picture': scenePractice(books, limit), 'scene-order': order, 'sentence-blank': blank, 'rhyme-match': rhyme, 'odd-one-out': odd }
}
const LETTER_NAMES: Record<LetterMode, string> = { 'missing-letter': '빠진 글자', 'letter-tiles': '글자 타일', 'spell-pick': '바른 철자', 'read-pick': '읽고 고르기', 'word-change': '글자 바꾸기' }

export { runMoment }

/** 놀이 판 머리: 지금 놀이 이름과 몇 번째인지(점 + 숫자 — 색만으로 알리지 않는다). */
function PlayRunBar({ name, step, total, got = 0 }: { name: string; step: number; total: number; got?: number }) {
  return <div className="play-run-bar" role="status" aria-label={`${name}, ${total}개 중 ${step + 1}번째`}>
    <span className="play-run-name break-keep" aria-hidden="true">{name}</span>
    <span className="play-run-dots" aria-hidden="true">{Array.from({ length: total }, (_, index) => <i key={index} data-state={index < step ? 'done' : index === step ? 'now' : 'next'} />)}</span>
    <span key={`got-${got}`} className="play-run-stars" data-bump={got > 0 || undefined} aria-hidden="true"><Star size={20} />{got}</span>
    <span className="play-run-count" aria-hidden="true">{step + 1}/{total}</span>
    {got > 0 && <span key={`plus-${got}`} className="play-plus" aria-hidden="true">+1</span>}
    {(() => { const moment = runMoment(step, total); return moment ? <span key={step} className="play-run-moment break-keep" data-moment={moment.id} aria-hidden="true">{moment.text}</span> : null })()}
  </div>
}

// 대표 놀이 장면 원화(ChatGPT 생성 · scripts/kids/play-art-image-prompts.json) — 아이콘 글리프 대신 핍이 그 놀이를 하는 그림
/** Landscape pads only: visible game names are English (islands 1–3 show no Korean); aria-labels keep the Korean name. */
const GAME_NAME_EN: Record<string, string> = { pairs: 'Match pairs', fishing: 'Word fishing', bingo: 'Picture bingo', duo: 'Play together', 'open-room': 'Word room', 'missing-letter': 'Missing letter', 'letter-tiles': 'Letter tiles', 'spell-pick': 'Right spelling', 'read-pick': 'Read and pick', 'word-change': 'Change a letter', 'sentence-picture': 'Listen and pick', 'scene-order': 'Story order', 'sentence-blank': 'Fill the gap', 'learned-read': 'Read my words', 'initial-sort': 'First sounds', 'case-match': 'Big and small', 'learned-say': 'Look and say', 'sound-compare': 'Same or different', 'learned-listen': 'Find my words', 'minimal-pair': 'Sound pairs', 'rhyme-match': 'Rhyme pairs', 'odd-one-out': 'Odd one out', 'sentence-build': 'Build a sentence', 'read-match': 'Read and match', 'word-sort': 'Word sort', 'sight-pop': 'Word pop' }
const GAME_SCENE: Record<string, string> = { pairs: 'pairs', 'learned-say': 'say', 'missing-letter': 'letter', 'learned-read': 'read', 'read-pick': 'read' }
const DRILLS: { mode: DrillMode; label: string; name: string; group: 'word' | 'letter' | 'story'; Icon: typeof Ear; min: number }[] = [
  { mode: 'sentence-picture', label: '이야기 듣고 그림 고르기 놀이', name: '듣고 그림 고르기', group: 'story', Icon: ScanText, min: 2 },
  { mode: 'scene-order', label: '장면 순서 놀이', name: '장면 순서', group: 'story', Icon: GalleryHorizontal, min: 1 },
  { mode: 'sentence-blank', label: '빈칸 낱말 놀이', name: '빈칸 낱말', group: 'story', Icon: TextCursorInput, min: 1 },
  { mode: 'learned-read', label: '배운 낱말 글자만 보고 그림 고르기 놀이', name: '배운 낱말 읽기', group: 'story', Icon: BookType, min: 1 },
  { mode: 'initial-sort', label: '첫소리 바구니 놀이', name: '첫소리 바구니', group: 'letter', Icon: FolderTree, min: 1 },
  { mode: 'case-match', label: '큰 글자 작은 글자 짝 놀이', name: '글자 짝', group: 'letter', Icon: SpellCheck2, min: 1 },
  { mode: 'learned-say', label: '배운 낱말 그림 보고 말하기 놀이', name: '보고 말하기', group: 'word', Icon: Mic, min: 1 },
  { mode: 'sound-compare', label: '같은 소리 다른 소리 귀 훈련 놀이', name: '같을까 다를까', group: 'letter', Icon: Volume2, min: 1 },
  { mode: 'learned-listen', label: '배운 낱말 듣고 찾기 놀이', name: '배운 낱말 찾기', group: 'word', Icon: Ear, min: 1 },
  { mode: 'minimal-pair', label: '한 소리만 다른 낱말 귀 훈련 놀이', name: '소리 짝 귀 훈련', group: 'letter', Icon: Ear, min: 1 },
  { mode: 'rhyme-match', label: '라임 짝 놀이', name: '라임 짝', group: 'letter', Icon: AudioLines, min: 1 },
  { mode: 'odd-one-out', label: '다른 하나 찾기 놀이', name: '다른 하나', group: 'word', Icon: Shapes, min: 1 },
  { mode: 'sentence-build', label: '문장 조각 놀이', name: '문장 조각', group: 'story', Icon: Blocks, min: 1 },
  { mode: 'read-match', label: '읽고 그림 잇기 놀이', name: '읽고 잇기', group: 'story', Icon: Spline, min: 1 },
  { mode: 'word-sort', label: '낱말 분류 놀이', name: '낱말 분류', group: 'word', Icon: FolderTree, min: 1 },
  { mode: 'sight-pop', label: '자주 쓰는 낱말 터뜨리기 놀이', name: '낱말 터뜨리기', group: 'word', Icon: CircleDot, min: 1 },
]

export function PlaySpaces(props: PlaySpacesProps) {
  const { kind, words, books, completedUnitIds, praise, play, stop, onClose, onOpenPraise, audioRecovery } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [selectedBook, setSelectedBook] = useState<PlayLibraryBook | null>(null)
  const [word, setWord] = useState<KidsWord | null>(null)
  const [storyMode, setStoryMode] = useState<'listen' | 'repeat'>('listen')
  const [storyFallback, setStoryFallback] = useState(false), [capturing, setCapturing] = useState(false)
  // 놀이터 첫 화면은 「오늘의 놀이」 큰 타일 몇 개만(설계 디자인 루프 — 아이 화면 정보 밀도). 나머지는 「모두 보기」로 편다.
  const [allGames, setAllGames] = useState(false)
  const [selectedStory, setSelectedStory] = useState<PlayStory | null>(null)
  const capturePending = useRef(false), storyReturn = useRef<HTMLButtonElement | null>(null)
  const [learnedOnly, setLearnedOnly] = useState(false)
  const [game, setGame] = useState<'pairs' | 'fishing' | 'bingo' | 'duo' | 'open-room' | null>(null)
  const [letters, setLetters] = useState<{ mode: LetterMode; step: number } | null>(null)
  const [drill, setDrill] = useState<{ mode: DrillMode; step: number } | null>(null)
  const [points, setPoints] = useState(0)
  // 연속 반짝 · 맞춤 난이도(지난번 결과로 이번 놀이 시작 때 한 번 정한다)
  const [combo, setCombo] = useState(0), [easy, setEasy] = useState(false)
  function startRun(mode: string) { setPoints(0); setCombo(0); setEasy(fitEasy(readGhost(mode))) }
  const scored = (attempt: { firstCorrect: boolean | null; assisted: boolean }) => { const point = ghostPoint(attempt); setPoints(value => value + point); setCombo(value => point ? value + 1 : 0) }
  const fit = (activity: KidsActivity) => easy ? easeActivity(activity) : activity
  const [find, setFind] = useState<number | null>(null)
  const [opened, setOpened] = useState<string[]>([])
  const [opening, setOpening] = useState<string | null>(null)
  const [mailError, setMailError] = useState(false)
  const pending = useRef(false), epoch = useRef(0)
  const callbacks = useRef({ stop, onOpenPraise }); callbacks.current = { stop, onOpenPraise }
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => { epoch.current += 1; element?.close(); callbacks.current.stop() } }, [])
  // 관심사 낱말을 앞으로(설계 7-4 P3') — 빼지 않고 순서만. 보호자가 고른 관심사는 아이별 기기 저장.
  const uniqueWords = orderByInterest(Array.from(new Map(words.map(item => [item.word, item])).values()), item => [item.word], props.childId ? readInterests(props.childId) : [])
  // 놀이터 글자 놀이: 3~5글자 낱말 최대 5개. 기록·별·숙달 없음(다른 놀이와 같은 노출 연습).
  // 글자 놀이는 끝낸 유닛에서 배운 낱말을 먼저 쓴다(설계 7-4 W1) — 모자라면 다른 낱말로 채운다.
  const learnedIds = new Set(roomWords(uniqueWords, props.units, completedUnitIds).map(item => item.word))
  const letterWords = uniqueWords.filter(item => /^[a-z]{3,5}$/.test(item.word)).sort((a, b) => Number(learnedIds.has(b.word)) - Number(learnedIds.has(a.word))).slice(0, 5)
  const knownWords = new Set(uniqueWords.map(item => item.word))
  // 글자 바꿔 놀이는 한 글자만 다른 짝이 있는 낱말만(짝 없는 낱말은 놀이가 안 된다)
  const changeWords = kind === 'games' ? uniqueWords.filter(item => wordChangeActivity(item, uniqueWords, 'probe', guide('games'))).slice(0, 5) : []
  const runWords = letters?.mode === 'word-change' ? changeWords : letterWords
  const drills = kind === 'games' ? drillPractice(books, uniqueWords, 5, roomWords(uniqueWords, props.units, completedUnitIds)) : null
  // 결과 뒤 바로 이어 할 놀이: 기록을 남기는 놀이 중 지금 것을 빼고 추천 순서(안 해 본 것 → 내 기록이 낮은 것)
  const chainModes: { key: string; name: string; open: () => void }[] = kind === 'games' ? [
    ...(letterWords.length >= 2 ? (['missing-letter', 'letter-tiles', 'spell-pick', 'read-pick', ...(changeWords.length ? ['word-change'] : [])] as LetterMode[]).map(mode => ({ key: mode, name: LETTER_NAMES[mode], open: () => { stop(); setDrill(null); startRun(mode); setLetters({ mode, step: 0 }) } })) : []),
    ...(drills ? DRILLS.filter(item => drills[item.mode].length >= item.min).map(item => ({ key: item.mode, name: item.name, open: () => { stop(); setLetters(null); startRun(item.mode); setDrill({ mode: item.mode, step: 0 }) } })) : []),
  ] : []
  const nextAfter = (current: string) => { const key = recommendMode(chainModes.filter(item => item.key !== current).map(item => item.key)); return chainModes.find(item => item.key === key) ?? null }
  const vettedWords = new Set(uniqueWords.map(item => item.word))
  const readyStories = (props.stories ?? PLAY_STORIES).filter(story => playStoryWordsAllowed(story, vettedWords))
  const activeStory = selectedStory ? readyStories.find(story => story.id === selectedStory.id) ?? null : readyStories.length === 1 ? readyStories[0] : null
  useEffect(() => { if (!selectedStory) storyReturn.current?.focus() }, [selectedStory])
  const { Icon, label } = SPACE[kind]
  function back() { if (capturePending.current) return; stop(); setSelectedBook(null); setSelectedStory(null); setWord(null); setGame(null); setFind(null); setLetters(null); setDrill(null) }
  const captureChanged = useCallback((value: boolean) => { capturePending.current = value; setCapturing(value) }, [])
  async function openMail(item: PlayPraise) {
    if (pending.current) return
    const version = epoch.current
    pending.current = true; setOpening(item.id); setMailError(false)
    try { await callbacks.current.onOpenPraise?.(item.id); if (version !== epoch.current) return; setOpened(previous => [...new Set([...previous, item.id])]); const cue = autoCueSrc('well-done'); if (cue) play(cue) }
    catch { if (version === epoch.current) setMailError(true) }
    finally { pending.current = false; if (version === epoch.current) setOpening(null) }
  }
  const replay: KidsActivity | null = selectedBook ? storyMode === 'repeat' ? { id: `${selectedBook.activity.id}-voice`, kind: 'repeat', instruction: '이야기 속 낱말을 말해 봐요.', instructionAudio: guide('theater'), target: selectedBook.activity.pages[0].words[0] } : selectedBook.activity : null
  return <dialog ref={dialog} className="play-space" data-space={kind} aria-label={label} onCancel={event => { if (capturePending.current) event.preventDefault(); else onClose() }}>
    <header className="play-space-header"><span className="play-space-badge" aria-hidden="true"><Icon size={34} /></span><h2 className="play-space-title break-keep" aria-hidden="true" lang="en">{SPACE[kind].title}</h2><button className="kids-button" aria-label="이 공간 안내 듣기" disabled={capturing} onClick={() => { if (!capturePending.current) play(guide(kind)) }}><Ear size={34} /><span className="play-space-guide-label" aria-hidden="true" lang="en">Listen</span></button>{(selectedBook || selectedStory || word || game || find !== null || letters || drill) && <button className="kids-button" aria-label="목록으로" disabled={capturing} onClick={back}><ArrowLeft size={34} /></button>}<button className="kids-button" aria-label="홈으로" disabled={capturing} onClick={() => { if (capturePending.current) return; stop(); onClose() }}><X size={36} /></button></header>
    <div className="play-space-body">
      {kind === 'inbox' && props.magazine?.available && props.onMagazine && <button className="play-magazine-mail" aria-label="이번 주 매거진 열기" onClick={props.onMagazine}><Newspaper size={70} aria-hidden /><KidsFigure word={props.magazine.words[0]} size={90} /><Music2 size={40} aria-hidden /></button>}
      {kind === 'theater' && readyStories.length > 1 && !activeStory && !storyFallback && <div className="play-story-shelf" aria-label="그림 이야기 고르기">{readyStories.map(story => <button ref={element => { if (element && storyReturn.current?.dataset.storyCover === story.id) storyReturn.current = element }} className="play-space-card play-story-cover" key={story.id} data-story-cover={story.id} aria-label={`${story.title} 이야기 보기`} onClick={event => { stop(); storyReturn.current = event.currentTarget; setSelectedStory(story); track({ name: 'kids_action', props: { action: 'story_select', activity: 'none' } }) }}><span className="play-story-cover-window"><img src={flatArt(story.image)} alt="" draggable={false} /></span><span className="play-story-cover-title" aria-hidden="true"><BookOpen size={28} /><span className="break-keep">{story.title}</span></span></button>)}</div>}
      {kind === 'theater' && activeStory && !storyFallback && <PlayStoryTheater key={`${activeStory.id}:${activeStory.publicationHash ?? "legacy"}`} story={activeStory} captionWordPlayback={activeStory.captionWordPlayback} play={play} stop={stop} onExit={onClose} onCaptureChange={captureChanged} onFallback={books.length ? () => { stop(); setStoryFallback(true); setSelectedStory(null) } : undefined} />}
      {kind === 'theater' && (storyFallback || readyStories.length === 0) && !selectedBook && <div className="play-space-cards">{books.map(book => <button className="play-space-card" key={book.activity.id} aria-label={`${book.activity.pages[0].imageAlt} 이야기 보기`} onClick={() => { stop(); setStoryMode('listen'); setSelectedBook(book); const cue = startCueSrc(book.activity); if (cue) play(cue) }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={flatArt(book.activity.pages[0].image)} alt="" /><Images size={34} /></button>)}</div>}
      {kind === 'theater' && selectedBook && replay && <><div className="play-space-modes"><button className="kids-button" aria-label="이야기 듣기" aria-pressed={storyMode === 'listen'} onClick={() => { stop(); setStoryMode('listen') }}><Ear size={32} /></button><button className="kids-button" aria-label="이야기 따라 말하기" aria-pressed={storyMode === 'repeat'} onClick={() => { stop(); setStoryMode('repeat') }}><Mic size={32} /></button></div><KidsActivityView key={`${replay.id}:${storyMode}`} activity={replay} play={play} stopAudio={stop} onComplete={back} /></>}
      {kind === 'chant' && props.units !== undefined && <PlayChantLibrary units={projectPlayChantUnits(props.units, uniqueWords)} currentUnitId={props.currentUnitId} play={play} stop={stop} playingAudio={props.playingAudio} audioPosition={props.audioPosition} />}
      {kind === 'chant' && props.units === undefined && uniqueWords.length >= 2 && <KidsActivityView activity={{ id: 'space-chant', kind: 'chant', words: uniqueWords.slice(0, 4), instruction: '박자 단추를 누르고 소리를 따라 말해요.', instructionAudio: guide('chant') }} play={play} stopAudio={stop} onComplete={() => { stop(); onClose() }} />}
      {kind === 'words' && !word && find === null && uniqueWords.length >= 3 && <button type="button" className="play-word-find-start" aria-label="소리 듣고 낱말 찾기" onClick={() => { stop(); setFind(0); track({ name: 'kids_action', props: { action: 'word_find_open', activity: 'listen' } }) }}><Ear size={36} aria-hidden="true" /><span aria-hidden="true">듣고 찾기</span></button>}
      {kind === 'words' && !word && find !== null && (find < Math.min(uniqueWords.length, 5) ? <div className="kids-world kids-course play-word-find" data-scene="listen"><KidsActivityView key={`find-${find}`} activity={{ ...reviewActivity(uniqueWords[find], uniqueWords, 3), id: `dictionary-find-${find}` }} play={play} stopAudio={stop} onComplete={() => { stop(); setFind(find + 1) }} /></div> : <div className="play-exposure-finish play-word-find-finish" role="status"><PlayBurst big />{/* eslint-disable-next-line @next/next/no-img-element */}<img className="play-ghost-pip" src="/kids/pip-pose-cheer.webp" alt="" width={110} height={110} /><p className="play-ghost-title break-keep" aria-hidden="true">다 찾았어요!</p><span className="kids-sr">다 찾았어요! 화살표로 사전으로 돌아가요.</span><PlayGift mode="words-find" play={play} /><button className="kids-button play-ghost-again" aria-label="듣고 찾기 한 번 더" onClick={() => { stop(); setFind(0) }}><RotateCcw size={30} aria-hidden="true" /><span className="break-keep" aria-hidden="true">한 번 더!</span></button></div>)}
      {kind === 'words' && !word && find === null && learnedIds.size > 0 && <button type="button" className="kids-button play-word-learned-toggle" aria-pressed={learnedOnly} aria-label={learnedOnly ? '모든 낱말 보기' : `배운 낱말만 보기, ${learnedIds.size}개`} onClick={() => setLearnedOnly(value => !value)}><Check size={28} aria-hidden="true" /><span aria-hidden="true">배운 낱말 {learnedIds.size}</span></button>}
      {kind === 'words' && !word && find === null && groupWordsByUnit(learnedOnly ? uniqueWords.filter(item => learnedIds.has(item.word)) : uniqueWords, props.units, props.currentUnitId).map(group => <section key={group.id} className="play-word-group" aria-label={group.title || '내 단어'} data-current={group.id === props.currentUnitId || undefined}>{group.title && <h3 className="play-word-group-title">{group.title}</h3>}<div className="play-space-cards">{group.words.map(item => <button className="play-space-card" key={item.word} data-learned={learnedIds.has(item.word) || undefined} aria-label={`${item.ko} 낱말 카드${learnedIds.has(item.word) ? ', 배운 낱말' : ''}`} onClick={() => { stop(); setWord(item); play(item.audio) }}><KidsFigure word={item} size={155} /><span className="play-word-label" lang="en" aria-hidden="true"><PaperWord word={item.word} /><Volume2 size={26} /></span></button>)}</div></section>)}
      {kind === 'words' && word && wordBookPages(books, word.word).length > 0 && <div className="play-word-pages" role="group" aria-label={`${word.ko} 책 속에서 만나기`}>{wordBookPages(books, word.word).map(page => <button type="button" key={page.key} className="play-word-page" aria-label={`책 속 장면 듣기: ${page.imageAlt}`} onClick={() => { stop(); play(page.audio) }}><img src={flatArt(page.image)} alt="" /><Volume2 size={28} aria-hidden="true" /></button>)}</div>}
      {kind === 'words' && word && <KidsActivityView key={word.word} activity={{ id: `dictionary-${word.word}`, kind: 'repeat', target: word, instruction: '듣고 말해 봐요. 내 목소리는 이 화면에서만 들어요.', instructionAudio: guide('words') }} play={play} stopAudio={stop} onComplete={back} />}
      {kind === 'games' && !game && !letters && !drill && (() => {
        const openLetter = (mode: LetterMode) => { stop(); startRun(mode); setLetters({ mode, step: 0 }); track({ name: 'kids_action', props: { action: 'letter_play_open', activity: mode } }) }
        const tiles: { key: string; group: 'word' | 'letter' | 'story'; name: string; label: string; Icon: typeof Ear; open: () => void }[] = [
          { key: 'pairs', group: 'word', name: '짝 뒤집기', label: '짝 뒤집기 놀이', Icon: Images, open: () => { stop(); setGame('pairs') } },
          { key: 'fishing', group: 'word', name: '낱말 낚시', label: '낱말 낚시 놀이', Icon: Fish, open: () => { stop(); setGame('fishing') } },
          { key: 'bingo', group: 'word', name: '그림 빙고', label: '그림 빙고 놀이', Icon: Grid2X2, open: () => { stop(); setGame('bingo') } },
          ...(uniqueWords.length >= 3 ? [{ key: 'duo', group: 'word' as const, name: '둘이 함께', label: '둘이 마주 앉아 함께 듣고 고르기 놀이', Icon: Users, open: () => { stop(); setGame('duo') } }] : []),
          { key: 'open-room', group: 'word' as const, name: '낱말 놀이 방', label: '배운 낱말 소품을 놓는 놀이 방', Icon: Armchair, open: () => { stop(); setGame('open-room') } },
          ...(letterWords.length >= 2 ? [
            { key: 'missing-letter', group: 'letter' as const, name: '빠진 글자', label: '빠진 글자 놀이', Icon: SpellCheck, open: () => openLetter('missing-letter') },
            { key: 'letter-tiles', group: 'letter' as const, name: '글자 타일', label: '글자 타일 놀이', Icon: Puzzle, open: () => openLetter('letter-tiles') },
            { key: 'spell-pick', group: 'letter' as const, name: '바른 철자', label: '바른 철자 고르기 놀이', Icon: SpellCheck2, open: () => openLetter('spell-pick') },
            { key: 'read-pick', group: 'letter' as const, name: '읽고 고르기', label: '읽고 고르기 놀이', Icon: BookType, open: () => openLetter('read-pick') },
            ...(changeWords.length >= 1 ? [{ key: 'word-change', group: 'letter' as const, name: '글자 바꾸기', label: '글자 바꿔 새 낱말 놀이', Icon: Replace, open: () => openLetter('word-change') }] : []),
          ] : []),
          ...(drills ? DRILLS.filter(item => drills[item.mode].length >= item.min).map(item => ({ key: item.mode, group: item.group, name: item.name, label: item.label, Icon: item.Icon, open: () => { stop(); startRun(item.mode); setDrill({ mode: item.mode, step: 0 }); track({ name: 'kids_action', props: { action: 'letter_play_open', activity: item.mode } }) } })) : []),
        ]
        // 오늘의 추천: 안 해 본 놀이 먼저, 다 해 봤으면 내 기록이 가장 낮은 놀이(기록을 남기는 놀이만)
        const pick = recommendForSkill(tiles.filter(tile => !['pairs', 'fishing', 'bingo', 'duo', 'open-room'].includes(tile.key)).map(tile => tile.key), props.focusSkill)
        const groups = [{ id: 'word', title: '낱말 놀이', sub: 'Words' }, { id: 'letter', title: '글자와 소리', sub: 'Letters' }, { id: 'story', title: '문장과 이야기', sub: 'Stories' }] as const
        const featured = new Set([pick, ...groups.map(group => tiles.find(tile => tile.group === group.id && tile.key !== pick)?.key)].filter((key): key is string => Boolean(key)).slice(0, 4))
        return <div className="play-game-menu" data-all={allGames || undefined}><div className="play-buddy-say" role="note"><PlayBuddy size={96} /><p className="break-keep" lang="en">Pick a game!</p></div>{groups.map(group => {
          const list = tiles.filter(tile => tile.group === group.id)
          if (!list.length) return null
          return <section key={group.id} className="play-game-group" data-group={group.id} aria-label={group.title}>
            <h3 className="play-game-group-title break-keep" lang="en">{group.sub}</h3>
            <div className="play-space-cards">{list.map(({ key, name, label, Icon: TileIcon, open }) => <button key={key} className="play-space-card play-game-named" hidden={!allGames && !featured.has(key)} data-pick={key === pick || undefined} aria-label={(() => { const last = readGhost(key); return `${label}${key === pick ? ', 오늘의 추천 놀이' : ''}${last ? `, 지난번 ${last.total}개 중 ${last.got}개` : ''}` })()} onClick={open}>{key === pick && <span className="play-game-pick break-keep" aria-hidden="true" lang="en">Try it!</span>}{GAME_SCENE[key] ? <img className="play-game-scene" src={`/kids/game-scene-${GAME_SCENE[key]}.webp`} alt="" aria-hidden="true" draggable={false} /> : <TileIcon size={56} aria-hidden="true" />}<span className="play-game-name break-keep" aria-hidden="true" lang="en">{GAME_NAME_EN[key] ?? name}</span>{(() => { const last = readGhost(key); return last ? <span className="play-game-last" aria-hidden="true" lang="en">Last {last.got}/{last.total}</span> : null })()}</button>)}</div>
          </section>
        })}{tiles.length > featured.size && <button type="button" className="kids-button play-game-all break-keep" aria-label={allGames ? '오늘의 놀이만 보기' : `놀이 모두 보기 ${tiles.length}개`} aria-expanded={allGames} onClick={() => setAllGames(open => !open)}><span aria-hidden="true" lang="en">{allGames ? 'Today’s games' : `All games · ${tiles.length}`}</span></button>}</div>
      })()}
      {kind === 'games' && drill && drills && (drill.step < drills[drill.mode].length ? <div className="kids-world kids-course play-letter-play" data-scene="listen" data-theme={DRILLS.find(item => item.mode === drill.mode)?.group ?? 'story'} data-combo={combo >= 5 ? 'hot' : combo >= 3 ? 'warm' : undefined}><PlayRunBar name={DRILLS.find(item => item.mode === drill.mode)?.name ?? ""} step={drill.step} total={drills[drill.mode].length} got={points} /><PlayCombo count={combo} /><KidsActivityView key={`${drill.mode}-${drill.step}`} activity={fit(drills[drill.mode][drill.step])} play={play} stopAudio={stop} onComplete={attempt => { stop(); scored(attempt); setDrill({ ...drill, step: drill.step + 1 }) }} /></div> : <PlayGhostRun mode={drill.mode} run={{ got: points, total: drills[drill.mode].length }} done="다 했어요!" play={play} next={nextAfter(drill.mode)} onAgain={() => { stop(); startRun(drill.mode); setDrill({ mode: drill.mode, step: 0 }) }} />)}
      {kind === 'games' && letters && (letters.step < runWords.length ? <div className="kids-world kids-course play-letter-play" data-scene="listen" data-theme="letter" data-combo={combo >= 5 ? 'hot' : combo >= 3 ? 'warm' : undefined}><PlayRunBar name={LETTER_NAMES[letters.mode]} step={letters.step} total={runWords.length} got={points} /><PlayCombo count={combo} /><KidsActivityView key={`${letters.mode}-${letters.step}`} activity={fit(letterPractice(letters.mode, runWords[letters.step], letters.step, knownWords, uniqueWords))} play={play} stopAudio={stop} onComplete={attempt => { stop(); scored(attempt); setLetters({ ...letters, step: letters.step + 1 }) }} /></div> : <PlayGhostRun mode={letters.mode} run={{ got: points, total: runWords.length }} done="다 만들었어요!" play={play} next={nextAfter(letters.mode)} onAgain={() => { stop(); startRun(letters.mode); setLetters({ mode: letters.mode, step: 0 }) }} />)}
      {kind === 'games' && game === 'duo' && <PlayDuoGame words={uniqueWords} play={play} />}
      {kind === 'games' && game === 'open-room' && <PlayOpenRoom words={roomWords(uniqueWords, props.units, completedUnitIds)} play={play} childId={props.childId} />}
      {kind === 'games' && game && game !== 'duo' && game !== 'open-room' && uniqueWords.length >= 2 && <ExposureGame key={game} kind={game} words={uniqueWords.slice(0, 4)} play={play} />}
      {kind === 'stickers' && completedUnitIds.length > 0 && (() => { const got = new Set(completedUnitIds).size; const page = Math.ceil((got + 1) / 6) * 6; return <div className="play-sticker-progress" role="img" aria-label={`스티커 ${got}개 모음, 이번 쪽 ${page}칸`}><b aria-hidden="true">{got}<small> / {page}</small></b><span className="play-sticker-progress-bar" aria-hidden="true"><i style={{ width: `${Math.round(got / page * 100)}%` }} /></span><span className="play-sticker-next" aria-hidden="true"><PlaySticker index={got} /></span></div> })()}
      {kind === 'stickers' && <div className="play-space-cards play-sticker-pages" aria-label="끝낸 유닛에서 받은 스티커">{Array.from(new Set(completedUnitIds)).map((id, index) => <div className="play-space-sticker" key={id} aria-label={`${index + 1}번째 유닛 스티커`} data-unit={id}><PlaySticker index={index} /></div>)}{completedUnitIds.length > 0 && Array.from({ length: 6 - new Set(completedUnitIds).size % 6 }, (_, slot) => <span className="play-sticker-slot" key={`slot-${slot}`} aria-hidden="true" />)}{completedUnitIds.length === 0 && <div className="play-space-empty play-empty-card" role="status" aria-label="코스를 만나며 스티커를 모아요">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/kids/pip-pose-cheer.webp" alt="" width={120} height={120} /><span className="play-empty-slots" aria-hidden="true"><Sun size={44} /><Heart size={44} /><Sticker size={44} /></span><span className="play-empty-line break-keep" aria-hidden="true">유닛을 끝내면 스티커가 생겨요</span><span className="kids-sr">아직 받은 유닛 스티커가 없어요.</span></div>}</div>}
      {kind === 'stickers' && <PlayGiftShelf play={play} />}
      {kind === 'inbox' && <div className="play-space-cards">{praise.map(item => { const seen = !!item.openedAt || opened.includes(item.id); const Picture = item.kind === 'sun' ? Sun : item.kind === 'heart' ? Heart : HandHeart; return <button className="play-space-card play-mail" data-opened={seen} data-kind={item.kind} key={item.id} aria-label={`${seen ? '다시 보는' : '새'} 칭찬 편지`} disabled={opening !== null} aria-busy={opening === item.id} onClick={() => void openMail(item)}>{seen ? <Picture size={90} /> : <Mail size={90} />}{seen && <Check size={28} />}{!item.openedAt && opened.includes(item.id) && <PlayBurst pieces={12} />}</button> })}{praise.length === 0 && <div className="play-space-empty play-empty-card" role="status" aria-label="아직 도착한 편지가 없어요">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/kids/pip-pose-sleep.webp" alt="" width={120} height={120} /><span className="play-empty-slots" aria-hidden="true"><Mail size={44} /><Heart size={44} /></span><span className="play-empty-line break-keep" aria-hidden="true">놀이를 끝내면 칭찬 편지가 여기로 와요</span><span className="kids-sr">아직 도착한 칭찬 편지가 없어요.</span></div>}{mailError && <p className="kids-sr" role="alert">편지를 열지 못했어요. 같은 편지를 다시 눌러요.</p>}</div>}
      {((kind === 'words' || kind === 'chant' && props.units === undefined || kind === 'games') && uniqueWords.length < 2) && <div className="play-space-empty" role="status"><Ear size={90} /><span className="kids-sr">오늘 코스에서 그림과 소리를 만나고 다시 와요.</span></div>}
      {kind === 'theater' && props.childId && !selectedBook && !selectedStory && <PlayOpenCinema childId={props.childId} />}
      {kind === 'theater' && readyStories.length === 0 && books.length === 0 && <div className="play-space-empty" role="status"><Images size={90} /><span className="kids-sr">아이에게 맞는 이야기의 그림과 소리를 준비하고 있어요.</span></div>}
    </div>{audioRecovery}
  </dialog>
}

/** These games are exposure only: no course receipt, score, word mastery or server voice upload. */
const EXPOSURE_NAMES = { pairs: '짝 뒤집기', fishing: '낱말 낚시', bingo: '그림 빙고' } as const

export function ExposureGame({ kind, words, play }: { kind: 'pairs' | 'fishing' | 'bingo'; words: KidsWord[]; play: (src: string) => void }) {
  const [faceUp, setFaceUp] = useState<number[]>([]), [matched, setMatched] = useState<string[]>([]), [index, setIndex] = useState(0)
  const [miss, setMiss] = useState(false)
  const exposed = useRef<number[]>([]), matchedRef = useRef<string[]>([]), cursor = useRef(0)
  const cards = [...words, ...[...words].reverse()]
  const target = words[Math.min(index, words.length - 1)]
  const complete = kind === 'pairs' ? matched.length === words.length : index === words.length
  function flip(position: number) {
    const value = cards[position]
    if (matchedRef.current.includes(value.word) || exposed.current.includes(position)) return
    const previous = exposed.current.length === 2 ? [] : exposed.current
    const next = [...previous, position]; exposed.current = next; setFaceUp(next); play(value.audio)
    if (next.length === 2 && cards[next[0]].word === value.word) { matchedRef.current = [...matchedRef.current, value.word]; setMatched(matchedRef.current) }
  }
  function catchWord(value: KidsWord) {
    if (cursor.current >= words.length || matchedRef.current.includes(value.word)) return
    if (value.word !== words[cursor.current].word) { setMiss(true); play(words[cursor.current].audio); return }
    matchedRef.current = [...matchedRef.current, value.word]; setMatched(matchedRef.current); cursor.current += 1; setIndex(cursor.current); setMiss(false); play(value.audio)
  }
  function restart() { exposed.current = []; matchedRef.current = []; cursor.current = 0; setFaceUp([]); setMatched([]); setIndex(0); setMiss(false) }
  const pairMiss = kind === 'pairs' && faceUp.length === 2 && cards[faceUp[0]].word !== cards[faceUp[1]].word
  const name = EXPOSURE_NAMES[kind], found = kind === 'pairs' ? matched.length : index
  return <div className={`play-exposure-game play-game-${kind}`} data-finished={complete} data-miss={miss ? 'true' : undefined}>
    <div className="play-run-bar play-exposure-bar" role="status" aria-label={`${name}, ${words.length}개 중 ${found}개 찾았어요`}>
      <span className="play-run-name break-keep" aria-hidden="true">{name}</span>
      <span className="play-run-dots" aria-hidden="true">{words.map((item, at) => <i key={item.word} data-state={kind === 'pairs' ? (matched.includes(item.word) ? 'done' : 'next') : at < found ? 'done' : at === found ? 'now' : 'next'} />)}</span>
      <span className="play-run-count" aria-hidden="true">{found}/{words.length}</span>
    </div>
    {kind !== 'pairs' && !complete && <button className="kids-button" aria-label="찾을 낱말 듣기" onClick={() => play(target.audio)}><Ear size={46} /></button>}
    <div className={`play-game-board ${kind === 'fishing' ? 'play-fishing-water' : ''}`}>
      {(kind === 'pairs' ? cards : words).map((word, position) => { const visible = kind !== 'pairs' || faceUp.includes(position) || matched.includes(word.word); return <button className="play-game-tile" key={position} data-face-up={visible} data-matched={matched.includes(word.word)} data-miss={pairMiss && faceUp.includes(position) ? 'true' : undefined} disabled={matched.includes(word.word) || complete} aria-label={kind === 'pairs' ? `${position + 1}번째 카드${visible ? ` ${word.ko}` : ''}` : word.ko} onClick={() => kind === 'pairs' ? flip(position) : catchWord(word)}>{visible ? <KidsFigure word={word} size={110} /> : <span className="play-card-back" aria-hidden="true">?</span>}{kind === 'fishing' && <Fish size={28} aria-hidden="true" />}{matched.includes(word.word) && <Check size={30} aria-hidden="true" />}{matched.includes(word.word) && <PlayBurst pieces={8} />}</button> })}
    </div><p className="kids-sr" role="status">{complete ? '그림을 모두 만났어요. 다시 놀아도 좋아요.' : miss ? '소리를 다시 듣고 찾아요.' : '그림과 소리를 만나며 놀아요.'}</p>
    {complete && <div className="play-exposure-finish">
      <PlayBurst big />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="play-ghost-pip" src="/kids/pip-pose-cheer.webp" alt="" width={110} height={110} />
      <p className="play-ghost-title break-keep" aria-hidden="true">다 찾았어요!</p>
      <PlayGift mode={`exposure-${kind}`} play={play} />
      <button className="kids-button play-ghost-again" aria-label="같은 놀이 다시 하기" onClick={restart}><RotateCcw size={30} aria-hidden="true" /><span className="break-keep" aria-hidden="true">한 번 더!</span></button>
    </div>}
  </div>
}
