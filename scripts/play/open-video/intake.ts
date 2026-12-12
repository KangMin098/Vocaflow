// scripts/play/open-video/intake.ts
//
// **Play 열린 영상 수업 — 공식 원천 영상 반입.**
//
// 공식 도메인의 원본을 받아(이어받기) → 재생판(H.264 High/yuv420p + AAC, faststart) → 포스터 →
// 검수 프레임·접촉 인화 → 수령증(work/receipt.json = LessonMedia + 반입 기록)을 만든다.
// --commit 일 때만 play.mp4·poster.jpg 를 video 버킷(play-open/<slug>/<sha256>.*)에 올리고
// 공개 주소 HEAD 로 크기를 확인한다. DB 행은 만들지 않고, 아이 적합 판정도 하지 않는다.
//
// 실행(저장소 루트에서): pnpm --filter web exec tsx ../../scripts/play/open-video/intake.ts --help
// 재실행 안전: 같은 원본·설정이면 받기·변환·포스터·프레임을 건너뛰고, 같은 경로 객체는 다시 올리지 않는다.

import { createHash } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, relative } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { parseEnv } from 'node:util'
import { onOfficialDomain } from '../../../apps/web/src/lib/play-video-sources/model'
import type { PlayVideoSourceId } from '../../../apps/web/src/lib/play-video-sources/registry'
import {
  ENCODE, FRAME_WIDTH, MAX_DURATION_SEC, MAX_ORIGINAL_BYTES, MAX_PLAY_BYTES, SHEET_COLUMNS, SHEET_SIZE, USAGE,
  buildReceipt, chunk, deriveKey, escapeFontPath, frameFileName, frameSchedule, frameStep, mediaOf, originalExtension,
  parseArgs, parseProbe, posterTime, targetDimensions, timestampLabel, transcodeArgs, xstackLayout,
  type FrameRecord, type IntakeArgs, type IntakeReceipt, type ProbeResult,
} from './intake-lib'

const REPO = resolve(__dirname, '../../..')
const DEV_HOST = 'jajenrevcbmrpaliomxv.supabase.co'
const BUCKET = 'video'
const MB = 1024 * 1024

const log = (message: string) => console.log(message)
const fmtMB = (bytes: number) => `${(bytes / MB).toFixed(1)}MB`

