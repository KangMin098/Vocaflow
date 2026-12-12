// apps/web/src/lib/play-video-sources/lesson.ts
//
// **Play 열린 영상 수업 — 승인된 외부 영상 위에 얹는 학습 층(순수 계약).**
//
// 영상은 원본 그대로(as_is) 또는 학습판 덧입히기(overlay)로만 쓴다. 학습 층은
//   · 장면 자막(cue): 시각 구간 + 쉬운 영어 문장 + 그 문장에 실제로 들어 있는 V0 낱말
//   · 멈춤 질문(stop): 영상이 멈추고 「무엇이 보여요?」에 낱말 셋 중 하나를 고른다 — 정답은 미리 저작
// 로 이뤄진다. 고르기·다시 보기는 숙달·점수에 산입하지 않는다(탐색/클릭 숙달 산입 금지).
// 낱말이 V0 핵심·kid_safe 인지는 서버(`lesson-server.ts`)가 DB 로 다시 확인한다 — 여기서는 형식만.
// DB·node 모듈 접근 없음(화면과 서버가 같은 검증을 쓴다).

export interface LessonStop {
  /** 한국어 물음(아이에게 보이는 글) */
  prompt: string
  /** 서로 다른 낱말 셋 */
  choices: string[]
  /** choices 중 하나이며 이 장면 자막의 낱말 */
  answer: string
}

export interface LessonCue {
  id: string
  atSec: number
  endSec: number
  /** 쉬운 영어 문장 하나(장면 자막) */
  caption: string
  /** 자막에 실제로 들어 있는 학습 낱말 */
  words: string[]
  stop?: LessonStop
}

export interface LessonMedia {
  bucket: 'video'
  path: string
  sha256: string
  bytes: number
  mime: 'video/mp4'
  durationSec: number
  width: number
  height: number
  poster: { path: string; sha256: string }
  /** 공식 원천에서 받은 원본(재현·감사용) */
  original: { url: string; sha256: string; bytes: number }
}

export interface LessonDraft {
  slug: string
  /** 아이에게 보이는 한국어 제목 */
  titleKo: string
  media: LessonMedia
  cues: LessonCue[]
  /** 영상 끝 크레디트(승인된 후보의 출처 표기와 같아야 한다) */
  credits: string
}

