// apps/web/src/components/hub/portal/__tests__/kpi-activity-unavailable.test.tsx
// T-0409 — /hub 제품 액자 KPI: 활동 기록을 읽지 못했으면 「연속 학습 0일」을 숫자로 단정하지 않는다.
//   실제 buildWayfinder + ProductFrame 서버 렌더. 다른 KPI 와 레이아웃은 그대로.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: (p: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...p} />,
}))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { computeReach } from '@/lib/learner/reach-math'
import { forecastMemory } from '@/lib/learner/memory-forecast'
import { buildWayfinder, type WayfinderPast } from '@/lib/learner/wayfinder'

import { ProductFrame } from '../sections'

const NOW = new Date('2026-09-05T03:00:00.000Z')
const BOOKS = [0, 0, 10, 9, 1, 2, 15, 88, 149, 38, 0, 0]
const FACTS = { books: 312, articles: 250, comics: 106, curatedSets: 55 }

function html(past: WayfinderPast) {
  const model = buildWayfinder({
    blocks: [],
    isDiagnosed: true,
    pathname: '/hub',
    reach: computeReach(BOOKS, 312, 7),
    forecast: forecastMemory([], NOW, 7),
    past,
    counts: { attention: 11, fresh: 8 },
  })
  return renderToString(<ProductFrame model={model} books={[]} facts={FACTS} />)
}

/** KPI 블록의 「연속 학습」 값 */
function streakValue(out: string): string | null {
  const kpi = out.slice(out.indexOf('data-hub-kpi'))
  const m = kpi.match(/연속 학습<\/dt><dd[^>]*><span[^>]*>([^<]*)<\/span>/)
  return m ? m[1] : null
}

describe('/hub KPI — 연속 학습 (T-0409)', () => {
  it('활동 읽기 실패: 「0일」이 아니라 확인 못 함', () => {
    const out = html({ activeDays: 0, prevActiveDays: 0, streak: 0, unavailable: true })
    expect(streakValue(out)).toBe('확인 못 함')
    expect(out).not.toMatch(/연속 학습<\/dt><dd[^>]*><span[^>]*>0일/)
  })
  it('정말 기록이 없으면 0 대신 다음 한 걸음 「오늘 시작」(2026-12-15 사용자 결정)', () => {
    expect(streakValue(html({ activeDays: 0, prevActiveDays: 0, streak: 0 }))).toBe('오늘 시작')
  })
  it('9일 연속이면 「9일」, 다른 KPI 는 그대로', () => {
    const out = html({ activeDays: 7, prevActiveDays: 2, streak: 9 })
    expect(streakValue(out)).toBe('9일')
    expect(out).toContain('11')
    expect(out).toContain('8')
  })
  it('실패여도 다른 KPI(다시 볼 · 새 단어 · 읽을 수 있는 책)는 그대로 그린다', () => {
    const ok = html({ activeDays: 7, prevActiveDays: 2, streak: 9 })
    const bad = html({ activeDays: 0, prevActiveDays: 0, streak: 0, unavailable: true })
    const labels = (s: string) => [...s.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g)].map((m) => m[1])
    expect(labels(bad)).toEqual(labels(ok))
  })
})
