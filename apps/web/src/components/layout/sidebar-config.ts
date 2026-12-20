// apps/web/src/components/layout/sidebar-config.ts
//
// 학습자 셸 정보 구조 **단일 출처** — CLAUDE.md §17.10 IA 원칙 정합.
//
// ⚠️ 파일 이름은 `sidebar-` 로 남겼지만 v08.6 부터 이것을 그리는 것은 **상단 막대 + 메가메뉴**다
//    (`AppHeader` · 배치는 `top-nav-data.ts`). 이름을 그대로 둔 이유: 이 파일은 테스트 ·
//    문서 · e2e 가 이름으로 가리키는 IA 정본이고, 내비가 어느 변에 붙는지는 **배치의 문제**라
//    정본의 이름을 따라다닐 일이 아니다. 아래 주석의 "사이드바" 도 같은 뜻으로 읽는다.
//
// ── v08.5 재설계 — 5 그룹이 "나열" 에서 "흐름" 이 됐다 ──────────────────────
//
// 이전: 다섯 그룹이 각자 점 하나를 달고 **같은 무게로 나열**됐다. 순서에 의미가 있는데
//   (읽고 → 단어를 모으고 → 익히고 → 본문으로 확인하고 → 통째로 재생산한다) 화면은
//   그것을 말하지 않아서, 학습자에겐 그냥 일곱 개의 도구 목록이었다.
// 지금: 다섯이 **번호가 붙은 한 줄기 레일**로 이어진다. 순서가 곧 정보다.
//
// **왜 순서를 보여도 되는가 (국내외 근거)**
//   · 클래스카드(한국 교사 1/3 사용) — 암기 → 리콜 → 스펠 → 테스트. 한국 학습자에겐
//     "단어 학습에는 정해진 단계가 있다" 가 이미 학습된 멘탈모델이다.
//   · 스픽(Speak) — 모든 레슨이 Learn → Practice → Apply 3단계 골격을 공유한다.
//   · Duolingo — 2022-11 단일 선형 path 전환. 명확성은 올랐으나 **탐색 자유도 상실**로
//     반발이 컸다. 우리가 피해야 할 쪽이다.
//   · Quizlet — Learn/Flashcards/Test/Match 를 **병렬**로 둔다. 자유롭지만 순서 안내가 없다.
//   · Amazon Science(적응 스케줄링 실험) — 선형 조건이 **완주율**을, 자기주도 조건이
//     **성적 향상**을 각각 이겼다. 둘은 반대 방향으로 간다.
//
// **그래서: 순서는 보이되 잠그지 않는다.** 전부 언제나 클릭된다. 자물쇠도, 비활성도,
//   "아직 못 함" 도 없다 — `docs/LEARNING_FRAMEWORK.md` §4① 이 이미 내린 결론이고
//   (`잠김·불가·금지·차단` 어휘는 테스트가 금지한다) 위 외부 근거가 그것을 뒷받침한다.
//
// ⚠️ **레일은 학습자의 현재 위치를 표시하지 않는다.** 같은 문서 §4 "이동을 알리는 자리는
//   정확히 4개(chapter-end · session-end · today · vault-word) — 다섯 번째가 생기면
//   처방 정본이 또 갈라진다". 사이드바가 "당신은 지금 3단계" 를 말하는 순간 그 다섯 번째가
//   된다. 게다가 단계는 **학습자 등급이 아니라 단어 상태**다(§4③). 레일이 그리는 것은
//   흐름의 **순서**이지 진도가 아니다.
//
// **Comics 는 레일 밖 최하단** (사용자 결정 2026-08-16) — 만화는 학습 단계가 아니라
//   **읽는 방식**이다. 레일 안에 두면 여섯 번째 단계로 읽힌다.
//
// 메타 표면 2개 (v06.108 통합 4→2 · v06.109 영어 라벨): Today(/hub, forward) · Growth(/dashboard, backward).
//   Level(진단)·Plan(계획)·Report(리포트) = Growth 의 "학습 관리" 섹션 카드(메타 peer 아님). /manage 폐지.
//   영어 라벨 = Reading Room Dual Coding(serif 정체성) + 모듈 브랜드명(Flashcard 등)과 정합. 라우트 URL 은 유지(/hub·/dashboard).

