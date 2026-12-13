// apps/web/src/lib/play-video-sources/play-readiness.ts
//
// **Play 발행 가능성 식별 · 큐레이션 검토(순수 함수).**
//
// 관리자가 가장 먼저 알아야 하는 것: 「이 원천의 자료가 지금 Play 아이 화면까지 갈 수 있나,
// 그렇다면 어느 출구로, 무엇이 막고 있나」. 원천 이름만으로는 답이 없다 — 출구(제작 도구)가
// 살아 있는지 · 원천 전체에 걸린 권리 차단이 있는지 · 항목마다 아이 적합 검토가 끝났는지를 겹쳐 본다.
//
// - 출구(PLAY_OUTLETS): 자료가 아이에게 닿는 길. live 인 출구만 지금 발행할 수 있다.
// - 원천 준비도(sourceReadiness): 제공 중 · 발행 가능 · 원천 차단 · 도구 대기.
// - 시작 후보 큐레이션 검토(assessStarter): 권리 · 아이 적합 · 제작 출구 · 진행 상태 4칸 →
//   제공 중 · 큐레이션 진행 · 검토 필요 · 보류 · 제외. 큐레이션에 시간을 쓰기 전에 판정한다.
// 모두 조회 때 계산한다 — 판정·점수를 DB 에 저장하지 않는다. 승인·발행 관문(model.ts·lesson.ts)을 대신하지 않는다.

import type { PlayVideoSourcePolicy, PlayVideoUseMode, StarterItem } from './registry'

export type PlayOutletId = 'open_video_lesson' | 'original_book' | 'play_edition' | 'moving_storybook' | 'scene_footage'

export interface PlayOutlet {
  id: PlayOutletId
  label: string
  /** 아이가 만나는 곳 */
  where: string
  /** 지금 발행까지 이어지는 도구가 있는가 */
  live: boolean
  /** 그 도구(살아 있으면) 또는 비어 있는 단계(아니면) */
  tool: string
}

export const PLAY_OUTLETS: Readonly<Record<PlayOutletId, PlayOutlet>> = {
  open_video_lesson: {
    id: 'open_video_lesson',
    label: '열린 영상 수업',
    where: 'Play 극장 「열린 영상관」 — 원본 영상 + 자체 장면 자막·멈춤 낱말 질문',
    live: true,
    tool: 'scripts/play/open-video(intake → pilot → Codex 검수 → publish) · /admin/play 열린 영상 수업',
  },
  original_book: {
    id: 'original_book',
    label: '원작 그림책',
    where: 'Play 「원작 그림책」 · everyEN 도서관 — StoryWeaver 원문과 보관 삽화',
    live: true,
    tool: '도서 공정(/admin/curation StoryWeaver ID → 권리·출처·삽화 보관 → 발행)',
  },
  play_edition: {
    id: 'play_edition',
    label: 'Play 판 · 책 꾸러미',
    where: 'Play 코스 책 활동 — 원작 삽화에 V0 낱말로 다시 쓴 판(그림 산책·Play 판)과 책 꾸러미',
    live: true,
    tool: '/admin/play 도서 선반(후보 → 아는 낱말 비율 → 판 검사·검수) · 책 꾸러미 검수',
  },
  moving_storybook: {
    id: 'moving_storybook',
    label: '움직이는 그림책 영상',
    where: '열린 영상관 — 보관 삽화 + Play 판 문장 + 자체 낭독으로 만든 영상',
    live: false,
    tool: '빈 단계: 삽화·Play 판 문장 → 영상 렌더러(줌·이동·문장 자막·자체 TTS) — 미구현',
  },
  scene_footage: {
    id: 'scene_footage',
    label: '장면 소재',
    where: '자체 제작 영상(낱말 동작·우주·동물)의 한 장면 — 원본 단독 제공 없음',
    live: false,
    tool: '빈 단계: 승인 후보 → 영상 공장(VFP) 장면 슬롯 연결 — 미구현',
  },
}

