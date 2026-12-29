// apps/web/src/lib/play-factory/open-book-gate.ts
/**
 * 읽어 줄 책 관문 · 그림 산책 관문(계약 판 11 · PLAY_METHOD_ALIGNMENT_DESIGN 「보완 (2026-12-22 오전 — 관문)」) — 순수 함수.
 * 이끎 관문(dev-release.ts devReleaseGate · 운영 guidePublishGate)과 따로 둔다. 이끎은 읽어 줄 책 관문을 통과한 책 위에만 얹는다.
 *
 * 읽어 줄 책(오늘의 책·한 권 더·내 책장):
 *   ① 아이용·권리 ② 쪽 글·쪽 그림 모두 ③ 또렷한 벌이 모든 문장에(클립 해시 · 문장 글이 쪽 글과 같음 · 주면 파일 해시까지)
 *   ④ 쓰임 판정(개발: 확정 또는 두 AI 일치) ⑤ 내용 질문 하나 이상(정답 근거 쪽 · 두 AI 일치)
 *   ⑥ 미리 만나기 낱말마다 낱말 클립 또는 「가리키기만」 ⑦ 두 AI 의 글·그림 대조 검수
 * 그림 산책(글 없는 책): ① ④ + 쪽마다 가리킬 것 하나(두 AI 일치). 낭독·질문·이끎 소리 없음.
 *
 * 두 AI 일치 = 현재 내용 해시(sha)에 묶인 ai_review 판정 중 agree 가 서로 다른 행위자·서로 다른 모델 계열 둘 이상,
 * 같은 해시의 reject 가 없음. 사람 판정으로 올리지 않는다. 해시 계산은 open-book-sha.ts(node:crypto) — 여기서는 받기만 한다.
 *
 * 혼자 읽기(계약 판 19 §46 · 30차 — 2026-12-27 20:35 조율): 소리를 미루는 동안 열린 바다 책은 낭독 없이 「혼자 읽기」로만 개발에 연다.
 *   ① 아이용·권리 ② 쪽 글·쪽 그림 ④ 쓰임 = 열린 바다(층 bands 에 'open') ⑤ 내용 질문 ⑥ 미리 만나기 낱말 모두 「가리키기만」 ⑦ 글·그림 대조.
 *   판정은 자동 검사 + AI 한 번(ai_review agree 하나 이상 · 같은 해시 reject 없음) — 두 AI 일치를 요구하지 않는다(사용자 결정).
 *   낭독·들으며 읽기·읽어 주기는 소리가 온 뒤 읽어 줄 책 관문으로 따로 연다. 아는 낱말 98% 기준은 앱 쪽 그대로.
 */
import { modelFamily } from './model-family'
import type { NarrationState } from './band-stock'

export type OpenBookKind = 'read_aloud' | 'picture_walk' | 'solo_read'
/** 개발 발행 때 elements.dev_gates 에 남기는 통과 관문. 칸이 없는 옛 개발 발행 = ['guide'](옛 관문은 이끎 관문뿐). */
export type DevGate = OpenBookKind | 'guide'
export const DEV_GATES: readonly DevGate[] = ['read_aloud', 'picture_walk', 'solo_read', 'guide']

export interface AiJudge {
  kind: 'ai_review'
  /** 모델 이름(필수) — 계열이 달라야 둘로 센다 */
  model: string
  /** 행위자(세션·계정) — 같으면 하나로 센다 */
  actor: string
  at: string
  verdict: 'agree' | 'reject'
  /** 판정이 묶인 내용 해시 — 내용이 바뀌면 낡은 판정 */
  sha: string
  note?: string
}

export interface ReadAloudQuestion {
  /** 보호자·화면 한국어 질문(소리로 만들지 않는다) */
  prompt_ko: string
  /** 고를 그림 — 원문 삽화 번호(0부터) 2~3개, 서로 다름 */
  choices: number[]
  /** choices 안 정답 위치 */
  answer: number
  /** 정답 근거 — 정답 그림 쪽의 글 또는 그림 */
  evidence: { illustration: number; basis: 'text' | 'picture'; quote?: string }
}

