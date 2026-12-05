// apps/web/tests/e2e/csat-bundle.spec.ts
//
// 기출 묶음(`/csat/bundle/purpose-01` · CSAT_BUNDLE_SAMPLES=1 로 띄운 서버) — 키보드만으로 처음부터 끝까지 가고
// 수용 기준 #7 의 장면을 docs/csat-learner/samples/purpose/ 에 찍는다.
// 채점 · 공개 라우트는 page.route 로 흉내 낸다(실제 DB 쓰기 없음) — 화면 서버 렌더(문항 이름 · 문장 길이)는 실제 서버가 한다.
// 필요한 것: 서버 환경(.env.local) · 새 합성 학습자 계정(utils/fresh-account) · CSAT_BUNDLE_SAMPLES=1.
import path from 'node:path'
import { test, expect, type Page, type Route } from '@playwright/test'
import { freshAccount, type FreshAccount } from './utils/fresh-account'

const OUT = path.resolve(__dirname, '../../../../docs/csat-learner/samples/purpose')
const LABELS = { background: '배경', support: '뒷받침', speech_act: '용건', closing: '맺음' }
const NOTES: Record<string, object> = {
  '2026-18': { itemId: '2026#18', roles: ['background', 'background', 'background', 'background', 'background', 'speech_act', 'support', 'closing', 'closing'], roleLabels: LABELS, evidence: [5, 6], lureSpots: { '1': [1], '3': [5], '4': [3, 4], '5': [2, 4] }, lureHow: { '4': '동아리를 만드는 학생을, 회원을 뽑는 동아리로 주체를 뒤집었다' }, frame: '요청', cue: '학교의 결정은 배경이고, 학생에게 권하는 동사와 그 목적어가 용건이다' },
  'M2609-18': { itemId: 'M2609#18', roles: ['background', 'background', 'support', 'support', 'speech_act', 'support', 'closing', 'closing', 'closing'], roleLabels: LABELS, evidence: [4, 5], lureSpots: { '1': [1, 2], '3': [0, 2], '4': [0], '5': [3, 4] }, lureHow: { '4': '편지를 보낸 강사를 섭외할 대상으로 주체를 뒤집었다' }, frame: '통보', cue: '좌석 부족은 원인이고, 우리가 정했다며 알리는 결정과 그 목적어가 용건이다' },
  'M2706-18': { itemId: 'M2706#18', roles: ['background', 'background', 'background', 'speech_act', 'support', 'support', 'closing', 'closing'], roleLabels: LABELS, evidence: [3], lureSpots: {}, lureHow: {}, frame: '요청', cue: '결론 연결어 없이, 대회를 소개하는 문장의 뒷절에 요청이 붙어 있다' },
}
const cue = (id: string, text: string, t = 'head') => ({ id, order: 1, target: t.startsWith('sentence:') ? { kind: 'anchor', id: t } : { kind: 'analysis', id: t }, role: 'intro', segments: [{ lang: 'ko-KR', text }], est_sec: 1, pause_after_ms: 200 })
const FRAG: Record<string, object> = {
  open: { kind: 'open', choice: null, size: null, parts: [{ cues: [cue('c1', '이 편지는 학교의 결정이 먼저 나와요.')], pause: { after: 'c1', ask: 'pick-option', prompt: '학교가 동아리 수를 늘리기로 한 일은 학생에게 무엇일까요?', options: ['이미 정해진 배경', '학생이 새로 해야 할 일'], accept: 0 } }, { cues: [cue('c2', '학생이 무엇을 해야 하는지 말하는 문장을 찾으세요.')], pause: null }] },
  transform: { kind: 'transform', choice: null, size: null, parts: [{ cues: [cue('c1', '여기 여섯 번째 문장을 보세요.', 'sentence:5')], pause: { after: 'c1', ask: 'pick-sentence', prompt: '학생에게 할 일을 권하는 문장을 짚어 보세요', accept: [5] } }, { cues: [cue('c2', '권하는 동사가 선지의 서술어로 옮겨졌죠.', 'sentence:5')], pause: null }] },
  lure: { kind: 'lure', choice: 4, size: 'long', parts: [{ cues: [cue('c1', '주체를 뒤집은 오답이에요.', 'sentence:0')], pause: null }] },
  contrast: { kind: 'contrast', choice: null, size: null, parts: [{ cues: [cue('c1', '두 편지를 나란히 놓고 보세요.', 'procedure')], pause: null }] },
}
const CONTRAST = {
  contrast: { same: ['두 편지 모두 앞쪽은 이미 일어난 배경이고, 받는 사람에게 새로 일어날 일을 말하는 문장이 따로 있었다'], different: ['하나는 학생에게 할 일을 권하는 요청이었고, 다른 하나는 이미 내린 결정을 알리는 통보였다'] },
  criterion: { rule: '편지의 목적은 받는 사람에게 새로 요구하거나 알리는 문장 하나가 정한다.', condition: '배경과 용건이 다른 문장 또는 다른 절로 나뉜 편지 · 안내문일 때', shortcut: '결론 연결어 뒤, 또는 화행 표현이 든 문장을 먼저 본다', breaks: '연결어 없이 소개 문장의 뒷절에 요청이 붙어 있을 때', fallback: '그 결정 · 요청이 받는 사람에게 새로 일어날 일인지 묻는다' },
  roleLabels: LABELS,
  maps: [
    { itemId: '2026#18', roles: (NOTES['2026-18'] as { roles: string[] }).roles, evidence: [5, 6] },
    { itemId: 'M2609#18', roles: (NOTES['M2609-18'] as { roles: string[] }).roles, evidence: [4, 5] },
  ],
}
const reveal = (answer: number) => ({ analysisVersion: 4, gate: { answer, evidence: [], selection: null, transform_note: null }, blocks: [{ key: 'analysis:reject:4', kind: 'reject', title: '', chips: [{ text: '오답', tone: 'warn' }, { text: '주체 역전' }], body: [], quote: null }], anchors: [], placements: [], checks: [], comparePairs: [], v3Pairs: [], inquiry: { distractors: [], principle: null } })
const json = (route: Route, body: object) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ...body }) })

