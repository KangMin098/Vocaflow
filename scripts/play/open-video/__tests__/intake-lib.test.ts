// scripts/play/open-video/__tests__/intake-lib.test.ts
//
// 반입 순수 도우미 회귀. 실행(저장소 루트):
//   pnpm --filter web exec tsx --test ../../scripts/play/open-video/__tests__/intake-lib.test.ts

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateLessonDraft } from '../../../../apps/web/src/lib/play-video-sources/lesson'
import {
  MAX_PLAY_BYTES, buildReceipt, checkOfficialUrl, chunk, deriveKey, escapeFontPath, frameFileName, frameSchedule, frameStep,
  mediaIssues, mediaOf, objectPath, originalExtension, parseArgs, parseProbe, posterTime, targetDimensions, timestampLabel,
  transcodeArgs, xstackLayout, type ReceiptInput,
} from '../intake-lib'

const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const C = 'c'.repeat(64)
const fixed = () => new Date('2026-12-13T00:00:00.000Z')
const later = () => new Date('2026-12-14T00:00:00.000Z')

const input = (over: Partial<ReceiptInput> = {}): ReceiptInput => ({
  source: 'blender',
  slug: 'ov-daily-dweebs',
  original: { url: 'https://download.blender.org/demo/x.mp4', sha256: C, bytes: 1000 },
  play: { sha256: A, bytes: 5000, durationSec: 52.2, width: 1280, height: 720 },
  poster: { sha256: B },
  frames: [{ file: 'frames/f-00000.jpg', sec: 0 }],
  frameStepSec: 2,
  contactSheets: ['contact-01.jpg'],
  sheetLabels: true,
  maxHeight: 720,
  ...over,
})

test('parseArgs: 필수 인자·공식 도메인·기본값', () => {
  const args = parseArgs(['--source', 'blender', '--slug', 'ov-sintel', '--url', 'https://download.blender.org/durian/trailer/sintel_trailer-480p.mp4'])
  assert.ok(!('help' in args))
  if ('help' in args) return
  assert.equal(args.maxHeight, 720)
  assert.equal(args.commit, false)
  assert.equal(args.work, null)
  assert.deepEqual(parseArgs(['--help']), { help: true })
  assert.throws(() => parseArgs(['--source', 'blender', '--slug', 'ov-sintel']), /--url/)
  assert.throws(() => parseArgs(['--source', 'blender', '--slug', 'ov-sintel', '--url', 'https://example.com/a.mp4']), /공식 도메인/)
  assert.throws(() => parseArgs(['--source', 'blender', '--slug', 'ov-sintel', '--url', 'http://download.blender.org/a.mp4']), /공식 도메인/)
  assert.throws(() => parseArgs(['--source', 'youtube', '--slug', 'ov-sintel', '--url', 'https://download.blender.org/a.mp4']), /레지스트리/)
  assert.throws(() => parseArgs(['--source', 'blender', '--slug', 'sintel', '--url', 'https://download.blender.org/a.mp4']), /ov-/)
  assert.throws(() => parseArgs(['--source', 'blender', '--slug', 'ov-sintel', '--url', 'https://download.blender.org/a.mp4', '--max-height', '100']), /max-height/)
  assert.throws(() => parseArgs(['--bogus']), /모르는 인자/)
  const committed = parseArgs(['--commit', '--source', 'nasa', '--slug', 'ov-moon', '--url', 'https://images-assets.nasa.gov/video/a/a~orig.mp4', '--max-height', '480'])
  assert.ok(!('help' in committed) && committed.commit && committed.maxHeight === 480)
})

test('checkOfficialUrl: 하위 도메인 허용 · 닮은 도메인·계정 정보·폴더 거부', () => {
  assert.equal(checkOfficialUrl('blender', 'https://download.blender.org/a.mp4#t=3'), 'https://download.blender.org/a.mp4')
  assert.throws(() => checkOfficialUrl('blender', 'https://evilblender.org/a.mp4'))
  assert.throws(() => checkOfficialUrl('blender', 'https://blender.org.evil.com/a.mp4'))
  assert.throws(() => checkOfficialUrl('blender', 'https://user:pw@download.blender.org/a.mp4'))
  assert.throws(() => checkOfficialUrl('blender', 'https://download.blender.org/demo/'), /폴더/)
  // VOA 회차 페이지가 링크하는 배포 호스트는 정확한 호스트명만
  assert.equal(checkOfficialUrl('voa', 'https://voa-video-ns.akamaized.net/p/x_720p.mp4?cb=1'), 'https://voa-video-ns.akamaized.net/p/x_720p.mp4?cb=1')
  assert.throws(() => checkOfficialUrl('voa', 'https://evil.akamaized.net/p/x.mp4'), /voa-video-ns\.akamaized\.net/)
  assert.throws(() => checkOfficialUrl('blender', 'https://voa-video-ns.akamaized.net/p/x.mp4'))
})

