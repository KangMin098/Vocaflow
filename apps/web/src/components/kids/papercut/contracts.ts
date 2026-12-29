// apps/web/src/components/kids/papercut/contracts.ts
// 「펼치는 책 세상」 시범 네 화면의 입력 계약 — KidsApp.tsx(배선)와 각 화면 구현이 이 모양으로만 만난다.
// 보이는 모습과 화면 구성만 바꾼다: 기록·판정·발행 데이터는 기존 경로 그대로 호출부가 넘긴다.
import type { KidsActivity, KidsCourse } from '../contracts'
import type { PlayIsland } from '@/app/kids/_data/bundles'
import type { KidsUnit } from '../contracts'

export interface PaperHomeProps {
  /** Published island containing the current unit; absent/unknown retains Sound home. */
  islandId?: string | null
  course: KidsCourse | null
  /** 지금 활동 번호(0..활동 수) */
  cursor: number
  /** 오늘 코스를 다 마쳤는가 */
  complete: boolean
  /**
   * 자란 만큼(grow/growth). 있으면 살아 있는 홈(HomeWorld · people 켬)을 띄운다: 무리 2 · 3 은 맨 뒤의 세 장 대신 그 무리의 홈을,
   * 무리 1 은 지금 홈 그림 위에 주인공만. 장면이 서면 멈춘 주인공 그림은 뺀다. 그리지 못하면 지금 홈 그대로. 없으면 지금 홈
   */
  heroGrowth?: import('./motion/grow/growth').Growth
  /**
   * 살아 있는 홈(게시판 §81)에서 누르면 답할 낱말 — 마친 유닛의 낱말. 오늘 마친 활동의 낱말은 홈이 더한다.
   * 녹음(낱말 클립 word/<w> 또는 wordAudio)이 있는 낱말만 홈에 넘긴다.
   */
  homeWords?: readonly string[]
  /** 낱말 → 원래 녹음 주소(코스 · 확장 낱말의 audio). 낱말 클립 색인에 없을 때 쓴다 */
  wordAudio?: (word: string) => string | undefined
  /** 홈이 덮였을 때(지도 · 놀이 · 시트) — 움직이는 홈을 멈춘다 */
  covered?: boolean
  /** 하늘의 오늘 별(0..3) — 코스 완료 별 */
  stars: number
  /** 지금 활동을 시작할 수 있으면 그 주소(배치·승급 평가 포함), 아니면 null */
  startHref: string | null
  /** 시작할 수 없을 때 핍/돌을 누르면(시간 끝·준비 중 등) — 기존 동작 그대로 */
  onBlocked: () => void
  /** 오늘의 책 표지(있으면) — 길 끝의 책. 없으면 덮인 책 */
  todayBookCover: string | null
  /** 길 끝의 책을 눌렀을 때(오늘의 책 열기 또는 그림책 다시 읽기) */
  onTodayBook: () => void
  /** 나무 위 책 집 */
  onBooks: () => void
  /** 연못 놀이터(놀이) — 없으면 null(그림은 반응만 한다) */
  onPlay: (() => void) | null
  /** 핍의 집(나) */
  onMe: () => void
  /** 바닷가 배(지도) — 섬 자료가 없으면 null */
  onMap: (() => void) | null
  /** 구름 뒤 작은 문(보호자 문 — 기존 KidsParentGate 를 연다) */
  onAdult: () => void
  /** 금화 쓰는 곳이 열렸는가 — 코스 다섯 칸 뒤 */
  shopOpen: boolean
  /** 금화 쓰는 곳 열기(shopOpen 일 때만 보인다) */
  onShop: (() => void) | null
  /** 소리 재생(활동 안내·핍 인사) */
  play: (src: string) => void
  playingAudio: string | null
  /** 보완 10.4 섬 3 끝 「New words!」 — 권할 때만(decodeCheckOffer.due). 없으면 표지를 세우지 않는다. */
  onNewWords?: (() => void) | null
}

export interface PaperMapProps {
  islands: readonly PlayIsland[]
  units: readonly KidsUnit[] | undefined
  /** 레벨 굽이에 세울 물건(주된 활동)을 고를 때 쓰는 코스들 — 없으면 굽이에 꽃·덤불 */
  courses?: readonly KidsCourse[]
  currentUnitId: string | null
  completedUnitIds: readonly string[]
  /** 열린 바다 책 수(지도 끝 표시만) */
  openSeaBooks: number
  /** 섬 6 을 다 마쳤다 — 책이 없어도 열린 바다 들머리를 연다 */
  openSeaOpen?: boolean
  /** 열린 바다를 눌렀을 때(책장으로) */
  onOpenSea?: () => void
  play: (src: string) => void
  /** 유닛 깃발을 눌렀을 때(지금 유닛이면 시작 주소로) */
  startHref: string | null
  onClose: () => void
}

export interface PaperTrailProps {
  activities: readonly KidsActivity[]
  index: number
}

export interface PaperCompleteProps {
  course: KidsCourse
  /** 오늘 만난 낱말 수 · 처음 만난 수(null 이면 모름) — 숫자는 둘 이하로 보인다 */
  wordsToday: number
  wordsNew: number | null
  bookCover: string | null
  /** 가운데 책 표지가 없거나 그림을 못 읽을 때 차례로 쓸 다른 실제 표지(오늘의 책 · 그림 산책 · 코스 책의 다른 쪽) — 16차 표 5 */
  coverFallbacks?: readonly string[]
  /** 앞서 끝낸 코스의 낱말(소문자) — 있으면 오늘 처음 만난 낱말을 앞에 두고 표시한다(TodayMetWords 와 같은 셈) */
  metBefore?: readonly string[]
  onHello: () => void
  /** 그림책 다시 읽기(없으면 null) */
  onBook: (() => void) | null
  /** 오늘의 책 입구(코스 밖) — 그대로 끼운다 */
  todayBook?: React.ReactNode
  /** 핍 칭찬 단추(녹음이 있으면) — 그대로 끼운다 */
  praise?: React.ReactNode
  homeHref: string
}

export interface PaperCourseGuideProps {
  feedback: 'correct' | 'retry' | 'help' | 'idle'
  /** 안내 소리가 나오는 중 */
  speaking: boolean
  disabled: boolean
  /** 나팔새 — 안내 다시 듣기 */
  onReplay: () => void
  /** 느리게 듣기 토글(기존 그대로) */
  slow: React.ReactNode
  /** 핍 단추를 그린다(기본 켬). 장면이 제 핍 단추를 가진 때(듣고 고르기)는 끈다 — 같은 이름 단추가 둘이 되지 않게(16차 표 10). */
  pip?: boolean
}
