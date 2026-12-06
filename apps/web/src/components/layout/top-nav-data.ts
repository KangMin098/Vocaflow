// apps/web/src/components/layout/top-nav-data.ts
//
// **상단 메뉴의 체계와 모양**(DD-68 · tines-mapping §27) — 목록이 아니라 배치다.
//
// 항목·주소·순서·소유(`owns`)·보이는 구간(`stages`)의 정본은 `sidebar-config.ts` 다. 이 파일은
// 그 정본을 메가메뉴 골격에 **앉히는 일만** 한다 — 주소를 여기서 새로 적지 않는다
// (적는 순간 같은 셸이 두 목록을 갖고 조용히 갈라진다).
//
// ── 2026-12-05 구간별 다섯 칸(segment-design ⑤) ─────────────────────────────
//
//   오늘(링크) · 과정 ▾ · 서재 ▾ · 연습 ▾ · 기록 ▾   + 오른쪽 「보호자·교사 ↗」 · 프로필 메뉴
//
//   · 과정  = 구간의 과정 하나(미취학 소리 놀이 · 초등 파닉스 · 중등 구문독해 · 고등 Cast ·
//             일반 목적 트랙) + 아래 줄에 다음 구간의 과정. 구간이 없으면 「커리큘럼」 링크.
//   · 서재  = 이전 Read 패널. 만화는 여전히 열 밖 하단 줄(읽는 방식이지 단계가 아니다).
//   · 연습  = 이전 Practice 패널. **흐름 번호는 이 패널 안에만** 있다.
//   · 기록  = 이전 Growth 패널 + 내 지도 + 단계 점검. 설정 · 전체 보기는 프로필 메뉴로 갔다.
//   · 미취학 = 오늘 · 소리 놀이 · 그림책 세 링크뿐이다.
//
// 번호는 여전히 순서일 뿐 진도·자격·잠금이 아니다(LEARNING_FRAMEWORK §4①).
// 한 줄 설명(`blurb`)은 면 안에서 읽히는 copy 라 여기 산다. 이미 정본이 있는 것
// (서가 · 내 책장 면)은 `lib/library/tabs.ts` 의 `says` 를 그대로 읽는다.

import { routeArt } from '@/lib/design/route-art'
import { TINT_CLASS } from '@/lib/design/tone'
import type { AudienceBand } from '@/lib/learner/audience'
import { LIBRARY_TABS, MY_LIBRARY_TABS } from '@/lib/library/tabs'

import {
  ASIDE_GROUP,
  BAND_LABEL,
  COURSE_BY_BAND,
  CURRICULUM_ITEM,
  META_ITEMS,
  MY_MAP_ITEM,
  NAV_GROUPS,
  NEXT_BAND,
  PICTURE_BOOK_ITEM,
  PROFILE_ITEMS,
  ROLE_ITEM,
  learnerSlots,
  visibleTo,
  type NavItem,
} from './sidebar-config'

// ── 면 안에서 읽히는 한 줄 ────────────────────────────────────────────────
// 화면 라벨을 되풀이하지 않는다 — 거기서 **무엇을 하는지**를 적는다(Admin 도움말과 같은 원칙).
const BLURB: Record<string, string> = {
  '/hub': '오늘 할 것 하나부터.',
  '/dashboard': '단어가 자란 기록 · 기억 · 주간 리듬.',
  '/diagnostic': '5분이면 지금 칸이 나와요.',
  '/plan': '요일마다 무엇을 할지 정해 둬요.',
  '/reports': '한 주를 돌아보는 카드.',
  '/curriculum': '열두 칸 사다리 위에서 내 칸을 봐요.',
  '/library': '고전 · 짧은 글 · 단어장 · 교재를 골라 읽기 시작합니다.',
  '/text': '담은 책 · 낱개 본문 · 구독 단어장이 모인 내 책장.',
  '/wordvault': '담은 단어를 기억 네 색으로 봅니다.',
  '/practice': '어느 쪽이 무른지 고르면 방식이 따라옵니다.',
  '/arcade': '단어 게임 19종 — 기억을 놀이로 굴립니다.',
  '/scriptquiz': '읽던 본문으로 돌아가 문항으로 확인합니다.',
  '/dictate': '들은 것을 통째로 다시 써 봅니다.',
  '/comics/adapted': '읽는 책을 같은 이야기 만화로',
  '/comics/restored': '1940~50년대 옛 만화책을 복원해서',
  '/csat': '두 문항을 나란히 놓고 출제자의 설계를 읽습니다.',
  '/play': '소리를 듣고 따라 하며 노는 미취학 과정.',
  '/phonics': '글자와 소리의 규칙을 하나씩 잇는 초등 과정.',
  '/reading-lab': '긴 문장을 덩어리로 끊어 읽는 중등 과정.',
  '/track': '여행 · 일 · 시험처럼 목적에 맞춘 일반 과정.',
  '/teacher': '초대코드로 학급을 열고 진행을 한 화면에.',
  '/settings': '계정 · 데이터 가져오기 / 내보내기.',
  '/sitemap': '학습자 화면 전체 지도.',
}