import {
  AudioLines,
  BarChart3,
  BookImage,
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  Home,
  Layers,
  Map,
  MapPinned,
  Milestone,
  Route,
  Mic2,
  ScanLine,
  Scale,
  ScrollText,
  Settings,
  SpellCheck,
  type LucideIcon,
} from 'lucide-react'

import { MEMORY_LABEL } from '@/lib/framework/memory-labels'
import type { MemoryState } from '@/lib/srs/types'
import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'
import { LIBRARY_TABS, MY_LIBRARY_TABS } from '@/lib/library/tabs'

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** 스크린리더 풀텍스트 — 라벨이 짧을 때 보강 */
  ariaLabel?: string
  /**
   * 펼침 하위 항목. **자체로 목록을 짓지 않는다** — 페이지 탭과 같은 배열을 읽어야 갈라지지 않는다.
   * 축소(72px) 모드에서는 렌더하지 않는다(자리가 없다 — 부모 툴팁이 대신한다).
   */
  children?: NavItem[]
  /**
   * **이 항목이 대신 대표하는 라우트 접두사.**
   *
   * ── 왜 필요한가 (실측 2026-08-25) ──────────────────────────────────
   * 사이드바는 13개 주소만 안다. 그런데 학습자 정적 화면은 42개다. 나머지에 서 있으면
   * 셸의 어느 항목에도 `aria-current` 가 붙지 않는다 — 화면이 "지금 어디" 를 말하지 않는다.
   * 전수 계측에서 **52 측정 중 20 이 그 상태**였다(현재 위치 표시 평균 61.5점).
   *
   * 시각적으로는 "아무 데도 아님" 이고, 스크린리더에서는 더 나쁘다: 목록을 훑어도
   * 현재 위치가 없어 되돌아갈 곳을 못 찾는다(WCAG 2.4.8 Location).
   *
   * 라우트를 사이드바에 더 늘리는 대신 **소유 관계를 적는다** — 항목 수는 그대로 두고
   * (레일이 길어지면 그 자체가 결함이다: 위 v06.202 결정 참조) 위치만 말한다.
   * 접두사 매칭이므로 `/diagnostic/history` 같은 하위도 함께 잡힌다.
   */
  owns?: string[]
  /** 기억 상태로 거른 목록 항목이면 그 상태 — 메뉴가 굵기 · 면 색 · 개수를 붙인다(WORD_STATE_ITEMS). */
  memoryState?: MemoryState
  /**
   * 이 항목이 보이는 구간(`user_profiles.audience_band`). 비우면 그 칸을 보는 모든 구간이다.
   * 구간 없음(미입장)은 `general` 과 같은 목록을 본다 — `visibleTo` 가 정본이다.
   */
  stages?: readonly AudienceBand[]
}

/** 미취학을 뺀 네 구간 — 학교급 이상이 보는 서재·연습·기록 항목의 기본값. */
export const SCHOOL_AND_UP: readonly AudienceBand[] = ['elementary', 'middle', 'high', 'general']

/** 이 항목이 그 구간에게 보이는가. 구간 없음은 `general` 로 읽는다. */
export function visibleTo(item: Pick<NavItem, 'stages'>, band: AudienceBand | null): boolean {
  return !item.stages || item.stages.includes(band ?? 'general')
}

/** 흐름 단계 키 — 코드 식별자. 학습자가 읽는 이름은 `label` 이다. */
export type FlowStage = 'read' | 'word' | 'practice' | 'conquer' | 'complete'

export interface NavGroup {
  label: string
  /** 단계 강조색 (시각 일관성) */
  accent: string
  flowStage: FlowStage
  /**
   * 레일 위 번호 — **순서**를 말한다. 진도도, 자격도, 잠금도 아니다.
   * 배열 순서와 반드시 일치한다(테스트가 강제).
   */
  step: number
  /**
   * 이 단계에서 학습자가 하는 일 — 한 줄. **상시 노출하지 않는다**:
   * 지금 그 단계에 있을 때만 한 줄 나타난다(Progressive Disclosure).
   * 다섯 줄을 늘 띄우면 그건 설명서지 내비가 아니다.
   */
  says: string
  items: NavItem[]
}

