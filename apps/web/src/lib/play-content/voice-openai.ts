// apps/web/src/lib/play-content/voice-openai.ts
// 37차 OpenAI TTS(gpt-4o-mini-tts · cedar) 덮어쓰기 색인 — 섬 3~6 코스 소리 · 섬 4~6 문장 낭독(게시판 §89 · §90) · 섬 1·2 지금 앱 소리(§92 · 개발 전용).
// 색인 voice-openai-r37.json 은 scripts/play/sound/r37/build-override.mjs 가 연결 표(map-c3~c6 · map-n4~n6)에서 만든다(주소 · 초 · 해시만).
// - 앱 경로가 색인 swap 에 있으면 개발 Storage 의 cedar 클립 주소를 튼다(옛 Gemini · SAPI 파일보다 먼저).
// - 받아 적기를 통과하지 못한 자리(silent)는 조용하다 — Gemini 파일로 돌아가지 않는다.
// - 쪽 소리는 새 파일을 만들지 않고 그 쪽 문장 클립을 차례로 잇는다(start = 앞 문장 초 + 문장 사이 쉼).
import index from './voice-openai-r37.json'
import g12Index from './voice-openai-g12.json'
import castIndex from './voice-openai-cast.json'
import { isProductionNodeEnv } from '@/lib/play-factory/audio-provenance'
import { NARRATION_SCHEMA, SENTENCE_GAP_SECONDS, sentenceKind, type BookNarrationV2, type NarrationClip } from './narration'

export interface OpenaiVoiceIndex {
  revision: string
  audio_source: 'openai_tts'
  provider: string
  model: string | null
  voice: string | null
  base: string
  swap: Record<string, string>
  seconds: Record<string, number>
  /** 책 → 문장 id → [클립(빠지면 null), 초, file_sha256, 글] */
  narr: Record<string, Record<string, [string | null, number, string | null, string]>>
  silent: string[]
  /** 63차 배역 색인(PLAY_FRIENDS === '1' · 운영 밖): 앱 경로 → 전체 주소. swap 보다 먼저 본다. */
  cast?: Record<string, { url: string; seconds: number }>
  /** 배역 색인의 주소 뿌리(isOpenaiClipUrl 이 함께 센다) */
  castBase?: string
}

/** 섬 1·2 지금 앱 소리 바꾸기(게시판 §92 · map-g12) — 개발 · 시험 환경 전용 색인. 빠진 152줄은 없다(옛 소리 그대로). */
export interface OpenaiDevIndex { swap: Record<string, string>; seconds: Record<string, number> }

/**
 * 환경별 색인: 개발 · 시험(NODE_ENV development · test)은 섬 1·2 cedar 를 더하고(섬 3~6 색인이 먼저),
 * 운영은 섬 3~6 색인만 — 발행된 섬 1 코스 소리는 새 판(PLAY_EDITION_UPGRADE_PATH) 전까지 바뀌지 않는다.
 */
export function openaiForEnv(base: OpenaiVoiceIndex, dev: OpenaiDevIndex, nodeEnv: string | undefined): OpenaiVoiceIndex {
  if (isProductionNodeEnv(nodeEnv)) return base
  return { ...base, swap: { ...dev.swap, ...base.swap }, seconds: { ...dev.seconds, ...base.seconds } }
}

export const OPENAI_VOICE_BASE = index as unknown as OpenaiVoiceIndex
export const OPENAI_VOICE_G12 = g12Index as unknown as OpenaiDevIndex
/** 63차 배역 색인(teacher = marin · 섬 1~3 이야기꾼 = coral) — build-override.mjs 가 cast/map 에서 만든다. swap 값 = '<목소리>/<클립>'. */
export interface OpenaiCastIndex { base: string; voices: Record<string, string>; swap: Record<string, string>; lines: Record<string, { clip: string; voice: string; role: string; island: number | null; seconds: number }>; seconds: Record<string, number> }
export const OPENAI_VOICE_CAST = castIndex as unknown as OpenaiCastIndex

/**
 * 배역 색인 얹기: PLAY_FRIENDS === '1' 이고 운영이 아닐 때만(발행된 섬 1 코스 소리는 그대로). 꺼지면 같은 객체를 그대로 돌려준다(지금과 같다).
 */
export function withCast(voice: OpenaiVoiceIndex, cast: OpenaiCastIndex, env: Record<string, string | undefined>): OpenaiVoiceIndex {
  if (env.PLAY_FRIENDS !== '1' || isProductionNodeEnv(env.NODE_ENV)) return voice
  const over: Record<string, { url: string; seconds: number }> = {}
  for (const [path, vc] of Object.entries(cast.swap)) over[path] = { url: `${cast.base}${vc}.wav`, seconds: cast.seconds[vc.split('/')[1]] ?? 0 }
  return { ...voice, cast: over, castBase: cast.base }
}

