// apps/web/src/lib/play-content/today-book-shelf.ts
/**
 * 승인된 책 꾸러미(play_book_bundles) → 오늘의 책(TodayBook). 순수 함수 — 서버 읽기는 app/kids/_data/today-book-server.ts.
 * 받는 조건(§6·§8): 꾸러미 status='approved', elements.level(섬 1~6), 오늘의 책 재료(낭독 소리·쪽별 글·내용 질문 3개)가 모두 있고
 * 쪽마다 삽화(library_books.illustrations)가 있을 것. 하나라도 없으면 그 책은 오늘의 책 후보가 아니다(재고 패널에 부족으로 보인다).
 * 섬 1~2 의 「그림으로 이해되는 책」 표시는 elements.picture_led === true(큐레이터 표시, DB 변경 없음).
 */
import { bundleMaterials, checkWordlessLayer, readSeries, readWordCount, type PlayBookBundleElements } from '@/lib/play-factory/book-bundle'
import spreads from './biryani-spreads.json'
import { listenVoiceSet, readNarrationV2 } from './narration'
import { materialReadiness, type BookQuestion } from './motto'
import { readDevGates, readReadAloudLayer, readSoloReadLayer, type SoloReadLayer } from '@/lib/play-factory/open-book-gate'
import { readPremeetSplit } from '@/lib/play-factory/premeet-split'
import { validRetellScenes, type ReaderClip, type TodayBook } from './book-reads'
import { wordClipSrc } from './voice'
import { normalizeQuotes } from './word-tokens'

export interface ShelfBundleRow {
  book_id: string
  revision?: number
  status: string
  /** word_count·series·narration_sets 는 계약 판 8·9 선택 칸 — 읽기는 readWordCount·readSeries·readNarrationSets(꼴이 맞지 않으면 없는 것). */
  elements: Partial<PlayBookBundleElements> & { picture_led?: unknown; word_count?: unknown; series?: unknown; narration_sets?: unknown }
}
export interface ShelfBook {
  cover_image_url?: string | null
  id: string
  title: string
  author?: string | null
  illustrations: { url?: string; alt?: string; idx?: number }[]
}

/**
 * 개발에서 열리는 책(계약 판 9 §27 loadDevOpenBooks — 승인 또는 release:'dev' 꾸러미) id. 개발 환경의 서버만 채운다(운영·시험은 비어 있다).
 * 이 책들은 승인 전 꾸러미(release:'dev')여도 오늘의 책 후보가 된다 — 다른 재료 조건은 그대로.
 */
/** sea: 열린 바다 책장(56차) — 혼자 읽기 소리 없는 책을 쓰임 구간 'open' 으로 고른다. 없으면 섬 오늘의 책(그 섬 구간이 든 책만). */
export interface ShelfOptions { devOpen?: ReadonlySet<string>; sea?: boolean }
const SOLO_BAND_OF_LEVEL: Record<number, string> = { 1: '1-2', 2: '1-2', 3: '3-4', 4: '3-4', 5: '5-6', 6: '5-6' }

