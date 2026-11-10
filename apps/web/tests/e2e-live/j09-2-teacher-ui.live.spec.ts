// apps/web/tests/e2e-live/j09-2-teacher-ui.live.spec.ts
//
// J09-2 교사 UI 실환경 수용 러너 — `docs/final/review/J09-rls-ui-acceptance-20261110.md` §2 를 **승인된 범위 그대로 1회** 자동 실행한다.
//
// 게이트: `J09_LIVE_RUN=1` 이 아니면 skip(로그인 0 · 쓰기 0). 승인 뒤 실행 명령은 보고서에 있다.
// 계정: 합성 개발 계정 3개 — 자격은 `VFC_STORY_DEV_{PRODUCER,LEARNER_A,LEARNER_B}_{EMAIL,PASSWORD}` 에서만 읽고 어디에도 쓰지 않는다.
//   역할 게이트가 없는 `/teacher` 는 학급 소유(`teacher_id = auth.uid()`)로 판정하므로 producer 가 교사다.
// 쓰기 상한(패키지 §2 표 · 단계 수 고정): classes +1 · class_assignments +1 · class_members +2 · class_assignment_progress +2 ·
//   vocabularies +≤4(낱말 정확히 2개 × 학습자 A·B · 이미 가진 낱말은 ignoreDuplicates). 단계 밖 쓰기를 막는 장치:
//   - 초대 링크 복사 버튼은 누르지 않는다(aria-label 에서 코드만 읽는다) → funnel `invite_shared` 0
//   - 추출 화면의 사전 갭 기록 RPC(`record_pending_words`)는 브라우저 요청 단계에서 차단하고 시도 수만 기록한다
//   - 보내기 버튼 글자가 「(2개)」가 아니면 보내지 않고 실패한다
//   화면 조회 자체가 남기는 funnel 이벤트(`teacher_hub_view`)는 제품 동작이라 막지 않는다 — 보고서에 적는다.
// 정리는 이 스펙 안에 없다(service_role 금지). 생성한 학급명 · 초대코드 · 과제 제목을 `.vfc-runs/j09-2-ui-<YYYYMMDD>/evidence.json` 에
//   남기고, Team Lead 가 패키지 §2 순서(progress → assignments → members → classes)로 정리한다. vocabularies 는 기본 보존.
// 자동 재시도 없음(설정 retries 0) — 재실행은 새 runid 로 새 학급을 만들므로 반드시 승인 범위를 다시 확인한다.
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const LIVE = process.env.J09_LIVE_RUN === '1'
const REPO_ROOT = path.resolve(__dirname, '../../../..')
const AUTH_DIR = path.resolve(__dirname, '../../playwright-auth')
const VIEWPORT = { width: 1440, height: 1000 }

/** 과제에 싣는 낱말 수 — 상한 계산의 고정값. 학습자 둘이 담아도 vocabularies ≤ WORDS × 2 */
const WORDS = 2

/**
 * 추출용 지문(≥50자). 글 레벨(P75) 기준 추출이 후보 2개 이상을 내도록 흔한 낱말과 어려운 낱말을 섞었다.
 * 저작권 없는 자작 문장이며 `texts` 에 저장하지 않는다(저장 버튼을 누르지 않는다).
 */
const PASSAGE = [
  'The committee postponed its final decision because the evidence was ambiguous and the witnesses contradicted one another.',
  'Several members argued that a premature verdict would undermine public confidence, while others insisted that further delay was unacceptable.',
  'In the end the chair proposed a compromise: an independent panel would scrutinize the documents and report within a month.',
].join(' ')

type Role = 'producer' | 'learnerA' | 'learnerB'
const ENV_PREFIX: Record<Role, string> = {
  producer: 'VFC_STORY_DEV_PRODUCER',
  learnerA: 'VFC_STORY_DEV_LEARNER_A',
  learnerB: 'VFC_STORY_DEV_LEARNER_B',
}

interface Credentials {
  email: string
  password: string
}

/** 자격은 env 에서만 — 없으면 변수 이름만 말하고 멈춘다(값은 어떤 경로로도 출력하지 않는다). */
function credentialsOf(role: Role): Credentials {
  const prefix = ENV_PREFIX[role]
  const email = process.env[`${prefix}_EMAIL`] ?? ''
  const password = process.env[`${prefix}_PASSWORD`] ?? ''
  if (!email || !password) throw new Error(`${prefix}_EMAIL / ${prefix}_PASSWORD 가 없다 — AI-Control .env.lcp-story-dev-e2e.local 을 dotenv 로 주입한다`)
  return { email, password }
}