/** 계약 판 11 — 읽어 줄 책 층. 두 AI 기록은 ai_review 로만. */
export interface ReadAloudLayer {
  version: 1
  questions: ReadAloudQuestion[]
  /** 질문 일치 — sha = readAloudQuestionsSha(questions) */
  question_judges: AiJudge[]
  /** 글·그림 대조 — sha = bookPagesSha(쪽 글·그림 주소) */
  text_picture_judges: AiJudge[]
  /** 낱말 클립 없이 「가리키기만」으로 여는 미리 만나기 낱말 */
  point_only?: string[]
}

/** 계약 판 11 — 그림 산책 층: 쪽마다 가리킬 것 하나. */
export interface WalkLayer {
  version: 1
  points: { illustration: number; word: string }[]
  /** sha = walkLayerSha(layer) — no_point 가 없으면 walkPointsSha(points) 와 같다 */
  judges: AiJudge[]
  /**
   * 「가리킬 것 없음」 쪽(삽화 차례 번호) — 3회차까지 두 AI 가 갈린 쪽만(열리는 책 6차 §2). 그 쪽엔 가리킬 것을 두지 않는다.
   * 한 권에 쪽 수(뺀 쪽 제외)의 1/4 까지(최소 1쪽), 가리킬 쪽이 하나는 남아야 한다.
   */
  no_point?: number[]
}

/**
 * 계약 판 19 §46 — 혼자 읽기 층(elements.solo_read). 판정은 AI 한 번 — question_judges(sha = readAloudQuestionsSha) ·
 * text_picture_judges · usage_judges(둘 다 sha = bookPagesSha).
 */
export interface SoloReadLayer {
  version: 1
  /** 쓰임 구간 — 'open'(열린 바다)이 있어야 연다 */
  bands: string[]
  questions: ReadAloudQuestion[]
  question_judges: AiJudge[]
  text_picture_judges: AiJudge[]
  usage_judges: AiJudge[]
  /** 미리 만나기 낱말 — 혼자 읽기는 낱말 클립 없이 가리키기만 */
  point_only: string[]
  /** 소리 표시 — 'waiting'(소리 대기) · 'ready'(소리 옴 · 읽어 줄 책 관문으로 다시 본다) */
  sound: 'waiting' | 'ready'
}

export interface GatePage { text: string; image: boolean }

export interface OpenBookCommon {
  kidsRightsOk: boolean
  usageDevOk: boolean
  /** 원문 삽화 차례대로 */
  pages: readonly GatePage[]
  /** 쪽 수에서 빼는 삽화 번호(판권·제목 쪽) — 그림 산책 가리킬 것·글 있음 검사에서 뺀다 */
  excluded?: readonly number[]
}

export interface ReadAloudGateInput extends OpenBookCommon {
  narration: NarrationState | null
  /** 낭독 문장 글이 쪽 글과 다른 문장 id(서버가 셈) */
  narrationTextMismatch: readonly string[]
  /** 주면 파일 해시까지 — 기록 sha256 과 파일 바이트 해시가 다른 클립 id. 주지 않으면 기록 해시만 본다. */
  clipFileMismatch?: readonly string[]
  layer: ReadAloudLayer | null
  questionsSha: string | null
  pagesSha: string
  premeetWords: readonly string[]
  /** 낱말 클립이 있는 미리 만나기 낱말 */
  premeetWithClip: readonly string[]
}

export interface SoloReadGateInput extends Omit<OpenBookCommon, 'usageDevOk'> {
  layer: SoloReadLayer | null
  questionsSha: string | null
  pagesSha: string
  premeetWords: readonly string[]
}

export interface WalkGateInput extends OpenBookCommon {
  layer: WalkLayer | null
  walkSha: string | null
}