export const META_ITEMS: NavItem[] = [
  { label: '오늘', href: '/hub', icon: Home, ariaLabel: '오늘 — 지금 할 학습 (이어하기·모듈·추천)', stages: AUDIENCE_BANDS },
  {
    label: '기록',
    href: '/dashboard',
    icon: BarChart3,
    ariaLabel: '기록 — 단어가 자란 기록·기억·주간 리듬 + 학습 관리(단계 점검·계획·리포트)',
    stages: SCHOOL_AND_UP,
    // 보호자 보기(/guardian, 기본 꺼짐 플래그)는 아이의 기록을 보는 화면이다 — 기록이 맡는다.
    owns: ['/guardian'],
    // `ariaLabel` 이 이미 "Level·Plan·Report" 를 자기 소관이라고 말하고 있었다 —
    // 그런데 정작 그 세 화면에서는 Growth 에 불이 들어오지 않았다. 말과 동작을 맞춘다.
    //
    // v08.7 — `owns`(소유 선언) → `children`(펼침 항목). 상단 메뉴는 패널을 열면 그 안이
    //   다 보이므로, 세 화면을 **이름으로** 파는 것이 소유만 선언하는 것보다 정확하다.
    //   ⚠️ 둘을 같이 두면 안 된다 — `owns` 에 적힌 주소를 자식이 자기 href 로 가지면
    //      "owns 가 남의 href 를 가로챈다" 로 회귀가 잡는다(wayfinding.test).
    //   메타 peer 로 승격된 것이 아니다: 여전히 Growth **안**이고, 막대에는 Growth 만 선다.
    children: [
      { label: '단계 점검', href: '/diagnostic', icon: Compass, ariaLabel: '단계 점검 — 5분 진단으로 V-Level 측정', stages: SCHOOL_AND_UP },
      { label: '계획', href: '/plan', icon: Map, ariaLabel: '계획 — 요일별 학습 계획', stages: SCHOOL_AND_UP },
      { label: '리포트', href: '/reports', icon: ScrollText, ariaLabel: '리포트 — 주간 리포트 카드', stages: SCHOOL_AND_UP },
    ],
  },
]

