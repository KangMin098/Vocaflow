// apps/web/src/components/layout/__tests__/top-nav.test.tsx
//
// **학습자 상단 막대 — 구간별 다섯 벌**(segment-design ⑤-7).
//
// 같은 막대가 구간(`audience_band`)에 따라 다르게 선다:
//   미취학   = 오늘 · 소리 놀이 · 그림책 (세 링크)
//   초등~일반 = 오늘 · 과정 ▾ · 서재 ▾ · 연습 ▾ · 기록 ▾
//   구간 없음 = 과정 자리에 「커리큘럼」 링크
// 구간마다 확인하는 것:
//   ① 그 구간에게 보이는 항목(`stages`)이 하나도 빠짐없이 막대나 패널에 있다
//   ② 같은 주소를 두 번 팔지 않는다
//   ③ 흐름 번호는 연습 패널 안에만, 번호 순서대로
//   ④ 현재 위치 표식은 정확히 하나
// 목록은 손으로 적지 않는다 — `sidebar-config.ts`(IA 정본)에서 읽어 비교한다.

import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { AudienceBand } from '@/lib/learner/audience'

const nav = vi.hoisted(() => ({ pathname: '/hub', search: new URLSearchParams() }))

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.search,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, prefetch, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) => (
    <a href={href} {...rest} data-manual={prefetch === false ? "yes" : undefined}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

import { BANDS } from '@/lib/curriculum/bands'
import { CourseIndex } from '@/components/curriculum/Atlas'
import { AppHeader } from '../AppHeader'
import {
  ASIDE_GROUP,
  COURSE_BY_BAND,
  META_ITEMS,
  MY_MAP_ITEM,
  NAV_GROUPS,
  PICTURE_BOOK_ITEM,
  PROFILE_ITEMS,
  ROLE_ITEM,
  learnerSlots,
  visibleTo,
  type NavItem,
} from '../sidebar-config'
import { allEntryItems, learnerNav, navEntries, sectionTrail, type TopEntry } from '../top-nav-data'

const render = (band: AudienceBand | null, pathname = '/hub', search = new URLSearchParams()) => {
  nav.pathname = pathname
  nav.search = search
  return renderToString(<AppHeader band={band} />)
}

const hrefsIn = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))

it('이야기 독서 중에는 메뉴 링크만 유지하고 다른 화면에서는 기본 사전 요청을 유지한다', () => {
  const reader = render(null, '/library/stories/lsr_' + 'a'.repeat(32), new URLSearchParams('unit=1'))
  const shelf = render(null, '/library/stories')
  expect(hrefsIn(reader)).toContain('/hub')
  expect(hrefsIn(reader)).toEqual(hrefsIn(shelf))
  // 접힌 패널에도 링크가 있다. 첫 화면에서 보이는 홈과 교사 메뉴를 각각 검사한다.
  const manual = [...reader.matchAll(/<a href="([^"]+)"[^>]*data-manual="yes"/g)].map(m => m[1])
  expect(manual).toEqual(expect.arrayContaining(['/hub', '/teacher']))
  expect(shelf).not.toContain('data-manual')
})

it.each(BANDS)('$slug 안내와 학습 메뉴의 도착지가 일치하고 현재 과정이 하나다', (band) => {
  expect(band.course.href).toBe(COURSE_BY_BAND[band.band].href)
  const html = renderToString(<CourseIndex current={band.slug} />)
  expect(hrefsIn(html)).toEqual(['/curriculum', ...BANDS.map((b) => '/for/' + b.slug)])
  expect(html.match(/aria-current="location"/g)).toHaveLength(1)
  expect(html).toContain('href="/for/' + band.slug + '" aria-current="location"')
})

const marksIn = (html: string) =>
  [...html.matchAll(/href="([^"]+)"[^>]*aria-current="page"/g)].map((m) =>
    m[1].replace(/&amp;/g, '&'),
  )