/** 꾸러미 하나 → 오늘의 책. 조건을 못 채우면 null. */
export function bundleToTodayBook(row: ShelfBundleRow, book: ShelfBook | undefined, options: ShelfOptions = {}): TodayBook | null {
  if ((row.status !== 'approved' && !options.devOpen?.has(row.book_id)) || !book || book.id !== row.book_id) return null
  const e = row.elements ?? {}
  const level = e.level
  if (!Number.isInteger(level) || level! < 1 || level! > 6) return null
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  // V2 연출표는 글 없는 삽화를 빼고 낭독 쪽을 매긴다. 기존 판은 원서 순번 그대로다.
  const v2 = readNarrationV2(e)
  // 계약 판 11 §29(9차): 내용 질문 셋(motto_questions)이 없는 읽어 줄 책은 관문을 통과한 읽어 주기 층 질문을 쓴다(개발 열림 책만).
  const layerQuestions = !e.motto_questions && options.devOpen?.has(row.book_id) ? readAloudLayerQuestions(e, sorted, v2?.sentences ?? []) : []
  const materials = bundleMaterials(e)
  const readiness = materialReadiness(materials)
  // 56차 §69: 혼자 읽기 관문으로 개발 발행된 책(낭독 없음)은 소리 없는 쪽으로 — 개발 열림 책만, 운영은 이 길이 없다.
  // 낭독이 덜 찬 옛 narration 칸이 남은 책도 있어(열린 바다 21권) 「낭독 빠짐」이 아니라 개발 발행 관문(solo_read 만 · read_aloud 없음)으로 가른다.
  const gates = readDevGates(e)
  const soloGate = gates.includes('solo_read') && !gates.includes('read_aloud')
  const solo = !e.motto_questions && options.devOpen?.has(row.book_id) && (soloGate || readiness.missing.includes('narration')) ? readSoloReadLayer(e) : null
  if (solo) return solo.bands.includes(options.sea ? 'open' : SOLO_BAND_OF_LEVEL[level!]) ? silentTodayBook(row, book, e, sorted, solo, level!) : null
  const ready = layerQuestions.length ? !readiness.missing.includes('narration') && !readiness.missing.includes('page_words') : readiness.today
  if (!ready) return null
  let ills = v2 ? sorted.filter(ill => ill.alt?.trim()) : sorted
  if (v2 && e.wordless) {
    if (checkWordlessLayer(e.wordless, { pageCount: sorted.length, bookTexts: sorted.map(i => i.alt ?? '') }).length) return null
    // 글 없는 원서는 검수된 장면 설명만 읽는다. 표지·로고가 낭독 쪽을 밀지 않게 한다.
    ills = e.wordless.scenes.map(s => ({ ...sorted[s.illustration], alt: s.describe_en }))
    if (ills.length !== e.page_words?.length || ills.some((ill, i) =>
      e.page_words?.find(p => p.page === i + 1)?.text !== ill.alt)) return null
  } else if (v2 && book.id === spreads.bookId) {
    // 이 판은 표지 뒤 글과 맞은편 그림이 한 장면이다. 다른 판에는 적용하지 않는다.
    if (sorted.length !== spreads.files.length || sorted.some((ill, i) =>
      ill.url?.split('/').pop() !== spreads.files[i] || !!ill.alt?.trim() !== (i === 0 || i % 2 === 1))) return null
    ills = ills.map((ill, i) => i === 0 ? ill : { ...ill, url: sorted[i * 2].url })
  }
  const clip = (c?: ReaderClip) => c && /^https?:\/\//.test(c.url) && Number.isFinite(c.seconds)
    ? { url: c.url, sha256: c.sha256, seconds: c.seconds } : null
  // 계약 판 9 §25: 이야기 벌이 모든 문장에 없으면 듣기도 또렷한 벌 — 한 책 안에서 두 목소리를 섞지 않는다.
  const storyOk = listenVoiceSet(e) !== 'clear'
  const narration = new Map((e.narration ?? []).map(item => [item.page, item.audio]))
  const pages = [...(e.page_words ?? [])].sort((a, b) => a.page - b.page).map(item => {
    const ill = ills[item.page - 1]
    if (!ill?.url) return null
    const voice = v2?.sentences.filter(s => s.page === item.page).map(s => ({ text: s.text, story: storyOk ? clip(s.story) : null, clear: clip(s.clear) }))
    // 문장 내용이 다르거나 누락된 낭독을 이어 붙여 다른 본문을 들려주지 않는다.
    const clean = (text: string) => text.trim().replace(/\s+/g, ' ')
    const complete = voice?.length && voice.every(v => v.story || v.clear) &&
      clean(voice.map(v => v.text).join(' ')) === clean(item.text)
    // 쪽 낭독(옛 칸)이 없어도 문장 낭독이 그 쪽 글을 다 덮으면 읽어 줄 수 있다(9차 — 자체 이야기는 쪽 낭독이 일부 쪽만 있다). 그 쪽 소리 = 첫 문장 클립.
    const audio = narration.get(item.page) ?? (complete ? (voice![0].clear ?? voice![0].story)?.url : undefined)
    if (!audio) return null
    return { image: ill.url, imageAlt: ill.alt?.trim() || `${book.title} ${item.page}쪽`, text: item.text, audio, ...(complete ? { voice } : {}) }
  })
  if (!pages.length || pages.some(page => !page)) return null
  if (level! <= 2 && v2?.sentences.length && pages.some(page => !page?.voice || page.voice.some(s => !s.clear))) return null
  const wordCount = readWordCount(e)
  const series = readSeries(e)
  const premeetSplit = readPremeetSplit(e)
  const premeet = premeetSplit.words.map(word => word.word).filter(Boolean).slice(0, 20)
  const names = shelfNames(premeetSplit.names)
  // §35 hasClear: 모든 쪽에 문장 낭독이 있고 모든 문장의 또렷한 벌(clear)이 쓸 수 있는 클립이다.
  const clearComplete = pages.every(page => page!.voice?.length && page!.voice.every(sentence => sentence.clear !== null))
  // 미리 만나기 재료(10차): 장면 쪽 = 그 쪽 글 번호(page_words.page)의 pages 위치. 판 11 §29 point_only 낱말은 소리 없이 그림만.
  const pageNumbers = [...(e.page_words ?? [])].sort((a, b) => a.page - b.page).map(item => item.page)
  const pageTexts = (e.page_words ?? []).map(item => item.text ?? '')
  const pointOnly = new Set((readReadAloudLayer(e)?.point_only ?? []).map(word => word.toLowerCase()))
  const meetWords = premeetSplit.words.flatMap(w => {
    const page = pageNumbers.indexOf(w.page)
    if (!w.word || page < 0) return []
    const sound = pointOnly.has(w.word.toLowerCase()) ? null : w.read_as ? wordClipSrc(w.clips?.[1]) : (wordClipSrc(w.clips?.[0]) ?? wordClipSrc(w.clips?.[1]))
    return [{ word: meetDisplayWord(w.word, pageTexts), page, sound }]
  }).slice(0, 20)
  return {
    id: row.book_id,
    revision: row.revision ?? 1,
    title: book.title,
    level: level!,
    cover: book.cover_image_url || pages[0]!.image,
    pages: pages as TodayBook['pages'],
    questions: layerQuestions.length ? layerQuestions : e.motto_questions!,
    ...(layerQuestions.length && !Array.isArray(e.motto_questions) ? { layerQuestions: true as const } : {}),
    ...(e.guardian ? { guardian: e.guardian } : {}),
    // 읽어 주기 층은 관문 ⑦(글·그림 대조 두 AI 일치)을 지났다 — 섬 1~2 「그림으로 이해되는 책」과 같은 자격.
    ...(e.picture_led === true || layerQuestions.length ? { pictureLed: true } : {}),
    ...(wordCount !== null && wordCount <= 100000 ? { wordCount } : {}),
    ...(series && series.id.length <= 120 ? { series: { id: series.id, order: series.order } } : {}),
    ...(typeof book.author === 'string' && book.author.trim() ? { author: book.author.trim() } : {}),
    ...(premeet.length ? { premeet } : {}),
    ...(names.length ? { names } : {}),
    ...(clearComplete ? { clearComplete: true } : {}),
    ...(meetWords.length ? { meetWords } : {}),
    ...retellMaterials(e),
  }
}

