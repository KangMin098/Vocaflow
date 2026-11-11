// apps/web/tests/e2e-live/utils/live-run.ts
// B01 실환경 수용 러너 공용 — 게이트 · 학습자 자격(프로세스 env 에서만 읽고 출력하지 않는다) · 실제 /login 로그인 상태 재사용 ·
// 단계 증거(1440 스크린샷 + .vfc-runs/b01-<journey>-<date>/evidence.json) · 브라우저가 보낸 Supabase 쓰기 관찰 ·
// 학습자 자신의 세션으로 하는 RLS 범위 행 수 읽기(service_role · 가짜 JWT 없음 — 토큰은 브라우저 안에서만 쓰고 밖으로 내보내지 않는다).
//
// 행 수의 정본은 Team Lead 의 SQL(before/after)이다. 여기서 세는 것은 ① 브라우저에서 관찰한 쓰기 요청 ② 학습자 세션으로 읽은 행 수이며,
// 서버 액션·서버 컴포넌트가 하는 쓰기(장 완료 · 읽기 세션 · 자동 단어 추출)는 브라우저에 보이지 않으므로 evidence 에 그렇게 표시한다.
import fs from 'node:fs'
import path from 'node:path'
import { expect, type Browser, type Locator, type Page, type Response } from '@playwright/test'

export const LIVE_SKIP_REASON = '승인된 B01 live 실행에서만(B01_LIVE_RUN=1)'

export function liveRunEnabled(): boolean {
  return process.env.B01_LIVE_RUN === '1'
}

// ─── 학습자 자격 · 로그인 ─────────────────────────────────────────────

export type Learner = 'A' | 'B'
export interface LearnerCredentials {
  email: string
  password: string
}

/** dev-mode `development_account_configurations` 의 합성 개발 학습자. 값은 프로세스 env 에서만 읽고 어디에도 쓰지 않는다. */
export function learnerCredentials(who: Learner): LearnerCredentials {
  const prefix = `VFC_STORY_DEV_LEARNER_${who}`
  const email = process.env[`${prefix}_EMAIL`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (!email || !password) {
    throw new Error(`${prefix}_EMAIL / ${prefix}_PASSWORD 가 프로세스 환경에 없다 — AI-Control bin/qa-withenv.mjs --dotenv 로 주입한다(값은 출력하지 않는다)`)
  }
  return { email, password }
}

export function learnerStatePath(who: Learner): string {
  return `playwright-auth/.auth-b01-learner-${who.toLowerCase()}.json`
}

/** 실제 /login 화면 로그인 1회 — 성공하면 /login 밖에 도달한 상태다. 재시도 없음(한도 압력을 더 밀지 않는다). */
export async function loginLearner(page: Page, creds: LearnerCredentials): Promise<void> {
  // 로그인 요청이 Supabase 주소·공개 키를 드러낸다 — 뒤의 RLS 범위 행 수 읽기에 쓴다
  const note = (res: Response) => void noteEndpoint(res)
  page.on('response', note)
  try {
    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await page.fill('input[type="email"]', creds.email)
    await page.fill('input[type="password"]', creds.password)
    await page.click('button[type="submit"]')
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 })
  } finally {
    page.off('response', note)
  }
}

/**
 * 학습자별 로그인 상태 파일을 보장한다 — 실제로 유효하면 재사용, 아니면 실제 로그인 1회(tests/e2e/utils/auth.ts 의 ensureAuthState 와 같은 규칙).
 * 그 모듈을 그대로 들이지 않는 이유: fixtures/test-user.ts 가 적재 시점에 PLAYWRIGHT_TEST_PASSWORD 를 요구해 수집(--list)·skip 실행까지 막는다.
 */
