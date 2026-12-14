// apps/web/src/lib/play-content/graduation.ts
/**
 * everyEn Play 졸업 평가 — 순수 엔진(PLAY_MOTTO_DESIGN §3 · §7.3 · §10).
 * - 한 번의 평가 = 네 과제(듣기·읽기·말하기·쓰기). 과제마다 통과/미통과를 서버가 첫 응답으로만 정한다.
 * - 한 모습은 세 번 중 두 번 통과하면 지나간다. 세 번은 서로 다른 날(Asia/Seoul)이어야 한다.
 * - 재료는 그 아이가 한 번도 만나지 않은 것만(재료 열쇠가 receipt-response 의 열쇠와 같은 꼴).
 * - 평가는 네 계단이 모두 6일 때만 열린다.
 * 모든 수치는 GRADUATION 의 「출발값」이다. 이 결과를 시험 등급·CEFR 이름으로 바꿔 말하지 않는다(§3 · §10).
 * 시계는 읽지 않는다 — now 는 항상 주입한다.
 */
import type { KidsPicture } from '@/components/kids/contracts'
import { GRADUATION, COVERAGE, MOTTO_SKILLS, type MottoSkill } from './motto'

export type GraduationQuestion = { id: string; promptAudio: string; choices: KidsPicture[]; answer: string }
export const WRITE_STARTERS = ['First', 'Then', 'At the end'] as const
export type WriteStarter = (typeof WRITE_STARTERS)[number]

export interface GraduationMaterialSet {
  id: string
  /**
   * 검수 상태. 'reviewed' 인 세트만 실제 졸업 평가에 쓴다.
   * 'draft' 는 어드민 미리보기에서만 돈다(기록은 미리보기로 표시되고 아이의 졸업 판정에 들어가지 않는다).
   */
  status: 'draft' | 'reviewed'
  note: string
  listen: { storyAudio: string; sentences: string[]; questions: GraduationQuestion[] }
  read: { pages: { image: string; imageAlt: string; text: string; audio: string }[]; coverage: number; questions: GraduationQuestion[] }
  speak: { scenes: { image: string; imageAlt: string; keywords: string[] }[] }
  write: { picture: KidsPicture; question: string; questionAudio: string; sentences: { starter: WriteStarter; pieces: string[]; shown: number[]; allowed: string[] }[] }
}

const wordCount = (text: string) => text.split(/\s+/).filter(word => /[a-z]/i.test(word)).length

/** 세트가 §3 표의 꼴을 갖췄는지. 빈 배열이면 갖춘 것. 검수와는 별개다(꼴이 맞아도 사람 검수 전엔 draft). */
export function materialProblems(set: GraduationMaterialSet): string[] {
  const problems: string[] = []
  const [minS, maxS] = GRADUATION.listenSentences, [minW, maxW] = GRADUATION.readWords
  const questionsOk = (questions: GraduationQuestion[]) => questions.length === GRADUATION.questions && questions.every(q => q.choices.length >= 2 && q.choices.length <= 4 && q.choices.some(c => c.image === q.answer))
  if (set.listen.sentences.length < minS || set.listen.sentences.length > maxS) problems.push('listen-sentences')
  if (!questionsOk(set.listen.questions)) problems.push('listen-questions')
  const words = set.read.pages.reduce((sum, page) => sum + wordCount(page.text), 0)
  if (words < minW || words > maxW) problems.push('read-words')
  if (!(set.read.coverage >= COVERAGE.today)) problems.push('read-coverage')
  if (!questionsOk(set.read.questions)) problems.push('read-questions')
  if (set.speak.scenes.length !== GRADUATION.retellPictures || set.speak.scenes.some(scene => scene.keywords.length === 0)) problems.push('speak-scenes')
  const s = set.write.sentences
  if (s.length !== GRADUATION.writeSentences || s.some((item, index) => item.starter !== WRITE_STARTERS[index] || item.allowed.length === 0 || item.allowed.some(line => !line.startsWith(item.starter + ' ')))) problems.push('write-sentences')
  return problems
}

/** 실제 평가에 쓸 수 있는 세트: 사람 검수 완료 + 꼴이 맞음. */
export const runnableForReal = (set: GraduationMaterialSet) => set.status === 'reviewed' && materialProblems(set).length === 0

/** 재료 열쇠 — receipt-response.activityMaterial 과 같은 꼴(story:<소리>)이라 활동에서 들은 이야기 소리도 「본 재료」로 잡힌다. */
export function materialKeys(set: GraduationMaterialSet): string[] {
  return [`graduation:${set.id}`, `story:${set.listen.storyAudio}`, ...set.read.pages.map(page => `story:${page.audio}`)]
}

