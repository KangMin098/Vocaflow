// apps/web/src/lib/analytics/events.ts
//
// 공개 퍼널 이벤트 정의 — **무엇을 보낼 수 있는지 타입이 강제한다.**
//
// 왜 이 파일이 따로 있나:
//   `/fit` 은 "붙여넣은 지문은 저장하지 않습니다" 를 화면에 약속한다. 그 약속은 우리 DB 뿐
//   아니라 **분석 도구에도** 적용된다. 그런데 분석 코드는 보통 `capture('x', {...아무거나})`
//   형태라, 나중에 누군가 편한 마음으로 지문 일부를 넣어도 아무도 못 막는다.
//   → 이벤트와 속성을 **닫힌 목록**으로 못 박고, 값은 숫자·불리언·짧은 열거형만 허용한다.
//     문자열 자유 입력을 아예 타입에서 없앴다. 회귀가 이 계약을 검사한다.
//
// 무엇을 재려는가 (2026-08-16 진단 §6):
//   10만 경로는 교사 3,500명 × 학급 30명(CAC 0)이다. 그 경로가 작동하는지 보려면
//   **교사 한 명이 들어와서 → 써 보고 → 공유하고 → 그 링크로 다음 사람이 오는지**를 세야 한다.
//   지금은 그 다섯 단계 중 **아무것도 셀 수 없다**(PostHog 키만 있고 코드가 없었다).

/** 학습자 레벨 축 — 프로파일과 같은 값만 허용한다. */
type LevelValue = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | null

/**
 * 공개 퍼널 이벤트. **이 목록에 없는 이벤트는 보낼 수 없다.**
 *
 * 속성은 전부 숫자·불리언·닫힌 열거형이다 — 자유 문자열이 하나도 없다는 것이
 * "지문이 샐 수 없다" 의 구조적 근거다.
 */