/** 학교급 이상 구간이 보는 IA 정본 항목 — 부모 · 자식 · 레일 밖 · 프로필 · 역할. */
function expectedItems(band: Exclude<AudienceBand, 'preschool'> | null): NavItem[] {
  const all: NavItem[] = [
    ...META_ITEMS,
    ...META_ITEMS.flatMap((i) => i.children ?? []),
    ...NAV_GROUPS.flatMap((g) => g.items),
    ...NAV_GROUPS.flatMap((g) => g.items.flatMap((i) => i.children ?? [])),
    ...ASIDE_GROUP.items,
    ...PROFILE_ITEMS,
    ROLE_ITEM,
  ].filter((i) => visibleTo(i, band))
  if (band) all.push(COURSE_BY_BAND[band], MY_MAP_ITEM)
  return all
}

const SCHOOL_BANDS: Array<Exclude<AudienceBand, 'preschool'>> = ['elementary', 'middle', 'high', 'general']

describe.each(SCHOOL_BANDS)('학습자 막대 — %s', (band) => {
  const entries = navEntries(learnerNav(band))

  it('막대는 오늘 · 과정 · 서재 · 연습 · 기록 다섯 칸이다', () => {
    expect(learnerNav(band).bar.map((e) => e.label)).toEqual(['Today', 'Course', 'Library', 'Practice', 'Progress'])
    expect(learnerNav(band).bar.map((e) => e.label)).toEqual(learnerSlots(band).map((s) => s.label))
  })

  it('그 구간에게 보이는 항목이 하나도 빠짐없이 막대나 패널에 있다', () => {
    const rendered = new Set(hrefsIn(render(band)))
    const missing = expectedItems(band)
      .map((i) => i.href)
      .filter((h) => !rendered.has(h))
    expect(missing, '데스크톱 셸에서 사라진 주소 — top-nav-data.ts 에 넣을 것').toEqual([])
  })

  it('과정 패널은 그 구간의 과정을, 아래 줄에 다음 구간의 과정을 판다', () => {
    const course = entries.find((e) => e.key === 'course')
    expect(course?.kind).toBe('menu')
    const items = allEntryItems([course as TopEntry]).map((i) => i.href)
    expect(items[0]).toBe(COURSE_BY_BAND[band].href)
    const next = { elementary: '/reading-lab', middle: '/csat', high: '/track', general: null }[band]
    if (next) expect(items).toContain(next)
    else expect(course?.kind === 'menu' && course.panel.links).toBeFalsy()
    // 구간별 과정 다섯(각 구간 안내) · 내 지도 — 2026-12-20 상세화
    for (const b of BANDS) expect(items).toContain('/for/' + b.slug)
    expect(items).toContain('/curriculum')
  })

  it('같은 주소를 두 번 팔지 않는다', () => {
    const seen = new Map<string, number>()
    for (const i of allEntryItems(entries)) seen.set(i.href, (seen.get(i.href) ?? 0) + 1)
    expect([...seen.entries()].filter(([, n]) => n > 1)).toEqual([])
  })

  it('흐름 번호는 연습 패널 안에만, 번호 순서대로 있다', () => {
    const html = render(band)
    const practiceAt = html.indexOf('data-learner-megamenu="practice"')
    expect(practiceAt).toBeGreaterThan(-1)
    const marks = [...html.matchAll(/흐름 (\d)번째/g)]
    expect(marks.length).toBeGreaterThan(0)
    const shown = marks.map((m) => Number(m[1]))
    expect(shown).toEqual([...shown].sort((a, b) => a - b))
    // 연습 패널 밖(다른 패널)에는 번호가 없다
    for (const key of ['course', 'library', 'records', 'profile']) {
      const at = html.indexOf(`data-learner-megamenu="${key}"`)
      if (at < 0) continue
      const end = html.indexOf('data-learner-megamenu=', at + 10)
      expect(html.slice(at, end < 0 ? undefined : end), `${key} 패널에 흐름 번호`).not.toMatch(/흐름 \d번째/)
    }
  })

  it('만화는 서재 패널의 하단 줄에 있고 번호가 붙지 않는다', () => {
    const html = render(band)
    for (const item of ASIDE_GROUP.items) {
      expect(hrefsIn(html)).toContain(item.href)
      const at = html.indexOf(`href="${item.href}"`)
      expect(html.slice(Math.max(0, at - 400), at + 400)).not.toMatch(/흐름 \d번째/)
    }
  })

  it('잠그지 않는다 — 자물쇠 어휘도, 비활성 링크도 없다', () => {
    const html = render(band)
    expect(html).not.toMatch(/잠김|잠금|불가|금지|차단/)
    expect(html).not.toMatch(/aria-disabled="true"/)
  })

  it('메뉴 칸은 자기 패널을 aria-controls 로 가리키고, 닫힌 패널도 DOM 에 남는다', () => {
    const html = render(band)
    const menus = entries.filter((e) => e.kind === 'menu')
    const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1])
    expect(controls).toHaveLength(menus.length)
    for (const id of controls) expect(html).toContain(`id="${id}"`)
    expect(html.match(/hidden=""/g)?.length).toBe(menus.length)
  })

  it('패널마다 면 색이 다르고, 빈 열이 없다', () => {
    const menus = entries.filter((e): e is Extract<TopEntry, { kind: 'menu' }> => e.kind === 'menu')
    const tones = menus.map((m) => m.panel.tone)
    expect(new Set(tones).size).toBe(tones.length)
    for (const m of menus) {
      for (const c of m.panel.columns) {
        expect(c.eyebrow.length).toBeGreaterThan(0)
        expect(c.features.length + c.rows.length, `${m.label} · ${c.eyebrow}`).toBeGreaterThan(0)
      }
    }
  })

  it('오른쪽에 「보호자·교사 ↗」, 설정 · 전체 보기는 프로필 메뉴 안에 있다', () => {
    const html = render(band)
    expect(html).toContain('보호자·교사')
    const profileAt = html.indexOf('data-learner-megamenu="profile"')
    expect(profileAt).toBeGreaterThan(-1)
    const profile = html.slice(profileAt)
    expect(profile).toContain('href="/settings"')
    expect(profile).toContain('href="/sitemap"')
  })
})