/** 서버가 DB 에서 센 재고(조회 때). 원천별 발행 수는 열린 영상 수업, StoryWeaver 는 도서 공정 기준. */
export interface PlayInventory {
  /** 원천 → 제공 중(published) 열린 영상 수업 수 */
  lessonsPublished: Readonly<Record<string, number>>
  /** `<sourceId>:<externalId>` — 제공 중 수업이 붙은 후보 */
  servedCandidates: readonly string[]
  storyweaver: {
    booksPublished: number
    booksReady: number
    /** 발행·대기 책 가운데 book_v_level ≤ 1 (Play 원문 수준) */
    booksV01: number
    catalogTotal: number
    catalogEmergent: number
    catalogLevel1: number
    catalogImported: number
  }
  editionsByStatus: Readonly<Record<string, number>>
  bundlesByStatus: Readonly<Record<string, number>>
}

export type SourceReadinessState = 'serving' | 'ready' | 'blocked' | 'needs_tool'

export const READINESS_LABEL: Record<SourceReadinessState, string> = {
  serving: '제공 중',
  ready: '발행 가능',
  blocked: '원천 차단',
  needs_tool: '도구 대기',
}

export interface SourceReadiness {
  state: SourceReadinessState
  /** 지금 아이에게 제공 중인 항목 수(수업 + StoryWeaver 원작 그림책) */
  served: number
  outlets: { id: PlayOutletId; label: string; live: boolean }[]
  /** 다음에 할 일 한 문장 */
  next: string
}

/** 원천 하나가 지금 Play 아이 화면까지 갈 수 있는가. */
export function sourceReadiness(policy: PlayVideoSourcePolicy, inventory: PlayInventory | null): SourceReadiness {
  const outlets = policy.playOutlets.map(id => ({ id, label: PLAY_OUTLETS[id].label, live: PLAY_OUTLETS[id].live }))
  const lessons = inventory?.lessonsPublished[policy.id] ?? 0
  const books = policy.id === 'storyweaver' ? inventory?.storyweaver.booksPublished ?? 0 : 0
  const served = lessons + books
  if (policy.playBlocker) return { state: 'blocked', served, outlets, next: policy.playBlocker }
  const live = outlets.filter(o => o.live)
  if (served > 0) return { state: 'serving', served, outlets, next: `${live.map(o => o.label).join(' · ')} 출구로 다음 항목을 큐레이션한다.` }
  if (live.length > 0) return { state: 'ready', served, outlets, next: `${live[0].label} 출구로 첫 항목을 큐레이션한다.` }
  return { state: 'needs_tool', served, outlets, next: outlets.map(o => PLAY_OUTLETS[o.id].tool).join(' / ') }
}

/** 활용 방식 → 그 자료가 갈 출구. 원천이 연결한 출구 가운데서만 고른다. */
export function outletsForUse(policy: PlayVideoSourcePolicy, useMode: PlayVideoUseMode): PlayOutletId[] {
  const want: PlayOutletId[] =
    useMode === 'as_is' || useMode === 'overlay' ? ['open_video_lesson']
    : useMode === 'remake' ? ['original_book', 'play_edition', 'moving_storybook']
    : ['scene_footage']
  return want.filter(id => policy.playOutlets.includes(id))
}

export type CurationDecision = 'serving' | 'proceed' | 'review' | 'hold' | 'exclude'

export const DECISION_LABEL: Record<CurationDecision, string> = {
  serving: '제공 중',
  proceed: '큐레이션 진행',
  review: '검토 필요',
  hold: '보류',
  exclude: '제외',
}

export type CheckLevel = 'pass' | 'warn' | 'fail'
export interface CurationCheck { id: 'rights' | 'kid' | 'outlet' | 'progress'; label: string; level: CheckLevel; note: string }
export interface CurationAssessment { decision: CurationDecision; checks: CurationCheck[]; next: string }

