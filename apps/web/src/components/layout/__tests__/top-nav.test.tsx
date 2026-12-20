// apps/web/src/components/layout/__tests__/top-nav.test.tsx
//
// **학습자 상단 막대 「바로 보기」**(docs/design/renewal-20261220/SPEC.md §4).
//
// 같은 막대가 구간(`audience_band`)에 따라 다르게 선다:
//   미취학   = 오늘 · 소리 놀이 · 그림책 (세 링크) + 오른쪽 계정뿐
//   초등~일반 = 오늘 · 과정 · 서재 · 단어 · 연습 · 기록 (오늘만 링크, 나머지는 칸 + 패널)
//   구간 없음 = 과정 자리에 「커리큘럼」 링크
// 구간마다 확인하는 것:
//   ① 그 구간에게 보이는 항목(`stages`)이 하나도 빠짐없이 막대 · 패널 · 계정 메뉴에 있다
//   ② 같은 주소를 두 번 팔지 않는다
//   ③ 칸을 누르면 그 칸의 대표 화면으로 간다 · 패널은 세 칸(지금 · 바로 가기 · 보조 목록)
//   ④ 현재 위치 표식은 정확히 하나
// 목록은 손으로 적지 않는다 — `sidebar-config.ts`(IA 정본)에서 읽어 비교한다.

import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { AudienceBand } from '@/lib/learner/audience'
import type { ShellNow } from '@/lib/learner/shell-now'

const nav = vi.hoisted(() => ({ pathname: '/hub', search: new URLSearchParams() }))

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.search,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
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
import { nowCard } from '../menu-now'
import { pickCurrent } from '../nav-match'
import {
  ASIDE_GROUP,
  COURSE_BY_BAND,
  META_ITEMS,
  MY_MAP_ITEM,
  NAV_GROUPS,
  PICTURE_BOOK_ITEM,
  PROFILE_ITEMS,
  ROLE_ITEM,
  SHELL_ACTIONS,
  WORD_STATE_ITEMS,
  learnerSlots,
  mobileSlots,
  visibleTo,
  type NavItem,
} from '../sidebar-config'
import { allEntryItems, learnerNav, type TopEntry } from '../top-nav-data'

const render = (band: AudienceBand | null, pathname = '/hub', search = new URLSearchParams(), now: ShellNow | null = null) => {
  nav.pathname = pathname
  nav.search = search
  return renderToString(<AppHeader band={band} now={now} />)
}

const hrefsIn = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))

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

/** 학교급 이상 구간이 보는 IA 정본 항목 — 부모 · 자식 · 레일 밖 · 기억 상태 · 계정. */
function expectedItems(band: Exclude<AudienceBand, 'preschool'> | null): NavItem[] {
  const all: NavItem[] = [
    ...META_ITEMS,
    ...META_ITEMS.flatMap((i) => i.children ?? []),
    ...NAV_GROUPS.flatMap((g) => g.items),
    ...NAV_GROUPS.flatMap((g) => g.items.flatMap((i) => i.children ?? [])),
    ...ASIDE_GROUP.items,
    ...WORD_STATE_ITEMS,
    ...PROFILE_ITEMS,
    ROLE_ITEM,
  ].filter((i) => visibleTo(i, band))
  if (band) all.push(COURSE_BY_BAND[band], MY_MAP_ITEM)
  return all
}

const SCHOOL_BANDS: Array<Exclude<AudienceBand, 'preschool'>> = ['elementary', 'middle', 'high', 'general']

const NOW: ShellNow = {
  vLevel: 4,
  due: 12,
  memory: { stable: 96, shaky: 71, risk: 33, fresh: 48 },
  week: [true, true, false, true, true, false, false],
  today: { done: 3, total: 5 },
  reading: { title: 'The Soil', href: '/text/t1?mode=read', percent: 62 },
}

