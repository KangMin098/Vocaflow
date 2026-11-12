// apps/web/tests/e2e-live/b05-audio-mic.live.spec.ts
//
// B05 FAKE-DEVICE 러너 — docs/final/FINAL_LEDGER.md B05(J06): 「지원 환경의 실제 듣기·녹음/마이크·받아쓰기 필수 수행 … 기기 인식 문자열·대역만으로 성공 판정 금지」.
// **이 스펙의 결과는 B05 통과가 아니다.** Chromium 가짜 장치(--use-fake-device-for-media-stream 의 합성 톤 · --use-fake-ui-for-media-stream 의 자동 허용)로
// 자동화 브라우저가 증명할 수 있는 부분만 잰다. 실제 스피커로 소리가 들리는지 · 실제 마이크로 사람 목소리가 들어가는지는
// docs/final/review/B05-human-device-check-20261112.md 의 사람 확인 항목이다.
//
// 잰 것:
//  (a) 마이크 허용 → EchoMatch(/text/<id>/echo) 녹음 단계 진입 · 앱이 연 MediaStream 이 무음이 아닌 프레임을 실제로 받는다(AnalyserNode RMS) ·
//      MediaRecorder 가 바이트를 만든다(requestData). 「완료」(채점 · 저장)는 누르지 않고 화면을 떠난다 — 시도 · 세션 저장 0.
//  (b1) EchoMatch 예시 음성(Piper TTS → AudioBufferSourceNode) 이 running 컨텍스트에서 시작되고 currentTime 이 버퍼 길이만큼 흘러 ended 에 닿는다 ·
//       버퍼가 무음이 아니다 · 앱 오류 안내 없음.
//  (b2) 받아쓰기 결과 화면의 「다시 듣기」(speechSynthesis) — 영어 음성 유무 · utterance start/end/error. 결과 화면은 기록하지 않는다(DictationResultsClient).
//       「이 문항만 다시」 는 누르지 않는다(세션 쓰기).
//
// 쓰기 상한: 전부 0. 브라우저가 낸 Supabase REST/RPC 쓰기 · 같은 출처 /api/* POST · server action POST 를 세고 하나라도 있으면 실패한다.
//   auth 경로(로그인 · 토큰 갱신)는 행 쓰기가 아니므로 따로 센다. 서버 컴포넌트가 하는 쓰기는 브라우저에 보이지 않는다 — 읽기 화면만 연다.
// 자료: B05_ECHO_TEXT_ID(uuid, 없으면 B01_J06_ECHO_TEXT_ID). 받아쓰기는 학습자 A 허브의 첫 결과 링크(이미 완료된 세션 · 없으면 b2 는 SKIP 으로 남긴다).
// 게이트: B05_LIVE_RUN=1 이 아니면 skip(skip 은 PASS 가 아니다). 재시도 0.
// 증거: .vfc-runs/b05-audio-mic-<YYYYMMDD>[-HHMMSS]/ 스크린샷 · evidence.json(label FAKE_DEVICE_EVIDENCE).

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Browser, type BrowserContext, type Page, type Request } from '@playwright/test'

import { REPO_ROOT, VIEWPORT, guardWrites, isAnalyticsEvent, openLearnerContext, redact } from './b01-live-support'

export const WRITE_CAPS = Object.freeze({ rest: 0, apiPost: 0, serverAction: 0, deletes: 0 })
const LIVE = process.env.B05_LIVE_RUN === '1'
const ECHO_TEXT_ID = (process.env.B05_ECHO_TEXT_ID ?? process.env.B01_J06_ECHO_TEXT_ID ?? '').trim().toLowerCase()
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** RMS 가 이 값을 넘는 분석 프레임을 「무음 아님」 으로 센다(가짜 장치 톤은 0.05 안팎, 디지털 무음은 0). */
const NON_SILENT_RMS = 0.001

interface WriteLog {
  rest: Record<string, number>
  rpc: Record<string, number>
  apiPost: Record<string, number>
  serverAction: string[]
  deletes: number
  auth: number
}