const SLUG = /^ov-[a-z0-9][a-z0-9-]{1,58}$/
const WORD = /^[a-z][a-z'-]{0,39}$/
const SHA = /^[a-f0-9]{64}$/
const PATH = /^play-open\/[a-z0-9-]{1,80}\/[a-f0-9]{64}\.(mp4|jpg)$/

function fail(message: string): never { throw new Error(message) }

function plainText(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') fail(`${label}이(가) 필요합니다.`)
  const v = value.trim()
  if (v.length < min || v.length > max) fail(`${label}은(는) ${min}~${max}자입니다.`)
  if (/[<>]/.test(v)) fail(`${label}에 꺾쇠 기호를 쓰지 않습니다.`)
  return v
}

/** 자막에 그 낱말이 「낱말 단위」로 들어 있는가(대소문자 무시). */
export function captionHasWord(caption: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z'])${escaped}([^a-z']|$)`, 'i').test(caption)
}

/** 학습 층이 쓰는 모든 낱말(자막 낱말 + 보기). 서버가 V0·kid_safe 를 확인할 목록. */
export function lessonWords(cues: readonly LessonCue[]): string[] {
  return [...new Set(cues.flatMap(cue => [...cue.words, ...(cue.stop?.choices ?? [])]))].sort()
}

function media(value: unknown): LessonMedia {
  const m = value as LessonMedia
  if (!m || typeof m !== 'object') fail('영상 파일 기록이 필요합니다.')
  if (m.bucket !== 'video' || m.mime !== 'video/mp4') fail('영상은 video 버킷의 mp4 여야 합니다.')
  if (typeof m.path !== 'string' || !PATH.test(m.path) || !m.path.endsWith('.mp4')) fail('영상 경로 형식을 확인하세요.')
  if (!SHA.test(String(m.sha256)) || !m.path.endsWith(`/${m.sha256}.mp4`)) fail('영상 경로는 파일 SHA-256 을 파일 이름으로 담아야 합니다.')
  if (!Number.isInteger(m.bytes) || m.bytes < 1 || m.bytes > 200 * 1024 * 1024) fail('영상 크기를 확인하세요(200MB 이하).')
  if (typeof m.durationSec !== 'number' || !(m.durationSec > 0) || m.durationSec > 1800) fail('영상 길이를 확인하세요(30분 이하).')
  if (!Number.isInteger(m.width) || !Number.isInteger(m.height) || m.width < 160 || m.height < 90 || m.width > 3840 || m.height > 2160) fail('영상 해상도를 확인하세요.')
  if (!m.poster || typeof m.poster.path !== 'string' || !PATH.test(m.poster.path) || !m.poster.path.endsWith('.jpg') || !SHA.test(String(m.poster.sha256)) || !m.poster.path.endsWith(`/${m.poster.sha256}.jpg`)) fail('포스터 기록을 확인하세요.')
  if (!m.original || typeof m.original.url !== 'string' || !m.original.url.startsWith('https://') || !SHA.test(String(m.original.sha256)) || !Number.isInteger(m.original.bytes) || m.original.bytes < 1) fail('공식 원본 기록(주소·SHA-256·크기)이 필요합니다.')
  return { bucket: 'video', path: m.path, sha256: m.sha256, bytes: m.bytes, mime: 'video/mp4', durationSec: m.durationSec, width: m.width, height: m.height, poster: { path: m.poster.path, sha256: m.poster.sha256 }, original: { url: m.original.url, sha256: m.original.sha256, bytes: m.original.bytes } }
}

/**
 * 수업 초안의 형식·구조 검증. 통과하면 정규화된 사본을 돌려준다.
 *   자막 3~16개 · 시간 순서·겹침 없음·영상 길이 안 · 각 자막 낱말 1~4개가 자막에 실제로 있음
 *   멈춤 질문 2개 이상 · 보기 셋 서로 다름 · 정답은 보기이자 그 자막의 낱말
 */
export function validateLessonDraft(input: unknown): LessonDraft {
  const d = input as LessonDraft
  if (!d || typeof d !== 'object') fail('수업 초안이 필요합니다.')
  if (typeof d.slug !== 'string' || !SLUG.test(d.slug)) fail('수업 ID는 ov- 로 시작하는 영문 소문자·숫자·- 입니다.')
  const titleKo = plainText(d.titleKo, '한국어 제목', 1, 40)
  const m = media(d.media)
  const credits = plainText(d.credits, '크레디트', 8, 600)
  if (!Array.isArray(d.cues) || d.cues.length < 3 || d.cues.length > 16) fail('장면 자막은 3~16개입니다.')
  const ids = new Set<string>()
  let previousEnd = 0
  const cues = d.cues.map((raw, index): LessonCue => {
    const c = raw as LessonCue
    if (!c || typeof c !== 'object') fail(`${index + 1}번 자막 형식을 확인하세요.`)
    if (typeof c.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(c.id) || ids.has(c.id)) fail(`${index + 1}번 자막 ID를 확인하세요(중복 불가).`)
    ids.add(c.id)
    if (typeof c.atSec !== 'number' || typeof c.endSec !== 'number' || !(c.atSec >= previousEnd) || !(c.endSec > c.atSec) || c.endSec > m.durationSec + 0.5) fail(`${index + 1}번 자막 시간이 순서·겹침·영상 길이를 벗어났습니다.`)
    if (c.endSec - c.atSec < 1.5) fail(`${index + 1}번 자막은 1.5초 이상 보여야 합니다.`)
    previousEnd = c.endSec
    const caption = plainText(c.caption, `${index + 1}번 자막`, 2, 80)
    if (!Array.isArray(c.words) || c.words.length < 1 || c.words.length > 4) fail(`${index + 1}번 자막 낱말은 1~4개입니다.`)
    const words = [...new Set(c.words.map(w => (typeof w === 'string' ? w.trim().toLowerCase() : '')))]
    if (words.some(w => !WORD.test(w))) fail(`${index + 1}번 자막 낱말 형식을 확인하세요.`)
    for (const w of words) if (!captionHasWord(caption, w)) fail(`${index + 1}번 자막에 「${w}」가 없습니다.`)
    let stop: LessonStop | undefined
    if (c.stop !== undefined && c.stop !== null) {
      const prompt = plainText(c.stop.prompt, `${index + 1}번 멈춤 물음`, 2, 40)
      if (!Array.isArray(c.stop.choices) || c.stop.choices.length !== 3) fail(`${index + 1}번 멈춤 보기는 셋입니다.`)
      const choices = c.stop.choices.map(w => (typeof w === 'string' ? w.trim().toLowerCase() : ''))
      if (choices.some(w => !WORD.test(w)) || new Set(choices).size !== 3) fail(`${index + 1}번 멈춤 보기는 서로 다른 낱말 셋입니다.`)
      const answer = typeof c.stop.answer === 'string' ? c.stop.answer.trim().toLowerCase() : ''
      if (!choices.includes(answer) || !words.includes(answer)) fail(`${index + 1}번 멈춤 정답은 보기이자 자막 낱말이어야 합니다.`)
      const distractorsInCaption = choices.filter(w => w !== answer && captionHasWord(caption, w))
      if (distractorsInCaption.length) fail(`${index + 1}번 오답 보기가 자막에 들어 있어 정답이 둘이 됩니다.`)
      stop = { prompt, choices, answer }
    }
    return { id: c.id, atSec: c.atSec, endSec: c.endSec, caption, words, ...(stop ? { stop } : {}) }
  })
  if (cues.filter(c => c.stop).length < 2) fail('멈춤 질문은 2개 이상입니다.')
  return { slug: d.slug, titleKo, media: m, cues, credits }
}

export type LessonStatus = 'in_review' | 'approved' | 'rejected' | 'published' | 'withdrawn'
export const LESSON_STATUS_LABEL: Record<LessonStatus, string> = { in_review: '검수 대기', approved: '검수 통과', rejected: '수정 필요', published: '제공 중', withdrawn: '제공 중지' }

/** 학습자에게 내보내는 모양(답은 함께 가지만 숙달에 쓰지 않는다). */
export interface PublishedOpenVideoLesson {
  id: string
  slug: string
  revision: number
  titleKo: string
  sourceName: string
  videoUrl: string
  posterUrl: string
  durationSec: number
  cues: LessonCue[]
  credits: string
  lessonSha256: string
}