describe('학습자 막대 — 미취학', () => {
  it('오늘 · 소리 놀이 · 그림책 세 칸만 있다', () => {
    const bar = learnerNav('preschool').bar
    expect(bar.map((e) => e.label)).toEqual(['Today', '소리 놀이', '그림책'])
    expect(bar.every((e) => e.kind === 'link')).toBe(true)
    expect(bar.map((e) => (e.kind === 'link' ? e.item.href : ''))).toEqual([
      '/hub',
      COURSE_BY_BAND.preschool.href,
      PICTURE_BOOK_ITEM.href,
    ])
  })

  it('서재 · 연습 · 기록 패널도, 만화도, 흐름 번호도 없다', () => {
    const html = render('preschool')
    expect(html).not.toContain('data-learner-megamenu="library"')
    expect(html).not.toContain('data-learner-megamenu="practice"')
    expect(html).not.toContain('data-learner-megamenu="records"')
    expect(hrefsIn(html)).not.toContain('/comics/restored')
    expect(html).not.toMatch(/흐름 \d번째/)
  })
})

describe('학습자 막대 — 구간 없음', () => {
  it('과정 자리에 「커리큘럼」 패널이 서고(첫 카드 /curriculum · 구간별 과정 다섯), 기록에는 내 지도가 겹치지 않는다', () => {
    const navNone = learnerNav(null)
    expect(navNone.bar.map((e) => e.label)).toEqual(['Today', 'Curriculum', 'Library', 'Practice', 'Progress'])
    const course = navNone.bar[1]
    expect(course.kind).toBe('menu')
    const items = allEntryItems([course]).map((i) => i.href)
    expect(items[0]).toBe('/curriculum')
    for (const b of BANDS) expect(items).toContain('/for/' + b.slug)
    const hrefs = allEntryItems(navEntries(navNone)).map((i) => i.href)
    expect(hrefs.filter((h) => h === '/curriculum')).toHaveLength(1)
  })

  it('보이는 항목이 하나도 빠짐없이 그려진다', () => {
    const rendered = new Set(hrefsIn(render(null)))
    const missing = expectedItems(null)
      .map((i) => i.href)
      .filter((h) => !rendered.has(h))
    expect(missing).toEqual([])
  })
})

