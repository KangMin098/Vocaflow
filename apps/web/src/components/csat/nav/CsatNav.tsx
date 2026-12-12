// apps/web/src/components/csat/nav/CsatNav.tsx
'use client'
//
// 메뉴 v3 — 레일 넷 · 탭 줄 · 탭 안 작은 갈래. 모델은 lib/csat/nav-v3.ts 하나.
// 스위치 CSAT_NAV_V3 는 서버 환경 변수라 레이아웃(서버)이 읽어 NavV3Provider 로 내려 준다(값이 '0' 이면 옛 메뉴).
// 탭은 주소가 바뀌는 진짜 링크다 — 뒤로 가기 · 새로 고침 · 주소 공유가 된다. 390 폭에서는 가로로 밀어 본다.
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { createContext, Suspense, useContext, type ReactNode } from 'react'
import { BookOpenCheck, Compass, Map as MapIcon, NotebookPen, Sun } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import { MENUS, menuHref, navOf, tabView, visibleSubs, type MenuId } from '@/lib/csat/nav-v3'

import styles from '../space/space.module.css'
import n from './csat-nav.module.css'

const NavV3Context = createContext(false)
export function NavV3Provider({ on, children }: { on: boolean; children: ReactNode }) {
  return <NavV3Context.Provider value={on}>{children}</NavV3Context.Provider>
}
export const useNavV3 = () => useContext(NavV3Context)
/** 묶음 스위치(CSAT_BUNDLE_SAMPLES) — 서버 레이아웃이 읽어 내려 준다(지시문 8 §3) */
const BundleNavContext = createContext(false)
export function BundleNavProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <BundleNavContext.Provider value={on}>{children}</BundleNavContext.Provider>
}
export const useBundlesNav = () => useContext(BundleNavContext)

const ICON: Record<MenuId, typeof Sun> = { today: Sun, map: MapIcon, kice: BookOpenCheck, note: NotebookPen }
const MENU_EVENT = { today: 'map', map: 'map', kice: 'browse', note: 'formulas' } as const

function usePlace() {
  const pathname = usePathname() ?? '/csat'
  const q = useSearchParams()
  return navOf(pathname, new URLSearchParams(q?.toString() ?? ''))
}

/** 레일의 메뉴 넷 — 「오늘」 옆에 오늘 다시 볼 것 수(지금 값 그대로) */
function RailMenusInner({ dueCount }: { dueCount: number | null }) {
  const place = usePlace()
  const bundles = useContext(BundleNavContext)
  return (
    <div className={styles.group} data-testid="rail-v3">
      {MENUS.map((m) => {
        const Icon = ICON[m.id]
        return (
          <Link key={m.id} className={styles.railItem} href={menuHref(m, bundles)} aria-current={place.menu.id === m.id ? 'page' : undefined} data-testid={`rail-v3-${m.id}`}
            onClick={() => track({ name: 'csat_path_chosen', props: { axis: 'menu', need: 'none', menu: MENU_EVENT[m.id] } })}>
            <Icon size={15} aria-hidden="true" />{m.label}
            {m.id === 'today' && dueCount ? <span className={styles.railCount} title="오늘 다시 볼 것">{dueCount.toLocaleString('ko-KR')}</span> : null}
          </Link>
        )
      })}
    </div>
  )
}
export function RailMenus({ dueCount }: { dueCount: number | null }) {
  return <Suspense fallback={null}><RailMenusInner dueCount={dueCount} /></Suspense>
}

function CsatTabsInner() {
  const bundles = useContext(BundleNavContext)
  const { menu, tab, sub } = usePlace()
  if (!menu.tabs.length) return null
  return (
    <nav className={n.tabs} aria-label={`${menu.label} 탭`} data-testid="csat-tabs" data-menu={menu.id}>
      <div className={n.row}>
        <span className={n.menu}><Compass size={14} aria-hidden="true" />{menu.label}</span>
        {menu.tabs.map((t) => {
          const v = tabView(t, bundles)
          return <Link key={t.id} href={v.href} className={n.tab} aria-current={tab?.id === t.id ? 'page' : undefined} data-testid={`csat-tab-${t.id}`}>{v.label}</Link>
        })}
      </div>
      {tab?.subs ? (
        <div className={n.subs} data-testid="csat-subtabs">
          {visibleSubs(tab, bundles).map((x) => (
            <Link key={x.id} href={x.href} className={n.sub} aria-current={sub?.id === x.id ? 'page' : undefined}>{x.label}</Link>
          ))}
        </div>
      ) : null}
    </nav>
  )
}

/** 화면 위에 붙는 탭 줄 — 스위치가 꺼져 있거나 탭이 없는 메뉴(오늘)면 그리지 않는다 */
export function CsatTabs() {
  if (!useNavV3()) return null
  return <Suspense fallback={null}><CsatTabsInner /></Suspense>
}
