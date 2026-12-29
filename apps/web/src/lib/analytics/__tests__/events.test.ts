// apps/web/src/lib/analytics/__tests__/events.test.ts
//
// 계측 안전장치 회귀. 이 파일이 지키는 계약은 하나다:
//
//   **붙여넣은 지문이 분석 도구로 새지 않는다.**
//
// `/fit` 은 "저장하지 않습니다" 를 화면에 약속한다. 그 약속은 우리 DB 뿐 아니라 제3자
// 분석 도구에도 적용된다. 타입은 빌드 후 사라지므로, 런타임 검사(`isSafeProps`)가
// 마지막 방어선이다 — 그게 실제로 지문을 막는지 여기서 확인한다.

import { describe, expect, it } from 'vitest'
import { SCREEN_IDS, UNKNOWN_SCREEN } from '@/lib/framework/learner-routes'

import {
  ALLOWED_EVENTS,
  isSafeProps,
  resolvedDecile,
  sizeBucket,
  type PublicEventName,
} from '../events'

describe('isSafeProps — 지문이 새지 않는다', () => {
  it('숫자·불리언·null 은 통과한다', () => {
    expect(isSafeProps({ fitLevel: 7, shared: true, missing: null })).toBe(true)
    expect(isSafeProps({})).toBe(true)
  })

  it('짧고 공백 없는 열거형 문자열은 통과한다', () => {
    expect(isSafeProps({ sizeBucket: 'm' })).toBe(true)
    expect(isSafeProps({ band: 'growth' })).toBe(true)
  })

  // ── 핵심: 지문 조각은 반드시 막힌다 ──
  it.each([
    ['문장', 'Scientists have long assumed that memory decays.'],
    ['짧은 구절', 'memory decays'],
    ['두 단어', 'the retrieval'],
    ['공백 하나짜리', 'a b'],
    ['긴 단어 나열', 'disproportionatelyreinforcedpathway'],
  ])('지문 조각을 막는다 — %s', (_label, text) => {
    expect(isSafeProps({ anything: text })).toBe(false)
  })

  it('객체·배열·함수는 막는다 — 중첩으로 우회할 수 없다', () => {
    expect(isSafeProps({ nested: { text: 'hello world' } })).toBe(false)
    expect(isSafeProps({ list: ['a', 'b'] })).toBe(false)
    expect(isSafeProps({ fn: () => 'x' })).toBe(false)
  })

  it('props 자체가 객체가 아니면 막는다', () => {
    expect(isSafeProps(null)).toBe(false)
    expect(isSafeProps('text')).toBe(false)
    expect(isSafeProps(['a'])).toBe(false)
    expect(isSafeProps(undefined)).toBe(false)
  })

  it('24자 경계 — 그 이하만 통과한다', () => {
    expect(isSafeProps({ v: 'a'.repeat(24) })).toBe(true)
    expect(isSafeProps({ v: 'a'.repeat(25) })).toBe(false)
  })
})