export interface OpenGateResult { ok: boolean; reasons: string[] }

/** 두 AI 일치 — 현재 sha 의 agree 가 서로 다른 행위자·서로 다른 모델 계열 둘 이상이고 같은 sha 의 reject 가 없다. */
export function aiAgreed(judges: readonly AiJudge[] | undefined, sha: string | null): boolean {
  if (!sha || !Array.isArray(judges)) return false
  const cur = judges.filter((j) => j && j.kind === 'ai_review' && j.sha === sha && typeof j.model === 'string' && j.model && typeof j.actor === 'string' && j.actor && j.at)
  if (cur.some((j) => j.verdict === 'reject')) return false
  const agree = cur.filter((j) => j.verdict === 'agree')
  const actors = new Set(agree.map((j) => j.actor))
  const families = new Set(agree.map((j) => modelFamily(j.model)).filter(Boolean))
  return actors.size >= 2 && families.size >= 2
}

/** AI 한 번 — 현재 sha 의 agree 가 하나 이상이고 같은 sha 의 reject 가 없다(혼자 읽기 · 계약 판 19 §46). */
export function aiOnce(judges: readonly AiJudge[] | undefined, sha: string | null): boolean {
  if (!sha || !Array.isArray(judges)) return false
  const cur = judges.filter((j) => j && j.kind === 'ai_review' && j.sha === sha && typeof j.model === 'string' && j.model && typeof j.actor === 'string' && j.actor && j.at)
  return !cur.some((j) => j.verdict === 'reject') && cur.some((j) => j.verdict === 'agree')
}

/** 질문 모양 — 선택지 2~3 서로 다름·쪽 안·그림 있음, 정답 위치 안, 근거 = 정답 그림, 글 근거면 그 쪽에 글. */
export function questionIssues(q: ReadAloudQuestion, pages: readonly GatePage[]): string[] {
  const out: string[] = []
  const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < pages.length
  if (typeof q?.prompt_ko !== 'string' || q.prompt_ko.trim().length < 4) out.push('prompt')
  const c = Array.isArray(q?.choices) ? q.choices : []
  if (c.length < 2 || c.length > 3 || new Set(c).size !== c.length || !c.every(inRange)) out.push('choices')
  else if (c.some((i) => !pages[i].image)) out.push('choice_image')
  if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer >= c.length) out.push('answer')
  else if (q.evidence?.illustration !== c[q.answer]) out.push('evidence_not_answer')
  else if (q.evidence.basis === 'text' && !(pages[q.evidence.illustration]?.text ?? '').trim()) out.push('evidence_text_missing')
  else if (q.evidence.basis !== 'text' && q.evidence.basis !== 'picture') out.push('evidence_basis')
  return out
}

function common(input: OpenBookCommon, reasons: string[]) {
  if (!input.kidsRightsOk) reasons.push('kids_rights')
  if (!input.usageDevOk) reasons.push('usage')
}