function readJson<T>(file: string): T | null {
  if (!existsSync(file)) return null
  return JSON.parse(readFileSync(file, 'utf8')) as T
}
function writeJson(file: string, value: unknown) {
  const tmp = `${file}.tmp`
  writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`)
  renameSync(tmp, file)
}

async function sha256File(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

function requireTool(cmd: string) {
  const r = spawnSync(cmd, ['-version'], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`${cmd} 를 실행하지 못했습니다(PATH 확인).`)
}

function run(cmd: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((done, failed) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', d => { stdout += d })
    child.stderr.on('data', d => { stderr += d })
    child.on('error', failed)
    child.on('close', code => done({ code: code ?? -1, stdout, stderr }))
  })
}

async function probe(file: string): Promise<ProbeResult> {
  const r = await run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file])
  if (r.code !== 0) throw new Error(`ffprobe 실패(${relative(REPO, file)}): ${r.stderr.trim().slice(0, 400)}`)
  return parseProbe(JSON.parse(r.stdout))
}

// ─── ② 원본 받기(이어받기 · 2GB 상한) ───────────────────────────────

interface OriginalMeta { url: string; finalUrl: string; file: string; bytes: number; sha256: string; etag: string | null; lastModified: string | null }

async function download(source: PlayVideoSourceId, url: string, dest: string): Promise<{ finalUrl: string; etag: string | null; lastModified: string | null }> {
  let total: number | null = null
  let finalUrl = url
  let etag: string | null = null
  let lastModified: string | null = null
  let ranges = false
  const head = await fetch(url, { method: 'HEAD', redirect: 'follow' })
  if (head.ok) {
    finalUrl = head.url || url
    const len = Number(head.headers.get('content-length'))
    total = Number.isFinite(len) && len > 0 ? len : null
    etag = head.headers.get('etag')
    lastModified = head.headers.get('last-modified')
    ranges = (head.headers.get('accept-ranges') ?? '').includes('bytes')
  }
  if (!onOfficialDomain(source, finalUrl)) throw new Error(`이동한 주소가 공식 도메인이 아닙니다: ${finalUrl}`)
  if (total !== null && total > MAX_ORIGINAL_BYTES) throw new Error(`원본이 2GB 를 넘습니다(${fmtMB(total)}).`)

  if (total !== null && existsSync(dest) && statSync(dest).size === total) {
    log(`  원본 있음(같은 크기 ${fmtMB(total)}) — 받기 건너뜀`)
    return { finalUrl, etag, lastModified }
  }
  const part = `${dest}.part`
  let offset = existsSync(part) ? statSync(part).size : 0
  if (offset > 0 && (!ranges || total === null || offset >= total)) { rmSync(part); offset = 0 }
  const res = await fetch(url, { redirect: 'follow', headers: offset > 0 ? { Range: `bytes=${offset}-` } : {} })
  if (!onOfficialDomain(source, res.url || url)) throw new Error(`이동한 주소가 공식 도메인이 아닙니다: ${res.url}`)
  if (offset > 0 && res.status !== 206) { offset = 0; if (existsSync(part)) rmSync(part) }
  if (!(res.status === 200 || res.status === 206) || !res.body) throw new Error(`받기 실패: HTTP ${res.status}`)
  if (offset > 0) log(`  이어받기 ${fmtMB(offset)} 부터`)
  let received = offset
  let lastPrint = 0
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunkBytes, controller) {
      received += chunkBytes.byteLength
      if (received > MAX_ORIGINAL_BYTES) { controller.error(new Error('원본이 2GB 를 넘습니다(받는 중 중단).')); return }
      const t = Date.now()
      if (t - lastPrint > 1000) {
        lastPrint = t
        process.stdout.write(`\r  받는 중 ${fmtMB(received)}${total ? ` / ${fmtMB(total)} (${((received / total) * 100).toFixed(1)}%)` : ''}   `)
      }
      controller.enqueue(chunkBytes)
    },
  })
  await pipeline(Readable.fromWeb(res.body.pipeThrough(counter) as import('node:stream/web').ReadableStream), createWriteStream(part, { flags: offset > 0 ? 'a' : 'w' }))
  process.stdout.write(`\r  받음 ${fmtMB(received)}                                \n`)
  if (total !== null && received !== total) throw new Error(`받은 크기(${received})가 알린 크기(${total})와 다릅니다 — 다시 실행하면 이어받습니다.`)
  renameSync(part, dest)
  return { finalUrl, etag, lastModified }
}

async function fetchOriginal(args: IntakeArgs, work: string): Promise<OriginalMeta> {
  const metaFile = resolve(work, 'original.json')
  const previous = readJson<OriginalMeta>(metaFile)
  if (previous && previous.url !== args.url) {
    throw new Error(`이 작업 폴더는 다른 원본(${previous.url})의 것입니다 — 다른 --slug 또는 --work 를 쓰세요.`)
  }
  const file = resolve(work, `original.${originalExtension(args.url)}`)
  const fetched = await download(args.source, args.url, file)
  const bytes = statSync(file).size
  const sha256 = await sha256File(file)
  if (previous && previous.sha256 !== sha256) log(`  주의: 원본 SHA-256 이 이전 기록과 다릅니다(공식 원천 파일 교체 가능성) — 새 값으로 기록합니다.`)
  const meta: OriginalMeta = { url: args.url, finalUrl: fetched.finalUrl, file: relative(work, file).replace(/\\/g, '/'), bytes, sha256, etag: fetched.etag, lastModified: fetched.lastModified }
  writeJson(metaFile, meta)
  return meta
}

// ─── ④ 재생판 변환 ──────────────────────────────────────────────

interface DeriveRecord { key: string; play: { sha256: string; bytes: number } }

async function transcode(args: IntakeArgs, work: string, original: OriginalMeta, src: ProbeResult): Promise<{ sha256: string; bytes: number }> {
  const out = resolve(work, 'play.mp4')
  const recordFile = resolve(work, 'derive.json')
  const key = deriveKey(original.sha256, args.maxHeight, args.trimStartSec)
  const record = readJson<DeriveRecord>(recordFile)
  if (record && record.key === key && existsSync(out) && statSync(out).size === record.play.bytes) {
    const sha = await sha256File(out)
    if (sha === record.play.sha256) { log('  재생판 있음(같은 원본·설정) — 변환 건너뜀'); return record.play }
  }
  const dims = targetDimensions(src, args.maxHeight)
  const tmp = resolve(work, 'play.part.mp4')
  log(`  변환 ${src.width}×${src.height} → ${dims.width}×${dims.height} (crf ${ENCODE.crf}, ${ENCODE.preset}${src.hasAudio ? ', AAC 128k' : ', 소리 없음'})`)
  await new Promise<void>((done, failed) => {
    const child = spawn('ffmpeg', transcodeArgs(resolve(work, original.file), tmp, dims, src.hasAudio, args.trimStartSec), { stdio: ['ignore', 'pipe', 'pipe'] })
    let stderr = ''
    let lastPrint = 0
    child.stderr.on('data', d => { stderr += d })
    child.stdout.on('data', (d: Buffer) => {
      const hits = [...d.toString().matchAll(/out_time_us=(\d+)/g)]
      const last = hits[hits.length - 1]
      const t = Date.now()
      if (last && t - lastPrint > 1000) {
        lastPrint = t
        const pct = Math.min(100, (Number(last[1]) / 1e6 / src.durationSec) * 100)
        process.stdout.write(`\r  변환 중 ${pct.toFixed(1)}%   `)
      }
    })
    child.on('error', failed)
    child.on('close', code => {
      process.stdout.write('\r')
      if (code === 0) done()
      else failed(new Error(`ffmpeg 변환 실패: ${stderr.trim().slice(0, 600)}`))
    })
  })
  const bytes = statSync(tmp).size
  if (bytes > MAX_PLAY_BYTES) {
    rmSync(tmp)
    throw new Error(`재생판이 ${fmtMB(bytes)} 로 업로드 상한 ${fmtMB(MAX_PLAY_BYTES)} 를 넘습니다 — --max-height ${args.maxHeight > 480 ? 480 : 360} 처럼 낮춰 다시 실행하세요.`)
  }
  renameSync(tmp, out)
  const sha256 = await sha256File(out)
  const play = { sha256, bytes }
  writeJson(recordFile, { key, play } satisfies DeriveRecord)
  log(`  재생판 ${fmtMB(bytes)}`)
  return play
}

// ─── ⑤ 포스터 ───────────────────────────────────────────────────

async function makePoster(work: string, play: { sha256: string }, durationSec: number): Promise<string> {
  const out = resolve(work, 'poster.jpg')
  const recordFile = resolve(work, 'poster.json')
  const record = readJson<{ playSha256: string; sha256: string }>(recordFile)
  if (record && record.playSha256 === play.sha256 && existsSync(out) && (await sha256File(out)) === record.sha256) {
    log('  포스터 있음 — 건너뜀')
    return record.sha256
  }
  const at = posterTime(durationSec)
  const r = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(at), '-i', resolve(work, 'play.mp4'), '-frames:v', '1', '-q:v', '3', '-update', '1', out])
  if (r.code !== 0 || !existsSync(out)) throw new Error(`포스터 실패: ${r.stderr.trim().slice(0, 400)}`)
  const sha256 = await sha256File(out)
  writeJson(recordFile, { playSha256: play.sha256, atSec: at, sha256 })
  log(`  포스터 ${at}s`)
  return sha256
}

// ─── ⑥ 검수 프레임 · 접촉 인화 ───────────────────────────────────

interface FramesIndex { playSha256: string; stepSec: number; frames: (FrameRecord & { label: string })[]; contactSheets: { file: string; frames: string[] }[]; sheetLabels: boolean }

const FONT_CANDIDATES = [
  'C:/Windows/Fonts/arial.ttf',
  'C:/Windows/Fonts/segoeui.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
]

async function pool<T>(items: readonly T[], size: number, task: (item: T) => Promise<void>) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const item = items[next++]!; await task(item) }
  }))
}

async function contactSheet(files: string[], labels: string[], out: string, font: string | null): Promise<boolean> {
  const inputs = files.flatMap(f => ['-i', f])
  const parts = files.map((_, i) => {
    const text = font ? `drawtext=fontfile=${escapeFontPath(font)}:text=${labels[i]}:x=8:y=h-th-8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=5,` : ''
    return `[${i}:v]${text}pad=iw+4:ih+4:2:2:color=black[v${i}]`
  })
  const graph = files.length === 1
    ? `${parts[0]};[v0]null[out]`
    : `${parts.join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${xstackLayout(files.length, SHEET_COLUMNS)}:fill=black[out]`
  const r = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[out]', '-frames:v', '1', '-q:v', '3', '-update', '1', out])
  return r.code === 0 && existsSync(out)
}

async function reviewFrames(work: string, play: { sha256: string }, durationSec: number): Promise<FramesIndex> {
  const dir = resolve(work, 'frames')
  const indexFile = resolve(work, 'frames-index.json')
  const secs = frameSchedule(durationSec)
  const step = frameStep(durationSec)
  const index = readJson<FramesIndex>(indexFile)
  if (index && index.playSha256 === play.sha256 && index.stepSec === step && index.frames.length === secs.length
    && index.frames.every(f => existsSync(resolve(work, f.file))) && index.contactSheets.every(s => existsSync(resolve(work, s.file)))) {
    log(`  검수 프레임 ${index.frames.length}장·접촉 인화 ${index.contactSheets.length}장 있음 — 건너뜀`)
    return index
  }
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  for (const name of readdirSync(work)) if (/^contact-\d+\.jpg$/.test(name)) rmSync(resolve(work, name))
  const playFile = resolve(work, 'play.mp4')
  let done = 0
  await pool(secs, 4, async sec => {
    const out = resolve(dir, frameFileName(sec))
    const r = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(sec), '-i', playFile, '-frames:v', '1', '-vf', `scale=${FRAME_WIDTH}:-2`, '-q:v', '4', '-update', '1', out])
    if (r.code !== 0 || !existsSync(out)) throw new Error(`프레임 ${sec}s 실패: ${r.stderr.trim().slice(0, 300)}`)
    done++
    process.stdout.write(`\r  검수 프레임 ${done}/${secs.length}   `)
  })
  process.stdout.write('\n')
  const frames = secs.map(sec => ({ file: `frames/${frameFileName(sec)}`, sec, label: timestampLabel(sec) }))
  let font = FONT_CANDIDATES.find(f => existsSync(f)) ?? null
  const sheets: FramesIndex['contactSheets'] = []
  for (const [k, group] of chunk(frames, SHEET_SIZE).entries()) {
    const file = `contact-${String(k + 1).padStart(2, '0')}.jpg`
    const args = [group.map(f => resolve(work, f.file)), group.map(f => f.label), resolve(work, file)] as const
    let ok = await contactSheet(...args, font)
    if (!ok && font) { log('  drawtext 실패 — 시각 글자 없이 접촉 인화(frames-index.json 으로 대조)'); font = null; ok = await contactSheet(...args, null) }
    if (!ok) throw new Error(`접촉 인화 ${file} 실패`)
    sheets.push({ file, frames: group.map(f => f.file) })
  }
  const result: FramesIndex = { playSha256: play.sha256, stepSec: step, frames, contactSheets: sheets, sheetLabels: font !== null }
  writeJson(indexFile, result)
  log(`  검수 프레임 ${frames.length}장(${step}초 간격) · 접촉 인화 ${sheets.length}장${font ? '' : '(시각 글자 없음)'}`)
  return result
}

// ─── ⑧ 올리기(--commit) ─────────────────────────────────────────

interface UploadResult { path: string; bytes: number; status: 'uploaded' | 'already'; publicUrl: string; head: { status: number; contentLength: number } }

async function commit(work: string, receipt: IntakeReceipt): Promise<UploadResult[]> {
  const requireWeb = createRequire(resolve(REPO, 'apps/web/package.json'))
  const { createClient } = requireWeb('@supabase/supabase-js')
  const env = parseEnv(readFileSync(resolve(REPO, 'apps/web/.env.local'), 'utf8'))
  const base = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  if (!base || !key) throw new Error('apps/web/.env.local 에 NEXT_PUBLIC_SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.')
  if (new URL(base).hostname !== DEV_HOST) throw new Error('개발 프로젝트(vocaflow-dev)가 아닙니다 — 올리지 않습니다.')
  const db = createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const objects = [
    { file: resolve(work, 'play.mp4'), path: receipt.path, sha256: receipt.sha256, contentType: 'video/mp4' },
    { file: resolve(work, 'poster.jpg'), path: receipt.poster.path, sha256: receipt.poster.sha256, contentType: 'image/jpeg' },
  ]
  const results: UploadResult[] = []
  for (const o of objects) {
    const sha = await sha256File(o.file)
    if (sha !== o.sha256) throw new Error(`${relative(REPO, o.file)} 가 수령증과 다릅니다 — 다시 반입하세요.`)
    const bytes = statSync(o.file).size
    const folder = o.path.slice(0, o.path.lastIndexOf('/'))
    const name = o.path.slice(o.path.lastIndexOf('/') + 1)
    const remoteSize = async (): Promise<number | null> => {
      const { data, error } = await db.storage.from(BUCKET).list(folder, { limit: 100, search: name })
      if (error) throw new Error(`버킷 목록을 못 읽었습니다(${folder}): ${error.message}`)
      const hit = (data ?? []).find((x: { name: string; id: string | null }) => x.name === name && x.id)
      return hit ? Number(hit.metadata?.size ?? NaN) : null
    }
    let status: UploadResult['status'] = 'already'
    let size = await remoteSize()
    if (size === null) {
      log(`  올리는 중 ${o.path} (${fmtMB(bytes)})`)
      const { error } = await db.storage.from(BUCKET).upload(o.path, readFileSync(o.file), { contentType: o.contentType, upsert: false, cacheControl: '31536000' })
      if (error && !/exist|duplicate/i.test(error.message)) throw new Error(`올리기 실패(${o.path}): ${error.message}`)
      status = error ? 'already' : 'uploaded'
      size = await remoteSize()
    }
    if (size !== bytes) throw new Error(`버킷의 ${o.path} 크기(${size})가 로컬(${bytes})과 다릅니다 — 내용 주소 경로라 덮어쓰지 않습니다. 확인하세요.`)
    const publicUrl = `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${o.path}`
    const head = await fetch(publicUrl, { method: 'HEAD' })
    const contentLength = Number(head.headers.get('content-length'))
    if (head.status !== 200 || contentLength !== bytes) throw new Error(`공개 주소 확인 실패(${o.path}): HTTP ${head.status}, content-length ${contentLength}`)
    log(`  ${status === 'uploaded' ? '올림' : '이미 있음'} ${o.path} — 공개 HEAD 200 · ${contentLength} bytes`)
    results.push({ path: o.path, bytes, status, publicUrl, head: { status: head.status, contentLength } })
  }
  return results
}

// ─── 흐름 ──────────────────────────────────────────────────────

async function main() {
  let parsed: ReturnType<typeof parseArgs>
  try { parsed = parseArgs(process.argv.slice(2)) } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`)
    process.exitCode = 2
    return
  }
  if ('help' in parsed) { log(USAGE); return }
  const args = parsed
  requireTool('ffmpeg')
  requireTool('ffprobe')
  const work = resolve(REPO, args.work ?? `scripts/play/open-video/work/${args.slug}`)
  mkdirSync(work, { recursive: true })
  log(`반입 ${args.slug} ← ${args.source} ${args.url}\n  작업 폴더 ${relative(REPO, work)}`)

  // 같은 작업 폴더를 다른 자르기 값으로 다시 돌리면(예: --commit 때 --trim-start 를 빠뜨림) 검수한 재생판과 다른 영상이 올라간다
  const prior = readJson<IntakeReceipt>(resolve(work, 'receipt.json'))
  const priorTrim = prior?.encode?.trimStartSec ?? 0
  if (prior && priorTrim !== args.trimStartSec) {
    throw new Error(`이 작업 폴더의 수령증은 --trim-start ${priorTrim} 로 만들었습니다. 같은 값으로 다시 실행하세요(지금 ${args.trimStartSec}).`)
  }

  log('① 원본')
  const original = await fetchOriginal(args, work)
  log(`  ${fmtMB(original.bytes)} · sha256 ${original.sha256}`)

  log('② 원본 정보')
  const src = await probe(resolve(work, original.file))
  log(`  ${src.durationSec}s · ${src.width}×${src.height} · ${src.videoCodec}${src.hasAudio ? ' + 소리' : ''}`)
  if (src.durationSec - args.trimStartSec > MAX_DURATION_SEC) throw new Error(`영상이 ${MAX_DURATION_SEC / 60}분을 넘습니다(${src.durationSec}s) — 수업 계약 밖입니다.`)
  if (args.trimStartSec > 0) {
    if (args.trimStartSec >= src.durationSec - 10) throw new Error(`--trim-start ${args.trimStartSec}s 뒤에 남는 영상이 10초보다 짧습니다(${src.durationSec}s).`)
    log(`  앞 ${args.trimStartSec}s 를 잘라 냅니다 — 재생판·포스터·검수 프레임의 시각은 자른 뒤 기준`)
  }

  log('③ 재생판')
  const play = await transcode(args, work, original, src)
  const out = await probe(resolve(work, 'play.mp4'))
  if (out.videoCodec !== 'h264' || out.pixFmt !== 'yuv420p') throw new Error(`재생판 형식이 다릅니다(${out.videoCodec}/${out.pixFmt}).`)
  log(`  ${out.durationSec}s · ${out.width}×${out.height} · ${out.videoCodec} ${out.profile ?? ''} · ${fmtMB(play.bytes)}`)

  log('④ 포스터')
  const posterSha = await makePoster(work, play, out.durationSec)

  log('⑤ 검수 프레임')
  const frames = await reviewFrames(work, play, out.durationSec)

  log('⑥ 수령증')
  const receiptFile = resolve(work, 'receipt.json')
  const receipt = buildReceipt({
    source: args.source,
    slug: args.slug,
    original: { url: original.url, sha256: original.sha256, bytes: original.bytes },
    play: { ...play, durationSec: out.durationSec, width: out.width, height: out.height },
    poster: { sha256: posterSha },
    frames: frames.frames.map(f => ({ file: f.file, sec: f.sec })),
    frameStepSec: frames.stepSec,
    contactSheets: frames.contactSheets.map(s => s.file),
    sheetLabels: frames.sheetLabels,
    maxHeight: args.maxHeight,
    trimStartSec: args.trimStartSec,
  }, () => new Date(), readJson<IntakeReceipt>(receiptFile))
  writeJson(receiptFile, receipt)
  log(`  ${relative(REPO, receiptFile)}`)

  if (!args.commit) {
    log('\n[dry-run] 올리지 않았습니다. 검수 후 --commit 으로 다시 실행하면 아래 두 객체를 올립니다.')
    log(JSON.stringify({ media: mediaOf(receipt), frames: receipt.frames.length, contactSheets: receipt.contactSheets, work: relative(REPO, work).replace(/\\/g, '/') }, null, 2))
    return
  }
  log('⑦ 올리기(video 버킷)')
  const uploads = await commit(work, receipt)
  writeJson(resolve(work, 'upload.json'), { slug: args.slug, media: mediaOf(receipt), uploads })
  log('완료 — DB 행은 만들지 않았습니다. 수업 초안의 media 에 receipt.json 의 LessonMedia 부분을 씁니다.')
}

main().catch(error => {
  process.stdout.write('\n')
  console.error(`실패: ${(error as Error).message}`)
  if (/fetch failed|TLS|ECONNRESET|SSL/i.test(String((error as Error).message) + String((error as Error).cause ?? ''))) {
    console.error('  TLS 문제라면 NODE_OPTIONS=--tls-max-v1.2 로 다시 실행하세요.')
  }
  process.exitCode = 1
})
