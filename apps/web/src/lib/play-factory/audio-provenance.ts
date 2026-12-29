// apps/web/src/lib/play-factory/audio-provenance.ts
/**
 * 소리 출처(provenance) 정본 — 소리 · 낭독 · 영상 낭독 자산마다 「누가 만든 소리인가」를 하나로 정하고,
 * 운영(prod) 꾸러미 · 운영 채널 manifest 에 권리가 확인되지 않은 소리가 들어가지 못하게 막는다. 순수 함수 · 쓰기 없음.
 *
 * 근거: docs/vocaflow-2.0/PLAY_RIGHTS_CHECK_R34.json — gemini_tts 운영 그대로 「아니오」(Gemini API 추가 약관
 * Age Requirements: 18세 미만 대상 앱의 일부로 쓰지 않는다) · story_videos 「아니오」(소리 = Gemini clear 낭독).
 * 결정 자리: docs/vocaflow-2.0/PLAY_M7_DECISIONS.md 맨 위 「소리 길 결정」.
 *
 * 개발(release 'dev' · NODE_ENV development)은 그대로 쓴다 — 이 관문은 운영 길에만 걸린다.
 * 모르는 출처는 운영에서 막는다(fail closed). sapi 는 막지 않지만 R34 판정이 「모름」이라 경고로 올린다.
 *
 * 58차(2026-12-28 10:47 사용자 결정 · PLAY_RUN_ORDER §9): 소리 길 = OpenAI TTS. 운영 꾸러미는 openai_tts · human · licensed 만 받는다.
 *   - 'publish'(기본 · 운영 승인 · 운영 꾸러미 검사 CLI): 받는 출처 목록(PRODUCTION_ALLOWED_SOURCES) 밖은 모두 막는다 — sapi 도 막힌다.
 *   - 'read'(운영 읽기 길 · 소리 색인): 이미 발행된 섬 1 꾸러미가 원래 녹음(sapi)으로 서 있으므로 Gemini · 모름만 막는다.
 *     섬 1 의 OpenAI 소리가 들어오면 읽기도 'publish' 로 올린다(M7 소리 길 결정 줄).
 *
 * 출처를 정하는 순서(어느 한 신호라도 Gemini 면 Gemini — 명시 칸으로 Gemini 소리를 풀 수 없다):
 *   ① 자산 객체 · 조상 객체의 명시 칸 audio_source(또는 값이 출처 이름인 source)
 *   ② 같은 객체 · 조상의 model / provider / voice / bucket(예: model 'gemini-3.8-flash-tts', voice 'Sulafat', voice 'Microsoft Zira Desktop')
 *   ③ 경로 규칙표 AUDIO_SOURCE_RULES(만든 도구별 자리)
 *   ④ 없으면 'unknown'
 */
import { bundleRelease, type PlayRelease } from './release-marker'

export const AUDIO_SOURCES = ['openai_tts', 'gemini_tts', 'sapi', 'human', 'licensed', 'unknown'] as const
export type AudioSource = (typeof AUDIO_SOURCES)[number]

/** 운영 꾸러미가 받는 출처(58차 소리 길 결정) — 이 밖은 운영 승인 · 운영 꾸러미 검사에서 막힌다. */
export const PRODUCTION_ALLOWED_SOURCES: readonly AudioSource[] = ['openai_tts', 'human', 'licensed']
/** 운영 읽기 길에서도 막는 출처 — Gemini(R34 아니오)와 모르는 출처(fail closed). */
export const PRODUCTION_BLOCKED_SOURCES: readonly AudioSource[] = ['gemini_tts', 'unknown']
/** 운영에서 막지는 않지만 경고로 올리는 출처 — R34 sapi 운영 그대로 「모름」(Microsoft 서면 확인 전). */
export const PRODUCTION_WARN_SOURCES: readonly AudioSource[] = ['sapi']

export interface AudioSourceRule { test: RegExp; source: AudioSource; why: string }

/**
 * 경로 규칙표 — 큰 생성 manifest(수천 줄)를 고쳐 쓰지 않고 자리로 출처를 정한다. 위에서부터 처음 맞는 규칙.
 * 새 소리 자리를 만들면 여기 한 줄을 더한다(더하지 않으면 운영에서 unknown 으로 막힌다).
 */