/** 이미 정본이 있는 한 줄 — 서가 · 내 책장 면은 탭 레지스트리가 갖고 있다. */
const TAB_SAYS = new Map<string, string>(
  [...LIBRARY_TABS, ...MY_LIBRARY_TABS].map((t) => [t.href, t.says]),
)

export const blurb = (href: string): string => TAB_SAYS.get(href) ?? BLURB[href] ?? ''

/** 그림 — 타일(앱 아이콘 모양)과 소품(투명 물건). 경로가 이미 가진 것을 쓴다. */
const tileOf = (href: string): string | null => routeArt(href.split('?')[0])?.tile ?? null
const spotOf = (href: string): string | null => routeArt(href.split('?')[0])?.spot ?? null

/** 흐름 번호 표식 — 순서이지 진도가 아니다. */
export interface Step {
  n: number
  /** 단계 이름 — sr-only 문장이 쓴다 */
  stage: string
  accent: string
}

/** 큰 블록 — 제목 + 한 줄 + 그림. */
export interface PanelFeature {
  item: NavItem
  title: string
  body: string
  art: string | null
  step?: Step
  arrow: 'in' | 'out'
}

/** 목록 행 — 선 아이콘 + 제목 + 한 줄. 행 사이는 얇은 가로선. */
export interface PanelRow {
  item: NavItem
  title: string
  body: string
  step?: Step
}

/** 열 — 눈썹 하나 + 큰 블록들 + 목록. 열 사이는 얇은 세로선. */
export interface PanelColumn {
  eyebrow: string
  /** 눈썹 자체가 그 구역의 입구가 되기도 한다(부모 주소를 잃지 않으려고) */
  eyebrowHref?: string
  step?: Step
  features: PanelFeature[]
  rows: PanelRow[]
  /** 이 열을 넓게(첫 열) */
  wide?: boolean
}

export interface MenuPanel {
  /** 면 한 장의 색 — 메뉴마다 다르다(둘째 열 카드) */
  tone: string
  /** 셋째 열 이후 카드 색 — 참조(tines)처럼 열마다 면이 갈린다. 없으면 tone. */
  alt?: string
  columns: PanelColumn[]
  /** 하단 텍스트 링크 줄 */
  links?: { eyebrow: string; items: NavItem[] }
}

export type TopEntry =
  | { kind: 'link'; key: string; label: string; item: NavItem; says?: string }
  | { kind: 'menu'; key: string; label: string; says?: string; panel: MenuPanel }

const [READ, WORDS, PRACTICE, CONQUER, COMPLETE] = NAV_GROUPS

/** 설정에서 항목을 **주소로** 집는다 — 인덱스로 집으면 순서가 바뀔 때 조용히 다른 것을 판다. */
function pick(items: readonly NavItem[], href: string): NavItem {
  const hit = items.find((i) => i.href === href)
  if (!hit) throw new Error(`top-nav-data: ${href} 가 sidebar-config 에 없다`)
  return hit
}

const stepOf = (g: (typeof NAV_GROUPS)[number]): Step => ({
  n: g.step,
  stage: g.label,
  accent: g.accent,
})

const feature = (
  item: NavItem,
  opts: { step?: Step; arrow?: 'in' | 'out'; art?: string } = {},
): PanelFeature => ({
  item,
  title: item.label,
  body: blurb(item.href),
  art: opts.art ?? tileOf(item.href),
  step: opts.step,
  arrow: opts.arrow ?? 'in',
})

const row = (item: NavItem, step?: Step): PanelRow => ({
  item,
  title: item.label,
  body: blurb(item.href),
  step,
})

const link = (key: string, item: NavItem, label = item.label): TopEntry => ({
  kind: 'link',
  key,
  label,
  item,
  says: blurb(item.href),
})

