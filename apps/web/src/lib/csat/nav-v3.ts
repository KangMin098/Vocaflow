// apps/web/src/lib/csat/nav-v3.ts
//
// 기출분석공간 메뉴 v3 — 레일 넷(오늘 · 학습지도 · 기출 익히기 · 내 기준 노트) · 탭 · 탭 안 작은 갈래.
// 지금 있는 화면을 묶기만 한다(화면을 합쳐 다시 만들지 않는다). 탭은 주소가 바뀌는 진짜 링크다.
// 어느 /csat 화면이든 navOf 가 메뉴 하나를 돌려준다(길 잃은 화면 0 — 회귀 nav-v3.test.ts).

export type MenuId = 'today' | 'map' | 'kice' | 'note'
export interface NavSub { id: string; label: string; href: string; match: (p: string, q: URLSearchParams) => boolean; /** 기능 스위치 뒤의 갈래 — 켜졌을 때만 보인다 */ flag?: 'bundles'; /** 새 과정에 흡수된 옛 갈래 — 스위치가 켜지면 메뉴에서 뺀다(주소는 이동으로 남는다) */ unflag?: 'bundles' }
export interface NavTab { id: string; label: string; href: string; /** 스위치가 켜졌을 때의 이름 · 첫 주소 */ bundles?: { label: string; href: string }; subs?: NavSub[]; match: (p: string, q: URLSearchParams) => boolean }
export interface NavMenu { id: MenuId; label: string; href: string; tabs: NavTab[] }

const at = (...paths: string[]) => (p: string) => paths.some((x) => p === x || p.startsWith(`${x}/`))
const goalTab = (t: string | null) => (p: string, q: URLSearchParams) => p === '/csat/goal' && (q.get('tab') ?? null) === t

export const MENUS: NavMenu[] = [
  { id: 'today', label: '오늘', href: '/csat', tabs: [] },
  {
    id: 'map', label: '학습지도', href: '/csat/goal', tabs: [
      { id: 'path', label: '길', href: '/csat/goal', match: goalTab(null) },
      { id: 'record', label: '기록', href: '/csat/goal?tab=record', match: goalTab('record') },
      {
        id: 'plan', label: '교재 · 계획', href: '/csat/goal?tab=plan',
        match: (p, q) => goalTab('plan')(p, q) || at('/csat/map-plan', '/csat/goal/lesson')(p),
        subs: [
          { id: 'book', label: '교재 · 주차', href: '/csat/goal?tab=plan', match: goalTab('plan') },
          { id: 'map-plan', label: '학습 계획', href: '/csat/map-plan', match: at('/csat/map-plan') },
          { id: 'lesson', label: '꼭지 풀기', href: '/csat/goal?tab=plan', match: at('/csat/goal/lesson') },
        ],
      },
      {
        id: 'check', label: '점검 · 평가', href: '/csat/goal?tab=check', match: (p, q) => goalTab('check')(p, q) || goalTab('inputs')(p, q),
        subs: [
          { id: 'check', label: '점검 · 도달', href: '/csat/goal?tab=check', match: goalTab('check') },
          { id: 'inputs', label: '목표 · 시험 결과 넣기', href: '/csat/goal?tab=inputs', match: goalTab('inputs') },
        ],
      },
    ],
  },
  {
    id: 'kice', label: '기출 익히기', href: '/csat/browse', tabs: [
      { id: 'find', label: '찾기', href: '/csat/browse', match: (p, q) => at('/csat/browse', '/csat/item')(p) || (p === '/csat' && (q.has('need') || q.has('tab'))) },
      { id: 'continue', label: '이어서 · 복습', href: '/csat?view=continue', match: (p, q) => p === '/csat' && q.get('view') === 'continue' },
      {
        id: 'practice', label: '유형 연습', href: '/csat/practice', match: at('/csat/practice', '/csat/patterns', '/csat/learn', '/csat/factory', '/csat/bundle'),
        subs: [
          { id: 'practice', label: '연습', href: '/csat/practice', match: at('/csat/practice', '/csat/learn', '/csat/factory') },
          { id: 'bundle', label: '묶음으로 배우기', href: '/csat/bundle', match: at('/csat/bundle'), flag: 'bundles' },
          { id: 'patterns', label: '유형별 오답', href: '/csat/patterns', match: at('/csat/patterns') },
        ],
      },
      {
        id: 'dissect', label: '해부 · 듣기', href: '/csat/dissect', bundles: { label: '듣기', href: '/csat/listening' }, match: at('/csat/dissect', '/csat/listening'),
        subs: [
          { id: 'dissect', label: '기출 해부', href: '/csat/dissect', match: at('/csat/dissect'), unflag: 'bundles' },
          { id: 'listening', label: '듣기', href: '/csat/listening', match: at('/csat/listening') },
        ],
      },
    ],
  },
  {
    id: 'note', label: '내 기준 노트', href: '/csat/formulas', tabs: [
      {
        id: 'criteria', label: '기준', href: '/csat/formulas', match: at('/csat/formulas', '/csat/criteria'),
        subs: [
          { id: 'formulas', label: '내 기준', href: '/csat/formulas', match: at('/csat/formulas') },
          { id: 'criteria', label: '판단 기준', href: '/csat/criteria', match: at('/csat/criteria') },
        ],
      },
      { id: 'record', label: '기록', href: '/csat/record', match: at('/csat/record') },
      { id: 'diagnosis', label: '진단', href: '/csat/diagnosis', match: at('/csat/diagnosis') },
    ],
  },
]