export type PublicEvent =
  | { name: 'course_viewed'; props: { surface: 'map' | 'growth'; enrolled: boolean } }
  /** Growth(/dashboard) 「오늘 할 일」 주 행동 — 어떤 행동이 골라졌고 몇 단어였나 */
  | { name: 'growth_today_action'; props: { action: 'review' | 'learn' | 'read'; count: number } }
  /** Growth 보조 구획(어휘 무게중심·최근 학습) 펼침/접힘 */
  | { name: 'growth_more_toggled'; props: { open: boolean } }
  | { name: 'course_action'; props: { surface: 'map' | 'growth'; action: 'unit' | 'evidence' | 'continue' | 'catalog' } }
  | { name: 'course_viewed'; props: { enrolled: boolean; priority: 'plan' | 'course' | 'unavailable' } }
  | { name: 'course_action'; props: { action: 'register' | 'open' | 'next' | 'pause' | 'skip'; budget: 20 | 40 | 60 } }
  | { name: 'kids_viewed'; props: { surface: 'home' | 'course' | 'complete' | 'offline' } }
  | { name: 'kids_action'; props: { action: 'start' | 'resume' | 'listen' | 'answer' | 'advance' | 'exit' | 'adult_open' | 'profile_preview' | 'complete' | 'room_open' | 'room_buy' | 'room_equip' | 'guardian_report' | 'guardian_limit' | 'device_open' | 'device_sound' | 'device_record' | 'device_replay' | 'device_install' | 'space_open' | 'map_open' | 'assessment_open' | 'guardian_schedule' | 'guardian_preview' | 'guardian_accessibility' | 'guardian_notifications' | 'guardian_worksheets' | 'guardian_export' | 'magazine_open' | 'magazine_select' | 'chant_select' | 'story_select' | 'free_choice_open' | 'free_choice_select' | 'challenge_open' | 'challenge_complete' | 'read_aloud_open' | 'read_aloud_replay' | 'offline_prepare' | 'offline_unlock' | 'offline_sync' | 'guardian_account' | 'friends_open' | 'review_listen' | 'once_more' | 'word_find_open' | 'chant_sing' | 'letter_play_open' | 'open_video_open' | 'open_video_right' | 'open_video_retry' | 'open_video_complete' | 'scene_shown' | 'scene_late' | 'scene_art' | 'scene_wrong' | 'scene_story'; activity: 'none' | 'listen' | 'trace' | 'initial' | 'repeat' | 'book' | 'listen-order' | 'listen-color' | 'listen-find' | 'sound-compare' | 'listen-move' | 'picture-card' | 'picture-match' | 'word-find' | 'word-bingo' | 'chant' | 'final' | 'case-match' | 'missing-letter' | 'letter-tiles' | 'spell-pick' | 'sentence-picture' | 'rhyme-match' | 'read-pick' | 'scene-order' | 'sentence-blank' | 'odd-one-out' | 'word-change' | 'sentence-build' | 'read-match' | 'word-sort' | 'sight-pop' | 'initial-sort' | 'learned-listen' | 'learned-read' | 'learned-say' | 'minimal-pair' | 'listen-story' | 'read-alone' | 'listen-read' | 'say-picture' | 'say-frame' | 'write-picture' | 'write-frame' } }
  | { name: 'csat_summary_opened'; props: { evidence_count: number; conditions_count: number } }
  | { name: 'csat_summary_explored'; props: { action: 'stage' | 'evidence' | 'condition'; index: number } }
  /** `/fit` 진입 — 퍼널의 분모 */
  | { name: 'fit_viewed'; props: { shared: boolean } }
  /** 분석 1회 완료 — "실제로 써 봤다" */
  | {
      name: 'fit_analyzed'
      props: {
        /** 적정 레벨 (없으면 null) */
        fitLevel: LevelValue
        /** 러닝 워드 수 — 자릿수만 의미 있으므로 버킷으로 접는다 */
        sizeBucket: 'xs' | 's' | 'm' | 'l' | 'xl'
        /** 레벨 해석률 10% 단위 (0~10) — 사각지대가 실사용에서 얼마나 큰지 */
        resolvedDecile: number
      }
    }
  /** 결과 링크 복사 — 확산의 시작점 */
  | { name: 'fit_shared'; props: { fitLevel: LevelValue } }
  /** 공유 링크로 진입 — **확산 계수의 분자**. 이 수가 0 이면 교사 채널은 작동하지 않는 것이다 */
  | { name: 'fit_share_opened'; props: { valid: boolean } }
  /** 가입 유도 클릭 — 공개 화면에서 제품으로 넘어가는 유일한 문 */
  | { name: 'fit_signup_clicked'; props: Record<string, never> }
  /**
   * 학습지 인쇄 — **가입보다 강한 의도 신호**.
   *
   * 링크 복사는 "괜찮네" 지만 인쇄는 **오늘 수업에 쓰겠다**는 뜻이다. 그리고 그 종이는
   * 교무실에 남아 다음 교사에게 간다 — CAC 0 채널에서 브랜드가 옮겨 다니는 실물 경로다.
   * 어떤 표에도 흔적이 남지 않는다(인쇄는 브라우저에서 끝난다). 파생으로 대체할 수 없다.
   */
  | { name: 'fit_worksheet_printed'; props: { mode: 'list' | 'quiz' | 'both'; words: number } }
  /**
   * 칠해진 지문 위에서 학년을 옮겼다 — `/fit` 의 서명(2026-09-19 발산 A). 랜딩의 `landing_demo_moved`
   * 와 같은 몸짓이 도구에서도 쓰이는지를 잰다. 드래그 중 매번이 아니라 멈춘 뒤 한 번.
   */
  | { name: 'fit_level_moved'; props: { level: LevelValue } }
  /**
   * 「학급에 나눠 줄 한 장으로」 를 펼쳤다(발산 B — 출력 면). 인쇄(`fit_worksheet_printed`) 의 앞 단계다.
   * `words` 는 난외 풀이 낱말 수(숫자) — 지문은 싣지 않는다.
   */
  | { name: 'fit_sheet_opened'; props: { words: number } }
  /**
   * `/fit` 고정 예시 읽기 체험 — 닫힌 패널을 학습자가 **직접 열었다**(마운트 · 목표 토글 · 닫기는 아님).
   * 다시 열면 한 번 더 센다 — 사람 수 · 수요 · 이해가 아니라 활동 횟수다. 속성 없음(서버가 비어 있지 않으면 버린다).
   */
  | { name: 'fit_trial_opened'; props: Record<string, never> }
  /**
   * 체험 문항을 제출해 **로컬 채점이 성공했다**(DcpPlayer onGraded). 선택 · 정오 · 목표 · 글은 싣지 않는다.
   */
  | { name: 'fit_trial_answered'; props: Record<string, never> }
  /**
   * 체험 결과 연결 동의 화면이 **켜진 상태로 그려졌다**(FIT_TRIAL_LINK_ENABLED). 속성 없음 — 계정 · 링크 · 토큰 · 문항 · 답은 싣지 않는다.
   */
  | { name: 'fit_trial_link_opened'; props: Record<string, never> }
  /**
   * 동의 화면에서 학습자가 **직접 누른** 행동 하나. 완료 · 재시도 · 다시 그리기는 세지 않는다. 속성은 action 하나뿐(서버가 정확히 검사한다).
   */
  | { name: 'fit_trial_link_action'; props: { action: TrialLinkAction } }
  /**
   * 랜딩 진입 — 검색·공유가 도착하는 지점의 분모.
   *
   * 2026-08-26 이전 이 자리는 개발용 화면 인덱스였고 랜딩 자체가 없었다. 이제 sitemap 의
   * 132개 URL 이 여기로 오므로, 여기를 못 세면 **검색이 실제로 사람을 데려오는지** 알 수 없다.
   */
  | { name: 'landing_viewed'; props: Record<string, never> }
  /**
   * 랜딩에서 다음으로 넘어간 클릭.
   *
   * `fit` 은 `fit_viewed` 와 대조해 **랜딩→진단 이탈**을 본다(두 수가 벌어지면 그 사이가 샌다).
   * `signup` 은 가치를 보기 전에 바로 가입한 사람이라 `fit_signup_clicked` 와 다른 사람이다.
   */
  | { name: 'landing_cta_clicked'; props: { target: 'fit' | 'signup' } }
  /**
   * 공용 단어장 서가 진입 — **선택 퍼널의 분모**.
   *
   * 2026-08-31 실측: 이 서가를 브랜딩(표지·판권면·목차·사다리)했지만 **그것이 선택을
   * 바꿨는지 알 방법이 없었다.** 구독은 `user_word_set_subscriptions` 에서 파생되지만
   * "서가에 왔다" 와 "한 권을 열어 봤다" 는 **어떤 테이블에도 흔적이 남지 않는다.**
   * 분모가 없으면 전환율이 없고, 전환율이 없으면 브랜딩의 효과는 영원히 의견이다.
   *
   * ⚠️ 파생 가능한 것은 수집하지 않는다(`lib/admin/retention-math.ts` 의 결정).
   *   그래서 구독 완료 이벤트는 **일부러 없다** — 그 행은 DB 에 남는다.
   */
  | { name: 'catalog_viewed'; props: { volumes: number } }
  /**
   * 한 권을 열어 봤다 — 표지·제목이 **고르게 만들었는가**의 직접 신호.
   *
   * `step` 은 그 권의 사다리 계단(학령 밖이면 null)이고, `hasCover` 는 도판 유무다.
   * 둘을 함께 보면 "표지가 있는 권이 더 열리는가" 를 **관측으로** 답할 수 있다 —
   * 지금은 그 질문에 아무도 답할 수 없다.
   */
  | { name: 'volume_previewed'; props: { step: number | null; hasCover: boolean } }
  /**
   * 히어로 데모의 레벨 슬라이더를 움직였다 — **랜딩 안에서 처음으로 셀 수 있는 행동.**
   *
   * 지금까지 랜딩은 `landing_viewed`(들어옴)와 `landing_cta_clicked`(나감) 두 끝점만 셌다.
   * 그 사이가 비어 있으면 이탈이 **어디서** 나는지 영원히 모른다 — "왔다 갔다" 만 안다.
   * 이 이벤트가 있으면 세 부류가 갈린다: 만져 보지도 않고 나간 사람 / 만져 보고 나간 사람 /
   * 만져 보고 다음으로 간 사람. 증명(§🎯 I3)이 실제로 작동하는지의 유일한 관측이다.
   *
   * ⚠️ 드래그마다 보내지 않는다 — 화면이 600ms 디바운스한다.
   */
  | { name: 'landing_demo_moved'; props: { level: LevelValue } }
  /**
   * 랜딩의 한 구획까지 스크롤이 닿았다 — **이탈 깊이**.
   *
   * 구획 이름은 닫힌 열거형이다(자유 문자열 금지 — 이 파일의 계약). 구획을 늘리거나
   * 이름을 바꾸면 여기도 같은 커밋에서 바꾼다. 안 그러면 `track()` 이 조용히 버린다.
   */
  | { name: 'landing_section_reached'; props: { section: 'demo' | 'differentiators' | 'doors' } }
  /**
   * 플랫폼 메인(`/hub`, 2026-09-22 재설계)의 홍보 면을 눌렀다 — **어느 면이 사람을 보내는가.**
   *
   * 메인이 「오늘의 무대」 한 장에서 홍보 면 여럿으로 바뀌었다. 면이 늘어난 만큼, 쓰이지 않는 면을
   * 걷어 낼 근거가 필요하다. 진입은 `screen_viewed`(hub)가 이미 세므로 여기서는 나가는 쪽만 센다.
   * `index` 는 그 면 안의 순번(0부터) — 무엇을 눌렀는지는 순번으로 충분하다(제목은 자유 문자열이다).
   */
  | {
      name: 'hub_promo_clicked'
      props: { slot: 'hero' | 'panel' | 'quick' | 'shelf' | 'bento' | 'reading' | 'arcade' | 'vocab'; index: number }
    }
  /*
   * `hub_hero_moved`(메인 배너를 사람이 넘김)은 2026-09-22 재설계 2회차에 **화면과 함께
   * 은퇴했다** — 배너 캐러셀을 참조 홈 골격으로 바꾸며 걷었고, 보내는 곳이 0이 됐다.
   * 그런데 이름만 이 유니온과 `ALLOWED_EVENTS` 에 남겨 두어 `wired.test.ts` 가 걸렸다:
   * **목록에 있는데 아무도 안 보내는 이벤트**는 대시보드에서 "0건" 으로 보일 뿐
   * "고장" 으로 안 보인다 — 그 구분이 이 목록의 존재 이유다.
   * 그래서 `csat_overlay_*` 4종과 같은 처리를 한다: 여기서는 지우고,
   * **DB 허용 목록(`20260922090000_funnel_allow_hub_portal`)에는 남긴다** —
   * 이미 쌓인 행을 읽는 쪽이 이름을 알아야 하기 때문이다.
   */
  /**
   * 셸의 「나의 자리」 패널을 폈다 — **셸 두 번째 층이 실제로 쓰이는가.**
   *
   * 이 파일은 원래 공개 퍼널용이지만, 이 둘은 같은 계약(숫자·불리언·닫힌 열거형)을 지키고
   * 같은 이유로 필요하다: **안 재면 새로 만든 층이 쓰이는지 영원히 모른다**(§E).
   * 학습자 화면이라 지문이 섞일 여지가 없다 — 속성은 국면과 개수뿐이다.
   */
  | {
      name: 'wayfinder_opened'
      props: { phase: 'undiagnosed' | 'ready' | 'moving' | 'complete'; steps: number }
    }
  /**
   * 셸의 단 하나뿐인 CTA 를 눌렀다 — 띠가 **행동으로 이어지는가**.
   *
   * 이전 띠에는 이 관측이 없었다. 그래서 "상단 6%가 무엇을 하고 있는가" 라는 질문에
   * 아무도 답할 수 없었고, 실제로 아무것도 하고 있지 않았다(2026-09-05 실측).
   */
  | {
      name: 'wayfinder_cta_clicked'
      props: { phase: 'undiagnosed' | 'ready' | 'moving' | 'complete'; done: number }
    }
  /**
   * `/hub` 의 반복 오답 원인 한 줄을 눌렀다(2026-11-14 · 트랙 B 지시 #13) — 원인을 알린 문장이 연습으로 이어지는가.
   * 속성은 닫힌 열거형뿐(원인 5종 · 목적지 블록 2종).
   */
  | {
      name: 'hub_cause_clicked'
      props: { cause: 'vocab' | 'parsing' | 'structure' | 'inference' | 'timing'; block: 'review' | 'syntax' }
    }
  // 은퇴(2026-09-17) — `csat_overlay_loaded` · `_located` · `_answered` · `_revealed` ·
  // `csat_drill_answered` · `_finished`. 보내던 화면(`/csat/overlay` · `/csat/drill`)을 학습자 재설계로
  // 걷었다(docs/csat-learner/DECISIONS.md D8). 같은 질문은 `csat_paper_read` · `csat_session_*` 이 받는다.
  // DB 허용 목록에는 남긴다 — 이미 쌓인 행을 읽는 대시보드가 이름을 안다.
  /**
   * 해설 화면에서 **강의를 틀었다** — 한 화면 방문에 한 번(처음 재생)만 보낸다.
   *
   * 이 기능의 전제는 «읽기보다 들으며 짚기가 낫다» 인데, 그 전제는 **틀었는가**부터 확인해야 한다.
   * `mode` 는 소리가 났는지(목소리 없는 기기는 하이라이트만 진행한다), `from` 은 어디서
   * 시작했는지(재생 단추 · 눈금 · 설명 블록), `rate` 는 고른 속도(×100).
   */
  | {
      name: 'csat_lecture_played'
      props: { mode: 'voice' | 'silent'; from: 'start' | 'cue' | 'block'; rate: 90 | 100 | 115 }
    }
  /**
   * 강의의 **마지막 큐가 끝났다** — 완주가 아니다(F13). `heard` 는 재생 중에 실제로 지난 큐 수,
   * `complete` 는 모든 큐를 들었는가(완주율의 분자는 이것). `jumps` 는 건너뛴 횟수.
   * 2026-10-10 이전 행에는 heard · complete 가 없다 — 그 행은 완주로 세지 않는다.
   */
  | {
      name: 'csat_lecture_ended'
      props: { cues: number; jumps: number; heard: number; complete: boolean; mode: 'voice' | 'silent' }
    }
  /**
   * **학습자 세션 루프(2026-09-17 · docs/csat-learner-brief.md).** 진입은 `screen_viewed`
   * (csat · csat-session · csat-progress)가 센다. 여기는 루프 안에서 무슨 일이 있었는지다.
   *
   * `started` — [시작]을 눌렀다. `cached` 는 그 세션에 필요한 회차 중 기기에 이미 있던 수 —
   *   0 이 많으면 「받기/놓기」가 시작의 문턱이라는 뜻이다(F1 의 전제).
   */
  | {
      name: 'csat_session_started'
      props: { size: number; review: boolean; needed: number; cached: number }
    }

  /**
   * 예측 제출 뒤 대조한 분석 종류. 기존 관리자 설명 이벤트와 같은 닫힌 계약을 쓴다.
   * evidence = 근거 자리, reject = 오답 제조법, more = 출제 의도.
   */
  | {
      name: 'csat_session_explained'
      props: { kind: 'evidence' | 'reject' | 'tempt' | 'more' | 'lecture' }
    }


  /**
   * 문제지를 읽었다. `known` 은 해시가 색인에 있었나, `failed` 는 글자 추출 실패 또는 필요한
   * 원본 그림 렌더 실패 문항 수다. 두 실패가 겹치는 문항은 한 번만 센다.
   */
  | {
      name: 'csat_paper_read'
      props: { known: boolean; items: number; failed: number; chosen: boolean }
    }
  | {
      name: 'csat_paper_view_changed'
      props: { action: 'open' | 'close' | 'zoom' | 'fit'; zoom: number }
    }
  | {
      name: 'csat_overview_action'
      props: { action: 'enter' | 'select' | 'source' | 'compare' | 'zoom' | 'fit' | 'fullscreen' | 'follow' | 'detail' | 'lecture'; kind: 'none' | 'task' | 'meaning' | 'option' | 'design' | 'principle' | 'comparison' | 'analysis'; zoom: number }
    }
  /**
   * 기출 홈(`/csat`)을 열었을 때 **학습자가 어느 상태였나** — 지속 학습 지표의 분모(docs/csat/ia-design.md §5).
   * 진입 자체는 `screen_viewed` 가 센다. 이것은 기기/서버 기록을 읽은 **뒤** 한 번만 보낸다.
   * 재방문율(D1 · D7)은 user_id · occurred_at 으로 계산한다 — 속성에 날짜를 싣지 않는다.
   */
  | {
      name: 'csat_home_viewed'
      props: {
        state: 'first' | 'return' | 'comeback'
        /** 오늘 할 복습(압축 전) */
        due: '0' | '1-3' | '4+'
        /** 마지막 학습 뒤 지난 날 */
        gap: '0' | '1-2' | '3-6' | '7+'
        /** 진행 중 세트가 있나 */
        active: boolean
        /** 서버 사본과 합쳤나(false = 기기 기록만) */
        synced: boolean
        /** 지도 홈(v3 M1)이 고른 첫 제안 — 판정이 아니라 어떤 안내를 먼저 보였나. 옛 화면(need · tab · view)은 없음 */
        suggest?: 'error' | 'withheld' | 'return' | 'resume' | 'continue_check' | 'continue_plan' | 'goal' | 'check' | 'no_records' | 'records_only' | 'preparing'
      }
    }
  /** 「이어서」 카드 · 줄을 눌렀다 — 이어하기 사용률의 분자. */
  | {
      name: 'csat_resume_clicked'
      /** map_check · map_plan = 지도 홈 첫 제안의 「지도에서 하던 일」(v3 M1 후속) · starter · contrast · apply = 홈 「오늘 할 일」(2026-11-14) · reassess = 홈 「달라진 것」의 재평가 안내 */
      props: { kind: 'set' | 'review' | 'comeback' | 'start' | 'map_check' | 'map_plan' | 'starter' | 'contrast' | 'apply' | 'reassess'; from: 'home' | 'today' | 'record' | 'rail' }
    }
  /** 복습 세션을 시작했다 / 끝냈다. `substituted` = 같은 공식의 **다른 문항**으로 냈는가(외운 답 차단). */
  | {
      name: 'csat_review_started'
      props: { size: number; substituted: boolean }
    }
  | {
      name: 'csat_review_done'
      props: { size: number; substituted: boolean }
    }
  /**
   * 해설 극장(M4) — 다시 볼 날을 예약했다. `days` 는 이해 확인 결과로 정한 간격(1 · 3 · 7). DB 허용 목록에 이미 있다
   * (`20261008160000_learning_sessions_integrated`).
   */
  | {
      name: 'csat_review_scheduled'
      props: { days: 1 | 3 | 7 }
    }
  /** 해설 극장(M4) — 이 문항의 원리를 조건 · 근거 · 출처와 함께 저장했다 */
  | {
      name: 'csat_principle_saved'
      props: { from: 'theater' }
    }
  /** 해설 극장(M4) — 검수된 같은 원리 쌍을 대조했다(열람이 아니라 비교 완료) */
  | {
      name: 'csat_transfer_submitted'
      props: { relation: 'same_principle' | 'contrast' }
    }
  /**
   * 판단 먼저(2026-11-14 · DB 허용 목록 `20261114190000_funnel_events_judge_first_events`).
   * 판단 확정에 서버가 채점 · 저장 응답을 준 뒤. 적용 · 재확인 제출도 이 이름이고 `phase` 로 가른다.
   * 문항 id · 답 번호 · 문장 번호는 싣지 않는다(D3).
   */
  | {
      name: 'csat_judge_submitted'
      props: { phase: 'practice' | 'transfer' | 'delayed'; origin: 'app' | 'exam'; correct: boolean; evidence_picked: boolean; stored: boolean; sec: number }
    }
  /**
   * 기출 묶음(`/csat/bundle/[id]` · CSAT_BUNDLE_SAMPLES 스위치 뒤) — 장면 · 행동 하나. 진입 자체는 `screen_viewed`(csat-bundle)가 센다.
   * step: 과제 특정(task) · 판단(judge) · 건너뜀(skip) · 갈래(path) · 비튼 자리 짚기(lure_tap) · 멈춤 응답(pause) · 겹쳐 보기(overlay) ·
   * 기준 저장(criterion_saved) · 전이 판단(transfer) · 마침(finish). item: 0 · 1 공부 문항, 2 전이, -1 문항 밖. hit: 맞음 여부(없으면 null)
   */
  | {
      name: 'csat_bundle_step'
      props: {
        step: 'start' | 'task' | 'judge' | 'skip' | 'path' | 'lure_tap' | 'pause' | 'take' | 'recall' | 'overlay' | 'criterion_saved' | 'transfer' | 'finish'
        path: 'fast' | 'contrast' | 'guided' | 'none'
        item: number
        hit: boolean | null
      }
    }
  /**
   * PROCESS_V2 학습자 과정(문항 판단 앞 걸음 · 원장 v2.2). DB 허용 목록(funnel_events_event_check) 추가는 승인 대기 — 그 전에는 서버 insert 가 경고만 남긴다.
   * action: 들머리 갈래 답(entry) · 걸음 문장 짚기(pick) · 걸음 넘김(next) · 선지로 건너뜀(skip) · 걸음 끝나 선지 열림(open) · 접힌 걸음 펼침(expand) · 판단 확정(submit).
   * step: 걸음 순번(0부터 · 들머리는 갈래 순번 · 없으면 -1) · total: 이 문항의 걸음 수 · answer: 갈래 답(yes/no, 없으면 none) ·
   * mode: 비계 규칙(§6 full/folded/none) · counted: 이 시도가 숙달에 들어가나(걸음 없이 낸 첫 시도만). 문항 id · 문장 번호 · 답 번호는 싣지 않는다(D3).
   */
  | {
      name: 'csat_process_step'
      props: {
        action: 'entry' | 'pick' | 'next' | 'skip' | 'open' | 'expand' | 'submit'
        step: number
        total: number
        answer: 'yes' | 'no' | 'none'
        mode: 'full' | 'folded' | 'none'
        counted: boolean
      }
    }
  /**
   * 뿌리 화면(INBOX 2026-12-06 18:15 ⓑ #6 · `/csat?tab=type`) — 뿌리 하나를 골랐다(select) · 풀었다(clear).
   * root: 뿌리 4(닫힌 값). DB 허용 목록 추가는 docs/csat-learner/method/DB_APPLY_PLAN.md(승인 대기 — 그 전에는 서버 insert 가 경고만 남긴다).
   */
  | { name: 'csat_root_selected'; props: { root: 'R1' | 'R2' | 'R3' | 'R4'; action: 'select' | 'clear' } }
  /**
   * 전이 연결 — 문항 끝 「같은 방식으로 나온 다른 문항」 을 눌렀다. root: 유형의 본 뿌리(없으면 none).
   * 문항 id · 걸음 글은 싣지 않는다(D3). DB 허용 목록은 위와 같은 계획서.
   */
  | { name: 'csat_transfer_link_opened'; props: { root: 'R1' | 'R2' | 'R3' | 'R4' | 'none' } }
  /** 판단 먼저 — 판단 없이 해설을 열었다(바로 해설 보기 단추 · 판단 중 한눈에 분석 · 강의 경로 선택) */
  | {
      name: 'csat_judge_skipped'
      props: { phase: 'practice' | 'transfer' | 'delayed'; via: 'button' | 'overview' | 'lecture' }
    }
  /** 판단 먼저 — 대조 판이 열렸다. reopened = 전에 판단한 문항을 다시 열어 되살린 대조 */
  | {
      name: 'csat_contrast_viewed'
      props: { case: 'wrong' | 'correct' | 'skipped'; reopened: boolean }
    }
  /**
   * 어느 입구로 들어왔나 — 상시 메뉴(menu: 내 학습 지도 · 기출 탐구, v3 M1) · 서가 목적 조건(purpose) ·
   * 옛 목적별 · 유형별 · 회차별(need · type · exam — 옛 URL 에서만 남는다) ·
   * 기출 찾기 팝업(finder — 어디서 열었고 어떻게 닫았나. 검색어 · 문항 id · 주소는 싣지 않는다 · 2026-10-13).
   */
  | {
      name: 'csat_path_chosen'
      props: {
        axis: 'need' | 'type' | 'exam' | 'menu' | 'purpose' | 'finder' | 'map_detail' | 'workspace_view' | 'home_panel' | 'goal_workspace'
        goal_tab?: 'today' | 'inputs' | 'map' | 'plan' | 'review'
        need: 'start' | 'killer' | 'trap' | 'evidence' | 'recent' | 'none'
        /** axis=menu 일 때만 — 어느 상시 메뉴 */
        menu?: 'map' | 'browse' | 'continue' | 'record' | 'diagnosis' | 'formulas' | 'practice' | 'dissect'
        /** axis=finder 일 때만 — 연 자리 */
        origin?: 'item' | 'compare' | 'browse' | 'home'
        /** axis=finder 일 때만 — open(열기) · cancel(취소/닫기/뒤로) · same(지금 문항) · go(다른 문항 탐구) · apply(서가에 적용) · browse(전체 서가로) */
        action?: 'open' | 'cancel' | 'same' | 'go' | 'apply' | 'browse'
        /** Existing DB event name; map/workspace UI selections use closed properties only. */
        source?: 'task' | 'workspace'
        tab?: 'overview' | 'evidence' | 'plan'
        view?: 'board' | 'list' | 'workspace' | 'map'
        /** Authored learning-map example comparison; navigation only, never mastery. */
        comparison?: 0 | 1
      }
    }
  /** 문항 해설에서 목록으로 돌아갔다(막다른 길 해소). */
  | {
      name: 'csat_item_back'
      props: { to: 'home' | 'type' | 'browse' }
    }
  /**
   * 영어 진단(/csat/diagnosis) — 진입과 내부 상호작용(D2). 수치·불리언·닫힌 열거형만(D3).
   * 질문: 진단 화면에 온 사람이 시험 기록까지 가는가.
   */
  | { name: 'csat_dx_viewed'; props: { screen: 'attempt' | 'report' | 'patterns' } }
  | { name: 'csat_dx_attempt_saved'; props: { ready: boolean; retake: boolean; answered: number } }
  /**
   * 학습 지도(내 진단 · 시험 기록 옆 「학습 지도」 탭) — 진입과 내부 상호작용(D2). 수치·불리언·닫힌 열거형만(D3).
   * 질문: 목표를 정하고 노드를 열어 과제까지 가는가. goal 은 학습자가 정한 목표 점수(0~100).
   */
  | { name: 'csat_map_viewed'; props: { goal: number } }
  /**
   * **원문 이해 교수 판(v3.1 · scene=meaning)** — 어떤 설명을 열고 어떻게 거슬러 오르고 스스로 대조했나(보완안 「열람 · 작성 · 자기 대조 기록」).
   * 의미 · 관계 id · 초안 글은 보내지 않는다(D3). 깊이 · 출발점 · 관계 종류 · 길이 구간만.
   */
  | { name: 'csat_meaning_unit_selected'; props: { from: 'chip' | 'map' | 'trace' | 'relation'; depth: 'brief' | 'why' | 'deep' } }
  | { name: 'csat_meaning_depth_changed'; props: { depth: 'brief' | 'why' | 'deep' } }
  | { name: 'csat_meaning_relation_opened'; props: { kind: 'add' | 'example' | 'contrast' | 'concession' | 'cause' | 'condition' | 'reference' | 'temporal' | 'purpose' | 'other'; from: 'unit' | 'trace' } }
  | { name: 'csat_meaning_whole_traced'; props: { target: 'step' | 'link' | 'boundary' } }
  | { name: 'csat_meaning_bridge_followed'; props: { scene: 'judgment' | 'design' } }
  /** track also covers selecting a versioned learning-map workspace; no free-form IDs. */
  | { name: 'csat_map_node_opened'; props: { kind: 'goal' | 'axis' | 'line' | 'principle' | 'track' | 'task' } }
  | { name: 'csat_map_goal_set'; props: { goal: number } }
  | { name: 'csat_map_task_toggled'; props: { done: boolean } }
  // ── 학습지도 v5 「목표까지」(/csat/goal · 엔진 스위치 뒤 · S14) ─────────────────────
  // 속성은 숫자 · 불리언 · 닫힌 열거형만. **정오 · 점수 · 등급 · 칸 · 회차 · 낱말은 싣지 않는다** — 누가 무엇을 틀렸는지는 이벤트로 나가지 않는다
  // (csat-goal-events.test.ts 가 속성 이름과 형을 고정한다). DB 허용 목록: 20261115181000_funnel_events_csat_goal.sql.
  | { name: 'csat_goal_basis_chosen'; props: { basis: 'g1' | 'g2' | 'kice3'; first: boolean; from_suggestion: boolean } }
  | { name: 'csat_goal_target_set'; props: { basis: 'g1' | 'g2'; weeks_left: number; weekly_hours: number } }
  | { name: 'csat_goal_sheet_saved'; props: { basis: 'g1' | 'g2' | 'kice3'; scope: 'full' | 'reading'; answered: number; marks_asked: boolean; bulk_used: boolean; exam_matches_basis: boolean } }
  | { name: 'csat_goal_plan_saved'; props: { basis: 'g1' | 'g2' | 'kice3'; kind: 'first' | 'edit' | 'rebuild'; lines: number; excluded: number; weeks: number; daily_basics: boolean } }
  | { name: 'csat_goal_plan_kept'; props: { basis: 'g1' | 'g2' | 'kice3' } }
  // 학습지도 v5 교재 은행(S25) — 정오 · 칸 · 품목 id 없음. DB 허용 목록은 supabase/migrations/20261118131000_funnel_events_csat_goal_bank.sql(개발 DB 적용 2026-11-18 · S41)
  | { name: 'csat_goal_bank_product_added'; props: { basis: 'g1' | 'g2' | 'kice3'; lessons_per_week: number } }
  | { name: 'csat_goal_bank_lesson_started'; props: { questions: number } }
  | { name: 'csat_goal_bank_lesson_finished'; props: { questions: number; explanation_opened: boolean } }
  | { name: 'csat_goal_check_resolved'; props: { basis: 'g1' | 'g2' | 'kice3'; outcome: 'filled' | 'not_filled' | 'short_of_items' | 'insufficient' | 'collecting'; choice: 'ack' | 'other_method' | 'lower_level' | 'keep_basic' | 'more_items' } }
  | { name: 'csat_goal_short_check_started'; props: { tool: 'vocab_check' | 'speed_check'; repeat: boolean; from_cell: boolean } }
  | { name: 'csat_goal_short_check_ended'; props: { tool: 'vocab_check' | 'speed_check' | 'none'; how: 'submitted' | 'skipped' | 'quit'; repeat: boolean } }
  | { name: 'csat_goal_short_check_method'; props: { tool: 'vocab_check' | 'speed_check'; evidence: 'verified' | 'unverified' } }
  // 학습지도 새 화면의 전달 측정(06 §5 묶음 7-5) — 장면 · 강의가 실제로 끝까지 가는지, 다음 행동으로 이어지는지만 센다.
  // 자리 · 정오 · 점수 · 등급 · 회차 · 낱말 · 답 · 강의 문장은 싣지 않는다(csat-guide-events.test.ts 가 고정).
  // DB 허용 목록은 supabase/migrations/20261205162000_funnel_events_csat_guide.sql(개발 DB 적용 · 2026-12-05).
  | { name: 'csat_guide_film'; props: { how: 'ended' | 'skipped'; scene: number } }
  /** 각인 층(seq 12) — 대문 필름 · 손동작 · 유형 관문 · 각인판. root = 뿌리(R1~R4 · 없으면 none) · 판정 정오는 싣지 않는다 */
  | { name: 'csat_imprint'; props: { part: 'film' | 'hand' | 'gate' | 'board'; act: 'shown' | 'ended' | 'skipped' | 'done' | 'replay' | 'open' | 'recalled' | 'first_item'; root: 'R1' | 'R2' | 'R3' | 'R4' | 'none' } }
  | { name: 'csat_guide_sheet_scene'; props: { how: 'completed' | 'skipped'; first_sheet: boolean } }
  | { name: 'csat_guide_first_action'; props: { seconds: number; key: 'goal' | 'sheet' | 'save_plan' | 'plan_change' | 'checkpoints' | 'lesson' | 'practice' } }
  | { name: 'csat_guide_next_step'; props: { key: 'goal' | 'sheet' | 'save_plan' | 'plan_change' | 'checkpoints' | 'lesson' | 'practice' } }
  | { name: 'csat_guide_card_step'; props: { step: number } }
  | { name: 'csat_guide_lesson_next'; props: { to: 'next' | 'stop' } }
  | { name: 'csat_guide_lecture'; props: { lecture: 'l0' | 'l1' | 'l2' | 'l3' | 'l4' | 'l5' | 'l6' | 'l7'; action: 'play' | 'complete' | 'leave' | 'end_action'; cue: number } }
  | { name: 'csat_guide_round'; props: { index: number; now: boolean } }
  | { name: 'csat_guide_engine_off'; props: { to: 'practice' | 'wrong' } }
  /**
   * 학습 지도 rev4 「목표까지 필요한 학습」(Workspace 첫 편성) — DB 허용 목록은 이미 있다(20261008160000_learning_sessions_integrated).
   * opened = 대표 Workspace 가 보였다 · suggestion_applied = 그 다음 행동(확인 문항)을 눌렀다. 질문: 제안된 Workspace 에서 실제 확인으로 가는가.
   */
  | { name: 'csat_workspace_opened'; props: { workspace: 'central-meaning' | 'option-match' | 'evidence-locate' | 'cohesion' | 'none'; reason: 'goal_need' | 'verified_need' | 'checking' | 'axis_check_first' | 'available' | 'none'; goal_set: boolean } }
  | { name: 'csat_workspace_suggestion_applied'; props: { workspace: 'central-meaning' | 'option-match' | 'evidence-locate' | 'cohesion'; stage: 'check' | 'recheck' } }
  /**
   * 단계 1D — Workspace 로 납품된 공장 DCP 안내 연습(중심 의미). 질문: 받은 자료를 실제로 열고 · 풀고 · Workspace 로 돌아가는가.
   * 납품 · 문항 · 응답 id 와 본문은 보내지 않는다(D3). 연습 정오는 목표 달성 · 향상 근거가 아니다(evidence=false).
   * DB 허용 목록은 `_pending_factory_dcp_learning.sql`(미적용 — 적용 전에는 서버가 거절해 0건이다).
   */
  | { name: 'csat_factory_dcp_opened'; props: { type: 'topic' | 'title' | 'main_point'; attempts: number } }
  | { name: 'csat_factory_dcp_submitted'; props: { type: 'topic' | 'title' | 'main_point'; correct: boolean; replayed: boolean } }
  | { name: 'csat_factory_dcp_returned'; props: { finished: boolean } }
  /** 2F — Workspace 카드의 공장 연습 자료 요청 결과. id · 자유 문자열 없음. 허용 목록 `_pending_factory_dcp_learning.sql`(미적용) */
  | { name: 'csat_factory_dcp_requested'; props: { outcome: 'delivered' | 'waiting_link' | 'waiting_approval' | 'not_in_stage' | 'failed' } }
  /** 2B — 한 원문 안내 연습의 자기 설명이 저장됐다(형성 피드백 근거 충분/함께 검토). DB 허용 목록 `_pending_source_lesson_reflection.sql`(미적용) */
  | { name: 'csat_source_lesson_reflected'; props: { step: 'main_point' | 'title' | 'topic'; support: 'sufficient' | 'discussable'; replayed: boolean } }
  /**
   * 기출 해설에서 근거 하나를 열었다 — **「클릭/클릭/클릭」이 실제로 일어나는가.**
   *
   * 이 화면의 전제는 «근거를 눌러 가며 지문 위에서 풀이를 재구성한다» 인데, 그 전제가
   * 맞는지는 **몇 개를 여는지**로만 알 수 있다. `seq` 가 1에서 멈추면 지도는 열어 본
   * 장식이고, 3~4 로 이어지면 설계가 작동하는 것이다. 진입은 `screen_viewed`(csat-item)가
   * 이미 세므로 여기서 또 세지 않는다 — 분모가 갈린다.
   *
   * ⚠️ **첫 근거는 안 센다.** 서버 렌더가 정답 근거를 이미 펴 둔 채 오므로(클릭 0으로
   *    증명이 보이게 한 설계) 그걸 세면 모든 방문이 최소 1이 되어 «눌렀다» 와 «떠 있었다» 가
   *    구별되지 않는다.
   *
   * `found` 는 그 근거의 위치를 지문에서 찾았는가다 — 거짓이 늘면 앵커 추출이 나빠진 것이고,
   * 학습자에게는 「위치 없음」으로 보인다.
   */
  | {
      name: 'csat_evidence_opened'
      props: { kind: 'answer' | 'reject'; found: boolean; seq: number }
    }
  /**
   * 오답 지도(`/csat` 히어로)의 범위를 바꿨다 — 유형 칩 또는 「최근 4개년만」.
   *
   * 이 화면의 주장은 «오답은 아홉 가지로 수렴한다» 이고, 그 주장이 학습자에게 **자기 것으로**
   * 넘어갔는지는 «범위를 바꿔 봤는가» 로만 알 수 있다(I3 — 값을 바꾸면 결과가 바뀐다).
   * 진입은 `screen_viewed`(csat) 가 이미 세므로 여기서 또 세지 않는다 — 분모가 갈린다.
   *
   * ⚠️ 유형 id 는 **보내지 않는다.** 26개짜리 닫힌 목록이라 보낼 수는 있지만, 이 이벤트로
   *    답하려는 질문은 «어느 유형인가» 가 아니라 «조작했는가» 다. 유형별 관심은 유형 화면의
   *    `screen_viewed` 가 이미 말한다.
   */
  | {
      name: 'csat_atlas_scoped'
      props: {
        /** 유형을 골랐나(거짓이면 「전체」로 되돌린 것) */
        scoped: boolean
        /** 「최근 4개년만」이 켜져 있나 */
        recentOnly: boolean
        /** 그 범위에서 이름이 붙은 함정 가짓수 — 범위를 좁힐수록 준다 */
        kinds: number
      }
    }
  /**
   * 함정 한 줄을 펴서 **실제 기출 예시**까지 봤다 — 「세었다」에서 「납득했다」로 넘어가는 자리.
   *
   * `rank` 가 계속 1~2 에 몰리면 학습자는 큰 막대만 누르는 것이고, 지도는 순위표로만 읽힌 것이다.
   * `seq` 가 1에서 멈추면 하나 열고 떠난 것이다(같은 이유로 `csat_evidence_opened` 도 센다).
   */
  | {
      name: 'csat_trap_opened'
      props: {
        /** 지금 보이는 목록에서 몇 번째 줄인가 (1-기반) */
        rank: number
        /** 유형을 가로지르는 함정인가 */
        universal: boolean
        /** 유형으로 좁힌 상태에서 열었나 */
        scoped: boolean
        /** 이 방문에서 몇 번째로 편 것인가 */
        seq: number
      }
    }
  /**
   * 기출 작업 공간(`/csat/space`)에서 **보는 범위를 바꿨다** — 탭 · 두 칩 · 찾기 상자.
   *
   * 이 화면은 골격을 참조(Tines 3B) 앱 화면에서 가져왔고, 그 골격의 값어치는
   * 「한 판에서 좁혀 들어간다」에 전부 걸려 있다. 좁히는 조작이 한 번도 안 일어나면
   * 이 화면은 그냥 **긴 목록 두 개**이고, 그러면 골격을 옮긴 이유가 사라진다.
   * 진입은 `screen_viewed`(csat-space)가 이미 세므로 여기서 또 세지 않는다 — 분모가 갈린다.
   *
   * ⚠️ 찾기 말은 **보내지 않는다.** `queried` 하나로 「적었는가」만 센다 — 자유 문자열은
   *    D3(숫자·불리언·닫힌 열거형만)에 걸리고, 이 이벤트로 답할 질문도 아니다.
   */
  | {
      name: 'csat_space_scoped'
      props: {
        /** 지금 보고 있는 판 */
        tab: 'type' | 'trap'
        /** 「예시 있는 것만」이 켜져 있나 */
        withExample: boolean
        /** 「최근 회차 이후만」이 켜져 있나 */
        recentOnly: boolean
        /** 찾기 상자에 말이 들어 있나 */
        queried: boolean
        /** 그 범위에서 남은 줄 수 — 좁힐수록 준다 */
        shown: number
      }
    }
  /**
   * 작업 공간의 한 줄을 펴서 **다음 걸음 넷**(잡는 법 · 넓이 · 예시 · 서가)까지 봤다.
   *
   * `csat_trap_opened` 와 이름이 비슷하지만 분모가 다르다 — 저쪽은 오답 지도의 함정 줄이고
   * 이쪽은 작업 공간의 유형·함정 줄이다. 한 이벤트로 합치면 두 화면의 성적이 섞인다.
   */
  | {
      name: 'csat_space_opened'
      props: {
        /** 유형 줄인가 함정 줄인가 */
        kind: 'type' | 'trap'
        /** 지금 보이는 목록에서 몇 번째 줄인가 (1-기반) */
        rank: number
        /** 출제 중(유형) · 유형을 가로지름(함정) */
        live: boolean
        /** 예시 기출이 달린 줄인가 */
        hasExample: boolean
        /** 이 방문에서 몇 번째로 편 것인가 */
        seq: number
      }
    }
  // 관리자 공용 계획에서 개인 정렬을 제거하며 csat_plan_ordered 은퇴. DB 과거 기록은 유지.
  /**
   * 한 회차 계획의 **읽기 속도**를 바꿨다 — 「이 계획이 내 것이 됐는가」의 유일한 신호.
   *
   * 이 화면은 두 숫자(합계·쓸 수 있는 시간)만 적던 자리였다. 띠와 배율을 넣은 이유는
   * 학습자가 **자기 속도로 다시 그려 보게** 하려는 것인데, 그게 실제로 일어나는지는
   * 이 이벤트로만 안다. 한 번도 안 눌리면 띠는 읽고 지나가는 그림이다.
   *
   * `overSec` 은 그 배율에서 얼마나 초과하는지다 — 절차가 무거운지(= 우리 쪽 문제인지)를
   * 재는 값이라 분석 쪽 결정에 쓰인다. 자유 문자열은 없다.
   */
  | {
      name: 'csat_plan_speed_set'
      props: {
        /** 고른 배율 × 100 (80 · 100 · 125) */
        speed: number
        /** 그 배율에서 시험 시간을 넘는 초. 안 넘으면 0 */
        overSec: number
        /** 넘는가 */
        breaks: boolean
      }
    }
  /**
   * 학습자 화면 진입 — **모든 로그인 화면의 분모** (CLAUDE.md D2).
   *
   * 2026-09-05 실측: 학습자 화면 77개 중 진입 이벤트를 가진 화면이 **0개**였다. 위 14개는
   * 전부 공개 퍼널·셸 패널의 것이라, 로그인한 학습자가 어느 화면에서 머물고 어디서 새는지를
   * 아무 표도 말해 주지 않았다. 화면마다 손으로 심으면 반드시 빠지므로(지금까지 그랬다)
   * **셸 한 곳**(`components/layout/ScreenViewTracker.tsx`)이 경로 변경을 듣고 한 번 보낸다.
   *
   * `screen` 은 자유 문자열이 아니다 — `lib/framework/learner-routes.ts` 의 `SCREEN_IDS`
   * (닫힌 목록 · 동적 세그먼트는 `text-workspace` 처럼 접힌 이름)이고, 목록 밖이면 `'other'`.
   * 경로 원문·id·쿼리는 실리지 않는다. 회귀가 모든 id 가 `isSafeProps` 를 넘는지 검사한다.
   */
  /**
   * **LCP Story 서가(`/library/stories`) 진입 · 실제 수 — docs/LCP_STORY.md §17.** 진입 화면 자체는 `screen_viewed`(library-stories)가
   * 세고, 이것은 서가 데이터를 실제로 받은 **뒤** 한 번 보낸다(조회 실패 때는 보내지 않는다 — 실패를 「0편」으로 세지 않는다).
   * 작품 · 판본 수는 서버가 받은 실제 행 수다. 작품 키 · 발행 키 · 제목은 싣지 않는다.
   * ⚠️ DB `funnel_events_event_check` 허용 목록은 S5 SQL 승인 · 적용 전이라 아직 이 이름을 받지 않는다(코드만 먼저 · 대기).
   */
  | { name: 'story_catalog_viewed'; props: { works: number; editions: number; signed_in: boolean } }
  /**
   * **LCP Story 독서 행동 — 닫힌 목록.** start · resume · navigate 는 위치 기록 RPC 가 성공한 뒤, unit_complete 는 단위 완료 RPC 가
   * 성공한 뒤에만 보낸다(저장 실패를 성공으로 세지 않는다). source_open 은 원문 대응을 연 때, edition_switch 는 같은 작품의
   * 다른 판본으로 가는 링크를 누른 때다. `completed` = 그 행동 뒤 이 발행본의 전 단위 완료 여부(각색 완료 · 원문 완독 · 숙달 · FSRS 아님).
   * 발행 키 · 제목 · 원문 URL · 인용 · 사용자 id 는 싣지 않는다. DB 허용 목록은 위와 같이 대기.
   */
  | {
      name: 'story_reader_action'
      props: {
        action: 'start' | 'resume' | 'navigate' | 'unit_complete' | 'source_open' | 'edition_switch' | 'preview_start' | 'next_story_start'
        work?: 'blue_carbuncle' | 'red_headed_league' | 'speckled_band' | 'scandal_bohemia' | 'monkeys_paw' | 'red_chief' | 'open_window' | 'other'
        edition?: 'easy-b1' | 'story-b2' | 'other'
        kind: 'story_edition' | 'easy_reader' | 'source_reader'
        coverage: 'complete_work' | 'episode' | 'excerpt'
        unit_index: number
        completed: boolean
      }
    }
  /**
   * 공개 커리큘럼 화면 진입(2026-12-05 · 구간 설계 ⑥) — `/curriculum` · `/for/*` · `/standards`.
   * `band` 는 구간 페이지의 구간(그 밖은 none) · `signedIn` 은 내 점이 겹쳐 보였는지의 분모.
   */
  | {
      name: 'curriculum_viewed'
      props: {
        page: 'map' | 'band' | 'standards'
        band: 'preschool' | 'elementary' | 'middle' | 'high' | 'general' | 'none'
        signedIn: boolean
      }
    }
  /** 사다리의 칸 하나를 눌러 단계 카드를 열었다 — 어느 칸이 궁금한가. */
  | { name: 'curriculum_rung_opened'; props: { level: number; from: 'map' | 'band' | 'admin' } }
  /** 구간 카드·다음 구간·시작하기를 눌렀다 — 지도와 대문이 행동으로 이어지는가. */
  | {
      name: 'curriculum_band_clicked'
      props: {
        band: 'preschool' | 'elementary' | 'middle' | 'high' | 'general' | 'none'
        from: 'landing' | 'map' | 'band'
        target: 'band' | 'next_band' | 'start' | 'course' | 'map'
      }
    }
  /** `/play` 소리 놀이 진입 — 쓸 수 있는 낱말 수 · 음성 합성 있음. */
  | { name: 'play_kid_viewed'; props: { words: number; voice: boolean } }
  /** 소리 놀이 안 행동 — 놀이판 · 동작. 점수·숙달로 쓰지 않는다. */
  | {
      name: 'play_kid_action'
      props: {
        board: 'hear' | 'pair' | 'line'
        act: 'listen' | 'right' | 'retry' | 'line_done' | 'board'
      }
    }
  /** Play 소리 해시 대조 실패(B5) — 이유 · 클립 종류만. 클립 id·책 id 는 보내지 않는다. */
  | { name: 'play_stem_step'; props: { step: number; island: number } }
  /** 보완 10.4 섬 3 끝 「New words!」 — 열림(몇 번째) · 끝(맞은 수 0~10 · 통과). 낱말·아이 id 는 보내지 않는다. */
  | { name: 'play_decode_check_opened'; props: { attempt: number } }
  | { name: 'play_decode_check_done'; props: { attempt: number; correct: number; passed: boolean } }
  | { name: 'play_clip_check'; props: { result: 'mismatch' | 'fetch'; kind: 'guide' | 'word' | 'narration' | 'other' } }
  /**
   * 파닉스(`/phonics`, 초등 V1~V2) — 단원 표 진입. `units` 는 낱말이 한 개 이상인 단원 수(사전 실측).
   */
  | { name: 'phonics_viewed'; props: { units: number; unit: string | null } }
  /**
   * 파닉스 동작판 행동 — 닫힌 열거형. 숙달 산입이 아니다(클릭은 기록하지 않는다 · 분석용 카운트만).
   * `unit` 은 `lib/phonics/units.ts` 의 UNIT_IDS(우리가 지은 짧은 슬러그).
   */
  | {
      name: 'phonics_board_action'
      props: { action: 'built' | 'listen' | 'sentence' | 'next' | 'reset'; unit: string; keyboard: boolean }
    }
  /** `/start` 배치 진입 — 배치 퍼널의 분모. */
  | { name: 'start_viewed'; props: { signedIn: boolean; resumed: boolean } }
  /** 배치 한 단계에 들어왔다 — 어느 단계에서 새는가. */
  | {
      name: 'start_step'
      props: {
        step: 'band' | 'background' | 'check' | 'guardian' | 'excerpt' | 'result'
        band: 'preschool' | 'elementary' | 'middle' | 'high' | 'general' | 'none'
      }
    }
  /** 배치 결과가 나왔다(저장 전) — 칸 · 가설과의 차 · 벅참 여부. */
  | {
      name: 'start_placed'
      props: {
        band: 'preschool' | 'elementary' | 'middle' | 'high' | 'general'
        level: number
        delta: number
        hard: boolean
        asked: number
      }
    }
  /** 「시작」을 눌렀다 — 저장됨 / 로그인으로 감 / 실패. */
  | { name: 'start_committed'; props: { outcome: 'saved' | 'login' | 'failed' } }
  /** 오늘(/hub) 구간별 구성이 보였다 — 어느 구성이 몇 번 보이는가(3막 G). */
  | { name: 'hub_band_viewed'; props: { mode: 'preschool' | 'elementary' | 'ladder' | 'track' | 'default'; transition: boolean } }
  /** 구간 카드·책·트랙 입구를 눌렀다 — 준비 중 카드도 누른 횟수로 센다. */
  | { name: 'hub_band_card_clicked'; props: { card: 'sound' | 'picture_word' | 'line_book' | 'phonics' | 'word_cards' | 'sound_play' | 'book' | 'track' | 'ladder'; ready: boolean } }
  /** 「다음 구간 화면으로 바꿀까요」 응답 — 바꿈 / 그대로 / 저장 실패. */
  | { name: 'hub_band_transition'; props: { from: 'preschool' | 'elementary' | 'middle' | 'high'; to: 'elementary' | 'middle' | 'high' | 'general'; outcome: 'accepted' | 'dismissed' | 'failed' } }
  /** 구문독해 `/reading-lab` — 끊어 읽기 동작판(지시함 3막 J). 숙달 산입 없음 — 행동 수만. */
  | { name: 'reading_lab_viewed'; props: { sentences: number } }
  | { name: 'reading_lab_action'; props: { action: 'slash' | 'unslash' | 'compare' | 'meaning' | 'next'; chunks: number } }
  /** 목적 트랙 `/track` — 목적 고르기(지시함 3막 K). */
  | { name: 'track_viewed'; props: { signed_in: boolean } }
  | { name: 'track_purpose_chosen'; props: { purpose: 'exam' | 'work' | 'travel' | 'books'; ready: boolean } }
  | {
      name: 'screen_viewed'
      props: {
        /** `SCREEN_IDS` 의 값 또는 `'other'` */
        screen: string
        group: 'main' | 'app'
        /** 목록에 있는 화면인가 — `'other'` 비율이 오르면 레지스트리가 낡은 것이다 */
        known: boolean
        adminInteraction?: 'save' | 'assemble' | 'review' | 'preview' | 'publish' | 'withdraw' | 'media_requests' | 'age_band' | 'story_request' | 'story_intake' | 'shelf_search' | 'shelf_measure' | 'check_edition' | 'submit_edition' | 'edition_review' | 'bundle_book' | 'check_bundle' | 'save_bundle' | 'submit_bundle' | 'bundle_review' | 'workbench_list' | 'workbench_open'
      }
    }


  /**
   * 구성요소 영상 재생 시작 — **영상이 실제로 보이는지**의 분모.
   *
   * 영상 공장(`packages/video-factory`)이 141개를 찍어 낼 수 있어도, **본 사람이 0 이면
   * 공급을 늘린 것일 뿐**이다(§D 공급/수요 게이트). 그래서 만든 수가 아니라 **본 수**를 센다.
   * 속성에 영상 id 를 넣지 않는 이유는 이 파일의 계약 때문이다 — id 는 자유 문자열에 가깝고
   * 앞으로 늘어난다. `kind` 는 닫힌 목록이고, 그것으로 "어떤 종류가 보이는가" 는 답할 수 있다.
   */
  | {
      name: 'video_started'
      props: {
        // 영상 종류 — `lib/video/catalog.ts` 의 `KIND_LABEL` 과 같은 목록이어야 한다.
        //   이 파일은 일부러 아무것도 import 하지 않는다(분석 계약이 홀로 서야 하므로).
        //   그래서 회귀 `video-kind-contract.test.ts` 가 두 목록을 맞대 본다 — 손으로 맞추다
        //   빠뜨리면 그 종류의 재생이 **조용히 버려진다**(수신부가 실패해도 204를 준다).
        kind:
          | 'intro'
          | 'benefit'
          | 'curriculum'
          | 'series'
          | 'type'
          | 'module'
          | 'method'
          | 'advice'
          | 'request'
        format: 'wide' | 'vertical' | 'square'
        /** 영상 길이(초). 짧은 것이 더 끝까지 보이는지 보려면 필요하다 */
        seconds: number
        /**
         * 영상 id — `manifest.json` 의 닫힌 목록. 목록 밖이면 `'other'`.
         *
         * 자유 문자열 금지 계약의 예외가 아니다 — `screen_viewed.screen` 과 같은 모양이다
         * (우리가 지은 슬러그 · 레지스트리에 실재 · 사용자 입력이 한 글자도 안 섞인다).
         * 이게 없으면 **어떤 영상이 먹히는지 영원히 모른다** — 종류별 합계만으로는
         * 62편 중 무엇을 더 만들지 못 정한다.
         */
        videoId: string
      }
    }
  /**
   * 영상을 끝까지 봤다 — **완주율**. 시작만 세면 "틀어 놓고 나갔다" 와 구분이 안 된다.
   */
  | {
      name: 'video_completed'
      props: {
        // 영상 종류 — `lib/video/catalog.ts` 의 `KIND_LABEL` 과 같은 목록이어야 한다.
        //   이 파일은 일부러 아무것도 import 하지 않는다(분석 계약이 홀로 서야 하므로).
        //   그래서 회귀 `video-kind-contract.test.ts` 가 두 목록을 맞대 본다 — 손으로 맞추다
        //   빠뜨리면 그 종류의 재생이 **조용히 버려진다**(수신부가 실패해도 204를 준다).
        kind:
          | 'intro'
          | 'benefit'
          | 'curriculum'
          | 'series'
          | 'type'
          | 'module'
          | 'method'
          | 'advice'
          | 'request'
        format: 'wide' | 'vertical' | 'square'
        seconds: number
        /**
         * 영상 id — `manifest.json` 의 닫힌 목록. 목록 밖이면 `'other'`.
         *
         * 자유 문자열 금지 계약의 예외가 아니다 — `screen_viewed.screen` 과 같은 모양이다
         * (우리가 지은 슬러그 · 레지스트리에 실재 · 사용자 입력이 한 글자도 안 섞인다).
         * 이게 없으면 **어떤 영상이 먹히는지 영원히 모른다** — 종류별 합계만으로는
         * 62편 중 무엇을 더 만들지 못 정한다.
         */
        videoId: string
      }
    }