/**
 * 학습 흐름 5단계 — **배열 순서 = 레일 번호**.
 *
 * 라벨이 'Scripts' 에서 `Read` 로 바뀐 이유: 'Scripts' 는 자료 이름이었는데
 * (그마저 `axes.ts` 가 세 뜻으로 갈렸다고 판정해 정리한 단어다) 나머지 넷은 **하는 일**의
 * 이름이었다. 한 레일 위에 자료 이름 하나와 행위 이름 넷이 섞이면 순서가 안 읽힌다.
 * 다섯을 전부 "여기서 무엇을 하는가" 로 통일한다.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Read',
    accent: 'var(--p)', // 보라
    flowStage: 'read',
    step: 1,
    says: '읽을 것을 고르고 만나요',
    items: [
      // 펼침 구조는 **하위 3면이 실재하는 두 곳**만 갖는다 (`lib/library/tabs.ts`):
      //   Library(공용)    — Books · Dispatches · Decks
      //   My Library(내 것) — Books · Texts      · Decks   ← Dispatches 는 내 것 공간에 없다
      // 둘 다 착지 후 탭을 한 번 더 눌러야 원하는 면에 닿았다(`/library` 는 첫 면으로 리다이렉트,
      //   `/text` 는 항목이 가장 많은 면을 고른다). 사이드바가 그 한 번을 없앤다.
      // Comics(2면)는 이미 평면 2리프로 노출돼 있고, Practice 는 v06.202 가 도구 4개를 한 칸으로
      //   **접은** 자리라 다시 펼치지 않는다(`axes.ts`: 활동은 Surface 가 아니다).
      {
        label: '서가',
        href: '/library',
        icon: Compass,
        ariaLabel: '서가 — 공용 도서·짧은 글·단어장·교재',
        stages: SCHOOL_AND_UP,
        children: LIBRARY_TABS.map((t) => ({
          label: t.label,
          href: t.href,
          icon: t.icon,
          ariaLabel: `${t.label} — ${t.says}`,
          stages: SCHOOL_AND_UP,
        })),
      },
      // v08.4 — 'My Scripts' 는 `axes.ts` NAME_DECISIONS 의 **retire 목록**에 올라 있던 표기다
      //   ("스크립트" 가 내 본문 · 큐레이션 아티클 · hub 카드 셋을 동시에 가리켰던 문제의 잔재).
      //   `MATERIAL_LABEL.script` 도 같은 결정에서 `Texts` 로 맞췄다.
      // 메뉴 이름이 `Texts` 가 아니라 `My Library` 인 이유: 이 자리는 낱개 본문만이 아니라
      //   내 책·낱개 본문·구독 단어장 **셋의 컨테이너**다(화면 자신의 제목도 '내 라이브러리').
      //   `Texts` 는 그중 한 면의 이름으로 자식에 그대로 산다 — 부모·자식에 같은 이름을 두면
      //   층위가 안 읽힌다.
      {
        label: '내 책장',
        href: '/text',
        icon: BookOpen,
        ariaLabel: '내 책장 — 내 책·본문·구독 단어장',
        stages: SCHOOL_AND_UP,
        // `/my/books` 는 이 칸이 말하는 "내 책" 그 자체다 — 주소만 다르다.
        owns: ['/my/books'],
        children: MY_LIBRARY_TABS.map((t) => ({
          label: t.label,
          href: t.href,
          icon: t.icon,
          ariaLabel: `${t.label} — ${t.says}`,
          stages: SCHOOL_AND_UP,
        })),
      },
    ],
  },
  {
    label: 'Words',
    accent: 'var(--learn-fresh)', // 인디고
    flowStage: 'word',
    step: 2,
    says: '만난 단어를 내 것으로 모아요',
    items: [
      {
        label: '내 단어',
        href: '/wordvault',
        icon: Layers,
        ariaLabel: '내 단어 자산 — 가져오기 진입점 포함',
        stages: SCHOOL_AND_UP,
        // 2026-12-20 — 단어 칸 패널 ② 「바로 가기」. 기억 상태로 거른 목록은 `WORD_STATE_ITEMS`(③).
        children: [
          { label: '단어 전체', href: '/wordvault/browse', icon: Layers, ariaLabel: '단어 전체 — 모은 단어를 거르고 찾기', stages: SCHOOL_AND_UP },
        ],
      },
    ],
  },
  {
    label: 'Practice',
    accent: 'var(--accent-plum)', // 핑크
    flowStage: 'practice',
    step: 3,
    says: '어느 쪽이 무른지 골라 익혀요',
    items: [
      // v06.202 — 도구 4개(Flashcard·WordBlitz·PairFlip·SpellForge)를 `/practice` 하나로 접었다.
      //
      // **근거는 `lib/framework/axes.ts` 가 이미 내린 결정이다**:
      //   > 활동(모드)은 Surface 가 아니다. Flashcard·Game Lab 은 "어떻게 연습하는가" 이므로
      //   > 콘텐츠를 고른 뒤의 선택지로 내려간다. 별도 활동 탭은 사용률로 정당화되지 않으면
      //   > 유지된 사례가 없다(Quizlet Gravity 제거 · Duolingo Stories 탭 폐지).
      //   > 국외 12종: Busuu 3 · Memrise 3 · Babbel 4 · Vocabulary.com 4 · Duolingo 코어 6.
      //   > 현재 우리는 8 표면 / 14 리프로 그 범위 밖이다.
      // `SurfaceId` 는 today·library·vault·growth 넷뿐인데 사이드바가 도구 4개를 최상위로 팔았다.
      //
      // 실측 근거도 같은 방향이었다: 그 4화면은 각자 다른 고채도 그라디언트 히어로를 갖고
      // 있어서 한 그룹인데 네 브랜드가 동시에 소리쳤다(+ 이모지 난이도, 상시 설명서, 카드 3중첩).
      // 통합 진입면은 루브릭 **87점**, 흡수 대상 평균은 77점.
      //
      // 라우트는 지우지 않는다 — 딥링크와 기존 회귀 스펙(`18-hub-real-queue` ·
      // `25-practice-pool` 등)이 그 주소를 쓴다. 사이드바에서만 한 칸으로 접는다.
      {
        label: '연습 고르기',
        href: '/practice',
        icon: Layers,
        ariaLabel: '연습 — 어느 쪽을 연습할지 고르기',
        stages: SCHOOL_AND_UP,
        // v06.202 가 도구 4개를 이 한 칸으로 **접었다**. 2026-12-20 리뉴얼 — 메뉴 패널 셋째 칸
        // 「방식」이 그 넷을 이름으로 판다(소유 선언 `owns` → 펼침 `children`). 같은 주소를
        // owns 와 children 에 같이 두면 「owns 가 남의 href 를 가로챈다」 회귀가 잡는다.
        children: [
          { label: '카드', href: '/flashcard', icon: Layers, ariaLabel: '카드 — 뜻을 떠올리고 넘겨 보기', stages: SCHOOL_AND_UP },
          { label: '철자 쓰기', href: '/spellforge', icon: SpellCheck, ariaLabel: '철자 쓰기 — 듣고 철자를 짜 맞추기', stages: SCHOOL_AND_UP },
          { label: '짝 맞추기', href: '/pairflip', icon: Layers, ariaLabel: '짝 맞추기 — 뒤집어 단어와 뜻 짝 찾기', stages: SCHOOL_AND_UP },
          { label: '빠른 뜻 고르기', href: '/wordblitz', icon: Gamepad2, ariaLabel: '빠른 뜻 고르기 — 제한 시간 안에 뜻 고르기', stages: SCHOOL_AND_UP },
        ],
      },
      // Arcade — 게임 스위트(L4a~L5). 이전에는 /hub 의 진입 카드 하나가 유일한 통로라
      // 허브를 스크롤해 내려가지 않으면 존재 자체를 발견할 수 없었다. Practice 상시 노출로 승격.
      {
        label: '아케이드',
        href: '/arcade',
        icon: Gamepad2,
        // v08.3 — "큐레이션 세계" 는 v07.8 에 사라진 분류축이다(전 게임이 학습자 단어를 쓴다).
        ariaLabel: 'Game Lab — 단어 게임 19종 (Recall · Synthesis · Inference 구역)',
        stages: SCHOOL_AND_UP,
      },
    ],
  },
  {
    label: 'Conquer',
    accent: 'var(--memory-shaky)', // 앰버
    flowStage: 'conquer',
    step: 4,
    says: '읽던 본문으로 되돌아가 확인해요',
    items: [
      {
        label: '본문 퀴즈',
        href: '/scriptquiz',
        icon: ScrollText,
        ariaLabel: '스크립트 독해 검증',
        stages: SCHOOL_AND_UP,
      },
    ],
  },
  {
    label: 'Complete',
    accent: 'var(--learn-progress)', // 시안
    flowStage: 'complete',
    step: 5,
    says: '들은 것을 통째로 다시 써 봐요',
    items: [
      {
        label: '받아쓰기',
        href: '/dictate',
        icon: Mic2,
        ariaLabel: '받아쓰기 — 다중 채널 통합',
        stages: SCHOOL_AND_UP,
      },
    ],
  },
]

/**
 * 레일 **밖** 항목 — 단계가 아닌 것들. 흐름 아래 최하단에 조용히 둔다.
 *
 * Comics: 만화는 학습 단계가 아니라 **읽는 방식**이다(2026-08-09 결정으로 Scripts 그룹에서
 *   이미 빼냈고, 2026-08-16 에 레일 밖 최하단으로 내렸다). 레일 안에 있으면 여섯 번째
 *   단계로 읽히고, 실제로 Read 와 같은 보라색을 달고 Read 바로 아래 붙어 있어서
 *   "읽기 다음에 만화" 라는 없는 순서를 암시했다.
 */