export interface NavPlace { menu: NavMenu; tab: NavTab | null; sub: NavSub | null }

/** 주소 → 지금 메뉴 · 탭 · 갈래. /csat 아래의 모든 주소가 메뉴 하나에 닿는다(모르는 주소는 「오늘」). */
export function navOf(pathname: string, search: URLSearchParams | string = ''): NavPlace {
  const q = typeof search === 'string' ? new URLSearchParams(search) : search
  const p = pathname.replace(/\/+$/, '') || '/'
  for (const menu of MENUS) {
    for (const tab of menu.tabs) {
      if (tab.match(p, q)) return { menu, tab, sub: tab.subs?.find((s) => s.match(p, q)) ?? null }
    }
  }
  // 학습지도 화면의 모르는 탭 값은 「길」
  if (p === '/csat/goal' || p.startsWith('/csat/goal/')) { const menu = MENUS[1]; return { menu, tab: menu.tabs[0], sub: null } }
  return { menu: MENUS[0], tab: null, sub: null }
}

/** 레일 메뉴의 첫 주소 — 묶음 스위치가 켜지면 「기출 익히기」는 새 과정(묶음 목록)으로 먼저 간다(지시 10 P5) */
export function menuHref(m: NavMenu, bundles: boolean): string {
  return bundles && m.id === 'kice' ? '/csat/bundle' : m.href
}
/** 탭의 이름 · 주소 — 스위치가 켜지면 bundles 값으로 */
export function tabView(t: NavTab, bundles: boolean): { label: string; href: string } {
  return bundles && t.bundles ? t.bundles : { label: t.label, href: t.href }
}
/** 보이는 갈래 — flag 는 켜졌을 때만, unflag 는 꺼졌을 때만 */
export function visibleSubs(t: NavTab, bundles: boolean): NavSub[] {
  return (t.subs ?? []).filter((x) => (!x.flag || bundles) && (!x.unflag || !bundles))
}
/** 닫힌 옛 해부(/csat/dissect) 의 이동 — 문항을 가리켰으면 그 문항, 아니면 묶음 목록 */
export function dissectRedirect(item: string | undefined): string {
  return item && /^[A-Za-z0-9_]{1,16}-\d{1,2}$/.test(item) ? `/csat/item/${item}` : '/csat/bundle'
}

/** 스위치 — 값이 '0' 이면 옛 메뉴 · 옛 첫 화면(기본 켬) */
export const navV3On = (v: string | undefined) => v !== '0'
