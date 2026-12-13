// scripts/play/open-video/intake-lib.ts
//
// **Play 열린 영상 수업 — 원본 반입(intake)의 순수 도우미.**
//
// 네트워크·파일·ffmpeg 를 만지지 않는다(intake.ts 가 그 일을 한다). 여기서는
//   · 인자 해석 · 원천/수업 ID/주소 판정(공식 도메인 · https)
//   · 변환 크기(짝수 · 높이 상한 · 화소 비율 반영) · 포스터 시각 · 검수 프레임 일정 · 접촉 인화 배치
//   · 저장 경로(play-open/<slug>/<sha256>.<ext>) · 수령증(LessonMedia + 반입 기록) 모양과 형식 검사
// 만 다룬다. 수령증의 영상 기록은 `apps/web/src/lib/play-video-sources/lesson.ts` 의 LessonMedia 계약과 같다.

import { PLAY_VIDEO_SOURCES, type PlayVideoSourceId } from '../../../apps/web/src/lib/play-video-sources/registry'
import { onMediaHost } from '../../../apps/web/src/lib/play-video-sources/model'
import type { LessonMedia } from '../../../apps/web/src/lib/play-video-sources/lesson'

export const SLUG = /^ov-[a-z0-9][a-z0-9-]{1,58}$/
export const SHA = /^[a-f0-9]{64}$/
export const OBJECT_PATH = /^play-open\/[a-z0-9-]{1,80}\/[a-f0-9]{64}\.(mp4|jpg)$/

export const MAX_ORIGINAL_BYTES = 2 * 1024 * 1024 * 1024
// 프로젝트 전역 업로드 상한(Supabase 기본 50MB) — 버킷 상한(200MB)보다 먼저 걸린다.
// 2026-12-13 실측: 41.2MB 올림 성공 · 77.3MB 「The object exceeded the maximum allowed size」.
export const MAX_PLAY_BYTES = 50 * 1024 * 1024
/** lesson.ts 계약의 영상 크기 상한(버킷 file_size_limit 과 같다) */
export const CONTRACT_MAX_BYTES = 200 * 1024 * 1024
export const MAX_DURATION_SEC = 1800
export const DEFAULT_MAX_HEIGHT = 720
export const SHEET_COLUMNS = 4
export const SHEET_SIZE = SHEET_COLUMNS * SHEET_COLUMNS
export const FRAME_WIDTH = 480

/** 변환 설정 — 값이 바뀌면 version 을 올려 이전 변환물을 다시 만든다. */
export const ENCODE = {
  version: 1,
  videoCodec: 'libx264',
  profile: 'high',
  pixFmt: 'yuv420p',
  crf: 23,
  preset: 'medium',
  audioCodec: 'aac',
  audioBitrate: '128k',
  faststart: true,
} as const

const VIDEO_EXTENSIONS = new Set(['mp4', 'm4v', 'mov', 'mkv', 'webm', 'ogv', 'avi', 'mpg', 'mpeg'])

export interface IntakeArgs {
  source: PlayVideoSourceId
  slug: string
  url: string
  work: string | null
  maxHeight: number
  /** 원본 앞에서 잘라 낼 초(로고 슬레이트·연락처 글자 등). 0 이면 자르지 않는다. */
  trimStartSec: number
  commit: boolean
}

/** 앞 자르기 상한(초) — 슬레이트 제거용이지 구간 편집 도구가 아니다. */
export const MAX_TRIM_START_SEC = 60