interface StepRecord {
  step: string
  status: 'PASS' | 'FAIL'
  screenshot?: string
  observed?: Record<string, unknown>
}

interface Evidence {
  runId: string
  package: string
  startedAt: string
  finishedAt?: string
  headSha: string | null
  baseURL: string
  className: string
  inviteCode: string | null
  assignmentTitle: string
  wordsSent: string[]
  blockedPendingWordsCalls: number
  writeCeiling: Record<string, string>
  cleanupOrder: string[]
  cleanupIdentifier: string
  steps: StepRecord[]
  verdict: 'RUNNING' | 'PASS' | 'FAIL'
}

/** 증거 파일 — 쓰기가 일어날 때마다 즉시 갱신해, 중간 실패에도 정리에 필요한 식별자가 남게 한다. */
class EvidenceFile {
  readonly dir: string
  readonly file: string
  readonly data: Evidence

  constructor(dir: string, data: Evidence) {
    this.dir = dir
    this.file = path.join(dir, 'evidence.json')
    this.data = data
    fs.mkdirSync(dir, { recursive: true })
    this.flush()
  }

  flush(): void {
    fs.writeFileSync(this.file, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8')
  }

  record(step: StepRecord): void {
    this.data.steps.push(step)
    this.flush()
  }
}

function yyyymmdd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
}

function headSha(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** `tests/e2e/utils/auth.ts` 의 로그인 절차와 같은 선택자 — 한 번만 시도한다(자동 재시도 없음 · 실패는 그대로 던진다). */
async function login(page: Page, cred: Credentials): Promise<void> {
  await page.goto('/login')
  await page.fill('input[type="email"]', cred.email)
  await page.fill('input[type="password"]', cred.password)
  await page.click('button[type="submit"]')
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 })
}

/** 역할별 브라우저 컨텍스트 — 로그인 1회, storageState 는 `playwright-auth/`(gitignore) 에 남긴다. */
async function sessionFor(browser: Browser, role: Role): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: VIEWPORT })
  const page = await context.newPage()
  try {
    await login(page, credentialsOf(role))
    fs.mkdirSync(AUTH_DIR, { recursive: true })
    await context.storageState({ path: path.join(AUTH_DIR, `.auth-j09-2-${role}.json`) })
  } finally {
    await page.close()
  }
  return context
}

async function shot(page: Page, evidence: EvidenceFile, name: string): Promise<string> {
  const file = `${name}.png`
  await page.screenshot({ path: path.join(evidence.dir, file), fullPage: true })
  return file
}

/** 교사 화면의 「보낸 단어」 구역 — 과제 카드 하나를 제목으로 집는다. */
function sentCard(page: Page, title: string): Locator {
  return page.getByRole('region', { name: '보낸 단어 과제' }).getByRole('listitem').filter({ hasText: title })
}

/** 학생 화면의 「받은 단어」 구역 — 과제 카드 하나를 제목으로 집는다. */
function receivedCard(page: Page, title: string): Locator {
  return page.getByRole('region', { name: '받은 단어 과제' }).getByRole('listitem').filter({ hasText: title })
}

test.describe.configure({ mode: 'serial', retries: 0 })
// 파일 단위 게이트 — skip 이면 browser fixture 도 만들지 않는다(브라우저 0 · 로그인 0 · 쓰기 0).
test.skip(!LIVE, '승인된 J09-2 live 실행에서만')

