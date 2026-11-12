// apps/web/src/lib/learning/measurement-contract.ts
//
// R0 VG-L3-A2-01 · A2-02 — 4 기능 타입(어휘 · 문장 · 읽기 · 듣기)의 측정 계약(순수 · 타입).
//   각 타입마다 「입력 → 채점 → 숙달 산입」을 따로 정의하고, 재생 · 노출(강의 시청 · 정답 열람 · 다시 듣기 · 카드 넘기기)은
//   **수행 · 숙달 신호가 아니다**를 한 표로 고정한다. 실제 집계 코드(srs/rating-mapper · dictation/targets ·
//   csat/bridge/activity-meaning)가 이 계약을 지키는지는 `__tests__/measurement-contract.test.ts` 가 단언한다.
//   새 DB · 새 이벤트 없음. 효과(학습 성과 향상) 주장은 이 계약의 범위가 아니다.

export type SkillType = 'vocabulary' | 'sentence' | 'reading' | 'listening'

/** 숙달 · 연습 성과에 들어가는 신호 */
export type PerformanceSignal =
  | 'graded_recall'          // 어휘: 자가판정/자동채점 인출(Flashcard · WordVault StudyMode · SpellForge)
  | 'graded_sentence_answer' // 문장: ScriptQuiz 빈칸 · 문장 단위 정오
  | 'server_graded_item'     // 읽기: 서버 채점 문항 응답(learning_task_attempts · article_practice_receipt)
  | 'graded_transcription'   // 듣기: 받아쓰기 정렬 채점 · 타깃 낱말 등급

/** 재생 · 노출 — 기록은 남을 수 있어도 성과 · 숙달에는 절대 산입하지 않는다 */
export type ExposureSignal =
  | 'card_viewed'
  | 'answer_revealed'
  | 'lecture_viewed'
  | 'explanation_viewed'
  | 'audio_replay'
  | 'results_relisten'
  | 'game_play'

export interface SkillMeasurementContract {
  skill: SkillType
  /** 학습자가 내는 입력 */
  input: string
  /** 채점 주체와 규칙 */
  scoring: string
  /** 숙달 산입 규칙 */
  masteryCredit: string
  performance: readonly PerformanceSignal[]
  exposure: readonly ExposureSignal[]
  /** 계약을 구현하는 집계 코드 */
  implementedBy: readonly string[]
}

export const MEASUREMENT_CONTRACTS: Readonly<Record<SkillType, SkillMeasurementContract>> = {
  vocabulary: {
    skill: 'vocabulary',
    input: '낱말 인출(뜻 회상 자가판정 · 철자 생성)',
    scoring: 'Flashcard/WordVault 자가판정 1~5 → FSRS · SpellForge 정답·힌트·오류 → FSRS(오답 = Again, 힌트·오류는 등급을 낮출 뿐 올리지 않음)',
    masteryCredit: 'FSRS 복습 결과만 기억 상태(R(t))를 바꾼다. 카드 보기 · 정답 보기는 복습이 아니다.',
    performance: ['graded_recall'],
    exposure: ['card_viewed', 'answer_revealed', 'game_play'],
    implementedBy: ['lib/srs/rating-mapper.ts#studyRatingToFsrs', 'lib/srs/rating-mapper.ts#spellforgeResultToRating'],
  },
  sentence: {
    skill: 'sentence',
    input: '문장 안 빈칸 · 문장 단위 선택 응답',
    scoring: 'ScriptQuiz 정오 + 응답 시간 → FSRS(오답은 시간과 무관하게 Again)',
    masteryCredit: '채점된 문장 응답만. 해설 · 정답 보기는 산입하지 않는다.',
    performance: ['graded_sentence_answer'],
    exposure: ['answer_revealed', 'explanation_viewed', 'game_play'],
    implementedBy: ['lib/srs/rating-mapper.ts#scriptquizResultToRating'],
  },
  reading: {
    skill: 'reading',
    input: '지문 기반 문항 선택(R0 읽기 과제)',
    scoring: '서버 채점(정답 키는 클라이언트에 없음) → 피드백 · 영수증',
    masteryCredit: '도움 없는 첫 독립 시도만 독립 판단 근거. 정답 열람 · 강의 시청은 수행이 아니며, 해설 뒤 확인은 도움 받은 수행이다.',
    performance: ['server_graded_item'],
    exposure: ['lecture_viewed', 'answer_revealed', 'explanation_viewed'],
    implementedBy: ['lib/csat/bridge/activity-meaning.ts#meaningOfExposure', 'lib/csat/bridge/activity-meaning.ts#meaningOfAttempt'],
  },
  listening: {
    skill: 'listening',
    input: '들은 문장 받아쓰기',
    scoring: '정렬 채점(정확도) + 타깃 낱말 FSRS 등급 — 다시 듣기 · 힌트는 등급을 낮출 뿐 올리지 않고, 정답 보기(힌트 4) = Again',
    masteryCredit: '채점된 받아쓰기만. 결과 화면 「다시 듣기」는 어떤 기록도 쓰지 않는다.',
    performance: ['graded_transcription'],
    exposure: ['audio_replay', 'results_relisten', 'answer_revealed'],
    implementedBy: ['lib/dictation/targets.ts#evaluateTargets', 'lib/dictation/results-relisten.ts'],
  },
}

export type MeasurementSignal = PerformanceSignal | ExposureSignal

const PERFORMANCE = new Set<string>(Object.values(MEASUREMENT_CONTRACTS).flatMap((c) => [...c.performance]))

/** 이 신호가 해당 타입의 연습 성과 · 숙달에 산입되는가. 재생 · 노출은 언제나 false. 계약 밖 신호도 false. */
export function countsTowardMastery(skill: SkillType, signal: MeasurementSignal): boolean {
  return (MEASUREMENT_CONTRACTS[skill].performance as readonly string[]).includes(signal)
}

/** 신호의 종류 — 성과 신호 목록에 없는 것은 모두 노출로 본다(닫힌 기본값) */
export function signalKind(signal: MeasurementSignal): 'performance' | 'exposure' {
  return PERFORMANCE.has(signal) ? 'performance' : 'exposure'
}