/** 읽어 줄 책 관문 — 조건 일곱. 사유는 'kids_rights' · 'pages.*' · 'narration.*' · 'usage' · 'question.*' · 'premeet.*' · 'text_picture'. */
export function readAloudGate(input: ReadAloudGateInput): OpenGateResult {
  const reasons: string[] = []
  common(input, reasons)
  const skip = new Set(input.excluded ?? [])
  // ② 쪽 글·쪽 그림
  if (!input.pages.length) reasons.push('pages.none')
  else {
    if (input.pages.some((p) => !p.image)) reasons.push('pages.image_missing')
    if (!input.pages.some((p, i) => !skip.has(i) && p.text.trim())) reasons.push('pages.text_missing')
  }
  // ③ 또렷한 벌 — 모든 문장 · 문장 글 = 쪽 글 · (주면) 파일 해시
  const n = input.narration
  if (!(n && n.sentences > 0 && n.clearDone === n.sentences)) reasons.push('narration.clear_all')
  if (input.narrationTextMismatch.length) reasons.push('narration.text_mismatch')
  if (input.clipFileMismatch?.length) reasons.push('narration.file_hash')
  // ⑤ 내용 질문
  const l = input.layer
  const qs = l?.questions ?? []
  if (!qs.length) reasons.push('question.none')
  else {
    if (qs.some((q) => questionIssues(q, input.pages).length)) reasons.push('question.shape')
    if (!aiAgreed(l?.question_judges, input.questionsSha)) reasons.push('question.ai_agree')
  }
  // ⑥ 미리 만나기 낱말 — 클립 또는 가리키기만
  const clip = new Set(input.premeetWithClip.map((w) => w.toLowerCase()))
  const point = new Set((l?.point_only ?? []).map((w) => w.toLowerCase()))
  const bare = input.premeetWords.map((w) => w.toLowerCase()).filter((w) => !clip.has(w) && !point.has(w))
  if (bare.length) reasons.push('premeet.clip_or_point')
  // ⑦ 글·그림 대조
  if (!aiAgreed(l?.text_picture_judges, input.pagesSha)) reasons.push('text_picture')
  return { ok: reasons.length === 0, reasons }
}

/** 혼자 읽기 층의 쓰임 구간 — 열린 바다 · 섬 구간(섬 4~6 자체 유닛 이야기 · 56차 §69 답: 소리가 오기 전 개발에서만 읽는 길). */
export const SOLO_READ_BANDS = ['open', '1-2', '3-4', '5-6'] as const
/** 혼자 읽기 관문(계약 판 19 §46) — 낭독 없이. 쓰임 구간은 층의 bands(열린 바다 또는 섬 구간)이고 운영은 이 관문으로 열리지 않는다(낭독 조건 그대로). */
export function soloReadGate(input: SoloReadGateInput): OpenGateResult {
  const reasons: string[] = []
  const l = input.layer
  const bands = l?.bands ?? []
  if (!input.kidsRightsOk) reasons.push('kids_rights')
  if (!bands.length || bands.some((b) => !(SOLO_READ_BANDS as readonly string[]).includes(b)) || !aiOnce(l?.usage_judges, input.pagesSha)) reasons.push('usage')
  const skip = new Set(input.excluded ?? [])
  if (!input.pages.length) reasons.push('pages.none')
  else {
    if (input.pages.some((p) => !p.image)) reasons.push('pages.image_missing')
    if (!input.pages.some((p, i) => !skip.has(i) && p.text.trim())) reasons.push('pages.text_missing')
  }
  const qs = l?.questions ?? []
  if (!qs.length) reasons.push('question.none')
  else {
    if (qs.some((q) => questionIssues(q, input.pages).length)) reasons.push('question.shape')
    if (!aiOnce(l?.question_judges, input.questionsSha)) reasons.push('question.ai_once')
  }
  const point = new Set((l?.point_only ?? []).map((w) => w.toLowerCase()))
  if (input.premeetWords.some((w) => !point.has(w.toLowerCase()))) reasons.push('premeet.point_only')
  if (!aiOnce(l?.text_picture_judges, input.pagesSha)) reasons.push('text_picture')
  return { ok: reasons.length === 0, reasons }
}