export async function ensureLearnerState(browser: Browser, who: Learner): Promise<string> {
  const statePath = learnerStatePath(who)
  const creds = learnerCredentials(who)
  if (fs.existsSync(statePath)) {
    const ctx = await browser.newContext({ storageState: statePath })
    const probe = await ctx.newPage()
    try {
      await probe.goto('/dictate', { waitUntil: 'domcontentloaded' })
      if (!/\/login/.test(probe.url())) return statePath
    } catch {
      /* 확인 실패 → 새로 로그인 */
    } finally {
      await ctx.close()
    }
  }
  fs.mkdirSync(path.dirname(statePath), { recursive: true })
  const page = await browser.newPage({ storageState: undefined })
  try {
    await loginLearner(page, creds)
    await page.context().storageState({ path: statePath })
  } finally {
    await page.close()
  }
  return statePath
}

// ─── 단계 증거 ────────────────────────────────────────────────────────

export interface EvidenceStep {
  index: number
  name: string
  at: string
  url: string
  screenshot: string | null
  data: Record<string, unknown>
}

interface EvidenceFile {
  journey: string
  status: 'RUNNING' | 'PASS' | 'FAIL'
  startedAt: string
  updatedAt: string
  meta: Record<string, unknown>
  summary: Record<string, unknown>
  steps: EvidenceStep[]
}

function evidenceRoot(): string {
  // apps/web/tests/e2e-live/utils → 저장소 루트
  return process.env.B01_EVIDENCE_ROOT ?? path.resolve(__dirname, '../../../../../.vfc-runs')
}

function todayCompact(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '')
}

/**
 * `.vfc-runs/b01-<journey>-<YYYYMMDD>/` 에 단계마다 스크린샷(1440)과 evidence.json 을 남긴다.
 * 단계마다 바로 파일에 쓴다 — 중간에 실패해도 그때까지의 증거가 남는다(자동 재시도 없음).
 * 같은 날 같은 여정의 파일이 있으면 이어 쓴다(한 여정이 테스트·워커 여럿에 걸칠 때).
 */
export class Evidence {
  readonly dir: string
  private readonly file: string
  private state: EvidenceFile
  /** 같은 날 앞선 테스트가 FAIL 이면 뒤 테스트가 PASS 여도 여정은 FAIL 로 남긴다. */
  private failedBefore = false

  constructor(journey: 'j02' | 'j06' | 'j08', meta: Record<string, unknown>) {
    this.dir = path.join(evidenceRoot(), `b01-${journey}-${todayCompact()}`)
    fs.mkdirSync(this.dir, { recursive: true })
    this.file = path.join(this.dir, 'evidence.json')
    const now = new Date().toISOString()
    let existing: EvidenceFile | null = null
    if (fs.existsSync(this.file)) {
      try {
        existing = JSON.parse(fs.readFileSync(this.file, 'utf8')) as EvidenceFile
      } catch {
        existing = null
      }
    }
    this.failedBefore = existing?.status === 'FAIL'
    this.state = existing
      ? { ...existing, status: 'RUNNING', meta: { ...existing.meta, ...meta }, updatedAt: now }
      : { journey, status: 'RUNNING', startedAt: now, updatedAt: now, meta, summary: {}, steps: [] }
    this.flush()
  }

  get steps(): readonly EvidenceStep[] {
    return this.state.steps
  }

  /** 단계 하나 — 화면이 있으면 스크린샷을 찍고(실패해도 단계는 남긴다) 값과 시각을 기록한다. */
  async step(page: Page | null, name: string, data: Record<string, unknown> = {}): Promise<void> {
    const index = this.state.steps.length + 1
    let screenshot: string | null = null
    if (page && !page.isClosed()) {
      const file = `${String(index).padStart(2, '0')}-${name}-1440.png`
      try {
        await page.screenshot({ path: path.join(this.dir, file), fullPage: false })
        screenshot = file
      } catch {
        screenshot = null
      }
    }
    this.state.steps.push({
      index,
      name,
      at: new Date().toISOString(),
      url: page && !page.isClosed() ? page.url() : '',
      screenshot,
      data,
    })
    this.flush()
  }