async function mockApi(page: Page, sent: { url: string; body: unknown }[]) {
  await page.route('**/api/csat/bundle/purpose-01/**', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname.endsWith('/task')) return json(route, { correct: true, accept: 1, why: '목적은 많이 말한 화제가 아니라 받는 사람에게 일어나야 할 일입니다.' })
    if (u.pathname.endsWith('/reveal')) return u.searchParams.get('part') === 'contrast' ? json(route, { contrast: CONTRAST }) : json(route, { reveal: NOTES[u.searchParams.get('item') ?? ''] })
    return json(route, { fragment: FRAG[u.searchParams.get('kind') ?? 'open'] })
  })
  await page.route('**/api/csat/item/*/*', (route) => {
    const u = new URL(route.request().url())
    const [, , , , slug, action] = u.pathname.split('/')
    const body = route.request().postDataJSON() as Record<string, unknown> | null
    sent.push({ url: u.pathname, body })
    if (action === 'reveal') return json(route, { outcome: 'applied' })
    if (action === 'judgment') return json(route, { reveal: reveal(2) })
    if (action === 'answer') return json(route, { stored: true, isCorrect: slug !== 'M2609-18', choice: body?.choice, evidenceSentence: body?.evidenceSentence, evidenceMatch: slug !== 'M2609-18', reveal: reveal(2) })
    return route.continue()
  })
}
async function press(page: Page, testId: string) {
  const el = page.getByTestId(testId)
  await expect(el).toBeVisible()
  await el.focus()
  await page.keyboard.press('Enter')
}