/** 그림 산책 관문 — ①·④ + 쪽마다(판권·제목 쪽 빼고) 가리킬 것 하나, 두 AI 일치. */
export function walkGate(input: WalkGateInput): OpenGateResult {
  const reasons: string[] = []
  common(input, reasons)
  const skip = new Set(input.excluded ?? [])
  const need = input.pages.map((p, i) => ({ p, i })).filter(({ i }) => !skip.has(i))
  if (!need.length) reasons.push('pages.none')
  else if (need.some(({ p }) => !p.image)) reasons.push('pages.image_missing')
  const pts = input.layer?.points ?? []
  const noPoint = new Set(input.layer?.no_point ?? [])
  if (noPoint.size && ([...noPoint].some((i) => !need.some((n) => n.i === i)) || noPoint.size > Math.max(1, Math.floor(need.length / 4)) || noPoint.size >= need.length)) reasons.push('walk.no_point')
  const pointNeed = need.filter(({ i }) => !noPoint.has(i))
  const byPage = new Map<number, number>()
  for (const p of pts) byPage.set(p.illustration, (byPage.get(p.illustration) ?? 0) + 1)
  const badWord = pts.some((p) => typeof p.word !== 'string' || !/^[a-z][a-z' -]{0,30}$/.test(p.word))
  if (!pts.length || pointNeed.some(({ i }) => byPage.get(i) !== 1) || pts.some((p) => !pointNeed.some(({ i }) => i === p.illustration)) || badWord) reasons.push('walk.points')
  if (!aiAgreed(input.layer?.judges, input.walkSha)) reasons.push('walk.ai_agree')
  return { ok: reasons.length === 0, reasons }
}

/** elements.read_aloud 를 너그럽게 읽는다 — 모양이 아니면 null. */
export function readReadAloudLayer(e: unknown): ReadAloudLayer | null {
  const l = (e as { read_aloud?: Partial<ReadAloudLayer> } | null)?.read_aloud
  if (!l || l.version !== 1 || !Array.isArray(l.questions)) return null
  return { version: 1, questions: l.questions, question_judges: Array.isArray(l.question_judges) ? l.question_judges : [], text_picture_judges: Array.isArray(l.text_picture_judges) ? l.text_picture_judges : [], ...(Array.isArray(l.point_only) ? { point_only: l.point_only.filter((w): w is string => typeof w === 'string') } : {}) }
}

/** elements.solo_read 를 너그럽게 읽는다 — 모양이 아니면 null. */
export function readSoloReadLayer(e: unknown): SoloReadLayer | null {
  const l = (e as { solo_read?: Partial<SoloReadLayer> } | null)?.solo_read
  if (!l || l.version !== 1 || !Array.isArray(l.questions)) return null
  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const strs = (v: unknown) => arr(v).filter((x): x is string => typeof x === 'string')
  return {
    version: 1, bands: strs(l.bands), questions: l.questions,
    question_judges: arr(l.question_judges) as AiJudge[], text_picture_judges: arr(l.text_picture_judges) as AiJudge[], usage_judges: arr(l.usage_judges) as AiJudge[],
    point_only: strs(l.point_only), sound: l.sound === 'ready' ? 'ready' : 'waiting',
  }
}

/** elements.walk 를 너그럽게 읽는다. */
export function readWalkLayer(e: unknown): WalkLayer | null {
  const l = (e as { walk?: Partial<WalkLayer> } | null)?.walk
  if (!l || l.version !== 1 || !Array.isArray(l.points)) return null
  const noPoint = Array.isArray(l.no_point) ? l.no_point.filter((n): n is number => Number.isInteger(n)) : []
  return { version: 1, points: l.points, judges: Array.isArray(l.judges) ? l.judges : [], ...(noPoint.length ? { no_point: noPoint } : {}) }
}

/** elements.dev_gates — 개발 발행 때 통과한 관문. release 'dev' 인데 칸이 없으면 옛 개발 발행 = ['guide']. dev 가 아니면 빈 배열. */
export function readDevGates(e: unknown): DevGate[] {
  const el = e as { release?: unknown; dev_gates?: unknown; guide?: unknown } | null
  if (el?.release !== 'dev') return []
  // 칸 없는 옛 개발 발행 = 옛 관문(이끎)뿐 — 이끎 꾸러미가 있을 때만. 칸이 있는데 배열이 아니면(잘못된 모양) 아무 관문도 아니다.
  if (el.dev_gates === undefined) return el.guide ? ['guide'] : []
  if (!Array.isArray(el.dev_gates)) return []
  return DEV_GATES.filter((g) => (el.dev_gates as unknown[]).includes(g))
}