  summarize(summary: Record<string, unknown>): void {
    this.state.summary = { ...this.state.summary, ...summary }
    this.flush()
  }

  finish(status: 'PASS' | 'FAIL', summary: Record<string, unknown> = {}): void {
    this.state.summary = { ...this.state.summary, ...summary }
    this.state.status = this.failedBefore || status === 'FAIL' ? 'FAIL' : 'PASS'
    this.flush()
  }

  private flush(): void {
    this.state.updatedAt = new Date().toISOString()
    fs.writeFileSync(this.file, `${JSON.stringify(this.state, null, 2)}\n`)
  }
}

// ─── 브라우저가 보낸 쓰기 관찰 ───────────────────────────────────────

export interface ObservedWrite {
  at: string
  method: string
  kind: 'rest' | 'rpc' | 'auth' | 'server-action'
  /** rest/rpc 는 테이블·함수 이름, auth 는 경로, server-action 은 페이지 경로 */
  target: string
  status: number
  /** 201 insert 응답이 돌려준 id(있을 때만) — 세션 id 로 뒤에 행 수를 대조한다 */
  insertedId: string | null
}

interface SupabaseEndpoint {
  origin: string | null
  apikey: string | null
}

// 같은 워커 안의 모든 페이지가 공유한다 — 요청을 아직 안 보낸 화면(학습자 B 의 조회)에서도 주소를 안다.
const endpoint: SupabaseEndpoint = {
  origin: process.env.NEXT_PUBLIC_SUPABASE_URL ?? null,
  apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? null,
}

function isSupabaseRequest(url: URL, appOrigin: string): boolean {
  return url.origin !== appOrigin && /^\/(rest|auth|storage)\/v1\//.test(url.pathname)
}

/** 브라우저가 보낸 Supabase 요청에서 주소와 공개(anon) 키를 한 번 적어 둔다. 값은 기록하지 않는다. */
async function noteEndpoint(res: Response): Promise<void> {
  if (endpoint.origin && endpoint.apikey) return
  const req = res.request()
  const url = new URL(req.url())
  const appOrigin = new URL(res.frame().url() || req.url()).origin
  if (!isSupabaseRequest(url, appOrigin)) return
  const headers = await req.allHeaders().catch(() => ({} as Record<string, string>))
  endpoint.origin = endpoint.origin ?? url.origin
  endpoint.apikey = endpoint.apikey ?? headers['apikey'] ?? null
}

export interface WriteWatch {
  readonly writes: ObservedWrite[]
  count(target: string, method?: string): number
  insertedIds(target: string): string[]
  stop(): void
}

function extractId(body: unknown): string | null {
  const row = Array.isArray(body) ? body[0] : body
  const id = row && typeof row === 'object' ? (row as { id?: unknown }).id : null
  return typeof id === 'string' ? id : null
}

/**
 * 이 페이지가 보내는 Supabase REST/RPC/auth 쓰기와 같은 출처 서버 액션 호출을 기록한다.
 * GET/HEAD/OPTIONS 는 세지 않는다. 쿼리 문자열과 본문은 남기지 않는다(id 만).
 */