describe('허용 이벤트 목록', () => {
  it('교사 퍼널 5단계가 빠지지 않는다', () => {
    // 진입 → 사용 → 공유 → 그 링크로 유입 → 가입 클릭.
    // 하나라도 빠지면 "교사 채널이 작동하는가" 에 답할 수 없다.
    expect([...ALLOWED_EVENTS]).toEqual(
      expect.arrayContaining([
        'fit_viewed',
        'fit_analyzed',
        'fit_shared',
        'fit_share_opened',
        'fit_signup_clicked',
      ]),
    )
  })

  it('선택 퍼널의 분모 둘이 빠지지 않는다', () => {
    /*
      서가에 온 사람 → 한 권을 열어 본 사람. 이 둘은 **어떤 테이블에도 흔적이 없어**
      빠지면 전환율의 분모가 영원히 없다(구독은 `user_word_set_subscriptions` 에서 파생한다 —
      그래서 구독 완료 이벤트는 일부러 없다).

      2026-08-31 — 서가를 브랜딩해 놓고도 "그것이 선택을 바꿨는가" 를 물을 수단이 없었다.
    */
    expect([...ALLOWED_EVENTS]).toEqual(
      expect.arrayContaining(['catalog_viewed', 'volume_previewed']),
    )
  })

  /**
   * 유니온 `PublicEvent` 에 정의된 이름 전부.
   * `PublicEventName` 으로 타입돼 있어 **오타는 타입 검사가** 잡고, **빠짐은 아래 테스트가** 잡는다.
   */
  const DEFINED: PublicEventName[] = [
    'curriculum_viewed',
    'curriculum_rung_opened',
    'curriculum_band_clicked',
    'play_kid_viewed',
    'play_kid_action',
    'play_clip_check',
    'play_stem_step',
    'play_decode_check_opened',
    'play_decode_check_done',
    'phonics_viewed',
    'phonics_board_action',
    'start_viewed',
    'start_step',
    'start_placed',
    'start_committed',
    'hub_band_viewed',
    'hub_band_card_clicked',
    'hub_band_transition',
    'fit_viewed',
    'fit_analyzed',
    'fit_shared',
    'fit_share_opened',
    'fit_signup_clicked',
    'fit_worksheet_printed',
    // 2026-09-19 — `/fit` 발산 A+B: 칠해진 지문 위 학년 이동 · 「학급에 나눠 줄 한 장」 펼치기.
    // 속성은 레벨(닫힌 열거형)과 낱말 수(숫자)뿐이다.
    'fit_level_moved',
    'fit_sheet_opened',
    'fit_trial_opened',
    'fit_trial_answered',
    'fit_trial_link_opened',
    'fit_trial_link_action',
    'landing_viewed',
    'landing_cta_clicked',
    'catalog_viewed',
    'course_viewed',
    'course_action',
    'kids_viewed',
    'kids_action',
    'volume_previewed',
    // 2026-09-04 — 랜딩 **내부** 관측 2종. 그전까지 랜딩은 들어옴/나감 두 끝점만 셌고,
    // 그 사이 이탈은 셀 수 없었다. 둘 다 속성이 숫자·닫힌 열거형이라 지문이 샐 자리가 없다.
    'landing_demo_moved',
    'landing_section_reached',
    // 2026-09-22 — 플랫폼 메인(`/hub`) 홍보 면 2종. 속성은 면 이름(닫힌 열거형)과 순번뿐이다
    // (마이그레이션 `20260922090000_funnel_allow_hub_portal`).
    'hub_promo_clicked',
    // 2026-09-05 — 셸 나침반 띠 2종. 학습자 화면이라 공개 퍼널은 아니지만 같은 계약을 쓴다:
    // 속성은 국면(닫힌 열거형)과 개수뿐이라 지문이 샐 자리가 없다. 상단 6%가 실제로
    // 행동으로 이어지는지 재는 유일한 관측이다 — 이전 띠에는 이 관측이 아예 없었다.
    'wayfinder_opened',
    'wayfinder_cta_clicked',
    // 2026-11-14 — `/hub` 반복 오답 원인 한 줄(트랙 B 지시 #13). 속성은 원인 · 블록(닫힌 열거형)뿐
    // (마이그레이션 `20261114233000_funnel_events_hub_cause_clicked`).
    'hub_cause_clicked',
    // 2026-09-15 — 기출 해설의 「지문 지도」. 이 화면의 전제는 «근거를 눌러 가며 지문 위에서
    // 풀이를 재구성한다» 인데, 그 전제는 **몇 개를 여는지**로만 확인된다. seq 가 1에서 멈추면
    // 지도는 열어 본 장식이다. 진입은 screen_viewed(csat-item)가 이미 세므로 안 늘린다 —
    // 같은 일을 하는 이벤트를 둘 만들면 분모가 갈린다.
    'csat_evidence_opened',
    // 2026-09-15~16 의 오버레이 4종(`csat_overlay_*`)은 2026-09-17 에 화면과 함께 은퇴했다 —
    // 같은 질문(문제지를 여는가 · 스스로 푸는가)은 아래 세션 6종이 받는다(DB 허용 목록에는 남는다).
    // 2026-09-17 — 해설 강의 2종. 틀었는가 · 끝까지 들었는가(마이그레이션 `20260917150000`)
    'csat_lecture_played',
    'csat_lecture_ended',
    // 2026-09-17 — 기출 학습자 세션 루프 6종(docs/csat-learner-brief.md · 마이그레이션 `20260917190000`).
    // 시작 · 답 · 무엇을 열었나 · 한 줄 판정 · 완주 · 문제지 읽기(= reflow 실패율)
    'csat_session_started',
    'csat_session_explained',
    'csat_paper_read',
    'csat_paper_view_changed',
    'csat_overview_action',
    // 기출 오답 지도 · 계획(관리자 뷰) — 훈련 2종은 2026-09-17 에 은퇴
    'csat_atlas_scoped',
    'csat_plan_speed_set',
    // csat_plan_ordered: 관리자 공용 계획의 개인 정렬 제거와 함께 은퇴(DB 과거 목록 유지).
    'csat_trap_opened',
    // 2026-09-23 — 기출 작업 공간(`/csat/space`) 2종. 이 화면의 값어치는 「한 판에서 좁혀
    // 들어간다」에 전부 걸려 있어서, 좁히는 조작이 0 이면 긴 목록 두 개일 뿐이다(DD-73).
    // `csat_trap_opened` 와 합치지 않는다 — 분모가 다른 화면이다.
    'csat_space_scoped',
    'csat_space_opened',
    // 2026-09-24 — 기출 지속 학습 6종(docs/csat/ia-design.md §5 · 마이그레이션 `20260925093100`).
    // 홈 상태(첫 방문 · 재방문 · 공백 복귀) · 이어하기 · 복습 시작/끝 · 들어온 축 · 해설에서 돌아가기
    'csat_home_viewed',
    'csat_resume_clicked',
    'csat_review_started',
    'csat_review_done',
    // 해설 극장 M4(2026-10-11) — DB CHECK 에 이미 있는 이름(20261008160000_learning_sessions_integrated)
    'csat_review_scheduled',
    'csat_principle_saved',
    'csat_transfer_submitted',
    // 2026-11-14 — 판단 먼저 3종(DB 허용 목록 20261114190000_funnel_events_judge_first_events)
    'csat_judge_submitted',
    'csat_judge_skipped',
    // 2026-12-04 — 기출 묶음 샘플(스위치 뒤). DB 허용 목록(funnel_events_event_check) 추가는 승인 대기 — 그 전에는 서버 insert 가 경고만 남긴다
    'csat_bundle_step',
    'csat_process_step',
    // 2026-12-06 — 뿌리 화면 · 전이 연결(INBOX 18:15 ⓑ #6). DB 허용 목록은 method/DB_APPLY_PLAN.md(승인 대기)
    'csat_root_selected',
    'csat_transfer_link_opened',
    'csat_contrast_viewed',
    'csat_path_chosen',
    'csat_item_back',
    'csat_dx_viewed',
    'csat_dx_attempt_saved',
    // 2026-10-02 — 학습 지도(내 진단). DB 허용 목록은 20261002120100_funnel_allow_csat_map
    'csat_map_viewed',
    // 2026-10-23 — 시스템 제공 학습 정리(86d068f45).
    'csat_summary_opened',
    'csat_summary_explored',
    'csat_meaning_unit_selected',
    'csat_meaning_depth_changed',
    'csat_meaning_relation_opened',
    'csat_meaning_whole_traced',
    // csat_meaning_draft_compared: T-0091(97a140c2e) 이 자유서술 대조 흐름을 걷어 은퇴(DB 과거 목록 유지).
    'csat_meaning_bridge_followed',
    'csat_map_node_opened',
    'csat_map_goal_set',
    'csat_map_task_toggled',
    // 학습지도 v5 「목표까지」(S14 — 속성에 정오 · 점수 · 등급 · 칸 · 회차 · 낱말 없음: csat/map/v5/__tests__/preswitch.test.ts)
    'csat_goal_basis_chosen', 'csat_goal_target_set', 'csat_goal_sheet_saved', 'csat_goal_plan_saved', 'csat_goal_plan_kept',
    'csat_goal_check_resolved', 'csat_goal_short_check_started', 'csat_goal_short_check_ended', 'csat_goal_short_check_method',
    // S25 교재 은행 셋 — DB 허용 목록은 20261118131000_funnel_events_csat_goal_bank.sql(개발 DB 적용 · S41)
    'csat_goal_bank_product_added', 'csat_goal_bank_lesson_started', 'csat_goal_bank_lesson_finished',
    // 2026-12-05 학습지도 새 화면 전달 측정 9종 — DB 허용 목록은 20261205162000_funnel_events_csat_guide.sql(개발 DB 적용 · 2026-12-05)
    'csat_guide_film', 'csat_guide_sheet_scene', 'csat_guide_first_action', 'csat_guide_next_step', 'csat_guide_card_step',
    'csat_guide_lesson_next', 'csat_guide_lecture', 'csat_guide_round', 'csat_guide_engine_off',
    // 2026-10-10 — 학습 지도 rev4 Workspace 2종. DB 허용 목록은 20261008160000_learning_sessions_integrated 에 이미 있다
    'csat_workspace_opened',
    'csat_workspace_suggestion_applied',
    // 2026-10-21 — 1D 공장 DCP 안내 연습 3종. DB 허용 목록은 _pending_factory_dcp_learning.sql(미적용)
    'csat_factory_dcp_opened',
    'csat_factory_dcp_submitted',
    'csat_factory_dcp_returned',
    // 2F — Workspace 카드의 공장 연습 자료 요청 결과(닫힌 열거형)
    'csat_factory_dcp_requested',
    // 2B — 한 원문 안내 연습의 자기 설명 저장(닫힌 속성: 단계 · 근거 충분/함께 검토 · 재전송)
    'csat_source_lesson_reflected',
    // 2026-10-25 — LCP Story S5 서가 진입 수 · 독서 행동(닫힌 열거형 · 숫자 · 불리언만 · docs/LCP_STORY.md §17).
    // DB 허용 목록은 S5 SQL 승인 · 적용 전이라 아직 없다(코드만 먼저 — 승인 대기).
    'story_catalog_viewed',
    'story_reader_action',
    'screen_viewed',
    // 2026-09-12 — 구성요소 영상 2종(`packages/video-factory`). **만든 수가 아니라 본 수**를
    // 센다: 141개를 찍어 낼 수 있어도 본 사람이 0 이면 공급만 늘린 것이다(§D).
    // 속성은 종류·규격(닫힌 열거형)과 길이(초)뿐 — 영상 id 는 넣지 않는다(자유 문자열 금지).
    'video_started',
    'video_completed',
    // 지시함 3막 J·K — 구문독해 동작판 · 목적 트랙 입구. 행동 종류·개수만(문장 원문 없음).
    'reading_lab_viewed',
    'reading_lab_action',
    'track_viewed',
    'track_purpose_chosen',
    // Growth(/dashboard) 「오늘 할 일」 주 행동 · 보조 구획 펼침 — 행동 종류·단어 수·불리언만
    'growth_today_action',
    'growth_more_toggled',
  ]

  it('정의된 이벤트가 모두 허용 목록에 있다 — 빠지면 조용히 버려진다', () => {
    // ⚠️ 이 검사가 없어서 실제로 물렸다(2026-08-30). `fit_worksheet_printed` 가 유니온에만
    //    있고 허용 목록에 없어 **한 건도 전송되지 않았다** — track() 은 목록에 없으면 조용히
    //    반환하고 운영 빌드에서는 console.error 도 안 나온다.
    //    그리고 아래 "늘어남" 테스트가 그 불완전한 목록을 **고정하고 있어서**, 고치려 하면
    //    테스트가 막았다. 빠짐 검사와 늘어남 검사는 **둘 다** 있어야 한다.
    const missing = DEFINED.filter((n) => !ALLOWED_EVENTS.includes(n))
    expect(missing, `허용 목록에서 빠졌다 — track() 이 조용히 버린다: ${missing.join(', ')}`).toEqual(
      [],
    )
  })

  it('목록 전체가 의도된 것이다 — 이벤트는 조용히 늘어나면 안 된다', () => {
    // 위 테스트는 **빠짐**을 막고, 이 테스트는 **늘어남**을 막는다.
    // 늘리는 것 자체가 나쁘진 않지만, 늘릴 때는 여기를 고치며 한 번 더 생각하게 한다
    // (`/fit` 은 "붙여넣은 지문을 저장하지 않는다" 를 화면에서 약속하고 있다).
    expect([...ALLOWED_EVENTS].sort()).toEqual([...DEFINED].sort())
  })

  it('교사 채널 신호가 살아 있다 — 인쇄는 파생으로 대체할 수 없다', () => {
    // 인쇄는 브라우저에서 끝나 어떤 표에도 행이 남지 않는다.
    // 빠지면 "교사가 실제로 수업에 썼는가" 를 영영 알 수 없다(10만 산술이 걸린 CAC 0 채널).
    expect(ALLOWED_EVENTS).toContain('fit_worksheet_printed')
  })

  it('학습자 화면 id 전부가 속성 규칙을 넘는다 — 화면이 늘어도 screen_viewed 가 조용히 버려지지 않는다', () => {
    // `screen_viewed.screen` 은 `SCREEN_IDS` 값이다. id 가 24자를 넘거나 공백을 품는 순간
    // `isSafeProps` 가 막고 track() 은 **조용히** 반환한다 — 그 화면만 분모에서 사라진다.
    // 화면을 더할 때 여기서 잡히게 한다(레지스트리는 손으로 자란다).
    const bad = [...SCREEN_IDS, UNKNOWN_SCREEN].filter(
      (id) => !isSafeProps({ screen: id, group: 'main', known: true }),
    )
    expect(bad, `24자 초과·공백 포함 화면 id: ${bad.join(', ')}`).toEqual([])
    expect(new Set(SCREEN_IDS).size, '화면 id 가 겹치면 두 화면이 한 칸으로 세어진다').toBe(
      SCREEN_IDS.length,
    )
  })

  it('이름이 중복되지 않는다', () => {
    expect(new Set(ALLOWED_EVENTS).size).toBe(ALLOWED_EVENTS.length)
  })
})

describe('버킷 — 원본 수치를 그대로 보내지 않는다', () => {
  it.each([
    [50, 'xs'],
    [149, 'xs'],
    [150, 's'],
    [399, 's'],
    [400, 'm'],
    [899, 'm'],
    [900, 'l'],
    [1999, 'l'],
    [2000, 'xl'],
    [999999, 'xl'],
  ])('러닝 워드 %i → %s', (n, expected) => {
    expect(sizeBucket(n)).toBe(expected)
  })

  it.each([
    [0, 0],
    [0.04, 0],
    [0.05, 1],
    [0.5, 5],
    [0.915, 9],
    [1, 10],
  ])('해석률 %f → decile %i', (share, expected) => {
    expect(resolvedDecile(share)).toBe(expected)
  })

  it('비정상 입력에도 범위를 벗어나지 않는다', () => {
    expect(resolvedDecile(NaN)).toBe(0)
    expect(resolvedDecile(-1)).toBe(0)
    expect(resolvedDecile(99)).toBe(10)
  })
})