/** 요청 하나를 쓰기 분류에 넣는다. 읽기(GET/HEAD/OPTIONS)는 null. */
export function classifyWrite(method: string, url: string, appOrigin: string, isServerAction: boolean): { kind: keyof Omit<WriteLog, 'deletes'>; target: string } | null {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return null
  const u = new URL(url)
  if (u.origin === appOrigin) {
    if (isServerAction) return { kind: 'serverAction', target: u.pathname }
    if (u.pathname.startsWith('/api/')) return { kind: 'apiPost', target: u.pathname }
    return null
  }
  const rest = u.pathname.match(/^\/rest\/v1\/(rpc\/)?([^/?]+)/)
  if (rest) return { kind: rest[1] ? 'rpc' : 'rest', target: rest[2]! }
  if (u.pathname.startsWith('/auth/v1/')) return { kind: 'auth', target: u.pathname }
  return null
}

function watch(page: Page, appOrigin: string, log: WriteLog): () => void {
  const onRequest = (req: Request) => {
    const c = classifyWrite(req.method(), req.url(), appOrigin, !!req.headers()['next-action'])
    if (!c) return
    if (req.method() === 'DELETE') log.deletes += 1
    if (c.kind === 'serverAction') log.serverAction.push(c.target)
    else if (c.kind === 'auth') log.auth += 1
    else log[c.kind][c.target] = (log[c.kind][c.target] ?? 0) + 1
  }
  // 서버에 실제로 도달해 끝난 요청만 센다 — guardWrites 가 막은 요청(requestfailed)은 쓰기가 아니다.
  page.on('requestfinished', onRequest)
  return () => page.off('requestfinished', onRequest)
}

function assertNoWrites(log: WriteLog): void {
  expect(log.deletes, 'DELETE 요청이 나갔다').toBe(WRITE_CAPS.deletes)
  expect(log.rest, 'Supabase REST 쓰기가 나갔다').toEqual({})
  // rpc — 읽기 함수도 POST 라 구분이 안 된다. 이 화면들은 지금까지 rpc 0 이었다(증거) — 하나라도 나가면 실패로 보고 사람이 대조한다(2026-11-12 Codex 지적).
  expect(log.rpc, 'Supabase RPC POST 가 나갔다(읽기 함수인지 대조 필요)').toEqual({})
  expect(log.apiPost, '/api/* POST 가 나갔다').toEqual({})
  expect(log.serverAction.length, `server action POST 가 나갔다: ${log.serverAction.join(', ')}`).toBe(WRITE_CAPS.serverAction)
}

/**
 * 페이지 안 계측 — 앱 코드는 바꾸지 않고 Web Audio · MediaRecorder · speechSynthesis 의 원형 메서드를 감싸 관찰만 한다.
 * 결과는 window.__b05 에 숫자 · 불리언만 남긴다(오디오 내용 · 문장은 남기지 않는다).
 */