describe.each(SCHOOL_BANDS)('학습자 막대 — %s', (band) => {
  const n = learnerNav(band)

  it('막대는 오늘 · 과정 · 서재 · 단어 · 연습 · 기록 여섯 칸 — 한국어 이름', () => {
    expect(n.bar.map((e) => e.label)).toEqual(['오늘', '과정', '서재', '단어', '연습', '기록'])
    expect(n.bar.map((e) => e.label)).toEqual(learnerSlots(band).map((s) => s.label))
  })

  it('칸을 누르면 그 칸의 대표 화면으로 간다 — 칸 링크의 주소 = learnerSlots 의 주소', () => {
    const html = render(band)
    for (const s of learnerSlots(band)) {
      expect(html, `${s.label} 칸`).toMatch(new RegExp(`href="${s.href}"[^>]*data-slot="${s.key}"`))
    }
  })

  it('그 구간에게 보이는 항목이 하나도 빠짐없이 막대 · 패널 · 계정 메뉴에 있다', () => {
    const rendered = new Set(hrefsIn(render(band)))
    const missing = expectedItems(band)
      .map((i) => i.href)
      .filter((h) => !rendered.has(h))
    expect(missing, '데스크톱 셸에서 사라진 주소 — top-nav-data.ts 에 넣을 것').toEqual([])
  })

  it('과정 칸은 그 구간의 과정으로 가고, 패널 셋째 칸에 다음 구간의 과정이 맨 위에 선다', () => {
    const course = n.bar.find((e) => e.key === 'course')
    expect(course?.kind).toBe('menu')
    expect(course?.item.href).toBe(COURSE_BY_BAND[band].href)
    const side = course?.kind === 'menu' ? course.panel.side?.items.map((i) => i.href) ?? [] : []
    const next = { elementary: '/reading-lab', middle: '/csat', high: '/track', general: '/phonics' }[band]
    expect(side[0]).toBe(next)
  })

  it('같은 주소를 두 번 팔지 않는다', () => {
    const seen = new Map<string, number>()
    for (const i of allEntryItems(n.bar, n.account)) seen.set(i.href, (seen.get(i.href) ?? 0) + 1)
    expect([...seen.entries()].filter(([, c]) => c > 1)).toEqual([])
  })

  it('단어는 단어 칸에만 — 연습 칸은 단어장을 팔지 않는다', () => {
    const practice = n.bar.find((e) => e.key === 'practice') as Extract<TopEntry, { kind: 'menu' }>
    expect(allEntryItems([practice]).map((i) => i.href)).not.toContain('/wordvault')
    const words = n.bar.find((e) => e.key === 'words')
    expect(words?.item.href).toBe('/wordvault')
  })

  it('만화는 서재 패널에 있다', () => {
    const library = n.bar.find((e) => e.key === 'library') as Extract<TopEntry, { kind: 'menu' }>
    const hrefs = allEntryItems([library]).map((i) => i.href)
    for (const item of ASIDE_GROUP.items) expect(hrefs).toContain(item.href)
  })

  it('잠그지 않는다 — 자물쇠 어휘도, 비활성 링크도 없다', () => {
    const html = render(band, '/hub', new URLSearchParams(), NOW)
    expect(html).not.toMatch(/잠김|잠금|불가|금지|차단/)
    expect(html).not.toMatch(/aria-disabled="true"/)
  })

  it('메뉴 칸과 계정은 자기 패널을 aria-controls 로 가리키고, 닫힌 패널도 DOM 에 남는다', () => {
    const html = render(band)
    const menus = n.bar.filter((e) => e.kind === 'menu').length + 1 // + 계정
    const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1])
    expect(controls).toHaveLength(menus)
    for (const id of controls) expect(html).toContain(`id="${id}"`)
    expect(html.match(/hidden=""/g)?.length).toBe(menus)
  })

  it('패널은 세 칸 — ① 지금(칸마다 다른 면) ② 바로 가기 ③ 보조 목록', () => {
    const menus = n.bar.filter((e): e is Extract<TopEntry, { kind: 'menu' }> => e.kind === 'menu')
    const surfaces = menus.map((m) => m.panel.surface)
    expect(new Set(surfaces).size).toBe(surfaces.length)
    for (const m of menus) expect(m.panel.rows.length, `${m.label} 바로 가기`).toBeGreaterThan(0)
    const html = render(band, '/hub', new URLSearchParams(), NOW)
    expect(html.match(/data-menu-now/g)?.length).toBe(menus.length)
    expect(html.match(/>바로 가기</g)?.length).toBe(menus.length)
  })

  it('「보호자·교사」 · 설정 · 전체 보기는 계정 메뉴 안에 있다', () => {
    const html = render(band)
    const at = html.indexOf('data-learner-megamenu="profile"')
    expect(at).toBeGreaterThan(-1)
    const account = html.slice(at)
    expect(account).toContain('href="/teacher"')
    expect(account).toContain('href="/settings"')
    expect(account).toContain('href="/sitemap"')
  })
})