const library = pick(READ.items, '/library')
const myLibrary = pick(READ.items, '/text')
const today = pick(META_ITEMS, '/hub')
const growth = pick(META_ITEMS, '/dashboard')
/** 계획은 「오늘」이 판다 — 하루를 여는 자리다. 기록 패널에서는 뺀다(같은 주소를 두 번 팔지 않는다). */
const PLAN = pick(growth.children ?? [], '/plan')

/** 구간에게 보이는 항목만 — 빈 열은 열째로 빠진다. */
function onlyVisible(panel: MenuPanel, band: AudienceBand | null): MenuPanel {
  const columns = panel.columns
    .map((c) => ({
      ...c,
      features: c.features.filter((f) => visibleTo(f.item, band)),
      rows: c.rows.filter((r) => visibleTo(r.item, band)),
    }))
    .filter((c) => c.features.length + c.rows.length > 0)
  const items = panel.links?.items.filter((i) => visibleTo(i, band)) ?? []
  return {
    ...panel,
    columns,
    links: panel.links && items.length > 0 ? { ...panel.links, items } : undefined,
  }
}

/** 오늘 — 오늘 화면 + 바로 이어 갈 곳. */
function todayEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'today',
    label: '오늘',
    says: '지금 할 학습을 한 화면에서',
    panel: onlyVisible(
      {
        tone: TINT_CLASS.teal,
        columns: [
          { eyebrow: 'Today', wide: true, features: [feature(today)], rows: [] },
          { eyebrow: '오늘의 계획', features: [], rows: [row(PLAN)] },
        ],
      },
      band,
    ),
  }
}

/** 과정 — 구간의 과정 하나 + 아래 줄에 다음 구간의 과정. */
function courseEntry(band: Exclude<AudienceBand, 'preschool'>): TopEntry {
  const course = COURSE_BY_BAND[band]
  const next = NEXT_BAND[band]
  return {
    kind: 'menu',
    key: 'course',
    label: '과정',
    says: `${BAND_LABEL[band]} 구간의 과정`,
    panel: {
      tone: TINT_CLASS.yellow,
      columns: [
        {
          eyebrow: `${BAND_LABEL[band]} 과정`,
          wide: true,
          features: [feature(course, { art: spotOf(course.href) ?? undefined })],
          rows: [],
        },
      ],
      links: next ? { eyebrow: `다음 구간 · ${BAND_LABEL[next]}`, items: [COURSE_BY_BAND[next]] } : undefined,
    },
  }
}

/** 서재 — 이전 Read 패널. 번호는 없다(흐름 번호는 연습 패널 안에만). */
function libraryEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'library',
    label: '서재',
    says: READ.says,
    panel: onlyVisible(
      {
        tone: TINT_CLASS.green,
        alt: TINT_CLASS.peach,
        columns: [
          {
            eyebrow: '읽을 곳',
            wide: true,
            features: [feature(library), feature(myLibrary, { art: 'spot-reading' })],
            rows: [],
          },
          // 눈썹에 링크를 달지 않는다 — 부모 주소(/library · /text)는 첫 열의 큰 블록이 이미 판다.
          { eyebrow: '서가', features: [], rows: (library.children ?? []).map((c) => row(c)) },
          { eyebrow: '내 책장', features: [], rows: (myLibrary.children ?? []).map((c) => row(c)) },
        ],
        // 만화는 열 밖 · 번호 밖 — 단계가 아니라 읽는 방식이다(2026-08-16 결정).
        links: { eyebrow: ASIDE_GROUP.says, items: [...ASIDE_GROUP.items] },
      },
      band,
    ),
  }
}

/** 연습 — 흐름 ②~⑤ 가 한 패널에서 번호 순으로 읽힌다. */
function practiceEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'practice',
    label: '연습',
    says: '모아서 익히고, 본문으로 확인해요',
    panel: onlyVisible(
      {
        tone: TINT_CLASS.peach,
        alt: TINT_CLASS.yellow,
        columns: [
          {
            eyebrow: '모으고 익히기',
            wide: true,
            features: [
              feature(pick(WORDS.items, '/wordvault'), { step: stepOf(WORDS) }),
              feature(pick(PRACTICE.items, '/practice'), { step: stepOf(PRACTICE) }),
            ],
            rows: [],
          },
          // ⚠️ 열 순서 = 번호 순서. 놀이(③)를 ④⑤ 뒤에 두면 번호가 되돌아간다(회귀가 잡는다).
          {
            eyebrow: '놀이로',
            features: [
              feature(pick(PRACTICE.items, '/arcade'), {
                step: stepOf(PRACTICE),
                art: spotOf('/arcade') ?? undefined,
              }),
            ],
            rows: [],
          },
          {
            eyebrow: '확인하고 완성하기',
            features: [],
            rows: [
              row(pick(CONQUER.items, '/scriptquiz'), stepOf(CONQUER)),
              row(pick(COMPLETE.items, '/dictate'), stepOf(COMPLETE)),
            ],
          },
        ],
      },
      band,
    ),
  }
}