export const AUDIO_SOURCE_RULES: readonly AudioSourceRule[] = [
  { test: /\/play-book-audio\/openai\//, source: 'openai_tts', why: 'Storage play-book-audio/openai/<voice>/ (scripts/play/sound/openai-run-r37.mjs · OpenAI gpt-4o-mini-tts)' },
  { test: /\/kids\/media\/voice-g1\//, source: 'gemini_tts', why: 'voice-g1 원어 음성(scripts/kids/voice · Gemini TTS)' },
  { test: /\/kids\/media\/narr\//, source: 'gemini_tts', why: '책 낭독 두 벌(scripts/kids/voice/queue · Gemini TTS)' },
  { test: /\/play-book-audio\//, source: 'gemini_tts', why: 'Storage 낭독 버킷 play-book-audio(voice/queue/publish.mjs · Gemini TTS)' },
  { test: /\/play-story-anim\/|art-src\/game\/story-anim\//, source: 'gemini_tts', why: '보는 이야기 영상 — 소리 = Gemini clear 낭독 클립(R34 story_videos)' },
  { test: /\/kids\/media\/(curriculum|expansion|letters|letter-island|books|chants|sun-moon)\//, source: 'sapi', why: 'Windows SAPI(Zira · Heami) 생성 스크립트 scripts/kids/*.ps1' },
  { test: /\/kids\/media\/[a-z0-9-]+\/guide-[a-z0-9-]+\.wav$/, source: 'sapi', why: '한국어 안내 소리(scripts/kids/audio-todo/generate-guides.ps1 · Heami)' },
]

/** 소리를 품은 파일인가(소리 · 영상). 쿼리 · 조각은 무시. */
const MEDIA_RE = /\.(wav|mp3|m4a|ogg|oga|opus|aac|flac|webm|mp4|m4v|mov)(?:[?#].*)?$/i
export function isAudioAsset(value: unknown): value is string {
  return typeof value === 'string' && value.length < 2048 && MEDIA_RE.test(value.trim())
}

/** Gemini TTS 기본 제공 음성 이름(scripts/kids/voice/cast.json · narration.ts NARRATORS · CHARACTER_VOICES 에서 쓰는 것 포함). */
const GEMINI_VOICES = new Set(['achernar', 'achird', 'algenib', 'algieba', 'alnilam', 'aoede', 'autonoe', 'callirrhoe', 'charon', 'despina', 'enceladus', 'erinome', 'fenrir', 'gacrux', 'iapetus', 'kore', 'laomedeia', 'leda', 'orus', 'puck', 'pulcherrima', 'rasalgethi', 'sadachbia', 'sadaltager', 'schedar', 'sulafat', 'umbriel', 'vindemiatrix', 'zephyr', 'zubenelgenubi'])

/** 출처 신호(명시 칸 · model · provider · voice). 앞의 것이 먼저가 아니라 셋을 모두 모은다. */
interface Signals { explicit?: AudioSource; hinted?: AudioSource; gemini: boolean }

const asSource = (v: unknown): AudioSource | undefined => (typeof v === 'string' && (AUDIO_SOURCES as readonly string[]).includes(v) ? (v as AudioSource) : undefined)

/** Gemini 소리만 담는 Storage 버킷(규칙표의 버킷과 같다) — 영상 intake 처럼 객체 이름(v1/x.mp4)만 적고 버킷은 위에 둔 manifest 용. */
const GEMINI_BUCKETS = new Set(['play-book-audio', 'play-story-anim'])

function hintOf(model: unknown, provider: unknown, voice: unknown, bucket?: unknown): AudioSource | undefined {
  const m = `${typeof model === 'string' ? model : ''} ${typeof provider === 'string' ? provider : ''}`.toLowerCase()
  if (/gemini/.test(m)) return 'gemini_tts'
  // OpenAI 음성 이름(alloy · cedar …)은 흔한 낱말이라 이름만으로는 정하지 않는다 — provider · model 로만.
  // play-book-audio 버킷은 openai/ 아래에 OpenAI 소리도 담으므로(58차) provider · model 이 OpenAI 면 버킷보다 먼저다.
  if (/\bopenai\b|\btts-1(?:-hd)?\b|gpt-4o(?:-mini)?-tts|gpt-realtime/.test(m)) return 'openai_tts'
  if (typeof bucket === 'string' && GEMINI_BUCKETS.has(bucket)) return 'gemini_tts'
  const v = typeof voice === 'string' ? voice.trim().toLowerCase() : ''
  if (v && GEMINI_VOICES.has(v)) return 'gemini_tts'
  if (/microsoft|zira|heami|sapi/.test(`${m} ${v}`)) return 'sapi'
  return undefined
}

/** 한 객체의 신호를 조상 신호 위에 겹친다(가까운 것이 이기되, Gemini 표시는 한 번 켜지면 꺼지지 않는다). */
function signalsOf(node: Record<string, unknown>, parent: Signals): Signals {
  const explicit = asSource(node.audio_source) ?? asSource(node.source) ?? parent.explicit
  const own = hintOf(node.model, node.provider, node.voice, node.bucket)
  const hinted = own ?? parent.hinted
  return { explicit, hinted, gemini: parent.gemini || explicit === 'gemini_tts' || own === 'gemini_tts' }
}

/** 규칙표로 자리만 보고 정한 출처(없으면 null). */
export function audioSourceByPath(url: string): { source: AudioSource; why: string } | null {
  const u = url.trim()
  for (const r of AUDIO_SOURCE_RULES) if (r.test.test(u)) return { source: r.source, why: r.why }
  return null
}

function resolve(url: string, s: Signals): { source: AudioSource; why: string } {
  const byPath = audioSourceByPath(url)
  if (s.gemini || byPath?.source === 'gemini_tts') return { source: 'gemini_tts', why: byPath?.source === 'gemini_tts' ? byPath.why : 'model · voice · 명시 칸이 Gemini TTS' }
  if (s.explicit) return { source: s.explicit, why: '명시 칸 audio_source' }
  if (s.hinted) return { source: s.hinted, why: 'model · voice 기록' }
  return byPath ?? { source: 'unknown', why: '규칙표 · 기록 어디에도 출처가 없다' }
}

/**
 * 자산 하나의 출처. 문자열(경로 · 주소)이나 클립 객체({ url, model, voice, audio_source })를 받는다.
 * 소리 파일이 아닌 문자열도 경로 규칙과 신호로만 판단한다(없으면 unknown).
 */
export function audioSourceOf(asset: string | { url?: unknown; src?: unknown; path?: unknown; audio_source?: unknown; source?: unknown; model?: unknown; provider?: unknown; voice?: unknown; bucket?: unknown }): AudioSource {
  if (typeof asset === 'string') return resolve(asset, { gemini: false }).source
  const url = [asset.url, asset.src, asset.path].find((x): x is string => typeof x === 'string') ?? ''
  return resolve(url, signalsOf(asset as Record<string, unknown>, { gemini: false })).source
}

export interface AudioAsset { at: string; url: string; source: AudioSource; why: string }

/**
 * JSON 아무 꼴(꾸러미 elements · 채널 manifest · 색인 · 영상 intake)을 걸어 소리 자산을 모두 모은다.
 * 값뿐 아니라 키(voice-g1 swap 의 원래 녹음 경로)도 자산으로 본다. 같은 at 은 한 번.
 */
export function collectAudioAssets(value: unknown): AudioAsset[] {
  const out: AudioAsset[] = []
  const walk = (node: unknown, at: string, s: Signals, depth: number) => {
    if (depth > 64) return
    if (isAudioAsset(node)) { out.push({ at, url: node, ...resolve(node, s) }); return }
    if (Array.isArray(node)) { node.forEach((x, i) => walk(x, `${at}[${i}]`, s, depth + 1)); return }
    if (!node || typeof node !== 'object') return
    const here = signalsOf(node as Record<string, unknown>, s)
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const child = `${at}.${k}`
      // 키가 소리 경로이면(예: swap 의 원래 녹음) 그 키 자체도 자산이다. 키는 조상 신호를 받지 않는다(원래 녹음은 다른 도구가 만들었다).
      if (isAudioAsset(k)) out.push({ at: `${child}#key`, url: k, ...resolve(k, { gemini: false }) })
      walk(v, child, here, depth + 1)
    }
  }
  walk(value, '$', { gemini: false }, 0)
  return out
}

export interface ProductionAudioResult {
  ok: boolean
  /** 운영에서 막힌 자산 — publish: 받는 출처 밖 전부 · read: gemini_tts · unknown */
  offenders: AudioAsset[]
  /** 막지 않지만 운영 전 확인할 자산(read 의 sapi — R34 모름) */
  warnings: AudioAsset[]
  /** 사람이 읽는 까닭(출처별 수 · 첫 자산) — 관문 오류 문구에 그대로 쓴다 */
  reasons: string[]
  /** 'dev' 꾸러미라 보지 않았다 */
  skipped?: 'dev'
}

/**
 * 운영 소리 관문 — 운영(prod) 꾸러미 · 운영 채널 manifest 에 Gemini(또는 출처 모름) 소리가 하나라도 있으면 막는다.
 * release 를 주지 않으면 elements.release 로 읽는다(bundleRelease — 없거나 모르는 값은 'prod'). 'dev' 는 보지 않고 통과(개발은 그대로 쓴다).
 * 영상 intake 처럼 release 칸이 객체 안쪽에만 있는 manifest 는 부르는 쪽이 release 를 넘긴다.
 */
export type ProductionAudioMode = 'publish' | 'read'

export function checkProductionAudio(bundleOrAssets: unknown, release: PlayRelease = bundleRelease(bundleOrAssets), mode: ProductionAudioMode = 'publish'): ProductionAudioResult {
  if (release === 'dev') return { ok: true, offenders: [], warnings: [], reasons: [], skipped: 'dev' }
  const assets = collectAudioAssets(bundleOrAssets)
  const blocked = (s: AudioSource) => (mode === 'publish' ? !PRODUCTION_ALLOWED_SOURCES.includes(s) : PRODUCTION_BLOCKED_SOURCES.includes(s))
  const offenders = assets.filter((a) => blocked(a.source))
  const warnings = mode === 'read' ? assets.filter((a) => PRODUCTION_WARN_SOURCES.includes(a.source)) : []
  const reasons: string[] = []
  for (const source of AUDIO_SOURCES) {
    if (!blocked(source)) continue
    const hit = offenders.filter((a) => a.source === source)
    if (!hit.length) continue
    reasons.push(
      source === 'gemini_tts'
        ? `prod.audio.gemini_tts: Gemini 로 만든 소리 ${hit.length}개 — 권리 미확인(R34 Gemini 약관 18세 미만 조항) · 운영에 올릴 수 없다(첫 자산 ${hit[0].url})`
        : source === 'sapi'
          ? `prod.audio.sapi: Windows SAPI 소리 ${hit.length}개 — 운영 꾸러미는 openai_tts · human · licensed 만 받는다(58차 소리 길 결정 · 첫 자산 ${hit[0].url})`
          : `prod.audio.unknown_source: 출처를 모르는 소리 ${hit.length}개 — 운영은 출처가 확인된 소리만(첫 자산 ${hit[0].url} · audio-provenance.ts 규칙표에 자리를 더하거나 audio_source 칸을 적는다)`,
    )
  }
  return { ok: offenders.length === 0, offenders, warnings, reasons }
}

/** 실행 환경이 운영인가 — dev-release.ts currentReleaseEnv 와 같은 규칙(development · test 밖은 모두 운영). 클라이언트에서도 쓴다(노드 모듈 없음). */
export function isProductionNodeEnv(nodeEnv: string | undefined): boolean {
  return nodeEnv !== 'development' && nodeEnv !== 'test'
}

/** 운영 읽기 길 — 운영 환경이면 운영 소리 관문을 통과한 꾸러미만. 개발 · 시험 환경은 그대로. */
export function productionAudioReadable(elements: unknown, nodeEnv: string | undefined): boolean {
  return !isProductionNodeEnv(nodeEnv) || checkProductionAudio(elements, 'prod', 'read').ok
}

/** 운영 승인(reviewPlayBundle 'approved') 거절 문구 — 통과면 null. 'dev' 꾸러미는 보지 않는다. */
export function productionApprovalAudioError(elements: unknown): string | null {
  const r = checkProductionAudio(elements)
  return r.ok ? null : `운영 소리 관문을 통과하지 못해 승인할 수 없습니다(소리 길 결정 · R34): ${r.reasons.join(' / ')}`
}