test('originalExtension', () => {
  assert.equal(originalExtension('https://download.blender.org/a/B.MOV'), 'mov')
  assert.equal(originalExtension('https://download.blender.org/a/b.mp4?x=1'), 'mp4')
  assert.equal(originalExtension('https://download.blender.org/a/b.zip'), 'bin')
  assert.equal(originalExtension('https://download.blender.org/a/noext'), 'bin')
})

test('parseProbe: 첨부 그림 제외 · 화소 비율 · 소리 유무', () => {
  const p = parseProbe({
    format: { duration: '52.2083' },
    streams: [
      { codec_type: 'video', codec_name: 'mjpeg', width: 300, height: 300, disposition: { attached_pic: 1 } },
      { codec_type: 'video', codec_name: 'h264', width: 720, height: 576, sample_aspect_ratio: '16:15', profile: 'Main', pix_fmt: 'yuv420p' },
      { codec_type: 'audio', codec_name: 'aac' },
    ],
  })
  assert.deepEqual(p, { durationSec: 52.208, width: 720, height: 576, sar: 16 / 15, hasAudio: true, videoCodec: 'h264', profile: 'Main', pixFmt: 'yuv420p' })
  assert.equal(parseProbe({ format: { duration: '3' }, streams: [{ codec_type: 'video', width: 10, height: 10, sample_aspect_ratio: '0:1' }] }).sar, 1)
  assert.throws(() => parseProbe({ streams: [{ codec_type: 'audio' }] }), /영상 스트림/)
  assert.throws(() => parseProbe({ format: { duration: 'N/A' }, streams: [{ codec_type: 'video', width: 10, height: 10 }] }), /길이/)
})

test('targetDimensions: 높이 상한 · 짝수 · 화소 비율 · 키우지 않음', () => {
  assert.deepEqual(targetDimensions({ width: 1920, height: 1080, sar: 1 }, 720), { width: 1280, height: 720 })
  assert.deepEqual(targetDimensions({ width: 1920, height: 818, sar: 1 }, 720), { width: 1688, height: 720 })
  assert.deepEqual(targetDimensions({ width: 854, height: 480, sar: 1 }, 720), { width: 854, height: 480 })
  assert.deepEqual(targetDimensions({ width: 641, height: 361, sar: 1 }, 720), { width: 640, height: 360 })
  assert.deepEqual(targetDimensions({ width: 720, height: 576, sar: 16 / 15 }, 720), { width: 768, height: 576 })
  for (const d of [targetDimensions({ width: 1999, height: 1111, sar: 1 }, 481)]) assert.ok(d.width % 2 === 0 && d.height % 2 === 0)
})

test('frameSchedule: max(2, 길이/90) 간격 · 끝을 넘지 않음', () => {
  assert.equal(frameStep(10), 2)
  assert.deepEqual(frameSchedule(10), [0, 2, 4, 6, 8])
  assert.deepEqual(frameSchedule(1), [0])
  assert.deepEqual(frameSchedule(0.2), [0])
  assert.equal(frameStep(600), 7)
  const long = frameSchedule(1800)
  assert.equal(frameStep(1800), 20)
  assert.equal(long.length, 90)
  assert.ok(long.every(s => s < 1800))
  assert.throws(() => frameSchedule(0))
  assert.equal(frameFileName(7), 'f-00007.jpg')
  assert.equal(frameFileName(1234), 'f-01234.jpg')
  assert.equal(posterTime(52.208), 7.831)
})

test('timestampLabel · chunk · xstackLayout', () => {
  assert.equal(timestampLabel(0), '0m00s')
  assert.equal(timestampLabel(65.9), '1m05s')
  assert.equal(timestampLabel(3725), '1h02m05s')
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
  assert.deepEqual(chunk([], 16), [])
  assert.equal(xstackLayout(5, 4), '0_0|w0_0|w0+w0_0|w0+w0+w0_0|0_h0')
  assert.equal(xstackLayout(16, 4).split('|').length, 16)
  assert.equal(xstackLayout(16, 4).split('|')[15], 'w0+w0+w0_h0+h0+h0')
})

test('objectPath: 내용 주소 경로만', () => {
  assert.equal(objectPath('ov-daily-dweebs', A, 'mp4'), `play-open/ov-daily-dweebs/${A}.mp4`)
  assert.throws(() => objectPath('ov-daily-dweebs', 'abc', 'mp4'))
  assert.throws(() => objectPath('Daily', A, 'jpg'))
})

