// apps/web/src/components/kids/__tests__/child-surface-a11y-gap.test.ts
// 코드 검수 05~08 가드 — child-surface-no-korean(보이는 글)의 짝. 성장 탭(동료·집·장터·탐험·박물관·이벤트) · 활동 · 종이 홈.
//  ① 화면 읽기 이름(aria-label · aria-description · aria-valuetext · alt)과 화면 읽기 전용 칸(kids-sr · sr-only · pc-sr) 안의 한국어:
//     다 고친 파일은 0, 아직 남은 파일은 지금 수보다 늘지 않는다(줄이면 기준도 낮춘다 — 고친 화면이 다시 한국어를 갖지 않게).
//  ② 아이 화면 글에 남은 날 · 마감 · 「N개 더 모으면」 같은 다음 보상까지의 차이가 없다(components/kids 전체 + lib/play-content).
//  ③ 검수에서 지적된 성장 탭 제목 · 상태 문구가 한국어로 돌아오지 않는다.
import path from 'node:path'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { a11yKoreanIn, componentFiles, gapTextIn, visibleKoreanIn } from './child-text-scan'

const REPO = path.resolve(__dirname, '../../../../../..')
const KIDS = path.resolve(__dirname, '..')
const LIB = path.resolve(__dirname, '../../../lib/play-content')

/** 화면 읽기 한국어가 0 인 아이 화면 */
const A11Y_CLEAN = ['PlayGrowthTree.tsx', 'PlayCompanions.tsx', 'PlayHome.tsx', 'PlayMarket.tsx', 'PlayMuseum.tsx', 'activities/MottoActivity.tsx', 'papercut/PaperHome.tsx', 'PlayExpedition.tsx', 'PlaySeasonTrack.tsx']
/** 아직 남은 화면 — 한국어 조각 수의 상한(2026-12-29 기준). 고치면 낮추고, 0 이 되면 A11Y_CLEAN 으로 옮긴다 */
const A11Y_PENDING: Record<string, number> = {}

describe('검수 08 — 화면 읽기 이름 · 읽기 전용 칸의 한국어', () => {
  it('검사기가 aria-label 과 kids-sr 안의 한국어를 실제로 찾는다', () => {
    const fixture = path.join(mkdtempSync(path.join(tmpdir(), 'a11y-scan-')), 'Fixture.tsx')
    writeFileSync(fixture, 'export const A = () => <button aria-label="질문 듣기"><span className="kids-sr">읽어 주기</span></button>')
    const found = a11yKoreanIn(fixture, REPO)
    expect(found.some(hit => hit.text.startsWith('aria-label'))).toBe(true)
    expect(found.some(hit => hit.text.startsWith('sr-only'))).toBe(true)
  })

  it('다 고친 성장 탭 화면에는 화면 읽기 한국어가 없다', () => {
    const hits = A11Y_CLEAN.flatMap(file => a11yKoreanIn(path.join(KIDS, file), REPO).map(hit => `${file}:${hit.line} ${hit.text}`))
    expect(hits).toEqual([])
  })

  it('남은 화면의 화면 읽기 한국어는 늘지 않는다', () => {
    const over = Object.entries(A11Y_PENDING).map(([file, max]) => ({ file, max, now: a11yKoreanIn(path.join(KIDS, file), REPO).length })).filter(entry => entry.now > entry.max)
    expect(over).toEqual([])
  })

  it('영어를 aria-hidden 으로 감추고 한국어를 kids-sr 로 읽히는 EnKo 짝이 없다', () => {
    for (const file of componentFiles(KIDS)) {
      const source = readFileSync(file, 'utf8')
      expect(/const EnKo[^\n]*aria-hidden[^\n]*kids-sr/.test(source), path.relative(KIDS, file)).toBe(false)
    }
  })
})

describe('검수 06 · 07 — 남은 날 · 마감 · 다음 보상까지 남은 수', () => {
  it('아이 화면 컴포넌트와 놀이 자료 글에 남은 날 · 「N개 더 모으면」 문구가 없다', () => {
    const libs = readdirSync(LIB).filter(name => name.endsWith('.ts')).map(name => path.join(LIB, name))
    const hits = [...componentFiles(KIDS), ...libs].flatMap(file => gapTextIn(file).map(hit => `${path.relative(KIDS, file)}:${hit.line} ${hit.text}`))
    expect(hits).toEqual([])
  })

  it('검사기가 남은 날 · 부족 수 문구를 실제로 찾는다', async () => {
    const { GAP_PATTERNS } = await import('./child-text-scan')
    for (const text of ['3일 남았어요', '오늘까지', '금화 0개 더 모으면 살 수 있어요', '놀이 0번 더 하면 돌아와요', '남은 3걸음', '2 days left'])
      expect(GAP_PATTERNS.some(pattern => pattern.test(text)), text).toBe(true)
    for (const text of ['Keep playing', 'Cheer box', 'Step 2'])
      expect(GAP_PATTERNS.some(pattern => pattern.test(text)), text).toBe(false)
  })
})

describe('검수 05 — 성장 탭 제목 · 상태 문구', () => {
  const FLAGGED: Record<string, string[]> = {
    'PlayHome.tsx': ['동료의 집', '가구 상점'],
    'PlayMarket.tsx': ['부엉이 장터', '부엉이 추천'],
    'PlayExpedition.tsx': ['탐험'],
    'PlaySeasonTrack.tsx': ['이벤트 모험', '이번 주 보상 길'],
    'PlayCompanions.tsx': ['주간 응원 상자', '모험 일지', '이번 주 특가'],
    'PlayMuseum.tsx': ['새 진열품 기증', '관장 부엉이'],
  }
  it('지적된 제목 · 상태가 보이는 글로 돌아오지 않는다', () => {
    const hits = Object.entries(FLAGGED).flatMap(([file, phrases]) => visibleKoreanIn(path.join(KIDS, file), REPO)
      .filter(hit => phrases.some(phrase => hit.text === phrase || hit.text.startsWith(`${phrase} `)))
      .map(hit => `${file}:${hit.line} ${hit.text}`))
    expect(hits).toEqual([])
  })

  it('성장 탭 알림 이름 · 주간 상자 응원 문구는 영어다', async () => {
    const tree = readFileSync(path.join(KIDS, 'PlayGrowthTree.tsx'), 'utf8')
    const alerts = tree.match(/export const HUB_ALERT_LABEL = \{[^}]*\}/)?.[0] ?? ''
    expect(alerts).toContain('postcards')
    expect(/[가-힣]/.test(alerts)).toBe(false)
    const { CHEER_CARDS } = await import('@/lib/play-content/weekly-box')
    for (const card of CHEER_CARDS) expect(/[가-힣]/.test(card.line), card.line).toBe(false)
  })
})
