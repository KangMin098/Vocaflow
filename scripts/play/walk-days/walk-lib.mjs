// 걷기 공용: 자격(값 비출력)·로그인·보호자 문·버튼 목록. 개발 서버 3130 전용.
//
// ── 들어갈 수 있는 쓰기 화면(16차 · 이 목록 밖으로 가면 답하지 않고 멈춘다, 종료 코드 3) ──────────────
// 주소(경로)            쓰는 것(승인된 검사 아이 행만)
// /login                 없음(로그인)
// /everyen/play          사용 시간(kids_usage_*) · 오늘의 책 읽기 기록(play_book_reads, 책 창은 이 화면 위) · 보호자 창(읽기만)
// /everyen/play/course   코스 진행·시작(kids_curriculum_progress · kids_course_starts) · 활동 기록(play_activity_receipts)
// /everyen/play/complete, /kids/complete   완료 화면(별·오늘의 책 자리 — 책 읽기 기록은 위와 같음)
// 그 밖(배치 평가 /everyen/play/assessment · 단원 확인 · 상점·방 꾸미기 · 설정 등)은 승인 밖 — 들어가는 순간 찍고 멈춘다.
// 승인을 받은 화면만 WALK_ALLOW=<경로,경로> 로 그 실행에 더한다(예: 단원 확인 승인 뒤). 멈춘 동안 서버 액션 POST 는 막는다.
import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('D:/workspace/Vocaflow-play-method/apps/web/package.json')
export const { webkit, chromium } = require('@playwright/test')

const envOf = file => Object.fromEntries(fs.readFileSync(file, 'utf8').split(/\r?\n/).flatMap(line => {
  const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  return m ? [[m[1], m[2].replace(/^["']|["']$/g, '')]] : []
}))
// 48차: AI-Control 폐기(12-26) 뒤 검사 계정 파일은 main 에 있다. QA_ENV 로 바꿀 수 있다(값은 출력하지 않는다).
const qa = envOf(process.env.QA_ENV ?? 'D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local')
export const BASE = 'http://localhost:3130'
export const CHILD = process.env.CHILD ?? '5146a57f-f1a9-4806-8ddc-8296e66c376c'
export const CHILD_NAME = process.env.CHILD_NAME ?? '검사2차-가5세'

export async function open() {
  if (!qa.VFC_STORY_DEV_LEARNER_A_EMAIL || !qa.VFC_STORY_DEV_LEARNER_A_PASSWORD) throw new Error('보호자 검사 계정 설정 없음(값 비출력)')
  const browser = process.env.BROWSER === 'chromium' ? await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }) : await webkit.launch()
  // 17차: VIEW=<가로>x<세로> 로 크기를 바꾼다(기본 1194×834 — 가로 패드).
  const [vw, vh] = (process.env.VIEW ?? '1194x834').split('x').map(Number)
  const context = await browser.newContext({ viewport: { width: vw || 1194, height: vh || 834 }, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  await page.goto(`${BASE}/login?next=%2Feveryen%2Fplay`, { timeout: 180_000 })
  // 16차: 서버가 바쁘면 화면이 늦게 살아나(hydration) 먼저 채운 칸이 비워진다 — 조용해진 뒤 채우고, 단추가 안 살아나면 한 번 다시 채운다.
  await page.waitForLoadState('networkidle', { timeout: 120_000 }).catch(() => {})
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.locator('input[type=email]').fill(qa.VFC_STORY_DEV_LEARNER_A_EMAIL)
    await page.locator('input[type=password]').fill(qa.VFC_STORY_DEV_LEARNER_A_PASSWORD)
    if (await page.locator('button[type=submit]:enabled').waitFor({ timeout: 20_000 }).then(() => true, () => false)) break
  }
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/everyen/play', { timeout: 180_000 })
  guardWrites(page)
  return { browser, context, page }
}

export const WRITE_SCREENS = ['/login', '/everyen/play', '/everyen/play/course', '/everyen/play/complete', '/kids/complete']
const allowedPaths = () => [...WRITE_SCREENS, ...(process.env.WALK_ALLOW ?? '').split(',').map(p => p.trim()).filter(Boolean)]
/** 경로가 쓰기 허용 목록에 있는지(쿼리·끝 / 무시). 시험에서도 쓴다. */
export function writeAllowed(url, allow = allowedPaths()) {
  let path
  try { path = new URL(url, BASE).pathname.replace(/\/+$/, '') || '/' } catch { return false }
  return allow.includes(path)
}

/** 승인 밖 화면에 들어가면 서버 액션을 막고 찍은 뒤 종료(3). 걷기 도구가 그 화면에서 답하지 못하게 한다. */
function guardWrites(page) {
  let stopped = false
  page.context().route('**/*', route => {
    const req = route.request()
    if (req.method() === 'POST' && (stopped || !writeAllowed(page.url())) && (req.headers()['next-action'] || /\/api\//.test(req.url()))) {
      console.log(`  (막음) 승인 밖 화면의 쓰기 요청 — ${new URL(page.url()).pathname}`)
      return route.abort()
    }
    return route.continue()
  })
  page.on('framenavigated', async frame => {
    if (stopped || frame !== page.mainFrame() || writeAllowed(frame.url())) return
    stopped = true
    const path = new URL(frame.url()).pathname
    console.log(`  (멈춤) 승인 밖 화면 ${path} — 답하지 않고 멈춘다. 허용: ${allowedPaths().join(' ')}`)
    const out = (process.env.WALK_OUT ?? 'walk-out') + '/'
    fs.mkdirSync(out, { recursive: true })
    await page.screenshot({ path: out + 'stopped-outside-approval.png' }).catch(() => {})
    process.exit(3)
  })
}

export async function passGate(page) {
  const gate = page.getByRole('dialog', { name: '보호자 확인' })
  const words = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const text = await gate.getByTestId('kids-gate-instruction').innerText()
  const seq = text.split(' 순서로')[0].split(', ').map(w => words.indexOf(w))
  for (const d of seq) await gate.getByRole('button', { name: `숫자 ${d}`, exact: true }).click()
  await gate.waitFor({ state: 'hidden' })
}

export async function buttons(page) {
  return page.locator('button:visible, a:visible, [role=button]:visible').evaluateAll(els => els.map(e => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean))
}