describe('학습자 막대 — 현재 위치를 정확히 한 번 말한다', () => {
  const cases: Array<[AudienceBand | null, string, string]> = [
    ['middle', '/hub', '/hub'],
    ['middle', '/wordvault', '/wordvault'],
    ['middle', '/flashcard', '/practice'],
    ['middle', '/library/books', '/library/books'],
    ['middle', '/diagnostic/history', '/diagnostic'],
    ['middle', '/comics/restored', '/comics/restored'],
    ['middle', '/settings', '/settings'],
    ['middle', '/teacher', '/teacher'],
    ['middle', '/reading-lab', '/reading-lab'],
    ['high', '/csat', '/csat'],
    ['elementary', '/curriculum', '/curriculum'],
    [null, '/curriculum', '/curriculum'],
    ['preschool', '/play', '/play'],
    ['preschool', '/library/books', '/library/books'],
  ]

  for (const [band, pathname, owner] of cases) {
    it(`${band ?? '구간 없음'} · ${pathname} → ${owner} 하나만 aria-current`, () => {
      const marks = marksIn(render(band, pathname))
      expect(marks).toEqual([owner])
    })
  }

  it('쿼리 뷰(/text?view=) 는 그 면만 켜진다', () => {
    expect(marksIn(render('general', '/text', new URLSearchParams('view=vocab')))).toEqual(['/text?view=vocab'])
  })

  it('학습 세션(풀스크린)에서는 셸을 걷어낸다', () => {
    expect(render('middle', '/play/wordblitz')).toBe('')
    expect(render('middle', '/flashcard/play')).toBe('')
  })

  it('일반 화면에는 검색 단추가 있다', () => {
    const html = render('middle')
    expect(html).toContain('aria-label="검색 (Ctrl+K)"')
    expect(html).toContain('aria-haspopup="dialog"')
  })
})

describe('두 번째 줄 — 구역 ▸ 지금 화면 · 같은 묶음의 형제', () => {
  it('서가 · 내 책장 화면은 자기 탭 줄이 있으니 두 번째 줄을 그리지 않는다', () => {
    const entries = navEntries(learnerNav('middle'))
    for (const href of ['/library', '/library/books', '/text']) expect(sectionTrail(entries, href)).toBeNull()
  })
  it('기록 화면은 Progress 구역, 형제는 같은 묶음(기록 · 단계 점검)이다', () => {
    const t = sectionTrail(navEntries(learnerNav('middle')), '/dashboard')
    expect(t?.section).toBe('Progress')
    expect(t?.siblings.map((s) => s.href)).toEqual(['/dashboard', '/diagnostic'])
  })
  it('연습 화면의 형제는 흐름 순서를 지킨다', () => {
    const t = sectionTrail(navEntries(learnerNav('high')), '/scriptquiz')
    expect(t?.section).toBe('Practice')
    expect(t?.siblings.map((s) => s.href)).toEqual(['/scriptquiz', '/dictate'])
  })
  it('메뉴 밖 주소 · 미취학 링크 칸 · 프로필은 그리지 않는다', () => {
    expect(sectionTrail(navEntries(learnerNav('middle')), null)).toBeNull()
    expect(sectionTrail(navEntries(learnerNav('preschool')), '/play')).toBeNull()
    expect(sectionTrail(navEntries(learnerNav('middle')), '/settings')).toBeNull()
  })
})