test('J09-2 교사 UI — 학급 개설 → 과제 1개 → 학습자 A·B 담기 → 담당 밖 미표시 (승인된 1회 실행)', async ({ browser, baseURL }) => {
  test.setTimeout(15 * 60_000)

  const runId = randomBytes(4).toString('hex')
  const className = `_j09_ui_${runId}`
  const assignmentTitle = `_j09_ui_${runId}_assignment`
  const evidence = new EvidenceFile(path.join(REPO_ROOT, '.vfc-runs', `j09-2-ui-${yyyymmdd(new Date())}`), {
    runId,
    package: 'docs/final/review/J09-rls-ui-acceptance-20261110.md §2',
    startedAt: new Date().toISOString(),
    headSha: headSha(),
    baseURL: baseURL ?? '',
    className,
    inviteCode: null,
    assignmentTitle,
    wordsSent: [],
    blockedPendingWordsCalls: 0,
    writeCeiling: {
      classes: '+1',
      class_assignments: '+1',
      class_members: '+2 (A · B)',
      class_assignment_progress: '+2 (A · B)',
      vocabularies: `+≤${WORDS * 2} (낱말 ${WORDS}개 × 학습자 2 · 기본 보존)`,
      funnel_events: '화면 조회가 남기는 teacher_hub_view 등 — 제품 동작 · 정리 대상 아님',
    },
    cleanupOrder: ['class_assignment_progress', 'class_assignments', 'class_members', 'classes'],
    cleanupIdentifier: `classes.name = '${className}'`,
    steps: [],
    verdict: 'RUNNING',
  })
  const contexts: BrowserContext[] = []

  try {
    // ── 교사 세션 ─────────────────────────────────────────────────────
    const teacher = await sessionFor(browser, 'producer')
    contexts.push(teacher)
    // 추출 화면의 사전 갭 기록은 이 검증의 쓰기 범위 밖이다 — 요청 단계에서 막고 시도 수만 남긴다.
    await teacher.route(/\/rest\/v1\/rpc\/record_pending_words/, async (route) => {
      evidence.data.blockedPendingWordsCalls += 1
      evidence.flush()
      await route.abort()
    })
    const tPage = await teacher.newPage()

    let inviteCode = ''
    await test.step('1. 교사 — /teacher 기준선 · 학급 개설 · 초대코드', async () => {
      await tPage.goto('/teacher')
      const taughtHeading = tPage.getByRole('heading', { name: /^내가 만든 클래스 \(\d+\)$/ })
      await expect(taughtHeading).toBeVisible()
      const baseline = Number((await taughtHeading.innerText()).match(/\((\d+)\)/)?.[1] ?? 'NaN')
      // 패키지 §4-2: producer 보유 학급 0. 다르면 쓰기 전에 멈춘다(승인 범위와 다른 DB 상태).
      expect(baseline, '패키지 §4-2 기준선(producer 보유 학급 0)과 다르다').toBe(0)
      const before = await shot(tPage, evidence, '01-teacher-baseline')

      await tPage.getByLabel('클래스 이름').fill(className)
      await tPage.getByRole('button', { name: '개설', exact: true }).click()
      // 학급 행은 초대 링크 버튼을 가진 listitem 으로 집는다 — 뒤 단계의 보낸 과제 카드도 학급명을 품는다.
      const row = tPage.getByRole('listitem').filter({ has: tPage.getByRole('button', { name: /초대 링크 복사/ }) }).filter({ hasText: className })
      await expect(row).toBeVisible({ timeout: 20_000 })
      await expect(tPage.getByRole('heading', { name: '내가 만든 클래스 (1)' })).toBeVisible()
      // 코드는 버튼의 aria-label 에서 읽는다 — 누르면 funnel invite_shared 가 남으므로 누르지 않는다.
      const copyButton = row.getByRole('button', { name: new RegExp(`^${escapeRegExp(className)} 초대 링크 복사 \\(코드 [A-Z0-9]{6}\\)$`) })
      const label = (await copyButton.getAttribute('aria-label')) ?? ''
      inviteCode = label.match(/코드 ([A-Z0-9]{6})\)$/)?.[1] ?? ''
      expect(inviteCode, '초대코드를 읽지 못했다').toMatch(/^[A-Z0-9]{6}$/)
      evidence.data.inviteCode = inviteCode
      const after = await shot(tPage, evidence, '02-teacher-class-created')
      evidence.record({ step: '1', status: 'PASS', screenshot: after, observed: { baselineTaught: baseline, before, inviteCode } })
    })

    const wordsSent: string[] = []
    await test.step('2. 교사 — /text/new 추출 → 낱말 2개만 → 과제 전송', async () => {
      await tPage.goto('/text/new')
      await tPage.locator('#text-content').fill(PASSAGE)
      // 글 레벨 기준(P75) — 교사 계정의 진단 여부와 무관하게 후보가 난다.
      await tPage.getByRole('radio', { name: /글 레벨 기준/ }).check()
      await tPage.getByRole('button', { name: '추출 분석' }).click()
      const selectAll = tPage.getByRole('checkbox', { name: /^전체 선택/ })
      await expect(selectAll).toBeVisible({ timeout: 60_000 })

      // 선택을 0 으로 비운 뒤 앞의 두 낱말만 고른다 — 보내는 낱말 수가 상한 계산의 고정값이어야 한다.
      if (await selectAll.isChecked()) await selectAll.click()
      else {
        await selectAll.click()
        await selectAll.click()
      }
      await expect(tPage.getByText(/전체 선택 \(0 \/ \d+\)/)).toBeVisible()
      const rowBoxes = tPage.getByRole('checkbox', { name: / 담기 선택$/ })
      expect(await rowBoxes.count(), `추출 후보가 ${WORDS}개 미만이다 — 과제를 보내지 않는다`).toBeGreaterThanOrEqual(WORDS)
      for (let i = 0; i < WORDS; i++) {
        const box = rowBoxes.nth(i)
        await box.check()
        const name = (await box.getAttribute('aria-label')) ?? ''
        wordsSent.push(name.replace(/ 담기 선택$/, ''))
      }
      evidence.data.wordsSent = wordsSent
      evidence.flush()

      const open = tPage.getByRole('button', { name: `우리 반에 보내기 (${WORDS}개)`, exact: true })
      await expect(open, `보내기 버튼이 (${WORDS}개)가 아니다 — 상한을 지키기 위해 보내지 않는다`).toBeVisible()
      await open.click()
      await tPage.getByRole('combobox', { name: '학급' }).selectOption({ label: `${className} (0명)` })
      await tPage.getByPlaceholder('예: 3과 본문 · 9월 모의 21번').fill(assignmentTitle)
      const beforeSend = await shot(tPage, evidence, '03-teacher-send-form')
      await tPage.getByRole('button', { name: `보내기 (${WORDS}개)`, exact: true }).click()
      await expect(tPage.getByText(`「${assignmentTitle}」(${WORDS}개)를 보냈어요`)).toBeVisible({ timeout: 20_000 })
      const sent = await shot(tPage, evidence, '04-teacher-sent')
      evidence.record({ step: '2', status: 'PASS', screenshot: sent, observed: { beforeSend, wordsSent } })
    })

    await test.step('3. 교사 — 보낸 과제 · 학생 0명', async () => {
      await tPage.goto('/teacher')
      const card = sentCard(tPage, assignmentTitle)
      await expect(card).toBeVisible()
      await expect(card.getByText('0 / 0')).toBeVisible()
      await expect(card.getByText('아직 학생이 없어요')).toBeVisible()
      await expect(tPage.getByRole('region', { name: '보낸 단어 과제' }).getByRole('listitem')).toHaveCount(1)
      const file = await shot(tPage, evidence, '05-teacher-sent-no-students')
      evidence.record({ step: '3', status: 'PASS', screenshot: file })
    })

    // ── 학습자 A ──────────────────────────────────────────────────────
    const learnerA = await sessionFor(browser, 'learnerA')
    contexts.push(learnerA)
    const aPage = await learnerA.newPage()
    await test.step('4. 학습자 A — 초대 링크로 가입 → 받은 과제 → 단어장에 담기', async () => {
      await aPage.goto(`/join/${inviteCode}`)
      await expect(aPage.getByRole('heading', { name: className })).toBeVisible()
      await expect(aPage.getByText('첫 번째 참여자예요')).toBeVisible()
      const joinPage = await shot(aPage, evidence, '06-learnerA-join-page')
      await aPage.getByRole('button', { name: '이 클래스에 참여하기' }).click()
      await aPage.waitForURL(/\/teacher/, { timeout: 20_000 })
      await expect(aPage.getByRole('heading', { name: '참여 중인 클래스 (1)' })).toBeVisible()
      const card = receivedCard(aPage, assignmentTitle)
      await expect(card).toBeVisible()
      await expect(card.getByTestId('received-word')).toHaveCount(WORDS)
      const beforeCollect = await shot(aPage, evidence, '07-learnerA-received')
      await card.getByRole('button', { name: '단어장에 담기' }).click()
      await expect(card.getByRole('button', { name: '담았어요' })).toBeVisible({ timeout: 20_000 })
      const after = await shot(aPage, evidence, '08-learnerA-collected')
      evidence.record({ step: '4', status: 'PASS', screenshot: after, observed: { joinPage, beforeCollect } })
    })

    // ── 학습자 B (가입 전) ──────────────────────────────────────────────
    const learnerB = await sessionFor(browser, 'learnerB')
    contexts.push(learnerB)
    const bPage = await learnerB.newPage()
    await test.step('5. 학습자 B(가입 전) — 과제 · 학급 미표시(실패 상태 아님) · 초대 미리보기만', async () => {
      await bPage.goto('/teacher')
      await expect(bPage.getByRole('heading', { name: /^내가 만든 클래스 \(\d+\)$/ })).toBeVisible()
      await expect(bPage.getByText(assignmentTitle)).toHaveCount(0)
      await expect(bPage.getByText(className)).toHaveCount(0)
      await expect(bPage.getByRole('region', { name: '받은 단어 과제' })).toHaveCount(0)
      await expect(bPage.getByRole('heading', { name: /^참여 중인 클래스/ })).toHaveCount(0)
      // 「없음」이 조회 실패를 흉내 낸 것이 아니어야 한다 — 실패 고지가 없어야 RLS 필터에 의한 미표시다.
      await expect(bPage.getByText(/불러오지 못했어요/)).toHaveCount(0)
      const hub = await shot(bPage, evidence, '09-learnerB-before-join-teacher')
      // 제품에는 과제 · 학급의 개별 URL 이 없다 — 접근 가능한 유일한 주소는 공개 초대 미리보기(이름 · 인원만)다.
      await bPage.goto(`/join/${inviteCode}`)
      await expect(bPage.getByRole('heading', { name: className })).toBeVisible()
      await expect(bPage.getByText('학생 1명이 참여 중')).toBeVisible()
      await expect(bPage.getByText(assignmentTitle)).toHaveCount(0)
      await expect(bPage.getByRole('button', { name: '이 클래스에 참여하기' })).toBeVisible()
      const join = await shot(bPage, evidence, '10-learnerB-before-join-invite')
      evidence.record({ step: '5', status: 'PASS', screenshot: join, observed: { hub, directUrls: ['/teacher', `/join/${inviteCode}`] } })
    })

    await test.step('6. 교사 — A 의 진도만 · B 없음 · 남의 학급 없음', async () => {
      await tPage.goto('/teacher')
      const card = sentCard(tPage, assignmentTitle)
      await expect(card.getByText('1 / 1')).toBeVisible()
      await expect(card.getByRole('img', { name: '1명 중 1명이 열어 봤고 1명이 담았어요.' })).toBeVisible()
      await expect(tPage.getByRole('heading', { name: '내가 만든 클래스 (1)' })).toBeVisible()
      await expect(tPage.getByRole('listitem').filter({ hasText: className }).getByText('학생 1명')).toBeVisible()
      await expect(tPage.getByRole('region', { name: '보낸 단어 과제' }).getByRole('listitem')).toHaveCount(1)
      const file = await shot(tPage, evidence, '11-teacher-progress-A-only')
      evidence.record({ step: '6', status: 'PASS', screenshot: file })
    })

    // ── 학습자 B (가입) ───────────────────────────────────────────────
    await test.step('7. 학습자 B — 가입 → 자기 진도만(아직 안 담음) → 담기', async () => {
      await bPage.goto(`/join/${inviteCode}`)
      await bPage.getByRole('button', { name: '이 클래스에 참여하기' }).click()
      await bPage.waitForURL(/\/teacher/, { timeout: 20_000 })
      await expect(bPage.getByRole('heading', { name: '참여 중인 클래스 (1)' })).toBeVisible()
      const card = receivedCard(bPage, assignmentTitle)
      await expect(card).toBeVisible()
      // A 가 담은 사실이 B 의 상태로 보이면 안 된다 — B 는 아직 「단어장에 담기」다.
      await expect(card.getByRole('button', { name: '단어장에 담기' })).toBeEnabled()
      await expect(card.getByRole('button', { name: '담았어요' })).toHaveCount(0)
      const beforeCollect = await shot(bPage, evidence, '12-learnerB-joined-not-collected')
      await card.getByRole('button', { name: '단어장에 담기' }).click()
      await expect(card.getByRole('button', { name: '담았어요' })).toBeVisible({ timeout: 20_000 })
      const after = await shot(bPage, evidence, '13-learnerB-collected')
      evidence.record({ step: '7', status: 'PASS', screenshot: after, observed: { beforeCollect } })
    })

    await test.step('8. 교사 — B 진도 추가 · 2/2', async () => {
      await tPage.goto('/teacher')
      const card = sentCard(tPage, assignmentTitle)
      await expect(card.getByText('2 / 2')).toBeVisible()
      await expect(card.getByRole('img', { name: '2명 중 2명이 열어 봤고 2명이 담았어요.' })).toBeVisible()
      await expect(tPage.getByRole('listitem').filter({ hasText: className }).getByText('학생 2명')).toBeVisible()
      const file = await shot(tPage, evidence, '14-teacher-progress-A-B')
      evidence.record({ step: '8', status: 'PASS', screenshot: file })
    })

    evidence.data.verdict = 'PASS'
  } catch (error) {
    evidence.data.verdict = 'FAIL'
    evidence.record({ step: 'abort', status: 'FAIL', observed: { message: error instanceof Error ? error.message : String(error) } })
    throw error
  } finally {
    evidence.data.finishedAt = new Date().toISOString()
    evidence.flush()
    for (const c of contexts) await c.close().catch(() => undefined)
    console.log(`[j09-2] evidence: ${evidence.file}`)
  }
})