/**
 * 56차 §69 — 혼자 읽기 층(elements.solo_read)으로 개발 발행된 책을 소리 없이 오늘의 책으로.
 * 쪽 = 글 있는 삽화(word_count_basis.excluded 뺌) · 소리 '' · 질문 = 층 질문, 물음 글 = 근거 문장(영어 · 쪽 글에 그대로 있을 때만) ·
 * 정답 판정 자리(layer)는 읽어 주기 층 질문과 같은 모양. 글 없는 쪽·그림 없는 쪽이 하나라도 있으면 null(판정과 다른 책을 보이지 않는다).
 */
function silentTodayBook(row: ShelfBundleRow, book: ShelfBook, e: ShelfBundleRow['elements'], sorted: readonly { url?: string; alt?: string }[], layer: SoloReadLayer, level: number): TodayBook | null {
  const basis = (e as { word_count_basis?: { excluded?: unknown } }).word_count_basis
  const excluded = new Set(Array.isArray(basis?.excluded) ? basis.excluded.filter((n): n is number => Number.isInteger(n)) : [])
  const http = (url?: string) => typeof url === 'string' && /^https?:\/\//.test(url)
  if (sorted.some(ill => !http(ill.url))) return null
  const kept = sorted.map((ill, index) => ({ ill, index })).filter(({ ill, index }) => !excluded.has(index) && ill.alt?.trim())
  if (!kept.length) return null
  const pages = kept.map(({ ill }, i) => ({ image: ill.url!, imageAlt: `${book.title} ${i + 1}`, text: normalizeQuotes(ill.alt!.trim()), audio: '' }))
  const clean = (text: string) => normalizeQuotes(text).trim().replace(/\s+/g, ' ')
  const bookText = clean(pages.map(page => page.text).join(' ')).toLowerCase()
  const questions: BookQuestion[] = []
  for (const [index, q] of layer.questions.entries()) {
    if (!q || !Array.isArray(q.choices) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) continue
    const prompt = typeof q.evidence?.quote === 'string' ? clean(q.evidence.quote) : ''
    if (!prompt || prompt.length > 160 || !bookText.includes(prompt.toLowerCase())) continue
    const choices = q.choices.map(i => sorted[i]).map((ill, i) => ill?.url && http(ill.url) ? { image: ill.url, imageAlt: `picture ${i + 1}` } : null)
    if (choices.length < 2 || choices.length > 4 || choices.some(choice => !choice)) continue
    const ok = choices as { image: string; imageAlt: string }[]
    questions.push({ promptAudio: '', prompt, choices: ok, answer: ok[q.answer].image, layer: { index, choices: [...q.choices] } })
  }
  if (!questions.length) return null
  const premeetSplit = readPremeetSplit(e)
  const premeet = premeetSplit.words.map(word => word.word).filter(Boolean).slice(0, 20)
  // 58차: 소리 없는 책도 이름(premeet.names)을 싣는다 — 빠지면 이름이 모르는 낱말로 세어졌다(§33 · 소리 있는 책과 같은 셈).
  const names = shelfNames(premeetSplit.names)
  const wordCount = readWordCount(e)
  const series = readSeries(e)
  return {
    id: row.book_id,
    revision: row.revision ?? 1,
    title: book.title,
    level,
    cover: book.cover_image_url || pages[0].image,
    pages,
    questions,
    layerQuestions: true,
    pictureLed: true,
    silent: true,
    ...(wordCount !== null && wordCount <= 100000 ? { wordCount } : {}),
    ...(series && series.id.length <= 120 ? { series: { id: series.id, order: series.order } } : {}),
    ...(typeof book.author === 'string' && book.author.trim() ? { author: book.author.trim() } : {}),
    ...(premeet.length ? { premeet } : {}),
    ...(names.length ? { names } : {}),
  }
}