/** 본 재료 집합을 펼친다: 'story:a|b' 꼴(혼자 읽기 영수증)을 쪽 소리 하나씩으로도 넣는다. */
export function expandSeen(seen: Iterable<string>): Set<string> {
  const out = new Set<string>()
  for (const key of seen) {
    out.add(key)
    if (key.startsWith('story:') && key.includes('|')) for (const part of key.slice(6).split('|')) out.add(`story:${part}`)
  }
  return out
}

/** 그 아이가 만나지 않은 첫 세트. 이전 졸업 시도에 쓴 세트도 본 것이다. 본 기록을 못 읽었으면(null) 고르지 않는다. */
export function pickUnseenSet(sets: readonly GraduationMaterialSet[], seen: Iterable<string> | null, usedSetIds: readonly string[]): GraduationMaterialSet | null {
  if (!seen) return null
  const all = expandSeen(seen)
  for (const id of usedSetIds) all.add(`graduation:${id}`)
  return sets.find(set => materialKeys(set).every(key => !all.has(key))) ?? null
}

/** 서버가 받는 첫 응답. 듣기·읽기 = 질문마다 첫 선택(그림 경로), 말하기 = 장면마다 확인 여부(§7.3), 쓰기 = 문장마다 첫 낱말 배열. */
export interface GraduationResponses {
  listen: { independent: boolean; first: string[][] }
  read: { independent: boolean; first: string[][] }
  speak: { confirmed: boolean[] }
  write: { first: string[][] }
}
export type GraduationResults = Record<MottoSkill, boolean>

export class GraduationInputError extends Error { constructor() { super('Invalid graduation response') } }

const choiceAnswers = (questions: GraduationQuestion[], first: unknown): number => {
  if (!Array.isArray(first) || first.length !== questions.length) throw new GraduationInputError()
  let right = 0
  first.forEach((response, index) => {
    if (!Array.isArray(response) || response.length !== 1 || typeof response[0] !== 'string' || !questions[index].choices.some(choice => choice.image === response[0])) throw new GraduationInputError()
    if (response[0] === questions[index].answer) right += 1
  })
  return right
}

/**
 * 네 과제 채점(§3 표). 첫 응답만 본다.
 * - 듣기: 한 번만 들었고(independent) 질문 3개 중 2개 이상 첫 응답 정답.
 * - 읽기: 읽어 주기 없이(independent) 같은 기준.
 * - 말하기: 세 장면 모두 확인됨(인식기가 알아들었거나 보호자 「들었어요」 — §7.3). 「말해 봄」만이면 미통과.
 * - 쓰기: 세 문장 모두 첫 응답이 그 문장의 허용 목록에 있고 시작말로 시작.
 */
export function gradeGraduation(set: GraduationMaterialSet, responses: GraduationResponses): GraduationResults {
  if (!responses || typeof responses !== 'object') throw new GraduationInputError()
  const { listen, read, speak, write } = responses
  if (typeof listen?.independent !== 'boolean' || typeof read?.independent !== 'boolean') throw new GraduationInputError()
  const listenRight = choiceAnswers(set.listen.questions, listen.first)
  const readRight = choiceAnswers(set.read.questions, read.first)
  if (!Array.isArray(speak?.confirmed) || speak.confirmed.length !== set.speak.scenes.length || speak.confirmed.some(value => typeof value !== 'boolean')) throw new GraduationInputError()
  if (!Array.isArray(write?.first) || write.first.length !== set.write.sentences.length) throw new GraduationInputError()
  const writeOk = write.first.map((response, index) => {
    const item = set.write.sentences[index]
    if (!Array.isArray(response) || response.length > item.pieces.length || response.some(piece => typeof piece !== 'string' || !item.pieces.includes(piece))) throw new GraduationInputError()
    const line = response.join(' ')
    return line.startsWith(item.starter + ' ') && item.allowed.includes(line)
  })
  return {
    listen: listen.independent && listenRight >= GRADUATION.passQuestions,
    read: read.independent && readRight >= GRADUATION.passQuestions,
    speak: speak.confirmed.length === GRADUATION.retellPictures && speak.confirmed.every(Boolean),
    write: writeOk.length === GRADUATION.writeSentences && writeOk.every(Boolean),
  }
}