export const USAGE = [
  'Play 열린 영상 수업 — 공식 원천 영상 반입',
  '',
  '  --source <id>       원천 레지스트리 ID (' + Object.keys(PLAY_VIDEO_SOURCES).join(' | ') + ')',
  '  --slug <ov-...>     수업 ID (ov- 로 시작하는 영문 소문자·숫자·-)',
  '  --url <https url>   그 원천 공식 도메인의 영상 파일 주소',
  '  --work <dir>        작업 폴더(저장소 루트 기준, 기본 scripts/play/open-video/work/<slug>)',
  `  --max-height <px>   변환 높이 상한(기본 ${DEFAULT_MAX_HEIGHT}, 144~2160)`,
  `  --trim-start <sec>  원본 앞 N초를 잘라 낸다(0~${MAX_TRIM_START_SEC}, 소수 1자리 — 로고 슬레이트·연락처 글자 제거)`,
  '  --commit            video 버킷에 play.mp4·poster.jpg 를 올리고 공개 주소로 확인한다(없으면 dry-run)',
  '  --help              이 안내',
].join('\n')

/** 명령줄 인자 해석. 모르는 인자·값 없는 인자는 던진다. */
export function parseArgs(argv: readonly string[]): IntakeArgs | { help: true } {
  if (argv.includes('--help') || argv.includes('-h')) return { help: true }
  const values: Record<string, string> = {}
  let commit = false
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]!
    if (key === '--commit') { commit = true; continue }
    if (!['--source', '--slug', '--url', '--work', '--max-height', '--trim-start'].includes(key)) throw new Error(`모르는 인자: ${key}`)
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw new Error(`${key} 값이 필요합니다.`)
    if (Object.hasOwn(values, key)) throw new Error(`${key} 를 두 번 주었습니다.`)
    values[key] = value
    i++
  }
  for (const key of ['--source', '--slug', '--url']) if (!values[key]) throw new Error(`${key} 가 필요합니다.`)
  const source = checkSource(values['--source']!)
  const slug = checkSlug(values['--slug']!)
  const url = checkOfficialUrl(source, values['--url']!)
  const maxHeight = values['--max-height'] === undefined ? DEFAULT_MAX_HEIGHT : Number(values['--max-height'])
  if (!Number.isInteger(maxHeight) || maxHeight < 144 || maxHeight > 2160) throw new Error('--max-height 는 144~2160 정수입니다.')
  const trimRaw = values['--trim-start']
  const trimStartSec = trimRaw === undefined ? 0 : Number(trimRaw)
  if (trimRaw !== undefined && (!/^\d+(\.\d)?$/.test(trimRaw) || !(trimStartSec >= 0) || trimStartSec > MAX_TRIM_START_SEC)) {
    throw new Error(`--trim-start 는 0~${MAX_TRIM_START_SEC} 초(소수 1자리까지)입니다.`)
  }
  return { source, slug, url, work: values['--work'] ?? null, maxHeight, trimStartSec, commit }
}

export function checkSource(source: string): PlayVideoSourceId {
  if (!Object.hasOwn(PLAY_VIDEO_SOURCES, source)) throw new Error(`레지스트리에 없는 원천입니다: ${source}`)
  return source as PlayVideoSourceId
}

export function checkSlug(slug: string): string {
  if (!SLUG.test(slug)) throw new Error('수업 ID는 ov- 로 시작하는 영문 소문자·숫자·- (3~61자)입니다.')
  return slug
}

/** https 이고 그 원천 공식 도메인(하위 도메인 포함) 또는 등록된 배포 호스트의 파일 주소인가. 정규화한 주소를 돌려준다. */
export function checkOfficialUrl(source: PlayVideoSourceId, raw: string): string {
  if (!onMediaHost(source, raw)) {
    const hosts = [...PLAY_VIDEO_SOURCES[source].domains, ...(PLAY_VIDEO_SOURCES[source].mediaHosts ?? [])]
    throw new Error(`공식 도메인의 https 주소가 아닙니다(${hosts.join(' · ')}): ${raw}`)
  }
  const url = new URL(raw)
  if (url.pathname === '/' || url.pathname.endsWith('/')) throw new Error('파일 주소가 아니라 폴더 주소입니다.')
  url.hash = ''
  return url.toString()
}

/** 원본 확장자(주소 경로 기준). 영상 확장자가 아니면 bin. */
export function originalExtension(url: string): string {
  const name = new URL(url).pathname.split('/').pop() ?? ''
  const dot = name.lastIndexOf('.')
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : ''
  return VIDEO_EXTENSIONS.has(ext) ? ext : 'bin'
}