export type PublicEventName = PublicEvent['name']

/** 동의 화면 행동 — 닫힌 열거형. 자유 문자열 · 식별자는 이 목록 밖이다. */
export const TRIAL_LINK_ACTIONS = ['claim', 'decline', 'withdraw', 'status', 'abandon'] as const
export type TrialLinkAction = (typeof TRIAL_LINK_ACTIONS)[number]

/**
 * 연결 동의 두 이벤트의 **정확한** 속성 검사 — 일반 isSafeProps(짧은 문자열 허용)보다 좁다.
 * opened 는 {} 만, action 은 { action: 열거형 } 만. 다른 키가 하나라도 있으면 거부한다. 다른 이름은 null(해당 없음).
 */
export function trialLinkPropsValid(name: string, props: unknown): boolean | null {
  if (name !== 'fit_trial_link_opened' && name !== 'fit_trial_link_action') return null
  if (props === null || typeof props !== 'object' || Array.isArray(props)) return false
  if (Object.getPrototypeOf(props) !== Object.prototype) return false
  const keys = Object.keys(props)
  if (name === 'fit_trial_link_opened') return keys.length === 0
  const action = (props as Record<string, unknown>)['action']
  return keys.length === 1 && keys[0] === 'action' && (TRIAL_LINK_ACTIONS as readonly unknown[]).includes(action)
}