export const ASIDE_GROUP: { label: string; says: string; accent: string; items: NavItem[] } = {
  label: 'Comics',
  says: '같은 이야기를 그림으로',
  accent: 'var(--p)',
  items: [
    {
      label: '책 만화',
      href: '/comics/adapted',
      icon: BookImage,
      ariaLabel: 'Book Comics — 읽는 책을 만화로',
      stages: SCHOOL_AND_UP,
    },
    {
      label: '옛 만화',
      href: '/comics/restored',
      icon: ScanLine,
      ariaLabel: 'Vintage Comics — 1940~50년대 옛 영어 만화책',
      // 복원 만화는 검수 전까지 어린이 구간에 내지 않는다 — 미취학에는 서재 패널 자체가 없다.
      stages: SCHOOL_AND_UP,
    },
  ],
}

export const FOOTER_ITEMS: NavItem[] = [
  /**
   * 기출 유형 분석.
   *
   * ── 왜 레일이 아니라 레일 밖인가 ──────────────────────────────
   * 레일(① Read → ⑤ Complete)은 **학습 단계**이고 번호가 곧 순서다. 기출 분석은 단계가
   * 아니라 **참조면**이다 — 아무 단계에서나 들춰 보는 것이고, 여섯 번째 단계로 읽히면
   * "다섯 단계를 끝내야 볼 수 있는 것"이 된다(LEARNING_FRAMEWORK §4① 자물쇠 금지와 같은 문제).
   * Comics 를 ASIDE_GROUP 에 둔 것과 같은 이유다.
   */
  {
    // 2026-09-17 — 「유형 분석」 참조면에서 「오늘의 세션」 루프로 바뀌었다(docs/csat-learner-brief.md).
    // 유형별 분석을 읽는 자리는 관리자 뷰(`/admin/kice`)로 옮겼다.
    // 2026-12-05 — 고등 구간의 과정 칸이 이 항목을 판다(`COURSE_BY_BAND.high`). 이름은 Cast 그대로.
    label: 'Cast',
    href: '/csat',
    icon: Scale,
    ariaLabel: 'Cast — 출제자의 설계 읽기: 두 문항 대조와 전이',
    stages: ['high'],
  },
  {
    // 막대 오른쪽 「보호자·교사 ↗」 — 지금은 교사 화면 하나로 간다.
    label: '보호자·교사',
    href: '/teacher',
    icon: GraduationCap,
    ariaLabel: '보호자·교사 — 학급 개설·초대코드',
  },
  {
    label: '설정',
    href: '/settings',
    icon: Settings,
    ariaLabel: '설정 — 데이터 가져오기/내보내기 포함',
  },
  /**
   * 전체 보기(사이트맵).
   *
   * ── 왜 레일 밖 최하단인가 ────────────────────────────────────────
   * 단계가 아니다. 그리고 **한 화면에 닿는 두 번째 길** 이라는 것이 이 항목의 전부다 —
   * WCAG 2.2 §2.4.5 Multiple Ways (AA) 는 내비게이션 외에 검색(G161) 또는
   * 사이트맵(G63) 중 하나를 요구하는데, 전수 계측(2026-09-01) 학습자 52 측정 중
   * **43 이 둘 다 없었다.** 화면마다 검색창을 붙이는 쪽은 Calm UI 와 부딪혀 택하지 않았다.
   *
   * ⚠️ `FOOTER_ITEMS` 에 두는 것이 핵심이다 — 이 배열만이 `Sidebar`(데스크톱)와
   *    `MobileUtilityBar`(모바일) **양쪽에서** 렌더된다. 한쪽에만 두면 다른 뷰포트의
   *    화면들은 여전히 길이 하나뿐이라 2.4.5 를 그대로 놓친다.
   */
  {
    label: '전체 보기',
    href: '/sitemap',
    icon: Map,
    ariaLabel: '전체 보기 — 학습자 화면 전체 지도',
  },
]