function instrument(): void {
  type Play = { duration: number; ctxState: string; t0: number; t1: number | null; bufferRms: number }
  const w = window as unknown as Record<string, unknown>
  const state = {
    mic: { sources: 0, frames: 0, nonSilentFrames: 0, maxRms: 0, trackLabel: '', trackMuted: null as boolean | null, trackReadyState: '' },
    recorder: { started: 0, chunks: 0, bytes: 0, mime: '' },
    plays: [] as Play[],
    speech: { voices: 0, englishVoices: 0, speakCalls: 0, starts: 0, ends: 0, errors: [] as string[] },
    recog: { created: 0, starts: 0, results: 0, lastTranscript: '', errors: [] as string[], ends: 0 },
    recorders: [] as MediaRecorder[],
  }
  w.__b05 = state
  const rms = (buf: Float32Array) => {
    let s = 0
    for (let i = 0; i < buf.length; i += 1) s += buf[i]! * buf[i]!
    return Math.sqrt(s / Math.max(1, buf.length))
  }

  const AC = window.AudioContext
  if (AC) {
    const origSource = AC.prototype.createMediaStreamSource
    AC.prototype.createMediaStreamSource = function (this: AudioContext, stream: MediaStream) {
      const node = origSource.call(this, stream)
      state.mic.sources += 1
      const track = stream.getAudioTracks()[0]
      if (track) {
        state.mic.trackLabel = track.label
        state.mic.trackMuted = track.muted
        state.mic.trackReadyState = track.readyState
      }
      const an = this.createAnalyser()
      an.fftSize = 2048
      node.connect(an)
      const data = new Float32Array(an.fftSize)
      const timer = setInterval(() => {
        if (track && track.readyState === 'ended') {
          clearInterval(timer)
          return
        }
        an.getFloatTimeDomainData(data)
        const r = rms(data)
        state.mic.frames += 1
        if (r > state.mic.maxRms) state.mic.maxRms = r
        if (r > 0.001) state.mic.nonSilentFrames += 1
      }, 50)
      return node
    }
  }

  const BS = window.AudioBufferSourceNode
  if (BS) {
    const origStart = BS.prototype.start
    BS.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<AudioBufferSourceNode['start']>) {
      const buf = this.buffer
      const play: Play = {
        duration: buf ? buf.duration : 0,
        ctxState: this.context.state,
        t0: this.context.currentTime,
        t1: null,
        bufferRms: buf && buf.numberOfChannels > 0 ? rms(buf.getChannelData(0)) : 0,
      }
      state.plays.push(play)
      this.addEventListener('ended', () => {
        play.t1 = this.context.currentTime
      })
      return origStart.apply(this, args)
    }
  }

  const MR = window.MediaRecorder
  if (MR) {
    const origStart = MR.prototype.start
    MR.prototype.start = function (this: MediaRecorder, ...args: Parameters<MediaRecorder['start']>) {
      state.recorder.started += 1
      state.recorder.mime = this.mimeType
      state.recorders.push(this)
      this.addEventListener('dataavailable', (e: BlobEvent) => {
        state.recorder.chunks += 1
        state.recorder.bytes += e.data.size
      })
      return origStart.apply(this, args)
    }
  }

  // 앱의 음성 인식(webkitSpeechRecognition) — 인스턴스에 관찰 리스너만 덧붙인다(앱 핸들러는 그대로 받는다).
  const wr = window as unknown as Record<string, unknown>
  for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
    const Orig = wr[name] as (new () => EventTarget) | undefined
    if (!Orig) continue
    wr[name] = new Proxy(Orig, {
      construct(target, args) {
        const r = Reflect.construct(target, args) as EventTarget
        state.recog.created += 1
        r.addEventListener('start', () => {
          state.recog.starts += 1
        })
        r.addEventListener('end', () => {
          state.recog.ends += 1
        })
        r.addEventListener('error', (e) => {
          state.recog.errors.push(String((e as unknown as { error?: string }).error))
        })
        r.addEventListener('result', (e) => {
          state.recog.results += 1
          const res = (e as unknown as { results: ArrayLike<ArrayLike<{ transcript: string }>> }).results
          const parts: string[] = []
          for (let k = 0; k < res.length; k += 1) parts.push(res[k]![0]?.transcript ?? '')
          state.recog.lastTranscript = parts.join(' ').trim().slice(0, 120)
        })
        return r
      },
    })
  }

  const ss = window.speechSynthesis
  if (ss) {
    const origSpeak = ss.speak.bind(ss)
    ss.speak = (u: SpeechSynthesisUtterance) => {
      state.speech.speakCalls += 1
      const voices = ss.getVoices()
      state.speech.voices = voices.length
      state.speech.englishVoices = voices.filter((v) => /^en/i.test(v.lang)).length
      u.addEventListener('start', () => {
        state.speech.starts += 1
      })
      u.addEventListener('end', () => {
        state.speech.ends += 1
      })
      u.addEventListener('error', (e) => {
        state.speech.errors.push(String((e as SpeechSynthesisErrorEvent).error))
      })
      origSpeak(u)
    }
  }
}