/**
 * 허용 이벤트 이름 — 런타임 검사용(타입은 빌드 후 사라진다).
 *
 * ⚠️ **`Record<PublicEventName, true>` 로 적는다. 배열 리터럴로 적지 않는다.**
 *    `readonly PublicEventName[]` 는 **빠진 이름을 잡아 주지 않는다** — 배열은 전수를
 *    요구하지 않기 때문이다. 그래서 유니온에는 있는데 이 목록에는 없는 이벤트가 생기고,
 *    `track()` 은 목록에 없으면 **조용히 버린다**(운영 빌드에서는 console.error 도 안 나온다).
 *
 *    2026-08-30 실측으로 실제로 그 일이 있었다 — `fit_worksheet_printed` 가 유니온에만 있고
 *    이 목록에 없어 **한 건도 전송되지 않고 있었다.** 하필 이 파일이 스스로 그 이벤트를
 *    "가입보다 강한 의도 신호" 라고 적어 둔, 교사 채널(CAC 0)의 핵심 신호다.
 *
 *    Record 로 적으면 이름을 하나라도 빠뜨렸을 때 **타입 검사가 막는다.**
 */
const EVENT_REGISTRY: Record<PublicEventName, true> = {
  kids_viewed: true,
  course_viewed: true,
  course_action: true,
  kids_action: true,
  csat_summary_opened: true,
  csat_summary_explored: true,
  fit_viewed: true,
  fit_analyzed: true,
  fit_shared: true,
  fit_share_opened: true,
  fit_signup_clicked: true,
  fit_worksheet_printed: true,
  fit_level_moved: true,
  fit_sheet_opened: true,
  fit_trial_opened: true,
  fit_trial_answered: true,
  fit_trial_link_opened: true,
  fit_trial_link_action: true,
  landing_viewed: true,
  landing_cta_clicked: true,
  catalog_viewed: true,
  volume_previewed: true,
  landing_demo_moved: true,
  landing_section_reached: true,
  hub_promo_clicked: true,
  wayfinder_opened: true,
  wayfinder_cta_clicked: true,
  hub_cause_clicked: true,
  csat_evidence_opened: true,
  csat_atlas_scoped: true,
  csat_plan_speed_set: true,
  csat_trap_opened: true,
  csat_space_scoped: true,
  csat_space_opened: true,
  csat_lecture_played: true,
  csat_lecture_ended: true,
  csat_session_started: true,
  csat_session_explained: true,
  csat_paper_read: true,
  csat_paper_view_changed: true,
  csat_overview_action: true,
  csat_home_viewed: true,
  csat_resume_clicked: true,
  csat_review_started: true,
  csat_review_done: true,
  csat_review_scheduled: true,
  csat_principle_saved: true,
  csat_transfer_submitted: true,
  csat_judge_submitted: true,
  csat_judge_skipped: true,
  csat_bundle_step: true,
  csat_process_step: true,
  csat_root_selected: true,
  csat_transfer_link_opened: true,
  csat_contrast_viewed: true,
  csat_path_chosen: true,
  csat_item_back: true,
  csat_dx_viewed: true,
  csat_dx_attempt_saved: true,
  csat_map_viewed: true,
  csat_meaning_unit_selected: true,
  csat_meaning_depth_changed: true,
  csat_meaning_relation_opened: true,
  csat_meaning_whole_traced: true,
  csat_meaning_bridge_followed: true,
  csat_map_node_opened: true,
  csat_map_goal_set: true,
  csat_map_task_toggled: true,
  csat_goal_basis_chosen: true,
  csat_goal_target_set: true,
  csat_goal_sheet_saved: true,
  csat_goal_plan_saved: true,
  csat_goal_plan_kept: true,
  csat_guide_film: true,
  csat_imprint: true,
  csat_guide_sheet_scene: true,
  csat_guide_first_action: true,
  csat_guide_next_step: true,
  csat_guide_card_step: true,
  csat_guide_lesson_next: true,
  csat_guide_lecture: true,
  csat_guide_round: true,
  csat_guide_engine_off: true,
  csat_goal_check_resolved: true,
  csat_goal_bank_product_added: true,
  csat_goal_bank_lesson_started: true,
  csat_goal_bank_lesson_finished: true,
  csat_goal_short_check_started: true,
  csat_goal_short_check_ended: true,
  csat_goal_short_check_method: true,
  csat_workspace_opened: true,
  csat_workspace_suggestion_applied: true,
  csat_factory_dcp_opened: true,
  csat_factory_dcp_submitted: true,
  csat_factory_dcp_returned: true,
  csat_factory_dcp_requested: true,
  csat_source_lesson_reflected: true,
  story_catalog_viewed: true,
  story_reader_action: true,
  curriculum_viewed: true,
  curriculum_rung_opened: true,
  curriculum_band_clicked: true,
  play_kid_viewed: true,
  play_kid_action: true,
  play_clip_check: true,
  play_stem_step: true,
  play_decode_check_opened: true,
  play_decode_check_done: true,
  phonics_viewed: true,
  phonics_board_action: true,
  start_viewed: true,
  start_step: true,
  start_placed: true,
  start_committed: true,
  hub_band_viewed: true,
  hub_band_card_clicked: true,
  hub_band_transition: true,
  reading_lab_viewed: true,
  reading_lab_action: true,
  track_viewed: true,
  track_purpose_chosen: true,
  screen_viewed: true,
  video_started: true,
  video_completed: true,
  growth_today_action: true,
  growth_more_toggled: true,
}