/**
 * 시작 후보(시리즈·목록·작품) 하나를 큐레이션할지 판정한다.
 * - 제외: 아이 부적합 판정 · 원천이 허용하지 않는 라이선스
 * - 보류: 원천 차단 · 검토 보류 판정 · 살아 있는 출구 없음
 * - 검토 필요: 권리·출구는 되지만 아이 적합 검토 전
 * - 큐레이션 진행: 적합 판정 + 살아 있는 출구, 아직 제공 전
 * - 제공 중: 이 항목에 붙은 수업이 아이에게 나가고 있다
 */
export function assessStarter(policy: PlayVideoSourcePolicy, starter: StarterItem, inventory: PlayInventory | null): CurationAssessment {
  const checks: CurationCheck[] = []
  const licenseOk = policy.licenses.includes(starter.license)
  checks.push(
    !licenseOk ? { id: 'rights', label: '권리', level: 'fail', note: `원천이 허용하지 않는 라이선스(${starter.license})` }
    : policy.playBlocker ? { id: 'rights', label: '권리', level: 'fail', note: '원천 전체 차단 — 원천 카드의 차단 사유' }
    : { id: 'rights', label: '권리', level: 'pass', note: `${starter.license} — 항목마다 근거 페이지를 다시 연다` },
  )
  const review = starter.review
  checks.push(
    review?.verdict === 'unfit' ? { id: 'kid', label: '아이 적합', level: 'fail', note: `부적합(${review.on})` }
    : review?.verdict === 'hold' ? { id: 'kid', label: '아이 적합', level: 'warn', note: `보류(${review.on}) — 사유는 메모` }
    : review?.verdict === 'fit' ? { id: 'kid', label: '아이 적합', level: 'pass', note: `적합(${review.on})` }
    : { id: 'kid', label: '아이 적합', level: 'warn', note: '미검토 — 전편 프레임(책은 전 쪽) 확인 전' },
  )
  const outlets = outletsForUse(policy, starter.useMode)
  const live = outlets.filter(id => PLAY_OUTLETS[id].live)
  checks.push(
    live.length > 0 ? { id: 'outlet', label: '제작 출구', level: 'pass', note: live.map(id => PLAY_OUTLETS[id].label).join(' · ') }
    : outlets.length > 0 ? { id: 'outlet', label: '제작 출구', level: 'warn', note: `${outlets.map(id => PLAY_OUTLETS[id].label).join(' · ')} — 도구 없음` }
    : { id: 'outlet', label: '제작 출구', level: 'fail', note: '이 활용 방식이 갈 Play 출구가 없다' },
  )
  const served = inventory?.servedCandidates.includes(`${policy.id}:${starter.externalId}`) ?? false
  checks.push({ id: 'progress', label: '진행', level: served ? 'pass' : 'warn', note: served ? '제공 중인 수업이 있다' : inventory ? '아직 제공 전' : '재고 미집계' })

  const failed = (id: CurationCheck['id']) => checks.find(c => c.id === id)?.level === 'fail'
  let decision: CurationDecision
  if (served) decision = 'serving'
  else if (failed('kid') || !licenseOk) decision = 'exclude'
  else if (policy.playBlocker || review?.verdict === 'hold' || live.length === 0) decision = 'hold'
  else if (review?.verdict === 'fit') decision = 'proceed'
  else decision = 'review'

  const next =
    decision === 'serving' ? '제공 중 — 출처·권리 근거가 바뀌면 다시 연다.'
    : decision === 'exclude' ? '큐레이션하지 않는다(사유는 메모).'
    : decision === 'hold' ? (policy.playBlocker ? '원천 차단이 풀리기 전에는 시간을 쓰지 않는다.' : review?.verdict === 'hold' ? '보류 사유가 해결될 때만 다시 본다.' : '제작 출구(도구)가 생기면 다시 본다.')
    : decision === 'proceed' ? '개별 회차·책 주소로 후보 등록 → 권리·아이 관문 → 다른 계정 승인 → 출구 제작.'
    : '전편 프레임(책은 전 쪽)을 보고 아이 적합을 판정한 뒤 진행한다.'
  return { decision, checks, next }
}