type B05State = {
  mic: { sources: number; frames: number; nonSilentFrames: number; maxRms: number; trackLabel: string; trackMuted: boolean | null; trackReadyState: string }
  recorder: { started: number; chunks: number; bytes: number; mime: string }
  plays: { duration: number; ctxState: string; t0: number; t1: number | null; bufferRms: number }[]
  speech: { voices: number; englishVoices: number; speakCalls: number; starts: number; ends: number; errors: string[] }
  recog: { created: number; starts: number; results: number; lastTranscript: string; errors: string[]; ends: number }
}

async function readState(page: Page): Promise<B05State> {
  return page.evaluate(() => {
    const s = (window as unknown as { __b05: B05State & { recorders?: unknown } }).__b05
    const { recorders: _drop, ...rest } = s as B05State & { recorders?: unknown }
    void _drop
    return JSON.parse(JSON.stringify(rest)) as B05State
  })
}

class B05Evidence {
  readonly dir: string
  readonly startedAt = new Date().toISOString()
  readonly checks: Record<string, { status: 'PASS' | 'FAIL' | 'SKIP'; at: string; detail: Record<string, unknown> }> = {}
  private shots = 0

  constructor(
    readonly meta: Record<string, unknown>,
    prefix = 'b05-audio-mic',
  ) {
    const date = this.startedAt.slice(0, 10).replace(/-/g, '')
    const base = path.join(REPO_ROOT, '.vfc-runs', `${prefix}-${date}`)
    const stamp = this.startedAt.slice(11, 19).replace(/:/g, '')
    this.dir = fs.existsSync(path.join(base, 'evidence.json')) ? `${base}-${stamp}` : base
    fs.mkdirSync(this.dir, { recursive: true })
  }

  async shot(page: Page, name: string): Promise<void> {
    this.shots += 1
    await page.screenshot({ path: path.join(this.dir, `${String(this.shots).padStart(2, '0')}-${name}.png`), fullPage: false })
  }

  record(id: string, status: 'PASS' | 'FAIL' | 'SKIP', detail: Record<string, unknown>): void {
    this.checks[id] = { status, at: new Date().toISOString(), detail }
    this.save()
  }

