// apps/web/src/lib/play-content/play-edition.ts
// 섬 판(edition) — 발행 꾸러미(play_content_bundles) 새 revision 에 붙는 `edition` 칸 읽기와 적용(순수 함수).
// 새 판 길(docs/vocaflow-2.0/PLAY_EDITION_UPGRADE_PATH.md): 옛 꾸러미 행을 덮지 않고 같은 id 의 새 revision 을 만든다.
//  - 쪽 그림(art): 책 id · 그림 순번 · 쪽 글 sha256 이 모두 맞을 때만 그 쪽 주소를 판의 새 그림으로 바꾼다(글이 바뀐 쪽은 옛 그림).
//  - 물음(questions): 읽어 주기 층(read_aloud) 첫 물음을, 판이 바꾸는 옛 물음(replaces_sha256)이 그대로일 때만 바꾼다.
//  - 소리(voice): 지도 이름(map)과 그 지도의 앱 경로 → 클립. 판이 지도 이름으로 소리를 고른다 — 목소리를 바꾸면 지도와 판 revision 이 바뀐다.
//  - 이어 하기: 코스 · 유닛 · 퀴즈 id 와 revision 은 옛 판과 같다(editionIdMap 이 확인한다). 아이 기록은 그 id 로 묶여 있어 그대로 이어진다.
import { createHash } from 'node:crypto'

export interface EditionArtPage { idx: number; text_sha256: string; src: string; sha256: string }
export interface EditionQuestion { story: string; replaces_sha256: string; question: { answer: number; choices: number[]; prompt_ko: string; evidence: { basis: 'text'; quote: string; illustration: number } } }
export interface EditionVoice { map: string; map_sha256: string; base: string; swap: Record<string, string>; seconds: Record<string, number> }
export interface PlayEdition {
  id: string
  revision: number
  channel: 'dev'
  islands: string[]
  base: { bundle: string; revision: string; manifest_sha256: string }
  art: { books: Record<string, { story: string; pages: EditionArtPage[] }> }
  questions: { books: Record<string, EditionQuestion> }
  voice: EditionVoice
}

const HEX64 = /^[0-9a-f]{64}$/
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export const editionText = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'")
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : isObj(v) ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v)

/** 꾸러미 manifest 의 `edition` 칸 — 꼴이 틀리면 null(판 없음 = 옛 판 그대로). */
export function readPlayEdition(manifest: unknown): PlayEdition | null {
  const e = isObj(manifest) ? manifest.edition : undefined
  if (!isObj(e) || typeof e.id !== 'string' || !Number.isInteger(e.revision) || e.channel !== 'dev') return null
  const art = isObj(e.art) && isObj(e.art.books) ? e.art.books : null
  const questions = isObj(e.questions) && isObj(e.questions.books) ? e.questions.books : null
  const voice = isObj(e.voice) ? e.voice : null
  const base = isObj(e.base) ? e.base : null
  if (!art || !questions || !voice || !base || typeof voice.map !== 'string' || typeof voice.base !== 'string' || !isObj(voice.swap) || !isObj(voice.seconds)) return null
  for (const book of Object.values(art)) {
    if (!isObj(book) || !Array.isArray(book.pages) || book.pages.some(p => !isObj(p) || !Number.isInteger(p.idx) || !HEX64.test(String(p.text_sha256)) || !HEX64.test(String(p.sha256)) || typeof p.src !== 'string' || !/^https:\/\//.test(p.src))) return null
  }
  return e as unknown as PlayEdition
}

type Ill = { url?: string; alt?: string; idx?: number } & Record<string, unknown>

/** 책 쪽 그림에 판을 입힌다 — 순번(idx)과 쪽 글이 맞는 쪽만. 바뀐 쪽 수도 돌려준다. */
export function editionIllustrations<T extends Ill>(bookId: string, ills: readonly T[], edition: PlayEdition | null): { illustrations: T[]; swapped: number } {
  const book = edition?.art.books[bookId]
  if (!book) return { illustrations: [...ills], swapped: 0 }
  let swapped = 0
  const illustrations = ills.map(ill => {
    const page = book.pages.find(p => p.idx === (ill.idx ?? -1))
    if (!page || !ill.url || sha(editionText(ill.alt ?? '')) !== page.text_sha256) return ill
    swapped++
    return { ...ill, url: page.src, sha256: page.sha256 }
  })
  return { illustrations, swapped }
}

/** 읽어 주기 층 첫 물음을 판의 새 물음으로 — 옛 물음이 판이 본 것과 같을 때만(다른 판에서 이미 고쳤으면 그대로). */
export function editionElements<E extends Record<string, unknown>>(bookId: string, elements: E, edition: PlayEdition | null): E {
  const q = edition?.questions.books[bookId]
  const layer = elements.read_aloud
  if (!q || !isObj(layer) || !Array.isArray(layer.questions) || !layer.questions.length) return elements
  if (sha(stable(layer.questions[0])) !== q.replaces_sha256) return elements
  return { ...elements, read_aloud: { ...layer, questions: [q.question, ...layer.questions.slice(1)] } }
}

/** 판의 소리 지도 → 앱 경로별 클립 주소 · 초. 지도에 없는 경로는 null(옛 소리 그대로). */
export function editionVoiceClip(edition: PlayEdition | null, appPath: string): { url: string; seconds: number } | null {
  const rel = edition?.voice.swap[appPath]
  if (!edition || !rel) return null
  return { url: `${edition.voice.base}${rel}.wav`, seconds: edition.voice.seconds[appPath] ?? 0 }
}

interface Addressed { id: string; revision: string }
interface BundleLike { courses: readonly (Addressed & { unitId?: string })[]; units: readonly { id: string; quizId: string; courseIds: readonly string[] }[]; quizzes: readonly Addressed[] }
export interface EditionIdMap { courses: Record<string, string>; units: Record<string, string>; quizzes: Record<string, string>; changed: string[] }

/**
 * 옛 판 → 새 판 주소 지도(코스 `id@revision` · 유닛 id · 퀴즈 `id@revision`). 새 판이 옛 주소를 하나라도 잃거나 바꾸면 changed 에 적는다.
 * 아이 기록(끝낸 코스 · 배정 · 낱말 기억 · 영수증 · 보호자 확인)은 이 주소로 묶여 있으므로 changed 가 비어야 이어진다.
 */
export function editionIdMap(base: BundleLike, next: BundleLike): EditionIdMap {
  const key = (a: Addressed) => `${a.id}@${a.revision}`
  const courses: Record<string, string> = {}
  const units: Record<string, string> = {}
  const quizzes: Record<string, string> = {}
  const changed: string[] = []
  for (const c of base.courses) {
    const n = next.courses.find(x => x.id === c.id)
    if (n && n.revision === c.revision && n.unitId === c.unitId) courses[key(c)] = key(n)
    else changed.push(`course ${key(c)}`)
  }
  for (const u of base.units) {
    const n = next.units.find(x => x.id === u.id)
    if (n && n.quizId === u.quizId && n.courseIds.join() === u.courseIds.join()) units[u.id] = n.id
    else changed.push(`unit ${u.id}`)
  }
  for (const q of base.quizzes) {
    const n = next.quizzes.find(x => x.id === q.id)
    if (n && n.revision === q.revision) quizzes[key(q)] = key(n)
    else changed.push(`quiz ${key(q)}`)
  }
  return { courses, units, quizzes, changed }
}