export function watchWrites(page: Page, baseURL: string): WriteWatch {
  const writes: ObservedWrite[] = []
  const appOrigin = new URL(baseURL).origin
  const onResponse = async (res: Response): Promise<void> => {
    const req = res.request()
    const url = new URL(req.url())
    const method = req.method()
    const isSupabase = isSupabaseRequest(url, appOrigin)
    if (isSupabase) await noteEndpoint(res)
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return
    const at = new Date().toISOString()
    if (isSupabase) {
      const rest = url.pathname.match(/^\/rest\/v1\/(rpc\/)?([^/?]+)/)
      if (rest) {
        let insertedId: string | null = null
        if (method === 'POST' && res.status() === 201 && !rest[1]) {
          insertedId = extractId(await res.json().catch(() => null))
        }
        writes.push({ at, method, kind: rest[1] ? 'rpc' : 'rest', target: rest[2]!, status: res.status(), insertedId })
      } else if (url.pathname.startsWith('/auth/v1/')) {
        writes.push({ at, method, kind: 'auth', target: url.pathname.slice('/auth/v1/'.length), status: res.status(), insertedId: null })
      }
      return
    }
    if (url.origin === appOrigin && method === 'POST') {
      const headers = await req.allHeaders().catch(() => ({} as Record<string, string>))
      if (headers['next-action']) {
        writes.push({ at, method, kind: 'server-action', target: url.pathname, status: res.status(), insertedId: null })
      }
    }
  }
  page.on('response', onResponse)
  return {
    writes,
    count: (target, method) => writes.filter((w) => w.target === target && w.kind !== 'auth' && (!method || w.method === method)).length,
    insertedIds: (target) => writes.filter((w) => w.target === target && w.insertedId).map((w) => w.insertedId as string),
    stop: () => page.off('response', onResponse),
  }
}

/** 관찰 목록에서 조건이 맞는 쓰기가 나타날 때까지 기다린다(상한 안에 안 오면 실패). */
export async function waitForWrite(
  watch: WriteWatch,
  predicate: (w: ObservedWrite) => boolean,
  message: string,
  timeoutMs = 15_000,
): Promise<ObservedWrite> {
  await expect.poll(() => watch.writes.some(predicate), { message, timeout: timeoutMs }).toBe(true)
  return watch.writes.find(predicate) as ObservedWrite
}

// ─── 학습자 자신의 세션으로 읽는 RLS 범위 행 수 ───────────────────────

type ViewerCountResult = { ok: true; count: number } | { ok: false; reason: string }

/**
 * 이 페이지에 로그인한 학습자의 세션(브라우저 쿠키)으로 Supabase REST 에 count=exact 조회를 보낸다.
 * RLS 가 적용된 **그 학습자가 볼 수 있는 행** 수다 — 계정 경계 확인에도 쓴다(남의 세션 id 로 읽으면 0 이어야 한다).
 * 토큰은 브라우저 안에서 꺼내 그 fetch 에만 쓰고 돌려주지 않는다. 실패는 숫자로 바꾸지 않고 던진다.
 */
export async function countAsViewer(page: Page, table: string, filter: string): Promise<number> {
  if (!endpoint.origin || !endpoint.apikey) {
    throw new Error('Supabase REST 주소·공개 키를 아직 모른다 — 브라우저가 REST 요청을 한 번 보낸 뒤이거나 NEXT_PUBLIC_SUPABASE_URL/ANON_KEY 가 있어야 한다')
  }
  const result = await page.evaluate<ViewerCountResult, { origin: string; apikey: string; table: string; filter: string }>(
    async ({ origin, apikey, table, filter }) => {
      const pairs = document.cookie
        .split('; ')
        .filter(Boolean)
        .map((c) => {
          const i = c.indexOf('=')
          return [c.slice(0, i), c.slice(i + 1)] as const
        })
      const chunks = pairs
        .filter(([k]) => /^sb-[^=]*-auth-token(\.\d+)?$/.test(k))
        .sort((a, b) => Number(a[0].split('.')[1] ?? -1) - Number(b[0].split('.')[1] ?? -1))
      if (chunks.length === 0) return { ok: false, reason: 'no-auth-cookie' }
      let raw = chunks.map(([, v]) => decodeURIComponent(v)).join('')
      if (raw.startsWith('base64-')) {
        const b64 = raw.slice('base64-'.length).replace(/-/g, '+').replace(/_/g, '/')
        raw = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '='))
      }
      let token: string | undefined
      try {
        token = (JSON.parse(raw) as { access_token?: string }).access_token
      } catch {
        return { ok: false, reason: 'cookie-parse-failed' }
      }
      if (!token) return { ok: false, reason: 'no-access-token' }
      const query = filter ? `select=id&${filter}` : 'select=id'
      const res = await fetch(`${origin}/rest/v1/${table}?${query}`, {
        headers: { apikey, Authorization: `Bearer ${token}`, Prefer: 'count=exact', Range: '0-0' },
      })
      const total = Number((res.headers.get('content-range') ?? '').split('/')[1])
      return res.ok && Number.isFinite(total) ? { ok: true, count: total } : { ok: false, reason: `http-${res.status}` }
    },
    { origin: endpoint.origin, apikey: endpoint.apikey, table, filter },
  )
  if (!result.ok) throw new Error(`학습자 세션으로 ${table} 행 수를 읽지 못했다: ${result.reason}`)
  return result.count
}