  save(): void {
    const body = {
      label: 'FAKE_DEVICE_EVIDENCE',
      ledger: 'docs/final/FINAL_LEDGER.md#B05',
      notB05Pass: 'Chromium 가짜 장치 결과다. 실제 스피커 청취 · 실제 마이크 발화는 docs/final/review/B05-human-device-check-20261112.md 로 사람이 확인한다.',
      startedAt: this.startedAt,
      savedAt: new Date().toISOString(),
      meta: this.meta,
      checks: this.checks,
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

// 가짜 장치는 브라우저 실행 옵션이라 파일 맨 위에서 정한다(describe 안에서는 워커가 갈려 허용되지 않는다).
test.use({
  viewport: VIEWPORT,
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  },
})

test.describe('B05 FAKE-DEVICE — 마이크 허용 녹음 프레임 · 예시 음성 재생 · 받아쓰기 다시 듣기(쓰기 0)', () => {
  test.skip(!LIVE, '승인된 B05 fake-device 실행에서만(B05_LIVE_RUN=1)')
  test.describe.configure({ mode: 'serial', retries: 0 })

  let ctx: BrowserContext | undefined
  test.afterAll(async () => {
    await ctx?.close()
  })

  test('EchoMatch 예시 재생 → 녹음 프레임(저장 전 이탈) · 받아쓰기 결과 다시 듣기', async ({ browser, baseURL }) => {
    test.setTimeout(8 * 60_000)
    expect(UUID_RE.test(ECHO_TEXT_ID), 'B05_ECHO_TEXT_ID(또는 B01_J06_ECHO_TEXT_ID) 가 uuid 가 아니다').toBe(true)
    const origin = new URL(baseURL ?? 'http://localhost:3000').origin
    const ev = new B05Evidence({ echoTextId: ECHO_TEXT_ID, writeCaps: WRITE_CAPS, flags: ['fake-ui', 'fake-device', 'autoplay'], headless: true })
    const log: WriteLog = { rest: {}, rpc: {}, apiPost: {}, serverAction: [], deletes: 0, auth: 0 }

    ctx = await openLearnerContext(browser, 'A', '/dictate')
    // 쓰기 0 보장(2026-11-12): 1차 실행에서 화면 진입 분석 이벤트 1건 · server action 1건이 나갔다 — 승인 쓰기 0 이므로 브라우저에서 막는다.
    const guard = await guardWrites(ctx, [
      { name: 'funnel_events', cap: 0, match: isAnalyticsEvent },
      { name: 'server_action', cap: 0, match: (m, _u, h) => m === 'POST' && !!h['next-action'] },
      { name: 'rest_write', cap: 0, match: (m, u) => m !== 'GET' && m !== 'HEAD' && new URL(u).pathname.includes('/rest/v1/') },
    ])
    ev.record('write-guard', 'SKIP', { note: '설치됨 — 판정은 실행 끝(finally)에서 guard.sent 전부 0 단언 뒤 기록한다.', guard })
    await ctx.grantPermissions(['microphone'], { origin })
    await ctx.addInitScript(instrument)
    const page = await ctx.newPage()
    const unwatch = watch(page, origin, log)
    const pageErrors: string[] = []
    page.on('pageerror', (e) => pageErrors.push(redact(e.message).slice(0, 200)))

    try {
      // ── 마이크 허용 → 시작 가능 ──
      await page.goto(`/text/${ECHO_TEXT_ID}/echo`, { waitUntil: 'domcontentloaded' })
      const gate = page.getByRole('button', { name: /마이크 사용 허용/ })
      await expect(gate).toBeVisible({ timeout: 45_000 })
      await gate.click()
      const start = page.getByRole('button', { name: /^시작/ })
      await expect(start, '「시작」 이 활성화되지 않았다(음성 모델 준비 실패?)').toBeEnabled({ timeout: 180_000 })
      await ev.shot(page, 'echo-ready')
      await start.click()

      // ── (b1) 예시 음성 재생: 녹음 단계로 넘어가면 재생이 ended 에 닿은 것이다(startListen 이 playAudioBuffer 를 await) ──
      await expect(page.getByText('녹음 중')).toBeVisible({ timeout: 90_000 })
      const afterPlay = await readState(page)
      const play = afterPlay.plays[0]
      const b1 = {
        plays: afterPlay.plays.length,
        duration: play?.duration ?? null,
        ctxStateAtStart: play?.ctxState ?? null,
        clockAdvanced: play && play.t1 != null ? play.t1 - play.t0 : null,
        bufferRms: play?.bufferRms ?? null,
        pageErrors: [...pageErrors],
      }
      const b1ok = !!play && play.ctxState === 'running' && play.duration > 0.3 && play.t1 != null && play.t1 - play.t0 >= play.duration * 0.9 && play.bufferRms > NON_SILENT_RMS
      ev.record('b1-echo-reference-playback', b1ok ? 'PASS' : 'FAIL', b1)
      expect(b1ok, `예시 음성 재생 근거 부족: ${JSON.stringify(b1)}`).toBe(true)

      // ── (a) 녹음: 2.5 초 동안 마이크 프레임 · MediaRecorder 바이트 ──
      await page.waitForTimeout(2_500)
      await page.evaluate(() => {
        const s = (window as unknown as { __b05: { recorders: MediaRecorder[] } }).__b05
        for (const r of s.recorders) if (r.state === 'recording') r.requestData()
      })
      await page.waitForTimeout(500)
      await ev.shot(page, 'echo-recording')
      const rec = await readState(page)
      const a = {
        micSources: rec.mic.sources,
        frames: rec.mic.frames,
        nonSilentFrames: rec.mic.nonSilentFrames,
        maxRms: Number(rec.mic.maxRms.toFixed(4)),
        trackIsFake: /fake/i.test(rec.mic.trackLabel),
        trackMuted: rec.mic.trackMuted,
        trackReadyState: rec.mic.trackReadyState,
        recorderStarted: rec.recorder.started,
        recorderBytes: rec.recorder.bytes,
        recorderMime: rec.recorder.mime,
      }
      // 가짜 장치 톤은 삑-쉼 주기라 무음 프레임이 절반쯤 섞인다(2026-11-11 실측 32/65) — 비율이 아니라 무음 아닌 프레임 수로 본다.
      const aok = a.micSources >= 1 && a.frames >= 10 && a.nonSilentFrames >= 10 && a.recorderStarted >= 1 && a.recorderBytes > 0
      ev.record('a-echo-mic-recording', aok ? 'PASS' : 'FAIL', a)
      expect(aok, `녹음 프레임 근거 부족: ${JSON.stringify(a)}`).toBe(true)

      // 「완료」 를 누르지 않는다 — 채점 · 시도/세션 저장 없이 떠난다(세션이 없으면 마감 요청도 없다).
      await page.goto('/dictate', { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1_500)

      // ── (b2) 받아쓰기 결과 다시 듣기(speechSynthesis) ──
      const link = page.locator('a[href*="/dictate/results?sessionId="]').first()
      if (!(await link.isVisible({ timeout: 20_000 }).catch(() => false))) {
        ev.record('b2-dictation-relisten', 'SKIP', { reason: '학습자 A 허브에 완료된 받아쓰기 결과 링크가 없다' })
      } else {
        await link.click()
        await page.waitForURL(/\/dictate\/results\?sessionId=/, { timeout: 45_000 })
        const relisten = page.getByRole('button', { name: /^1번 문장 다시 듣기$/ })
        const noVoice = page.getByText('이 기기에서 영어 음성을 찾지 못해')
        await expect(relisten.or(noVoice).first()).toBeVisible({ timeout: 45_000 })
        if (await noVoice.isVisible().catch(() => false)) {
          await ev.shot(page, 'dictation-relisten-no-voice')
          ev.record('b2-dictation-relisten', 'SKIP', { reason: '이 브라우저에 영어 시스템 음성이 없다 — 앱은 안내를 띄웠다(가짜 장치로 재현 불가 · 사람 확인 항목)' })
        } else {
          await relisten.click()
          await expect.poll(async () => (await readState(page)).speech.ends + (await readState(page)).speech.errors.length, { timeout: 30_000 }).toBeGreaterThan(0)
          await ev.shot(page, 'dictation-relisten')
          const s = (await readState(page)).speech
          const b2ok = s.speakCalls >= 1 && s.starts >= 1 && s.ends >= 1 && s.errors.length === 0 && s.englishVoices >= 1
          ev.record('b2-dictation-relisten', b2ok ? 'PASS' : 'FAIL', { ...s, note: 'utterance start/end 는 OS 음성 엔진의 이벤트다 — 스피커 출력 증거가 아니다' })
          expect(b2ok, `다시 듣기 근거 부족: ${JSON.stringify(s)}`).toBe(true)
        }
      }
    } finally {
      unwatch()
      try {
        assertNoWrites(log)
        expect(Object.values(guard.sent).every((n) => n === 0), `차단 장치가 쓰기를 보냈다: ${JSON.stringify(guard.sent)}`).toBe(true)
        ev.record('write-guard', 'PASS', { note: '상한 0 · 실제 전송 0 단언 통과(blocked 는 앱이 쓰려 한 횟수)', guard })
        ev.record('writes', 'PASS', { observed: log, caps: WRITE_CAPS })
      } catch (e) {
        ev.record('writes', 'FAIL', { observed: log, caps: WRITE_CAPS })
        throw e
      }
      await page.close()
    }
  })
})

// ── 파일 입력 가짜 마이크(2026-11-12) ──
// --use-file-for-fake-audio-capture 는 브라우저 실행 옵션이라 파일마다 브라우저를 따로 띄운다.
//  (c) 무음 파일: 녹음 프레임이 전부 무음 → 「완료」 → 앱은 점수 대신 「비교에 필요한 음성 정보가 부족해요」 를 낸다.
//      이 경로는 점수 · 저장 전에 돌아간다(EchoMatchPlayer.stopRecording: comparisonAvailability 미달 → setError · return).
//      그래도 guardWrites 가 모든 쓰기를 0 으로 막는다.
//  (d) 영어 발화 파일(Windows SAPI Zira, B05_SPEECH_WAV): 녹음 프레임이 무음이 아니고 앱의 음성 인식이 시작된다.
//      「완료」 는 누르지 않는다 — 유효한 발화는 채점 뒤 시도 저장 · learning_records 쓰기로 이어진다(쓰기 0 승인).
const SILENCE_WAV = path.join(REPO_ROOT, 'apps', 'web', 'tests', 'fixtures', 'audio', 'silence-3s.wav')
const SPEECH_WAV = (process.env.B05_SPEECH_WAV ?? '').trim()
const HIGH_SCORE_RE = /훌륭해요! 억양|좋아요! 자연스러운 억양|Good start! 다시 한 번/

test.describe('B05 FAKE-DEVICE — 파일 입력 마이크: 무음 → 비교 불가 안내 · 영어 발화 → 프레임 · 인식(쓰기 0)', () => {
  test.skip(!LIVE, '승인된 B05 fake-device 실행에서만(B05_LIVE_RUN=1)')
  test.describe.configure({ mode: 'serial', retries: 0 })

  test('무음 녹음은 점수가 아니라 비교 불가 안내 · 영어 발화는 무음 아닌 프레임', async ({ playwright, baseURL }) => {
    test.setTimeout(10 * 60_000)
    expect(UUID_RE.test(ECHO_TEXT_ID), 'B05_ECHO_TEXT_ID 가 uuid 가 아니다').toBe(true)
    expect(fs.existsSync(SILENCE_WAV), `${SILENCE_WAV} 가 없다 — node tests/fixtures/audio/make-b05-wavs.mjs`).toBe(true)
    const origin = new URL(baseURL ?? 'http://localhost:3000').origin
    const ev = new B05Evidence({ echoTextId: ECHO_TEXT_ID, writeCaps: WRITE_CAPS, flags: ['fake-ui', 'fake-device', 'file-capture', 'autoplay'], headless: true, speechWav: SPEECH_WAV ? path.basename(SPEECH_WAV) : null }, 'b05-audio-file')

    async function recordFrom(wav: string, name: string, then: (page: Page) => Promise<void>): Promise<B05State> {
      const browser: Browser = await playwright.chromium.launch({
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'],
      })
      const log: WriteLog = { rest: {}, rpc: {}, apiPost: {}, serverAction: [], deletes: 0, auth: 0 }
      try {
        const ctx = await openLearnerContext(browser, 'A', '/dictate', origin)
        const guard = await guardWrites(ctx, [
          { name: 'funnel_events', cap: 0, match: isAnalyticsEvent },
          { name: 'server_action', cap: 0, match: (m, _u, h) => m === 'POST' && !!h['next-action'] },
          { name: 'rest_write', cap: 0, match: (m, u) => m !== 'GET' && m !== 'HEAD' && new URL(u).pathname.includes('/rest/v1/') },
          { name: 'api_write', cap: 0, match: (m, u) => m !== 'GET' && m !== 'HEAD' && new URL(u).origin === origin && new URL(u).pathname.startsWith('/api/') },
        ])
        await ctx.grantPermissions(['microphone'], { origin })
        await ctx.addInitScript(instrument)
        const page = await ctx.newPage()
        const unwatch = watch(page, origin, log)
        try {
          await page.goto(`${origin}/text/${ECHO_TEXT_ID}/echo`, { waitUntil: 'domcontentloaded' })
          const gate = page.getByRole('button', { name: /마이크 사용 허용/ })
          await expect(gate).toBeVisible({ timeout: 45_000 })
          await gate.click()
          const start = page.getByRole('button', { name: /^시작/ })
          await expect(start).toBeEnabled({ timeout: 180_000 })
          await start.click()
          await expect(page.getByText('녹음 중')).toBeVisible({ timeout: 90_000 })
          await page.waitForTimeout(3_500)
          await page.evaluate(() => {
            const s = (window as unknown as { __b05: { recorders: MediaRecorder[] } }).__b05
            for (const r of s.recorders) if (r.state === 'recording') r.requestData()
          })
          await page.waitForTimeout(500)
          await ev.shot(page, `${name}-recording`)
          const st = await readState(page)
          await then(page)
          return st
        } finally {
          unwatch()
          assertNoWrites(log)
          expect(Object.values(guard.sent).every((n) => n === 0), `차단 장치가 쓰기를 보냈다: ${JSON.stringify(guard.sent)}`).toBe(true)
          ev.record(`${name}-writes`, 'PASS', { observed: log, guard })
          await ctx.close()
        }
      } finally {
        await browser.close()
      }
    }

    // ── (c) 무음 ──
    let silenceUi: Record<string, unknown> = {}
    const sil = await recordFrom(SILENCE_WAV, 'c-silence', async (page) => {
      await page.getByRole('button', { name: /완료/ }).click()
      const notice = page.getByText('비교에 필요한 음성 정보가 부족해요')
      await expect(notice).toBeVisible({ timeout: 60_000 })
      await ev.shot(page, 'c-silence-result')
      const body = (await page.locator('main').innerText().catch(() => '')) || ''
      silenceUi = {
        unavailableNotice: true,
        notRecorded: body.includes('이번 녹음은 점수나 기록에 반영되지 않았어요'),
        highScoreLabel: HIGH_SCORE_RE.test(body),
        scoreSaveNotice: /저장|기록됐/.test(body) && !body.includes('반영되지 않았어요'),
      }
    })
    const c = { frames: sil.mic.frames, nonSilentFrames: sil.mic.nonSilentFrames, maxRms: Number(sil.mic.maxRms.toFixed(5)), recorderBytes: sil.recorder.bytes, ...silenceUi }
    const cok = c.frames >= 10 && c.nonSilentFrames === 0 && silenceUi.unavailableNotice === true && silenceUi.notRecorded === true && silenceUi.highScoreLabel === false
    ev.record('c-silence-no-score', cok ? 'PASS' : 'FAIL', c)
    expect(cok, `무음 판정 근거 부족: ${JSON.stringify(c)}`).toBe(true)

    // ── (d) 영어 발화 ──
    if (!SPEECH_WAV || !fs.existsSync(SPEECH_WAV)) {
      ev.record('d-speech-frames', 'SKIP', { reason: 'B05_SPEECH_WAV 가 없다 — node tests/fixtures/audio/make-b05-wavs.mjs --speech <out.wav> "<문장>"' })
      return
    }
    const sp = await recordFrom(SPEECH_WAV, 'd-speech', async () => {
      // 「완료」 를 누르지 않는다(채점 뒤 저장 경로). 화면을 닫으면 녹음 · 인식이 버려진다.
    })
    const d = {
      frames: sp.mic.frames,
      nonSilentFrames: sp.mic.nonSilentFrames,
      maxRms: Number(sp.mic.maxRms.toFixed(4)),
      recorderBytes: sp.recorder.bytes,
      recognition: sp.recog,
      note: '인식 결과는 브라우저 음성 인식 서비스에 달렸다 — 결과 0 이어도 FAIL 로 삼지 않고 기록만 한다. 점수 · 억양 선은 「완료」(저장 경로) 뒤에만 그려져 사람 확인 항목으로 남긴다.',
    }
    const dok = d.frames >= 10 && d.nonSilentFrames >= 10 && d.recorderBytes > 0
    ev.record('d-speech-frames', dok ? 'PASS' : 'FAIL', d)
    expect(dok, `영어 발화 프레임 근거 부족: ${JSON.stringify(d)}`).toBe(true)
  })
})
