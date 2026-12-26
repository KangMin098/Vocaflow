// apps/web/src/lib/play-content/motto.ts
/**
 * everyEn Play 네 모습 기준(정본 docs/vocaflow-2.0/PLAY_MOTTO_DESIGN.md) — 공용 계약.
 * 다른 갈래(기록·계단·활동 틀·오늘의 책·화면·보호자·어드민)는 이 파일의 값만 본다.
 * 수치는 모두 「출발값」(§3·§4·§8) — 아이 검증 뒤 여기 한 곳에서 조정한다.
 */

export type MottoSkill = 'listen' | 'read' | 'speak' | 'write'
export const MOTTO_SKILLS: readonly MottoSkill[] = ['listen', 'read', 'speak', 'write']
export type Stair = 1 | 2 | 3 | 4 | 5 | 6
export const STAIRS: readonly Stair[] = [1, 2, 3, 4, 5, 6]

/** §12.1 계단 이름 — 여섯 계단(스스로 근거). 활동 누적 다섯 단계(growth.ts STAGE_AT)의 이름과는 따로다. */
export const STAIR_NAMES: Record<Stair, string> = { 1: '씨앗', 2: '새싹', 3: '줄기', 4: '잎', 5: '꽃', 6: '열매' }
/** 화면·리포트 표기: 「3계단 · 줄기」. */
export const stairLabel = (stair: Stair) => `${stair}계단 · ${STAIR_NAMES[stair]}`
/** 아이 화면에 보이는 계단 이름(영어) — 한국어 stairLabel 은 화면 읽기·보호자용(방법 정렬 3차 §5). */
export const STAIR_NAMES_EN: Record<Stair, string> = { 1: 'Seed', 2: 'Sprout', 3: 'Stem', 4: 'Leaf', 5: 'Flower', 6: 'Fruit' }
export const stairLabelEn = (stair: Stair) => `Step ${stair} · ${STAIR_NAMES_EN[stair]}`

/** §1 모토 — 모습마다 한 문장 정의와 세는 것. */
export const MOTTO: Record<MottoSkill, { title: string; line: string; counts: string; notCounted: string }> = {
  listen: { title: '듣고 이해하는 아이', line: '처음 듣는 영어를 한 번 듣고 뜻을 안다', counts: '처음 듣는 낱말·문장·이야기에서 도움 없이 낸 첫 응답', notCounted: '다시 듣고 맞힌 것, 들은 횟수' },
  read: { title: '영어책을 읽는 아이', line: '처음 보는 영어책을 읽어 주는 소리 없이 읽고 내용을 안다', counts: '「혼자 읽기」로 끝까지 읽고 내용 질문에 낸 첫 응답', notCounted: '읽어 주기로 넘긴 책, 넘긴 쪽수' },
  speak: { title: '영어로 말하는 아이', line: '따라 할 소리 없이 그림이나 질문을 보고 자기 문장을 말한다', counts: '모범 소리가 나오지 않은 상태에서 한 말 중 확인된 것', notCounted: '따라 말하기, 소리 내어 읽기' },
  write: { title: '영어로 쓰는 아이', line: '베낄 글 없이 그림이나 질문을 보고 자기 문장을 쓴다', counts: '모범 글이 화면에 없는 상태에서 쓴 문장 중 맞는 것', notCounted: '따라 쓰기, 베껴 쓰기' },
}

/** §4 여섯 계단 — 계단이 오를 때 「이제 할 수 있는 일」 문장 그대로 쓴다. */
export const STAIR_CAN_DO: Record<Stair, Record<MottoSkill, string>> = {
  1: { listen: '배운 낱말을 듣고 그림을 고른다', read: '그림책을 들으며 그림에서 뜻을 찾는다', speak: '낱말을 듣고 따라 말한다', write: '선과 모양을 긋는다' },
  2: { listen: '짧은 지시를 듣고 한다', read: '글자 이름과 소리를 안다', speak: '그림을 보고 낱말을 말한다', write: '대문자·소문자를 쓴다' },
  3: { listen: '처음 듣는 한 문장을 듣고 그림을 고른다', read: '처음 보는 규칙 낱말을 읽고 그림을 고른다', speak: '그림 두세 개를 보고 낱말을 이어 말한다', write: '그림을 보고 낱말을 쓴다' },
  4: { listen: '두세 문장을 듣고 그림 순서를 놓는다', read: '한 문장을 읽고 그림을 고른다', speak: '문장 틀에 낱말을 바꿔 한 문장을 말한다', write: '문장 틀에 낱말을 바꿔 한 문장을 쓴다' },
  5: { listen: '처음 듣는 이야기를 그림과 함께 듣고 질문에 답한다', read: '그 유닛의 읽기책을 혼자 읽고 질문에 답한다', speak: '질문을 듣고 한 문장으로 답한다', write: '그림을 보고 틀 없이 한 문장을 쓴다' },
  6: { listen: '처음 듣는 이야기를 그림 없이 듣고 질문에 답한다', read: '처음 보는 그림책을 혼자 읽고 질문에 답한다', speak: '읽은 이야기를 그림을 보며 세 문장으로 다시 말한다', write: '그림과 질문을 보고 세 문장을 쓴다' },
}