// ─── 공통 화면 조각 ─────────────────────────────────────────────────

export interface ReaderHeader {
  chapterIdx: number
  total: number
  done: number
}

/** 읽기 화면 헤더의 `Ch.N/M` 과 `✓K`(완료 장 수 · 0 이면 표시되지 않는다). */
export async function readReaderHeader(page: Page): Promise<ReaderHeader> {
  const header = page.locator('header').filter({ hasText: /Ch\.?\s*\d+\s*\/\s*\d+/ }).first()
  await expect(header, '읽기 화면 헤더(Ch.N/M)가 보이지 않는다 — 도서 장이 아니거나 아직 그리는 중').toBeVisible({ timeout: 45_000 })
  const text = (await header.innerText()).replace(/\s+/g, ' ')
  const ch = text.match(/Ch\.?\s*(\d+)\s*\/\s*(\d+)/)
  const done = text.match(/✓\s*(\d+)/)
  if (!ch) throw new Error('헤더에서 Ch.N/M 을 읽지 못했다')
  return { chapterIdx: Number(ch[1]), total: Number(ch[2]), done: done ? Number(done[1]) : 0 }
}

export function textIdFromUrl(url: string): string {
  const m = new URL(url).pathname.match(/^\/text\/([^/?]+)/)
  if (!m) throw new Error(`읽기 화면 주소가 아니다: ${new URL(url).pathname}`)
  return decodeURIComponent(m[1]!)
}

export interface ShelfCard {
  bookId: string
  title: string
  completed: number
  total: number
  percent: number
}

/** 책장(/my/books)의 도서 카드 한 장을 `N / M장 완료 · P%` 로 읽는다. */
async function parseShelfCard(card: Locator): Promise<ShelfCard> {
  const href = (await card.getAttribute('href')) ?? ''
  const text = (await card.innerText()).replace(/\s+/g, ' ')
  const title = ((await card.locator('h2').first().innerText().catch(() => '')) || '').trim()
  const done = text.match(/(\d+)\s*\/\s*(\d+)\s*장 완료/)
  const pct = text.match(/(\d+)\s*%/)
  if (!done || !pct) throw new Error(`책장 카드에서 진척을 읽지 못했다: "${text.slice(0, 80)}"`)
  return {
    bookId: href.replace('/my/books/', ''),
    title,
    completed: Number(done[1]),
    total: Number(done[2]),
    percent: Number(pct[1]),
  }
}

/** 책장(/my/books)의 도서 카드 — `N / M장 완료 · P%`. bookId 를 주면 그 카드, 없으면 첫 카드. */
export async function readShelfCard(page: Page, bookId?: string): Promise<ShelfCard | null> {
  const cards = page.locator(bookId ? `a[href="/my/books/${bookId}"]` : 'a[href^="/my/books/"][aria-label*="이어 읽기"]')
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
  if ((await cards.count()) === 0) return null
  return parseShelfCard(cards.first())
}

/**
 * 책장(/my/books)의 모든 도서 카드 — 화면 순서. 단일 장 글(standalone text)도 `1 / 1장 완료` 카드로 섞여 있으므로
 * 호출하는 쪽이 `total` 로 가른다(ID 하드코딩 없음). 비어 있으면 빈 배열.
 */