/** 기록 — 이전 Growth 패널 + 내 지도 + 단계 점검. 구간이 없으면 내 지도는 과정 자리가 판다. */
function recordsEntry(band: AudienceBand | null): TopEntry {
  const manage = [...(growth.children ?? []).filter((c) => c.href !== PLAN.href), ...(band ? [MY_MAP_ITEM] : [])]
  return {
    kind: 'menu',
    key: 'records',
    label: '기록',
    says: '자란 기록과 학습 관리',
    panel: onlyVisible(
      {
        tone: TINT_CLASS.pink,
        columns: [
          { eyebrow: '기록', wide: true, features: [feature(growth)], rows: [] },
          { eyebrow: '학습 관리', features: [], rows: manage.map((c) => row(c)) },
        ],
      },
      band,
    ),
  }
}

/** 프로필 메뉴 — 설정 · 전체 보기. 막대 오른쪽에 선다. */
export const PROFILE_ENTRY: TopEntry = {
  kind: 'menu',
  key: 'profile',
  label: '내 계정',
  says: '설정과 전체 화면 지도',
  panel: {
    tone: TINT_CLASS.lavender,
    columns: [{ eyebrow: '내 계정', features: [], rows: PROFILE_ITEMS.map((i) => row(i)) }],
  },
}

/** 막대 오른쪽 「보호자·교사 ↗」 — 학습자 동선이 아니라 역할이 바뀌는 곳이다. */
export const ROLE_ENTRY: TopEntry = link('role', ROLE_ITEM)

export interface LearnerNav {
  /** 가운데 칸 — 미취학 셋, 나머지 다섯 */
  bar: TopEntry[]
  role: TopEntry
  profile: TopEntry
}

/** 구간별 막대 — 칸 이름·순서는 `learnerSlots` 를 그대로 따른다. */
export function learnerNav(band: AudienceBand | null): LearnerNav {
  const heads = learnerSlots(band)
  let bar: TopEntry[]
  if (band === 'preschool') {
    // 미취학: 오늘 · 소리 놀이 · 그림책 — 열 것이 없으니 전부 링크다.
    bar = [link('today', today), link('course', COURSE_BY_BAND.preschool), link('library', PICTURE_BOOK_ITEM)]
  } else {
    bar = [
      todayEntry(band),
      band ? courseEntry(band) : link('course', CURRICULUM_ITEM),
      libraryEntry(band),
      practiceEntry(band),
      recordsEntry(band),
    ]
  }
  // 칸 이름은 `learnerSlots` 가 정본 — 데스크톱과 모바일 하단 탭이 같은 이름을 쓴다.
  bar = bar.map((e, i) => ({ ...e, label: heads[i].label }))
  return { bar, role: ROLE_ENTRY, profile: PROFILE_ENTRY }
}

/** 한 막대가 그리는 모든 칸(가운데 + 오른쪽 둘). */
export function navEntries(nav: LearnerNav): TopEntry[] {
  return [...nav.bar, nav.role, nav.profile]
}

/**
 * 막대·패널이 실제로 그리는 **모든 항목** — 현재 위치 판정(`pickCurrent`)과
 * 회귀 테스트(`__tests__/top-nav.test.tsx`)가 읽는다. 목록을 손으로 적지 않는다.
 */
export function allEntryItems(entries: readonly TopEntry[]): NavItem[] {
  const out: NavItem[] = []
  const parents = [...META_ITEMS, ...NAV_GROUPS.flatMap((g) => g.items)]
  for (const e of entries) {
    if (e.kind === 'link') {
      out.push(e.item)
      continue
    }
    for (const c of e.panel.columns) {
      const parent = c.eyebrowHref ? parents.find((i) => i.href === c.eyebrowHref) : undefined
      if (parent && !out.includes(parent)) out.push(parent)
      out.push(...c.features.map((f) => f.item))
      out.push(...c.rows.map((r) => r.item))
    }
    if (e.panel.links) out.push(...e.panel.links.items)
  }
  return out
}