describe('오른쪽 칩 · 「지금」', () => {
  it('이어 읽기(진행 고리) · 복습 N · 계정 V단계가 선다', () => {
    const html = render('middle', '/hub', new URLSearchParams(), NOW)
    expect(html).toContain('href="/text/t1?mode=read"')
    expect(html).toContain('이어 읽기 — The Soil, 62% 읽음')
    expect(html).toContain(`href="${SHELL_ACTIONS.review}"`)
    expect(html).toContain('복습 — 오늘 다시 볼 단어 12개')
    expect(html).toContain('내 계정 — 단계 V4')
  })

  it('복습이 0 이면 칩을 숨긴다 · 읽던 글이 없으면 이어 읽기를 그리지 않는다(0 이나 빈 고리 금지)', () => {
    const html = render('middle', '/hub', new URLSearchParams(), { ...NOW, due: 0, reading: null })
    expect(html).not.toContain('복습 — 오늘 다시 볼 단어')
    expect(html).not.toContain('이어 읽기 —')
  })

  it('값이 없으면(비로그인 · 첫날) ①은 첫 행동을 말한다', () => {
    expect(nowCard('course', null, 'middle', '/reading-lab')?.title).toBe('5분 단계 점검부터')
    expect(nowCard('library', null, 'middle', '/library')?.title).toBe('첫 책 고르기')
    expect(nowCard('words', null, 'middle', '/wordvault')?.title).toBe('첫 단어 모으기')
    for (const key of ['course', 'library', 'words', 'practice', 'records'] as const) {
      const c = nowCard(key, null, 'middle', '/x')!
      expect(c.bar, `${key} 막대`).toBeNull()
      expect(`${c.title} ${c.sub}`, `${key} 0 을 그린다`).not.toMatch(/\b0\s*(개|일|%)/)
    }
  })

  it('값이 있으면 그 칸의 내 상태를 말한다', () => {
    expect(nowCard('words', NOW, 'middle', '/wordvault')).toMatchObject({ title: '12개가 기다리고 있어요', cta: { href: SHELL_ACTIONS.review } })
    expect(nowCard('library', NOW, 'middle', '/library')).toMatchObject({ title: 'The Soil', cta: { label: '이어 읽기' } })
    expect(nowCard('records', NOW, 'middle', '/dashboard')?.title).toBe('7일 중 4일 공부했어요')
    expect(nowCard('course', NOW, 'middle', '/reading-lab')?.title).toBe('오늘 할 일 5개 중 3개를 끝냈어요')
    expect(nowCard('today', NOW, 'middle', '/hub')).toBeNull()
  })
})