export async function readShelfCards(page: Page): Promise<ShelfCard[]> {
  const cards = page.locator('a[href^="/my/books/"][aria-label*="이어 읽기"]')
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
  const n = await cards.count()
  const out: ShelfCard[] = []
  for (let i = 0; i < n; i += 1) out.push(await parseShelfCard(cards.nth(i)))
  return out
}

// ─── 도서 장 읽기 공용(J02 · J08) ─────────────────────────────────────

export interface ChapterRow {
  chapterIdx: number
  textId: string
  status: '완료' | '진행 중' | '시작 전'
  current: boolean
}

/** 헤더 「목차」 팝오버의 장 목록 — 상태 아이콘의 aria-label 로 읽는다. 닫고 돌아온다. */
export async function readChapterList(page: Page): Promise<ChapterRow[]> {
  await page.getByRole('button', { name: '목차' }).first().click()
  const dialog = page.getByRole('dialog', { name: '장 목록' })
  await expect(dialog).toBeVisible()
  const links = dialog.getByRole('list').locator('a[href^="/text/"]')
  const n = await links.count()
  const rows: ChapterRow[] = []
  for (let i = 0; i < n; i += 1) {
    const a = links.nth(i)
    const href = (await a.getAttribute('href')) ?? ''
    const status = (await a.locator('svg[aria-label]').first().getAttribute('aria-label')) ?? ''
    const idx = Number(((await a.locator('span').first().innerText()) || '').trim())
    rows.push({
      chapterIdx: idx,
      textId: textIdFromUrl(new URL(href, 'http://x').toString()),
      status: status === '완료' || status === '진행 중' ? status : '시작 전',
      current: (await a.getAttribute('aria-current')) === 'page',
    })
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  return rows
}

/** resume-queries 규칙: 읽던 장(진행 중) 최저 idx → 시작 전 최저 idx → 모두 완료면 첫 장. */
export function expectedResume(rows: ChapterRow[]): ChapterRow | null {
  const sorted = [...rows].sort((a, b) => a.chapterIdx - b.chapterIdx)
  return sorted.find((r) => r.status === '진행 중') ?? sorted.find((r) => r.status === '시작 전') ?? sorted[0] ?? null
}

export type CompleteOutcome = 'completed' | 'already-completed' | 'book-completed'

/** 「이 장 완료」 1회 — 저장 결과(다음 장 · 책 완료 · 이미 완료됨)를 돌려준다. 실패 안내가 뜨면 재시도하지 않고 멈춘다. */
export async function completeCurrentChapter(page: Page): Promise<{ outcome: CompleteOutcome; nextByButton: boolean }> {
  const button = page.getByTestId('complete-chapter')
  if ((await button.count()) === 0) {
    await expect(page.getByRole('status').filter({ hasText: '완료됨' })).toBeVisible()
    return { outcome: 'already-completed', nextByButton: false }
  }
  await expect(button).toHaveText(/이 장 완료/)
  await button.click()
  const next = page.getByRole('button', { name: '다음 장', exact: true })
  const bookDone = page.getByText('책 학습 완료!')
  const failed = page.getByTestId('complete-chapter-error')
  await expect(next.or(bookDone).or(failed).first()).toBeVisible({ timeout: 30_000 })
  if ((await failed.count()) > 0) {
    throw new Error(`장 완료 저장 실패 안내가 떴다(재시도하지 않는다): ${(await failed.innerText()).trim()}`)
  }
  if ((await bookDone.count()) > 0) return { outcome: 'book-completed', nextByButton: false }
  const already = (await page.getByRole('status').filter({ hasText: '이미 완료됨' }).count()) > 0
  return { outcome: already ? 'already-completed' : 'completed', nextByButton: true }
}

export function summarizeWrites(writes: readonly ObservedWrite[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const w of writes) {
    if (w.kind === 'auth') continue
    const key = `${w.kind}:${w.method}:${w.target}`
    out[key] = (out[key] ?? 0) + 1
  }
  return out
}
