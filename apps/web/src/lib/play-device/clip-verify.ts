// apps/web/src/lib/play-device/clip-verify.ts
// B5 소리 해시 대조(계약 판 3 §7 · 독립 검토 5). 받은 클립 바이트의 sha256 을 색인 값과 견준다.
// 기대값: 색인 최상위 sha256[id](판 3) 또는 clips[id].sha256(voice-g1 생성 기록). 둘 다 없으면 대조를 건너뛴다(계약대로).
// 어긋나거나 못 받으면 그 클립은 「소리 없음」 — 기기 음성으로 대신 읽지 않는다. 맞으면 blob 주소로 튼다(패드 CSP).

export type ClipCheck = { state: 'ok'; url: string } | { state: 'unchecked'; url: string } | { state: 'bad'; reason: 'mismatch' | 'fetch' }

/** urls: 주소 → sha256(두 벌 낭독처럼 voice-g1 밖 주소의 기대값을 꾸러미가 함께 줄 때) */
interface HashIndex { sha256?: Record<string, string>; clips?: Record<string, { sha256?: string }>; urls?: Record<string, string> }

const VOICE_PREFIX = '/kids/media/voice-g1/'

/** 재생 주소 → 색인 id(guide/<bookId>-open.wav → guide/<bookId>-open). voice-g1 밖 주소는 null. */
export function clipIdOf(src: string): string | null {
  if (!src.startsWith(VOICE_PREFIX)) return null
  return src.slice(VOICE_PREFIX.length).replace(/\.[a-z0-9]+$/i, '')
}

/** 기록용 닫힌 종류(id 는 밖으로 보내지 않는다). */
export function clipKindOf(src: string): 'guide' | 'word' | 'narration' | 'other' {
  const id = clipIdOf(src)
  if (!id) return 'other'
  const head = id.split('/')[0]
  return head === 'guide' || head === 'word' || head === 'narration' ? head : 'other'
}

export function expectedClipHash(id: string | null, index: HashIndex, src?: string): string | null {
  const value = (src ? index.urls?.[src] : undefined) ?? (id ? index.sha256?.[id] ?? index.clips?.[id]?.sha256 : undefined)
  return typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value) ? value.toLowerCase() : null
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface ClipVerifyDeps {
  fetch: (src: string) => Promise<{ ok: boolean; arrayBuffer: () => Promise<ArrayBuffer> }>
  toUrl: (bytes: ArrayBuffer) => string
  /** 어긋남 기록(보낼 곳은 부르는 쪽이 정한다) */
  report?: (src: string, reason: 'mismatch' | 'fetch') => void
}

/** 한 클립을 받아 대조한다. 기대값이 없으면 받은 그대로 'unchecked'. */
export async function verifyClip(src: string, index: HashIndex, deps: ClipVerifyDeps): Promise<ClipCheck> {
  const expected = expectedClipHash(clipIdOf(src), index, src)
  let bytes: ArrayBuffer
  try {
    const res = await deps.fetch(src)
    if (!res.ok) throw new Error('status')
    bytes = await res.arrayBuffer()
  } catch {
    deps.report?.(src, 'fetch')
    return { state: 'bad', reason: 'fetch' }
  }
  if (!expected) return { state: 'unchecked', url: deps.toUrl(bytes) }
  if ((await sha256Hex(bytes)) !== expected) {
    deps.report?.(src, 'mismatch')
    return { state: 'bad', reason: 'mismatch' }
  }
  return { state: 'ok', url: deps.toUrl(bytes) }
}

/** 여러 클립을 미리 받는다(같은 주소는 한 번). 결과: 원래 주소 → 대조 결과. */
export async function prefetchClips(srcs: readonly (string | null | undefined)[], index: HashIndex, deps: ClipVerifyDeps): Promise<Map<string, ClipCheck>> {
  const unique = [...new Set(srcs.filter((s): s is string => typeof s === 'string' && s.length > 0))]
  const results = await Promise.all(unique.map(async src => [src, await verifyClip(src, index, deps)] as const))
  return new Map(results)
}