export const ALLOWED_EVENTS: readonly PublicEventName[] = Object.keys(
  EVENT_REGISTRY,
) as PublicEventName[]

/** 러닝 워드 수 → 버킷. 원본 숫자를 그대로 보내지 않는 이유는 필요하지 않기 때문이다. */
export function sizeBucket(totalTokens: number): 'xs' | 's' | 'm' | 'l' | 'xl' {
  if (totalTokens < 150) return 'xs'
  if (totalTokens < 400) return 's'
  if (totalTokens < 900) return 'm'
  if (totalTokens < 2000) return 'l'
  return 'xl'
}

/** 해석률 → 10% 단위 정수(0~10). */
export function resolvedDecile(resolvedShare: number): number {
  if (!Number.isFinite(resolvedShare)) return 0
  return Math.max(0, Math.min(10, Math.round(resolvedShare * 10)))
}

/**
 * 속성이 전송해도 되는 형태인지 확인한다 — **마지막 방어선**.
 *
 * 타입은 빌드 후 사라지므로, 실수로 문자열이 섞여 들어오면 런타임에는 아무도 안 막는다.
 * 여기서 값의 **종류**를 검사한다: 숫자·불리언·null 은 통과, 문자열은 **짧은 열거형만** 통과.
 * 지문 조각은 반드시 길거나 공백을 포함하므로 이 검사에 걸린다.
 */
