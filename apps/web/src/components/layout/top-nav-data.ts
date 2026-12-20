// apps/web/src/components/layout/top-nav-data.ts
//
// **상단 메뉴의 배치** — 목록이 아니라 자리다(docs/design/renewal-20261220/SPEC.md §4 「바로 보기」).
//
// 항목·주소·순서·소유(`owns`)·보이는 구간(`stages`)의 정본은 `sidebar-config.ts` 다. 이 파일은
// 그 정본을 막대 여섯 칸과 패널 세 칸에 **앉히는 일만** 한다 — 주소를 여기서 새로 적지 않는다
// (적는 순간 같은 셸이 두 목록을 갖고 조용히 갈라진다).
//
// ── 2026-12-20 리뉴얼 ────────────────────────────────────────────────────
//
//   everyEn · 오늘 · 과정 · 서재 · 단어 · 연습 · 기록 ｜ 검색 · 이어 읽기 · 복습 N · 계정(V단계)
//
//   · 칸을 누르면 그 칸의 대표 화면으로 **바로 간다**(`item`). 패널은 올려놓기 · 포커스로 열린다.
//   · 패널은 모든 칸이 같은 세 칸: ① 지금(내 상태 · `menu-now.ts`) ② 바로 가기(`rows`) ③ 칸별 보조 목록(`side`).
//   · 오늘은 패널이 없다(누르면 오늘 화면이다). 계획은 기록 칸으로 옮겼다.
//   · 「보호자·교사」 · 설정 · 전체 보기는 계정 메뉴 안(`account`) — 학습자 동선이 아니다.
//   · 흐름 번호(①~⑤) 표식은 막대에서 뺐다 — 패널의 이름 + 한 줄이 무엇을 하는지 말한다.
//   · 미취학 = 오늘 · 소리 놀이 · 그림책 세 링크, 오른쪽은 계정뿐.
//
// 한 줄 설명(`blurb`)은 면 안에서 읽히는 copy 라 여기 산다. 이미 정본이 있는 것
// (서가 · 내 책장 면)은 `lib/library/tabs.ts` 의 `says` 를 그대로 읽는다.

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
  PICTURE_BOOK_ITEM,
  PROFILE_ITEMS,
  ROLE_ITEM,
  WORD_STATE_ITEMS,
  learnerSlots,
  visibleTo,
  type NavItem,
  type SlotKey,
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
  '/wordvault': '담은 단어를 기억 네 상태로 봅니다.',
  '/wordvault/browse': '모은 단어 전체를 거르고 찾기',
  '/flashcard': '뜻을 떠올리고 넘겨 보기',
  '/spellforge': '듣고 철자를 짜 맞추기',
  '/pairflip': '뒤집어 단어와 뜻 짝 찾기',
  '/wordblitz': '제한 시간 안에 뜻 고르기',
  '/practice': '약한 쪽을 고르면 방식이 따라와요',
  '/arcade': '단어 게임 19종',
  '/scriptquiz': '읽은 글로 돌아가 문항으로 확인',
  '/dictate': '듣고 통째로 다시 쓰기',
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

/** ② 바로 가기 한 줄 — 이름 + 무엇을 하는지 */
export interface PanelRow {
  item: NavItem
  title: string
  body: string
}

export interface MenuPanel {
  /** ① 지금 칸의 형광 옅은 면(토큰 이름) — 칸마다 다르다 */
  surface: string
  /** ② 바로 가기 */
  rows: PanelRow[]
  /** ③ 칸별 보조 목록 — 내 책장 · 기억 상태 · 다른 구간의 과정 · 방식 */
  side?: { title: string; items: NavItem[] }
}

export type TopEntry =
  | { kind: 'link'; key: SlotKey; label: string; item: NavItem; says?: string }
  | { kind: 'menu'; key: SlotKey; label: string; item: NavItem; says?: string; panel: MenuPanel }

const [READ, WORDS, PRACTICE, CONQUER, COMPLETE] = NAV_GROUPS

/** 설정에서 항목을 **주소로** 집는다 — 인덱스로 집으면 순서가 바뀔 때 조용히 다른 것을 판다. */
function pick(items: readonly NavItem[], href: string): NavItem {
  const hit = items.find((i) => i.href === href)
  if (!hit) throw new Error(`top-nav-data: ${href} 가 sidebar-config 에 없다`)
  return hit
}

const row = (item: NavItem): PanelRow => ({ item, title: item.label, body: blurb(item.href) })

const link = (key: SlotKey, item: NavItem, label = item.label): TopEntry => ({
  kind: 'link',
  key,
  label,
  item,
  says: blurb(item.href),
})

const library = pick(READ.items, '/library')
const myLibrary = pick(READ.items, '/text')
const vault = pick(WORDS.items, '/wordvault')
const practice = pick(PRACTICE.items, '/practice')
const today = pick(META_ITEMS, '/hub')
const growth = pick(META_ITEMS, '/dashboard')
const modes = practice.children ?? []

/** 구간에게 보이는 항목만 — 빈 보조 목록은 칸째로 빠진다. */
function onlyVisible(panel: MenuPanel, band: AudienceBand | null): MenuPanel {
  const rows = panel.rows.filter((r) => visibleTo(r.item, band))
  const side = panel.side ? panel.side.items.filter((i) => visibleTo(i, band)) : []
  return { ...panel, rows, side: panel.side && side.length > 0 ? { ...panel.side, items: side } : undefined }
}