/** 말벗 한마디 · 등대지기 대사(키 friend/<이름>/<n> · keeper/...) 소리. 스위치가 꺼졌거나 운영이면 null. */
export function castLineAudio(key: string, cast: OpenaiCastIndex = OPENAI_VOICE_CAST, env: Record<string, string | undefined> = process.env): { url: string; seconds: number; audio_source: 'openai_tts' } | null {
  if (env.PLAY_FRIENDS !== '1' || isProductionNodeEnv(env.NODE_ENV)) return null
  const l = cast.lines[key]
  return l ? { url: `${cast.base}${l.voice}/${l.clip}.wav`, seconds: l.seconds, audio_source: 'openai_tts' } : null
}

export const OPENAI_VOICE = withCast(openaiForEnv(OPENAI_VOICE_BASE, OPENAI_VOICE_G12, process.env.NODE_ENV), OPENAI_VOICE_CAST, process.env)
const silentSet = new WeakMap<OpenaiVoiceIndex, Set<string>>()
const silentOf = (v: OpenaiVoiceIndex) => { let s = silentSet.get(v); if (!s) { s = new Set(v.silent); silentSet.set(v, s) } return s }

/** 앱 경로의 덮어쓰기: { url } = cedar 클립 · 'silent' = 조용한 자리 · null = 색인 밖(앞 판 그대로). */
export function openaiOverride(src: string, voice: OpenaiVoiceIndex = OPENAI_VOICE): { url: string; seconds: number; audio_source: 'openai_tts' } | 'silent' | null {
  const c = voice.cast?.[src]
  if (c) return { url: c.url, seconds: c.seconds, audio_source: 'openai_tts' }
  const clip = voice.swap[src]
  if (clip) return { url: `${voice.base}${clip}.wav`, seconds: voice.seconds[clip] ?? 0, audio_source: 'openai_tts' }
  return silentOf(voice).has(src) ? 'silent' : null
}

/** 색인이 그 경로를 맡는가(소리가 있거나 일부러 조용한 자리) — 파일 문턱에서 「있음」으로 센다. */
export function openaiCovers(src: string, voice: OpenaiVoiceIndex = OPENAI_VOICE): boolean {
  return openaiOverride(src, voice) !== null
}

/** 덮어쓰기 주소가 cedar 클립인가(실패해도 옛 녹음으로 돌아가지 않을 소리). */
export function isOpenaiClipUrl(url: string, voice: OpenaiVoiceIndex = OPENAI_VOICE): boolean {
  return url.startsWith(voice.base) || (!!voice.castBase && url.startsWith(voice.castBase))
}

/**
 * 책 하나의 문장 낭독(narration_v2 · clear 벌만)을 색인에서 만든다. 색인에 없는 책은 null.
 * 빠진 문장은 클립 없이 남는다(조용한 자리) · start 는 쪽 안에서 앞 문장들의 초 + 문장 사이 쉼.
 */
export function openaiNarrationV2(bookId: string, voice: OpenaiVoiceIndex = OPENAI_VOICE): BookNarrationV2 | null {
  const book = voice.narr[bookId]
  if (!book) return null
  const ids = Object.keys(book).sort((a, b) => {
    const [pa, sa] = a.slice(1).split('s').map(Number), [pb, sb] = b.slice(1).split('s').map(Number)
    return pa - pb || sa - sb
  })
  const at = new Map<number, number>()
  const sentences = ids.map(id => {
    const [clip, seconds, sha256, text] = book[id]
    const page = Number(id.slice(1, 3))
    const start = at.get(page) ?? 0
    const clear: NarrationClip & { audio_source: 'openai_tts' } | undefined = clip && sha256
      ? { url: `${voice.base}${clip}.wav`, sha256, seconds, model: voice.model ?? '', voice: voice.voice ?? '', style: 'clear', made_at: '2026-12-28', audio_source: 'openai_tts' }
      : undefined
    at.set(page, start + (clear ? seconds + SENTENCE_GAP_SECONDS : 0))
    return { id, page, text, speaker: 'narrator', ...(clear ? { clear } : {}), start: Math.round(start * 100) / 100 }
  })
  return {
    schema: NARRATION_SCHEMA,
    direction: {
      schema: NARRATION_SCHEMA, book_id: bookId, title: '', flavor: 'everyday', line: '', narrator: 'warm', pace: 'normal', characters: [],
      sentences: sentences.map(s => ({ id: s.id, page: s.page, text: s.text, say_text: s.text, kind: sentenceKind(s.text), speaker: 'narrator' })),
      refrains: [], say_as: [], grade: 'B', status: 'draft', drafted_by: 'auto',
    },
    sentences,
  }
}

/**
 * 꾸러미 elements 에 37차 낭독을 얹는다: narration_v2 를 cedar 문장 클립으로 바꾸고, 옛 쪽 소리(narration — Gemini 이음)는 뺀다.
 * 색인에 없는 책은 그대로 돌려준다. 순수 — 원래 객체를 고치지 않는다.
 */
export function withOpenaiNarration<T extends Record<string, unknown>>(elements: T, bookId: string, voice: OpenaiVoiceIndex = OPENAI_VOICE): T {
  const v2 = openaiNarrationV2(bookId, voice)
  if (!v2) return elements
  const rest: Record<string, unknown> = { ...elements }
  delete rest.narration
  return { ...rest, narration_v2: v2, narration_sets: ['clear'], audio_source: 'openai_tts' } as unknown as T
}