export interface ProbeResult {
  durationSec: number
  width: number
  height: number
  /** 화소 비율(sample aspect ratio) — 정사각 화소면 1 */
  sar: number
  hasAudio: boolean
  videoCodec: string
  profile: string | null
  pixFmt: string | null
}

interface ProbeStream { codec_type?: string; codec_name?: string; width?: number; height?: number; sample_aspect_ratio?: string; profile?: string; pix_fmt?: string; duration?: string; disposition?: { attached_pic?: number } }

/** ffprobe -print_format json -show_format -show_streams 결과 해석. */
export function parseProbe(json: { format?: { duration?: string }; streams?: ProbeStream[] }): ProbeResult {
  const streams = json.streams ?? []
  const video = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic)
  if (!video || !video.width || !video.height) throw new Error('영상 스트림이 없습니다.')
  const duration = Number(json.format?.duration ?? video.duration)
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('영상 길이를 읽지 못했습니다.')
  let sar = 1
  const m = /^(\d+):(\d+)$/.exec(video.sample_aspect_ratio ?? '')
  if (m && Number(m[1]) > 0 && Number(m[2]) > 0) sar = Number(m[1]) / Number(m[2])
  return {
    durationSec: Math.round(duration * 1000) / 1000,
    width: video.width,
    height: video.height,
    sar,
    hasAudio: streams.some(s => s.codec_type === 'audio'),
    videoCodec: video.codec_name ?? 'unknown',
    profile: video.profile ?? null,
    pixFmt: video.pix_fmt ?? null,
  }
}

const even = (n: number) => Math.max(2, Math.floor(n / 2 + 1e-6) * 2)

/** 변환 크기 — 화소 비율을 반영한 화면 비율 유지, 높이 상한, 가로·세로 짝수. 키우지 않는다. */
export function targetDimensions(probe: Pick<ProbeResult, 'width' | 'height' | 'sar'>, maxHeight: number): { width: number; height: number } {
  const displayWidth = probe.width * (probe.sar > 0 ? probe.sar : 1)
  const height = Math.min(probe.height, maxHeight)
  const width = displayWidth * (height / probe.height)
  return { width: even(width), height: even(height) }
}

/** 포스터 시각 — 길이의 15%(밀리초 단위). */
export function posterTime(durationSec: number): number {
  return Math.round(durationSec * 0.15 * 1000) / 1000
}

/** 검수 프레임 간격(초) — max(2, 길이/90) 을 정수로 올린다(파일 이름이 초 단위). */
export function frameStep(durationSec: number): number {
  if (!(durationSec > 0)) throw new Error('영상 길이가 0입니다.')
  return Math.max(2, Math.ceil(durationSec / 90))
}

/** 검수 프레임 시각 목록 — 0초부터 간격마다, 끝 0.25초 안쪽까지. */
export function frameSchedule(durationSec: number): number[] {
  const step = frameStep(durationSec)
  const secs: number[] = []
  for (let sec = 0; sec < durationSec - 0.25; sec += step) secs.push(sec)
  if (secs.length === 0) secs.push(0)
  return secs
}

export function frameFileName(sec: number): string {
  return `f-${String(sec).padStart(5, '0')}.jpg`
}