export function isSafeProps(props: unknown): boolean {
  if (props === null || typeof props !== 'object' || Array.isArray(props)) return false
  if ('adminInteraction' in props && !['save', 'assemble', 'review', 'preview', 'publish', 'withdraw', 'media_requests', 'age_band', 'story_request', 'story_intake', 'shelf_search', 'shelf_measure', 'check_edition', 'submit_edition', 'edition_review', 'bundle_book', 'check_bundle', 'save_bundle', 'submit_bundle', 'bundle_review', 'workbench_list', 'workbench_open'].includes(String((props as Record<string, unknown>).adminInteraction))) return false

  // ⚠️ 예전에는 `Object.values` 만 봤다 — **키 이름과 개수는 아무도 안 봤다.**
  //    그래서 4MB 짜리 키 하나를 실어 보내면 값 검사를 통과하고 그대로 jsonb 에 저장됐다.
  //    이 라우트는 가드가 없는 공개 쓰기 경로라 키도 값과 같은 기준으로 막아야 한다.
  //    실제 이벤트의 속성은 3~5개이고 이름은 `resolved_decile` 처럼 짧다.
  const keys = Object.keys(props as Record<string, unknown>)
  if (keys.length > 12) return false
  for (const key of keys) {
    if (key.length > 40 || /\s/.test(key)) return false
  }

  for (const value of Object.values(props as Record<string, unknown>)) {
    if (value === null || typeof value === 'number' || typeof value === 'boolean') continue
    if (typeof value === 'string') {
      // 열거형 값만 허용 — 24자 이내 · 공백 없음. 지문 조각은 둘 중 하나에 반드시 걸린다.
      if (value.length <= 24 && !/\s/.test(value)) continue
      return false
    }
    return false
  }
  return true
}