describe('학습자 막대 — 미취학', () => {
  it('오늘 · 소리 놀이 · 그림책 세 칸만 있고 오른쪽은 계정뿐', () => {
    const bar = learnerNav('preschool').bar
    expect(bar.map((e) => e.label)).toEqual(['오늘', '소리 놀이', '그림책'])
    expect(bar.every((e) => e.kind === 'link')).toBe(true)
    expect(bar.map((e) => e.item.href)).toEqual(['/hub', COURSE_BY_BAND.preschool.href, PICTURE_BOOK_ITEM.href])
    const html = render('preschool', '/hub', new URLSearchParams(), NOW)
    expect(html).not.toContain('aria-label="검색 (Ctrl+K)"')
    expect(html).not.toContain('복습 — 오늘 다시 볼 단어')
    expect(html).toContain('내 계정')
  })

  it('서재 · 단어 · 연습 · 기록 패널도, 만화도 없다', () => {
    const html = render('preschool')
    for (const key of ['library', 'words', 'practice', 'records']) {
      expect(html).not.toContain(`data-learner-megamenu="${key}"`)
    }
    expect(hrefsIn(html)).not.toContain('/comics/restored')
  })
})

describe('학습자 막대 — 구간 없음', () => {
  it('과정 자리에 「커리큘럼」(/curriculum) 링크가 서고, 내 지도가 겹치지 않는다', () => {
    const navNone = learnerNav(null)
    expect(navNone.bar.map((e) => e.label)).toEqual(['오늘', '커리큘럼', '서재', '단어', '연습', '기록'])
    const course = navNone.bar[1]
    expect(course.kind === 'link' && course.item.href).toBe('/curriculum')
    const hrefs = allEntryItems(navNone.bar, navNone.account).map((i) => i.href)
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

describe('하단 탭(1024 미만) — 같은 이름 다섯 칸', () => {
  it('오늘 · 과정 · 서재 · 단어 · 기록 — 연습 화면에서는 단어 탭이 켜진다', () => {
    const tabs = mobileSlots('middle')
    expect(tabs.map((s) => s.label)).toEqual(['오늘', '과정', '서재', '단어', '기록'])
    const words = tabs.find((s) => s.key === 'words')!
    expect(words.owns).toEqual(expect.arrayContaining(['/practice', '/arcade', '/flashcard']))
  })

  it('미취학은 데스크톱과 같은 세 칸', () => {
    expect(mobileSlots('preschool').map((s) => s.label)).toEqual(['오늘', '소리 놀이', '그림책'])
  })
})

describe('학습자 막대 — 현재 위치를 정확히 한 번 말한다', () => {
  const cases: Array<[AudienceBand | null, string, string]> = [
    ['middle', '/hub', '/hub'],
    ['middle', '/wordvault', '/wordvault'],
    ['middle', '/flashcard', '/flashcard'],
    ['middle', '/pairflip', '/pairflip'],
    ['middle', '/arcade', '/arcade'],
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

  it('기억 상태로 거른 단어 목록은 그 상태 항목이 위치를 맡는다(화면 자체는 풀스크린이라 판정만 본다)', () => {
    const n = learnerNav('middle')
    const items = allEntryItems(n.bar, n.account)
    expect(pickCurrent('/wordvault/browse', items, new URLSearchParams('filter=state:risk') as never)).toBe('/wordvault/browse?filter=state:risk')
    expect(pickCurrent('/wordvault/browse', items, new URLSearchParams() as never)).toBe('/wordvault/browse')
  })

  it('지금 칸은 형광 밑칠(hl-mark) 하나', () => {
    expect(render('middle', '/library/books').match(/class="hl-mark"/g)).toHaveLength(1)
  })

  it('학습 세션(풀스크린)에서는 셸을 걷어낸다', () => {
    expect(render('middle', '/play/wordblitz')).toBe('')
    expect(render('middle', '/flashcard/play')).toBe('')
  })

  it('일반 화면에는 검색 단추(Ctrl K)가 있다', () => {
    const html = render('middle')
    expect(html).toContain('aria-label="검색 (Ctrl+K)"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('Ctrl K')
  })
})