/** 접촉 인화의 시각 표시 — 쌍점 없이(ffmpeg 필터 이스케이프가 필요 없게) 1m05s · 1h02m05s. */
export function timestampLabel(sec: number): string {
  const total = Math.max(0, Math.floor(sec))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}m${s}s` : `${m}m${s}s`
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (!(size > 0)) throw new Error('묶음 크기는 1 이상입니다.')
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** xstack 배치 문자열 — 크기가 같은 n 장을 cols 열 격자로. */
export function xstackLayout(n: number, cols: number): string {
  const cells: string[] = []
  for (let i = 0; i < n; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = col === 0 ? '0' : Array.from({ length: col }, () => 'w0').join('+')
    const y = row === 0 ? '0' : Array.from({ length: row }, () => 'h0').join('+')
    cells.push(`${x}_${y}`)
  }
  return cells.join('|')
}

/** 버킷 안 경로 — 내용 주소(파일 SHA-256)가 파일 이름이다. */
export function objectPath(slug: string, sha256: string, ext: 'mp4' | 'jpg'): string {
  const path = `play-open/${checkSlug(slug)}/${sha256}.${ext}`
  if (!SHA.test(sha256) || !OBJECT_PATH.test(path)) throw new Error(`저장 경로 형식이 아닙니다: ${path}`)
  return path
}

export interface FrameRecord { file: string; sec: number }

export interface IntakeReceipt extends LessonMedia {
  source: PlayVideoSourceId
  slug: string
  frames: FrameRecord[]
  frameStepSec: number
  contactSheets: string[]
  /** 접촉 인화에 시각 글자를 그렸는가(글꼴이 없으면 false — frames-index.json 으로 대조) */
  sheetLabels: boolean
  encode: typeof ENCODE & { maxHeight: number; trimStartSec?: number }
  createdAt: string
}

export interface ReceiptInput {
  source: PlayVideoSourceId
  slug: string
  original: { url: string; sha256: string; bytes: number }
  play: { sha256: string; bytes: number; durationSec: number; width: number; height: number }
  poster: { sha256: string }
  frames: FrameRecord[]
  frameStepSec: number
  contactSheets: string[]
  sheetLabels: boolean
  maxHeight: number
  /** 0 이거나 없으면 수령증에 적지 않는다(자르지 않은 기존 수령증과 같은 모양). */
  trimStartSec?: number
}

/** 수령증의 LessonMedia 부분만(수업 초안 media 에 그대로 넣는다). */
export function mediaOf(receipt: LessonMedia): LessonMedia {
  return {
    bucket: 'video',
    path: receipt.path,
    sha256: receipt.sha256,
    bytes: receipt.bytes,
    mime: 'video/mp4',
    durationSec: receipt.durationSec,
    width: receipt.width,
    height: receipt.height,
    poster: { path: receipt.poster.path, sha256: receipt.poster.sha256 },
    original: { url: receipt.original.url, sha256: receipt.original.sha256, bytes: receipt.original.bytes },
  }
}

/** lesson.ts 의 media 검사와 같은 조건 — 빈 배열만 통과. */
export function mediaIssues(m: LessonMedia): string[] {
  const issues: string[] = []
  if (m.bucket !== 'video' || m.mime !== 'video/mp4') issues.push('video 버킷의 mp4 가 아님')
  if (!OBJECT_PATH.test(m.path) || !m.path.endsWith(`/${m.sha256}.mp4`) || !SHA.test(m.sha256)) issues.push('영상 경로가 SHA-256 파일 이름이 아님')
  if (!Number.isInteger(m.bytes) || m.bytes < 1 || m.bytes > CONTRACT_MAX_BYTES) issues.push('영상 크기 200MB 초과 또는 0')
  if (!(m.durationSec > 0) || m.durationSec > MAX_DURATION_SEC) issues.push('영상 길이 30분 초과 또는 0')
  if (!Number.isInteger(m.width) || !Number.isInteger(m.height) || m.width < 160 || m.height < 90 || m.width > 3840 || m.height > 2160) issues.push('해상도 범위 밖(160×90~3840×2160)')
  if (!OBJECT_PATH.test(m.poster.path) || !SHA.test(m.poster.sha256) || !m.poster.path.endsWith(`/${m.poster.sha256}.jpg`)) issues.push('포스터 경로가 SHA-256 파일 이름이 아님')
  if (!m.original.url.startsWith('https://') || !SHA.test(m.original.sha256) || !Number.isInteger(m.original.bytes) || m.original.bytes < 1) issues.push('공식 원본 기록(주소·SHA-256·크기) 불완전')
  return issues
}

const sameMedia = (a: LessonMedia, b: LessonMedia) => JSON.stringify(mediaOf(a)) === JSON.stringify(mediaOf(b))

/**
 * 수령증 모양. 시각은 주입한다. 이전 수령증과 영상 기록이 같으면 createdAt 을 유지한다(재실행 안전).
 * 계약 위반이면 던진다.
 */
export function buildReceipt(input: ReceiptInput, now: () => Date, previous?: IntakeReceipt | null): IntakeReceipt {
  const media: LessonMedia = {
    bucket: 'video',
    path: objectPath(input.slug, input.play.sha256, 'mp4'),
    sha256: input.play.sha256,
    bytes: input.play.bytes,
    mime: 'video/mp4',
    durationSec: input.play.durationSec,
    width: input.play.width,
    height: input.play.height,
    poster: { path: objectPath(input.slug, input.poster.sha256, 'jpg'), sha256: input.poster.sha256 },
    original: { url: input.original.url, sha256: input.original.sha256, bytes: input.original.bytes },
  }
  const issues = mediaIssues(media)
  if (issues.length) throw new Error(`수령증이 LessonMedia 계약에 맞지 않습니다: ${issues.join(' / ')}`)
  const keep = previous && previous.slug === input.slug && previous.source === input.source && sameMedia(previous, media)
  return {
    ...media,
    source: input.source,
    slug: input.slug,
    frames: input.frames.map(f => ({ file: f.file, sec: f.sec })),
    frameStepSec: input.frameStepSec,
    contactSheets: [...input.contactSheets],
    sheetLabels: input.sheetLabels,
    encode: { ...ENCODE, maxHeight: input.maxHeight, ...(input.trimStartSec ? { trimStartSec: input.trimStartSec } : {}) },
    createdAt: keep ? previous!.createdAt : now().toISOString(),
  }
}

/** 변환물 재사용 열쇠 — 원본·높이 상한·변환 설정이 같으면 같은 결과로 본다. */
export function deriveKey(originalSha256: string, maxHeight: number, trimStartSec = 0): string {
  const trim = trimStartSec > 0 ? `:ss${trimStartSec}` : ''
  return `${originalSha256}:h${maxHeight}${trim}:v${ENCODE.version}:${ENCODE.videoCodec}-${ENCODE.profile}-crf${ENCODE.crf}-${ENCODE.preset}:${ENCODE.audioCodec}-${ENCODE.audioBitrate}`
}

/** ffmpeg 변환 인자(입력·출력 경로 제외 부분 포함 전체). */
export function transcodeArgs(input: string, output: string, dims: { width: number; height: number }, hasAudio: boolean, trimStartSec = 0): string[] {
  return [
    '-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', '-y',
    // 입력 앞 -ss + 재인코딩 = 프레임 정확 자르기(잘린 부분은 재생판에 남지 않는다)
    ...(trimStartSec > 0 ? ['-ss', String(trimStartSec)] : []),
    '-i', input,
    '-map', '0:v:0', ...(hasAudio ? ['-map', '0:a:0'] : []),
    '-vf', `scale=${dims.width}:${dims.height}:flags=lanczos,setsar=1,format=${ENCODE.pixFmt}`,
    '-c:v', ENCODE.videoCodec, '-profile:v', ENCODE.profile, '-pix_fmt', ENCODE.pixFmt,
    '-crf', String(ENCODE.crf), '-preset', ENCODE.preset,
    ...(hasAudio ? ['-c:a', ENCODE.audioCodec, '-b:a', ENCODE.audioBitrate, '-ac', '2'] : ['-an']),
    '-map_metadata', '-1', '-movflags', '+faststart',
    '-f', 'mp4', output,
  ]
}

/** drawtext 의 fontfile 값 — 쌍점·작은따옴표를 필터 문법에 맞게 감싼다. */
export function escapeFontPath(path: string): string {
  return `'${path.replace(/\\/g, '/').replace(/'/g, '').replace(/:/g, '\\:')}'`
}