// ── 2026-12-05 구간별 다섯 칸(segment-design ⑤) ─────────────────────────────
//
// 학습자 막대는 오늘 · 과정 · 서재 · 연습 · 기록 다섯 칸이다. 위의 흐름 다섯 단계(`NAV_GROUPS`)는
// 그대로 정본이고, 아래는 그것을 **구간에 따라 어느 칸에 앉히는지**만 선언한다.
// 미취학은 오늘 · 소리 놀이 · 그림책 세 칸만 본다(`learnerSlots`).

/** 막대 칸 키 — 코드 식별자. */
export type SlotKey = 'today' | 'course' | 'library' | 'words' | 'practice' | 'records'

/**
 * 구간별 과정. 고등은 기존 Cast(`/csat`)를 그대로 쓰고, 나머지는 과정 본체가 생기기 전까지
 * 「준비 중」 안내 화면(`components/learner/CourseComing.tsx`)으로 간다.
 */
export const COURSE_BY_BAND: Record<AudienceBand, NavItem> = {
  preschool: { label: '소리 놀이', href: '/play', icon: AudioLines, ariaLabel: '소리 놀이 — 미취학 과정', stages: ['preschool'] },
  elementary: { label: '파닉스', href: '/phonics', icon: SpellCheck, ariaLabel: '파닉스 — 초등 과정', stages: ['elementary'] },
  middle: { label: '구문독해', href: '/reading-lab', icon: Milestone, ariaLabel: '구문독해 — 중등 과정', stages: ['middle'] },
  high: FOOTER_ITEMS.find((i) => i.href === '/csat')!,
  general: { label: '목적 트랙', href: '/track', icon: Route, ariaLabel: '목적 트랙 — 일반 과정', stages: ['general'] },
}