/** 과정 — 대표 화면은 구간의 과정. ② 내 지도 ③ 다른 구간의 과정(다음 구간부터). */
function courseEntry(band: Exclude<AudienceBand, 'preschool'>): TopEntry {
  const course = COURSE_BY_BAND[band]
  const order: AudienceBand[] = ['elementary', 'middle', 'high', 'general']
  const at = order.indexOf(band)
  // 다음 구간부터 돌아 읽는다 — 「다음에 갈 곳」이 맨 위에 선다.
  const others = [...order.slice(at + 1), ...order.slice(0, at)].map((b) => COURSE_BY_BAND[b])
  return {
    kind: 'menu',
    key: 'course',
    label: '과정',
    item: course,
    says: `${BAND_LABEL[band]} 구간의 과정`,
    panel: {
      surface: 'var(--hl-amber-soft)',
      rows: [row(MY_MAP_ITEM)],
      side: { title: '다른 구간의 과정', items: others },
    },
  }
}

/** 서재 — 대표 화면은 서가. ② 서가 면 + 만화 ③ 내 책장. */
function libraryEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'library',
    label: '서재',
    item: library,
    says: READ.says,
    panel: onlyVisible(
      {
        surface: 'var(--hl-mint-soft)',
        rows: [...(library.children ?? []), ...ASIDE_GROUP.items].map(row),
        side: { title: '내 책장', items: [myLibrary, ...(myLibrary.children ?? [])] },
      },
      band,
    ),
  }
}

/** 단어 — 대표 화면은 내 단어. ② 전체 · 카드 ③ 기억 네 상태. */
function wordsEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'words',
    label: '단어',
    item: vault,
    says: WORDS.says,
    panel: onlyVisible(
      {
        surface: 'var(--hl-soft)',
        rows: [...(vault.children ?? []), pick(modes, '/flashcard')].map(row),
        side: { title: '기억 상태', items: WORD_STATE_ITEMS },
      },
      band,
    ),
  }
}

/** 연습 — 대표 화면은 연습 고르기. ② 게임 · 본문 퀴즈 · 받아쓰기 ③ 나머지 방식. */
function practiceEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'practice',
    label: '연습',
    item: practice,
    says: PRACTICE.says,
    panel: onlyVisible(
      {
        surface: 'var(--hl-pink-soft)',
        rows: [pick(PRACTICE.items, '/arcade'), pick(CONQUER.items, '/scriptquiz'), pick(COMPLETE.items, '/dictate')].map(row),
        side: { title: '방식 고르기', items: modes.filter((m) => m.href !== '/flashcard') },
      },
      band,
    ),
  }
}

/** 기록 — 대표 화면은 기록. ② 단계 점검 · 계획 · 리포트. 구간이 없으면 내 지도는 과정 자리가 판다. */
function recordsEntry(band: AudienceBand | null): TopEntry {
  return {
    kind: 'menu',
    key: 'records',
    label: '기록',
    item: growth,
    says: '자란 기록과 학습 관리',
    panel: onlyVisible({ surface: 'var(--hl-sky-soft)', rows: (growth.children ?? []).map(row) }, band),
  }
}

export interface LearnerNav {
  /** 가운데 칸 — 미취학 셋, 나머지 여섯 */
  bar: TopEntry[]
  /** 계정 메뉴 — 보호자·교사 · 설정 · 전체 보기 */
  account: NavItem[]
}

/** 계정 메뉴 항목 — 역할(보호자·교사)이 먼저, 그다음 설정 · 전체 보기. */
export const ACCOUNT_ITEMS: NavItem[] = [ROLE_ITEM, ...PROFILE_ITEMS]

/** 구간별 막대 — 칸 이름·순서는 `learnerSlots` 를 그대로 따른다. */
export function learnerNav(band: AudienceBand | null): LearnerNav {
  const heads = learnerSlots(band)
  let bar: TopEntry[]
  if (band === 'preschool') {
    // 미취학: 오늘 · 소리 놀이 · 그림책 — 열 것이 없으니 전부 링크다.
    bar = [link('today', today), link('course', COURSE_BY_BAND.preschool), link('library', PICTURE_BOOK_ITEM)]
  } else {
    bar = [
      link('today', today),
      band ? courseEntry(band) : link('course', CURRICULUM_ITEM),
      libraryEntry(band),
      wordsEntry(band),
      practiceEntry(band),
      recordsEntry(band),
    ]
  }
  // 칸 이름은 `learnerSlots` 가 정본 — 데스크톱과 하단 탭이 같은 이름을 쓴다.
  bar = bar.map((e, i) => ({ ...e, label: heads[i].label }))
  return { bar, account: ACCOUNT_ITEMS }
}

/**
 * 막대·패널·계정 메뉴가 실제로 그리는 **모든 항목** — 현재 위치 판정(`pickCurrent`)과
 * 회귀 테스트(`__tests__/top-nav.test.tsx`)가 읽는다. 목록을 손으로 적지 않는다.
 */
export function allEntryItems(entries: readonly TopEntry[], account: readonly NavItem[] = []): NavItem[] {
  const out: NavItem[] = []
  for (const e of entries) {
    out.push(e.item)
    if (e.kind === 'link') continue
    out.push(...e.panel.rows.map((r) => r.item))
    if (e.panel.side) out.push(...e.panel.side.items)
  }
  out.push(...account)
  return out
}

/** 지금 위치를 품은 막대 칸의 key — 메뉴 칸은 **자기 패널 안의 주소까지** 자기 것으로 센다. */
export function entryHolding(entries: readonly TopEntry[], current: string | null): SlotKey | null {
  if (!current) return null
  for (const e of entries) {
    if (allEntryItems([e]).some((i) => i.href === current)) return e.key
  }
  return null
}