/** 계약 판 14 §34: 이름 = premeet.names(칸 없거나 비면 이름 없음) · 앞뒤 공백 뺌 · 같은 이름 한 번 · 원래 글꼴은 미리 만나기에, 셈은 소문자로. */
function shelfNames(raw: readonly string[]): string[] {
  const seen = new Set<string>()
  return raw.map(name => name.trim()).filter(name => name && name.length <= 40 && !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase())).slice(0, 12)
}

/**
 * 보완 10.3 다시 말하기 재료(읽기 매핑만): 그림 3장(들여온 책은 그 책의 http 그림) · 문형 1~2 · 허용 문장 ≤12.
 * 꼴이 맞지 않는 칸은 옮기지 않는다 — 화면은 그 걸음을 뺀다(retellStepsFor). 다른 칸·읽기 기록은 그대로.
 */
export function retellMaterials(e: Pick<ShelfBundleRow['elements'], 'retell' | 'patterns' | 'allowed_sentences'>): Pick<TodayBook, 'retell' | 'patterns' | 'allowedSentences'> {
  const retell = validRetellScenes(e.retell) ? e.retell.map(scene => ({ image: scene.image, imageAlt: scene.imageAlt.trim(), keywords: [...scene.keywords] })) : null
  const patterns = Array.isArray(e.patterns) && e.patterns.length >= 1 && e.patterns.length <= 2 && e.patterns.every(p => typeof p?.frame === 'string' && p.frame.length <= 120 && p.frame.split('___').length === 2 && Array.isArray(p.slot) && p.slot.length > 0 && p.slot.every(item => typeof item === 'string'))
    ? e.patterns.map(p => ({ frame: p.frame, slot: [...p.slot] })) : null
  const allowed = Array.isArray(e.allowed_sentences) ? e.allowed_sentences.filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && item.length <= 120).slice(0, 12) : []
  return { ...(retell ? { retell } : {}), ...(patterns ? { patterns } : {}), ...(patterns && allowed.length ? { allowedSentences: allowed } : {}) }
}

/**
 * 개발에서 열리는 책의 승인 전 최신 개정 행을 승인 행 앞에 둔다 — 열림 판정(loadDevOpenBooks)이 본 개정과 같은 판을 쓰게.
 * devRows 가운데 devOpen 에 없는 책·승인 개정보다 옛 행은 버린다. 같은 책의 최신 개정만(개정 번호가 큰 것).
 */
/**
 * 미리 만나기에 보일 낱말 꼴(15차): 쪽 글에서 늘 대문자로 시작하고 문장 첫머리가 아닌 자리에도 그렇게 나오면 이름(예: Pip)으로 보고 그 꼴을 쓴다.
 * 그 밖에는 소문자 — 아는 낱말 대조는 planStoryMeet 가 소문자로 한다.
 */