/** Kids/Course events never accept names, profile ids, transcripts or arbitrary strings. */
export function kidsPropsValid(name: string, props: unknown): boolean | null {
  if (name !== 'kids_viewed' && name !== 'kids_action' && name !== 'course_viewed' && name !== 'course_action') return null
  if (!props || typeof props !== 'object' || Array.isArray(props)) return false
  const values = props as Record<string, unknown>
  if (name === 'course_viewed' && 'surface' in values) return Object.keys(values).length === 2 && ['map', 'growth'].includes(String(values.surface)) && typeof values.enrolled === 'boolean'
  if (name === 'course_action' && 'surface' in values) return Object.keys(values).length === 2 && ['map', 'growth'].includes(String(values.surface)) && ['unit', 'evidence', 'continue', 'catalog'].includes(String(values.action))
  if (name === 'course_viewed') return Object.keys(values).length === 2 && typeof values.enrolled === 'boolean' && typeof values.priority === 'string' && ['plan', 'course', 'unavailable'].includes(values.priority)
  if (name === 'course_action') return Object.keys(values).length === 2 && typeof values.action === 'string' && ['register', 'open', 'next', 'pause', 'skip'].includes(values.action) && typeof values.budget === 'number' && [20, 40, 60].includes(values.budget)
  if (name === 'kids_viewed') return Object.keys(values).length === 1 && ['home', 'course', 'complete', 'offline'].includes(String(values.surface))
  return Object.keys(values).length === 2 && ['start', 'resume', 'listen', 'answer', 'advance', 'exit', 'adult_open', 'profile_preview', 'complete', 'room_open', 'room_buy', 'room_equip', 'guardian_report', 'guardian_limit', 'device_open', 'device_sound', 'device_record', 'device_replay', 'device_install', 'space_open', 'map_open', 'assessment_open', 'guardian_schedule', 'guardian_preview', 'guardian_accessibility', 'guardian_notifications', 'guardian_worksheets', 'guardian_export', 'magazine_open', 'magazine_select', 'chant_select', 'story_select', 'free_choice_open', 'free_choice_select', 'challenge_open', 'challenge_complete', 'read_aloud_open', 'read_aloud_replay', 'offline_prepare', 'offline_unlock', 'offline_sync', 'guardian_account', 'friends_open', 'review_listen', 'once_more', 'word_find_open', 'chant_sing', 'letter_play_open', 'open_video_open', 'open_video_right', 'open_video_retry', 'open_video_complete', 'scene_shown', 'scene_late', 'scene_art', 'scene_wrong', 'scene_story'].includes(String(values.action)) && ['none', 'listen', 'trace', 'initial', 'repeat', 'book', 'listen-order', 'listen-color', 'listen-find', 'sound-compare', 'listen-move', 'picture-card', 'picture-match', 'word-find', 'word-bingo', 'chant', 'final', 'case-match', 'missing-letter', 'letter-tiles', 'spell-pick', 'sentence-picture', 'rhyme-match', 'read-pick', 'scene-order', 'sentence-blank', 'odd-one-out', 'word-change', 'sentence-build', 'read-match', 'word-sort', 'sight-pop', 'initial-sort', 'learned-listen', 'learned-read', 'learned-say', 'minimal-pair', 'listen-story', 'read-alone', 'listen-read', 'say-picture', 'say-frame', 'write-picture', 'write-frame'].includes(String(values.activity))
}