/** 다음 구간 — 과정 패널 아래 줄. 일반 다음은 없다. */
export const NEXT_BAND: Record<AudienceBand, AudienceBand | null> = {
  preschool: 'elementary',
  elementary: 'middle',
  middle: 'high',
  high: 'general',
  general: null,
}

/** 구간 이름 — 학습자 화면에 쓰는 한국어. */
export const BAND_LABEL: Record<AudienceBand, string> = {
  preschool: '미취학',
  elementary: '초등',
  middle: '중등',
  high: '고등',
  general: '일반',
}

/** 구간이 없을 때 과정 자리 — 공개 지도(다른 작업이 만든다). */
export const CURRICULUM_ITEM: NavItem = {
  label: '커리큘럼',
  href: '/curriculum',
  icon: MapPinned,
  ariaLabel: '커리큘럼 — 12칸 사다리 지도',
}

/** 기록 패널의 「내 지도」 — 같은 지도에 내 점이 겹친다. 구간이 없으면 과정 자리가 대신 판다. */
export const MY_MAP_ITEM: NavItem = {
  label: '내 지도',
  href: '/curriculum',
  icon: MapPinned,
  ariaLabel: '내 지도 — 사다리 위 내 칸과 지나온 칸',
  stages: SCHOOL_AND_UP,
}

/** 미취학의 서재 자리 — 그림책. */
export const PICTURE_BOOK_ITEM: NavItem = {
  label: '그림책',
  href: '/library/books',
  icon: BookImage,
  ariaLabel: '그림책 — 그림과 함께 읽는 책',
  stages: ['preschool'],
}

/** 프로필 메뉴 — 설정 · 전체 보기. 막대 칸이 아니다. */
export const PROFILE_ITEMS: NavItem[] = FOOTER_ITEMS.filter(
  (i) => i.href === '/settings' || i.href === '/sitemap',
)

/** 막대 오른쪽 「보호자·교사 ↗」 */
export const ROLE_ITEM: NavItem = FOOTER_ITEMS.find((i) => i.href === '/teacher')!

/** 막대 칸 머리 — 데스크톱 막대 이름과 모바일 하단 탭이 같이 읽는다. */
export interface SlotHead {
  key: SlotKey
  label: string
  href: string
  icon: LucideIcon
  /** 이 칸이 켜지는 다른 주소 접두사 */
  owns: string[]
}

const PRACTICE_OWNS = [
  '/arcade',
  '/flashcard',
  '/spellforge',
  '/pairflip',
  '/wordblitz',
  '/scriptquiz',
  '/dictate',
]

/** 미취학 놀이 화면 — 보는 사람의 구간과 상관없이 미취학 세 칸 메뉴를 쓴다. */
const PRESCHOOL_ROUTES = [COURSE_BY_BAND.preschool.href]

/**
 * 셸 메뉴가 쓸 구간 — 미취학 놀이 화면(`/play`)에서는 어른용 다섯 칸 대신 미취학 세 칸을 보인다
 * (검수 판정 2026-12-05 19:00 ②). 나머지 주소는 학습자 구간 그대로. `/play/<게임>` 은 (app) 풀스크린이라 해당 없음.
 */
export function shellBandForPath(pathname: string | null | undefined, band: AudienceBand | null): AudienceBand | null {
  const p = pathname && pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  return p && PRESCHOOL_ROUTES.includes(p) ? 'preschool' : band
}