export function meetDisplayWord(word: string, pageTexts: readonly string[]): string {
  const lower = word.toLowerCase()
  let capitalMidSentence = false
  for (const text of pageTexts) {
    // 겉 낱말 — 보이는 꼴 찾기라 줄임꼴은 한 낱말. 굽은 따옴표는 같은 길이로 곧은 ' 로 바꿔 자리(index)가 그대로다.
    for (const match of normalizeQuotes(text).matchAll(/[A-Za-z]+(?:'[A-Za-z]+)?/g)) {
      if (match[0].toLowerCase() !== lower) continue
      if (match[0][0] !== match[0][0].toUpperCase()) return lower
      const before = text.slice(0, match.index).trimEnd()
      if (before && !/[.!?]["')\]]?$/.test(before)) capitalMidSentence = true
    }
  }
  return capitalMidSentence ? lower[0].toUpperCase() + lower.slice(1) : lower
}

export function withDevOpenRows(rows: readonly ShelfBundleRow[], devRows: readonly ShelfBundleRow[], devOpen: ReadonlySet<string>): ShelfBundleRow[] {
  // 승인 개정보다 옛 개발 행은 쓰지 않는다(승인 판이 더 새것이면 그것이 최신).
  const approvedRevision = new Map<string, number>()
  for (const row of rows) if (row.status === 'approved') approvedRevision.set(row.book_id, Math.max(approvedRevision.get(row.book_id) ?? 0, row.revision ?? 1))
  const latest = new Map<string, ShelfBundleRow>()
  for (const row of devRows) {
    if (!devOpen.has(row.book_id) || (row.revision ?? 1) <= (approvedRevision.get(row.book_id) ?? 0)) continue
    const current = latest.get(row.book_id)
    if (!current || (row.revision ?? 1) > (current.revision ?? 1)) latest.set(row.book_id, row)
  }
  return [...latest.values(), ...rows]
}

/** 꾸러미 목록 → 오늘의 책 목록. 같은 책은 처음 것(호출 쪽이 최신 개정 먼저 정렬)만. */
export function todayBookShelf(rows: readonly ShelfBundleRow[], books: readonly ShelfBook[], options: ShelfOptions = {}): TodayBook[] {
  const byId = new Map(books.map(book => [book.id, book]))
  const seen = new Set<string>()
  const out: TodayBook[] = []
  for (const row of rows) {
    if (seen.has(row.book_id)) continue
    const book = bundleToTodayBook(row, byId.get(row.book_id), options)
    // 승인 전(개발 열림) 행이 재료 부족으로 빠지면 그 책의 승인 행으로 지금처럼 이어 본다. 승인 행은 앞과 같이 처음 것만.
    if (book || row.status === 'approved') seen.add(row.book_id)
    if (book) out.push(book)
  }
  return out
}

/**
 * 읽어 주기 층(§29) 질문 → 오늘의 책 그림 고르기. 질문 한국어 글은 소리로 만들지 않으므로(보호자·화면용) 아이에게는
 * 근거 문장(evidence.quote)의 또렷한 벌 클립을 들려주고 그 문장의 그림을 고르게 한다. 근거 문장 클립·삽화가 없으면 그 질문은 뺀다.
 */
export function readAloudLayerQuestions(e: unknown, sorted: readonly { url?: string; alt?: string }[], sentences: readonly { page?: number; text: string; clear?: { url: string } | null }[]): BookQuestion[] {
  const layer = readReadAloudLayer(e)
  if (!layer) return []
  const clean = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()
  const out: BookQuestion[] = []
  for (const [index, q] of layer.questions.entries()) {
    if (!q || !Array.isArray(q.choices) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) continue
    const quote = typeof q.evidence?.quote === 'string' ? clean(q.evidence.quote) : ''
    const evidencePage = Number.isInteger(q.evidence?.illustration) ? q.evidence.illustration + 1 : null
    const clips = quote ? sentences.filter(sentence => (sentence.page === undefined || sentence.page === evidencePage) && quote.includes(clean(sentence.text)) && sentence.clear?.url).map(sentence => sentence.clear!.url) : []
    const choices = q.choices.map(index => sorted[index]).map((ill, i) => ill?.url ? { image: ill.url, imageAlt: ill.alt?.trim() || `picture ${i + 1}` } : null)
    if (!clips.length || choices.length < 2 || choices.length > 4 || choices.some(choice => !choice)) continue
    // 근거가 두 문장이면 마지막 문장 클립을 질문 소리로 쓴다(근거 쪽에만 있는 문장 — 같은 글의 다른 쪽 문장은 위에서 뺐다).
    const ok = choices as { image: string; imageAlt: string }[]
    // 16차: 앱이 질문을 빼면 앱 번호와 층 위치가 달라진다 — 서버 함수 판정용으로 층 위치와 원래 삽화 번호를 싣는다.
    out.push({ promptAudio: clips[clips.length - 1], choices: ok, answer: ok[q.answer].image, layer: { index, choices: [...q.choices] } })
  }
  return out
}