test('buildReceipt: LessonMedia 계약 · 주입 시각 · 같은 영상이면 createdAt 유지', () => {
  const r = buildReceipt(input(), fixed)
  assert.equal(r.createdAt, '2026-12-13T00:00:00.000Z')
  assert.equal(r.path, `play-open/ov-daily-dweebs/${A}.mp4`)
  assert.equal(r.poster.path, `play-open/ov-daily-dweebs/${B}.jpg`)
  assert.deepEqual(mediaIssues(r), [])
  assert.equal(r.encode.maxHeight, 720)
  const again = buildReceipt(input({ frames: [] }), later, r)
  assert.equal(again.createdAt, r.createdAt)
  const changed = buildReceipt(input({ play: { sha256: C, bytes: 5000, durationSec: 52.2, width: 1280, height: 720 } }), later, r)
  assert.equal(changed.createdAt, '2026-12-14T00:00:00.000Z')
  assert.throws(() => buildReceipt(input({ play: { sha256: A, bytes: 201 * 1024 * 1024, durationSec: 10, width: 1280, height: 720 } }), fixed), /200MB/)
  assert.throws(() => buildReceipt(input({ play: { sha256: A, bytes: 10, durationSec: 1801, width: 1280, height: 720 } }), fixed), /30분/)
  assert.throws(() => buildReceipt(input({ original: { url: 'http://x/a.mp4', sha256: C, bytes: 1 } }), fixed), /원본/)
  assert.ok(MAX_PLAY_BYTES <= 50 * 1024 * 1024)
})

test('수령증의 media 는 lesson.ts validateLessonDraft 를 그대로 통과한다', () => {
  const media = mediaOf(buildReceipt(input(), fixed))
  const draft = validateLessonDraft({
    slug: 'ov-daily-dweebs',
    titleKo: '강아지 이야기',
    media,
    credits: 'Daily Dweebs (CC BY 4.0) Blender Foundation',
    cues: [
      { id: 'c1', atSec: 0, endSec: 3, caption: 'A dog runs.', words: ['dog'], stop: { prompt: '무엇이 보여요?', choices: ['dog', 'cat', 'sun'], answer: 'dog' } },
      { id: 'c2', atSec: 4, endSec: 7, caption: 'The cat sits.', words: ['cat'], stop: { prompt: '무엇이 보여요?', choices: ['cat', 'dog', 'sun'], answer: 'cat' } },
      { id: 'c3', atSec: 8, endSec: 11, caption: 'The sun is hot.', words: ['sun'] },
    ],
  })
  assert.deepEqual(draft.media, media)
})

test('deriveKey · transcodeArgs · escapeFontPath', () => {
  assert.notEqual(deriveKey(A, 720), deriveKey(A, 480))
  const withAudio = transcodeArgs('in.mov', 'out.mp4', { width: 1280, height: 720 }, true)
  assert.ok(withAudio.includes('libx264') && withAudio.includes('+faststart') && withAudio.includes('128k'))
  assert.ok(withAudio.includes('scale=1280:720:flags=lanczos,setsar=1,format=yuv420p'))
  assert.equal(withAudio.at(-1), 'out.mp4')
  const silent = transcodeArgs('in.mov', 'out.mp4', { width: 640, height: 360 }, false)
  assert.ok(silent.includes('-an') && !silent.includes('0:a:0'))
  assert.equal(escapeFontPath('C:\\Windows\\Fonts\\arial.ttf'), "'C\\:/Windows/Fonts/arial.ttf'")
})

test('--trim-start: 해석·변환 인자·재사용 열쇠·수령증 (0 이면 기존과 같은 모양)', () => {
  const base = ['--source', 'nasa', '--slug', 'ov-eagles', '--url', 'https://images-assets.nasa.gov/video/a/a~large.mp4']
  const none = parseArgs(base)
  assert.ok(!('help' in none) && none.trimStartSec === 0)
  const trimmed = parseArgs([...base, '--trim-start', '7.5'])
  assert.ok(!('help' in trimmed) && trimmed.trimStartSec === 7.5)
  for (const bad of ['-1', '61', '7.25', 'abc', '1e1']) assert.throws(() => parseArgs([...base, '--trim-start', bad]), /trim-start/)
  // 0 이면 열쇠·인자가 자르기 기능 전과 같다(이미 발행한 수업의 재실행이 변환을 다시 하지 않는다)
  assert.equal(deriveKey(A, 720, 0), deriveKey(A, 720))
  assert.notEqual(deriveKey(A, 720, 7), deriveKey(A, 720))
  assert.deepEqual(transcodeArgs('in.mp4', 'out.mp4', { width: 1280, height: 720 }, false, 0), transcodeArgs('in.mp4', 'out.mp4', { width: 1280, height: 720 }, false))
  const cut = transcodeArgs('in.mp4', 'out.mp4', { width: 1280, height: 720 }, false, 7)
  assert.ok(cut.indexOf('-ss') >= 0 && cut.indexOf('-ss') < cut.indexOf('-i') && cut[cut.indexOf('-ss') + 1] === '7')
  assert.equal('trimStartSec' in buildReceipt(input(), fixed).encode, false)
  assert.equal(buildReceipt(input({ trimStartSec: 7 }), fixed).encode.trimStartSec, 7)
})