/** 가져갈 한 줄 채우기(지시문 6 §5) — 조각을 차례로 눌러 빈 곳을 다 채운다(틀린 조각은 되돌아온다) */
async function fillTake(page: Page, scope: 'bundle-take' | 'bundle-recall', onFirstWrong?: () => Promise<void>) {
  const box = page.getByTestId(scope)
  await expect(box).toBeVisible({ timeout: 30_000 })
  const pieces = box.locator('[data-testid^="bundle-take-piece-"]')
  // 첫 조각은 늘 틀린 조각(bankOf) — 되돌아오는 장면을 한 번 본다
  await pieces.first().focus()
  await page.keyboard.press('Enter')
  if (onFirstWrong) await onFirstWrong()
  for (let round = 0; round < 4 && (await box.getAttribute('data-done')) !== 'true'; round++) {
    const n = await pieces.count()
    for (let k = 0; k < n && (await box.getAttribute('data-done')) !== 'true'; k++) {
      const b = pieces.nth(k)
      if (!(await b.isEnabled())) continue
      await b.focus()
      await page.keyboard.press('Enter')
    }
  }
  await expect(box).toHaveAttribute('data-done', 'true')
}
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })

let account: FreshAccount['storageState'] | null = null
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000)
  account = (await freshAccount(browser, 'bundle')).storageState
})
test.use({ storageState: async ({}, use) => use(account ?? undefined) })

test('기출 묶음 — 키보드만으로 완주하고 장면을 찍는다', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const sent: { url: string; body: unknown }[] = []
  await mockApi(page, sent)
  await page.goto('/csat/bundle/purpose-01')
  await expect(page.getByTestId('bundle-flow')).toBeVisible()
  await shot(page, '01-start')

  await press(page, 'bundle-task-1')
  await expect(page.getByTestId('bundle-task-feedback')).toBeVisible()
  await press(page, 'bundle-start')

  // 문항 1 — 같이 가는 길(권장)
  await expect(page.getByTestId('judge-first')).toBeVisible()
  await shot(page, '02-judge')
  await press(page, 'bundle-recommend-guided')
  await press(page, 'bundle-lecture-start')
  await expect(page.getByTestId('bundle-lecture-pause')).toBeVisible({ timeout: 20_000 })
  await shot(page, '04-guided-pause')
  await press(page, 'bundle-lecture-pause-opt-0')
  await press(page, 'bundle-lecture-continue')
  await expect(page.getByTestId('bundle-lecture-pause-map')).toBeVisible({ timeout: 20_000 })
  await press(page, 'bundle-lecture-pause-map-s5')
  await press(page, 'bundle-lecture-continue')
  await expect(page.getByTestId('bundle-lecture-done')).toBeVisible({ timeout: 30_000 })
  await press(page, 'bundle-next')
  await fillTake(page, 'bundle-take')
  await press(page, 'bundle-take-next')
  await fillTake(page, 'bundle-recall')
  await press(page, 'bundle-recall-go')

  // 문항 2 — 틀림 → 대조 길
  await press(page, 'judge-choice-4')
  await press(page, 'judge-sentence-3')
  await press(page, 'judge-confidence-unsure')
  await press(page, 'judge-submit')
  await expect(page.getByTestId('bundle-contrast-ask')).toBeVisible()
  await press(page, 'bundle-contrast-map-s0')
  await expect(page.getByTestId('bundle-lure-how')).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, '03-contrast-reveal')
  await press(page, 'bundle-next')
  await fillTake(page, 'bundle-take')
  await press(page, 'bundle-take-next')

  // 대조 장
  await press(page, 'bundle-overlay-go')
  await expect(page.getByTestId('bundle-criterion')).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, '05-contrast-page')
  await press(page, 'bundle-criterion-save')
  await press(page, 'bundle-to-transfer')

  // 전이 — 혼자
  await press(page, 'judge-choice-2')
  await press(page, 'judge-sentence-3')
  await press(page, 'judge-submit')
  await expect(page.getByTestId('bundle-transfer-result')).toBeVisible()
  await shot(page, '06-transfer-result')
  const transfer = sent.find((x) => x.url.endsWith('/M2706-18/answer'))
  expect(transfer?.body).toMatchObject({ phase: 'transfer', src: 'M2609-18' })
  await press(page, 'bundle-finish-go')
  await expect(page.getByTestId('bundle-finish')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