/** §4 「준비」 계단 — 이 계단에서는 스스로 근거를 쌓지 않는다(말하기 1, 쓰기 1~2). */
export const READY_STAIRS: Record<MottoSkill, readonly Stair[]> = { listen: [], read: [], speak: [1], write: [1, 2] }
export const isReadyStair = (skill: MottoSkill, stair: Stair) => READY_STAIRS[skill].includes(stair)

/** §4 계단 오르기 출발값. 듣기·읽기 = 과제 수 + 첫 응답 정답률, 말하기·쓰기 = 확인된 산출 수. */
export const STAIR_RULE = { minTasks: 10, minRate: 0.7, minConfirmed: 10 } as const

/** §3 졸업 출발값 — 과제 3개 중 2개, 세 번 중 두 번. */
export const GRADUATION = { questions: 3, passQuestions: 2, attempts: 3, passAttempts: 2, retellPictures: 3, writeSentences: 3, readWords: [80, 150] as const, listenSentences: [8, 10] as const } as const

/** §8.3 적합도 — 오늘의 책 95%, 혼자 읽기 근거 98%. */
export const COVERAGE = { today: 0.95, independent: 0.98 } as const

/** §8.2 레벨(섬) 하나의 최소 재고. */
export const MIN_INVENTORY = { central: 6, today: 45, listenSets: 30, outputTasks: 60 } as const
export type InventoryKey = keyof typeof MIN_INVENTORY

/** §7.2 낱말 이정표(계획 낱말 1,597까지). */
export const WORD_MILESTONES_MOTTO: readonly number[] = [10, 30, 60, 100, 150, 200, 300, 450, 600, 800, 1000, 1300, 1600]

/** 응답 한 건의 「스스로」 근거 여부 — §7.1: 둘 다 참일 때만. */
export type MottoFlags = { independent?: boolean; unseen?: boolean; stair?: Stair }
export const countsAsIndependent = (flags: MottoFlags) => flags.independent === true && flags.unseen === true

/** §6 책 한 권 = 네 기능의 재료. 선택 키 — 없으면 그 재료가 없는 것. */
export type BookQuestion = {
  promptAudio: string; prompt?: string; choices: { image: string; imageAlt: string }[]; answer: string
  /** 읽어 주기 층 질문만(16차): read_aloud.questions 안 위치와 보기마다의 원래 삽화 번호 — 서버 함수가 이 값으로 판정한다. 화면에는 보내지 않는다. */
  layer?: { index: number; choices: number[] }
}
export type BookMaterials = {
  /** 낭독 소리(자체 음성) — 쪽마다. StoryWeaver Readalong 음성 금지. */
  narration?: { page: number; audio: string; set?: 'clear' | 'story'; sha256?: string; seconds?: number; sentence_starts?: { sentence: string; start: number }[]; model?: string | null; style?: string | null }[]
  /** 쪽별 글과 낱말. */
  page_words?: { page: number; text: string; words: string[] }[]
  /** 내용 질문 3개(사람 검수 뒤). */
  questions?: BookQuestion[]
  /** 다시 말하기 그림 3장과 장면별 핵심 낱말. */
  retell?: { image: string; imageAlt: string; keywords: string[] }[]
  /** 문형 1~2개와 자리별 낱말. */
  patterns?: { frame: string; slot: string[] }[]
  /** 허용 문장 목록(쓰기 5~6). */
  allowed_sentences?: string[]
  /** 보호자 한 줄. */
  guardian?: { talkKo?: string; missionKo?: string }
  /** 섬(1~6). DB 열이 없어 elements 안에 둔다. */
  level?: number
}
export type MaterialKey = 'narration' | 'page_words' | 'questions' | 'retell' | 'patterns' | 'allowed_sentences' | 'guardian'
export const CENTRAL_MATERIALS: readonly MaterialKey[] = ['narration', 'page_words', 'questions', 'retell', 'patterns', 'allowed_sentences', 'guardian']
export const TODAY_MATERIALS: readonly MaterialKey[] = ['narration', 'page_words', 'questions']

const nonEmpty = (value: unknown) => Array.isArray(value) ? value.length > 0 : !!value && typeof value === 'object' && Object.values(value as object).some(item => typeof item === 'string' && item.trim().length > 0)
function present(materials: BookMaterials, key: MaterialKey): boolean {
  switch (key) {
    case 'questions': return (materials.questions?.length ?? 0) >= GRADUATION.questions && materials.questions!.every(q => q.choices.length >= 2 && q.choices.length <= 4 && q.choices.some(c => c.image === q.answer))
    case 'retell': return (materials.retell?.length ?? 0) === GRADUATION.retellPictures && materials.retell!.every(scene => scene.keywords.length > 0)
    case 'patterns': return (materials.patterns?.length ?? 0) >= 1 && materials.patterns!.length <= 2 && materials.patterns!.every(p => p.frame.includes('___') && p.slot.length > 0)
    default: return nonEmpty(materials[key])
  }
}

/** 중심 이야기 = 일곱 재료 모두, 오늘의 책 = 소리·글·질문. */
export function materialReadiness(materials: BookMaterials): { central: boolean; today: boolean; missing: MaterialKey[] } {
  const missing = CENTRAL_MATERIALS.filter(key => !present(materials, key))
  return { central: missing.length === 0, today: TODAY_MATERIALS.every(key => !missing.includes(key)), missing }
}