export interface GraduationAttempt { id: string; childId: string; setId: string; day: string; at: string; results: GraduationResults; preview: boolean }

/** Asia/Seoul 달력 날짜(YYYY-MM-DD). 서울은 서머타임이 없어 +9시간 고정. */
export function seoulDay(now: Date): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10)
}

export type StartCheck = { ok: true; attemptNo: number } | { ok: false; reason: 'done' | 'same-day' }

/** 새 시도를 시작할 수 있나: 실제 시도는 3번까지, 하루 한 번. 미리보기 시도는 세지 않는다. 모두 지나갔으면 더 볼 필요가 없다. */
export function canStartAttempt(attempts: readonly GraduationAttempt[], now: Date): StartCheck {
  const real = attempts.filter(item => !item.preview)
  const outcome = graduationOutcome(real)
  if (real.length >= GRADUATION.attempts || MOTTO_SKILLS.every(skill => outcome[skill].decided)) return { ok: false, reason: 'done' }
  if (real.some(item => item.day === seoulDay(now))) return { ok: false, reason: 'same-day' }
  return { ok: true, attemptNo: real.length + 1 }
}

export type SkillOutcome = { passes: number; attempts: number; passed: boolean; decided: boolean }

/**
 * 모습마다 결과. 서로 다른 날의 실제 시도만 센다(같은 날 두 번째 이후는 버린다 — 저장 경로가 막아도 한 번 더 지킨다).
 * passed = 두 번 이상 통과. decided = 지나갔거나 남은 시도로 두 번을 채울 수 없을 때.
 */
export function graduationOutcome(attempts: readonly GraduationAttempt[]): Record<MottoSkill, SkillOutcome> {
  const days = new Set<string>()
  const counted = [...attempts].filter(item => !item.preview).sort((a, b) => a.at.localeCompare(b.at)).filter(item => { if (days.has(item.day)) return false; days.add(item.day); return true }).slice(0, GRADUATION.attempts)
  return Object.fromEntries(MOTTO_SKILLS.map(skill => {
    const passes = counted.filter(item => item.results[skill]).length
    const passed = passes >= GRADUATION.passAttempts
    const decided = passed || passes + (GRADUATION.attempts - counted.length) < GRADUATION.passAttempts
    return [skill, { passes, attempts: counted.length, passed, decided }]
  })) as Record<MottoSkill, SkillOutcome>
}

/** 졸업 평가가 열리는가: 네 계단이 모두 6. 계단을 못 읽었으면 닫는다. */
export function graduationEligible(stairs: Partial<Record<MottoSkill, { stair: number }>> | null | undefined): boolean {
  return !!stairs && MOTTO_SKILLS.every(skill => stairs[skill]?.stair === 6)
}

/** 결과 화면 문장 — 등급·시험 이름·다른 아이와의 비교 없이 한 일만(§10). */
export const GRADUATION_SKILL_LINE: Record<MottoSkill, { passed: string; notYet: string }> = {
  listen: { passed: '처음 듣는 이야기를 그림 없이 듣고 질문에 답했어요.', notYet: '처음 듣는 이야기 듣기는 아직 연습 중이에요.' },
  read: { passed: '처음 보는 책을 혼자 읽고 질문에 답했어요.', notYet: '처음 보는 책 혼자 읽기는 아직 연습 중이에요.' },
  speak: { passed: '읽은 이야기를 그림을 보며 세 문장으로 다시 말했어요.', notYet: '세 문장으로 다시 말하기는 아직 연습 중이에요.' },
  write: { passed: '그림과 질문을 보고 세 문장을 썼어요.', notYet: '세 문장 쓰기는 아직 연습 중이에요.' },
}

/** 졸업 다시 말하기 과제 id — 세트는 실제 시도마다 한 번만 쓰이므로 이 id 가 곧 그 시도의 과제다. */
export const graduationRetellActivityId = (setId: string) => `${setId}:speak`

/**
 * §7.3 보호자 「들었어요」: 확인된 활동 id 가 이 시도의 다시 말하기 과제 id 와 같을 때만 세 장면을 확인으로 센다.
 * 다른 활동의 확인·미리보기는 반영하지 않는다(인식기 결과만).
 */
export function withGuardianRetell(set: GraduationMaterialSet, responses: GraduationResponses, confirmedActivityIds: readonly string[], preview: boolean): GraduationResponses {
  if (preview || !confirmedActivityIds.includes(graduationRetellActivityId(set.id))) return responses
  return { ...responses, speak: { confirmed: set.speak.scenes.map(() => true) } }
}