/**
 * 구간별 막대 칸 — 미취학 셋, 나머지 여섯. 순서가 곧 화면 순서다.
 *
 * 2026-12-20 리뉴얼(docs/design/renewal-20261220/SPEC.md §4) — 이름은 전부 한국어
 * (오늘 · 과정 · 서재 · 단어 · 연습 · 기록). 「단어」 칸을 새로 세우고 연습 칸에서는 단어장을 뺐다
 * (같은 주소를 두 번 팔지 않는다). 계획(/plan)은 기록 칸이 판다 — 오늘 칸은 패널 없는 링크다.
 */
export function learnerSlots(band: AudienceBand | null): SlotHead[] {
  const today: SlotHead = { key: 'today', label: '오늘', href: '/hub', icon: Home, owns: [] }
  if (band === 'preschool') {
    const play = COURSE_BY_BAND.preschool
    return [
      today,
      { key: 'course', label: play.label, href: play.href, icon: play.icon, owns: [] },
      { key: 'library', label: PICTURE_BOOK_ITEM.label, href: PICTURE_BOOK_ITEM.href, icon: BookImage, owns: [] },
    ]
  }
  const course = band ? COURSE_BY_BAND[band] : CURRICULUM_ITEM
  const recordsOwns = ['/reports', '/diagnostic', '/plan', '/guardian']
  // 구간이 있으면 「내 지도」(/curriculum)가 기록 칸에 산다. 없으면 과정 칸이 그 주소다.
  if (band) recordsOwns.push('/curriculum')
  // 고등이 아니면 Cast 는 과정 칸이 아니다 — 전체 보기·다음 구간으로 닿아도 위치를 잃지 않게 기록이 맡는다.
  if (band !== 'high') recordsOwns.push('/csat')
  return [
    today,
    { key: 'course', label: band ? '과정' : '커리큘럼', href: course.href, icon: course.icon, owns: [] },
    { key: 'library', label: '서재', href: '/library', icon: BookOpen, owns: ['/text', '/comics', '/my/books'] },
    { key: 'words', label: '단어', href: '/wordvault', icon: Layers, owns: [] },
    { key: 'practice', label: '연습', href: '/practice', icon: Gamepad2, owns: PRACTICE_OWNS },
    { key: 'records', label: '기록', href: '/dashboard', icon: BarChart3, owns: recordsOwns },
  ]
}

/**
 * 하단 탭(1024px 미만) — 다섯 칸: 오늘 · 과정 · 서재 · 단어 · 기록(SPEC §4 「패드 · 좁은 화면」).
 * 연습은 단어 · 오늘에서 들어간다 — 연습 화면에 서면 **단어** 탭이 켜진다(위치를 잃지 않게).
 * 미취학은 데스크톱과 같은 세 칸.
 */
export function mobileSlots(band: AudienceBand | null): SlotHead[] {
  const slots = learnerSlots(band)
  const practice = slots.find((s) => s.key === 'practice')
  if (!practice) return slots
  return slots
    .filter((s) => s !== practice)
    .map((s) => (s.key === 'words' ? { ...s, owns: [...s.owns, practice.href, ...practice.owns] } : s))
}

/**
 * 단어 패널 셋째 칸 — 기억 네 상태로 거른 단어 목록. 주소 형식은 `lib/wordvault/state-filter.ts`
 * (`?filter=state:<상태>`)가 정본이고, 여기는 그 주소를 메뉴 항목으로 선언만 한다.
 */
export const WORD_STATE_ITEMS: NavItem[] = (['stable', 'shaky', 'risk', 'new'] as const).map((state) => ({
  label: MEMORY_LABEL[state].label,
  memoryState: state,
  href: `/wordvault/browse?filter=state:${state}`,
  icon: Layers,
  ariaLabel: `${MEMORY_LABEL[state].label} — 그 상태의 단어만 보기`,
  stages: SCHOOL_AND_UP,
}))

/**
 * 셸이 「지금」 칸 · 오른쪽 칩에서 거는 **행동 주소** — 메뉴 항목이 아니라 버튼의 도착지다.
 * 주소는 이 파일에만 적는다(top-nav-data · menu-now · AppHeader 는 이 값을 읽는다).
 */
export const SHELL_ACTIONS = {
  /** 오늘 다시 볼 단어 — 복습 세션(today-blocks 의 복습 블록과 같은 도착지) */
  review: '/flashcard/play',
  /** 첫 책 고르기 */
  firstBook: '/library/books',
  /** 5분 단계 점검 */
  checkup: '/diagnostic',
} as const
