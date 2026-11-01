// apps/web/src/lib/learner/r0-single-mc-material.ts
//
// R0 단일 객관식 — 서버 전용 자료 목록 · 공개 투영(T-0368, R0-ACCEPTED-MATERIAL-ADAPTER-BINDING-20261101 v1).
//
// 무엇을 하나: T-0361 학습자 문항(지문 · 묻는 말 · 선택지)과 T-0365 루브릭(정답 키)을 두 항목짜리 고정 목록으로 싣고,
//   거기서 (a) T-0367 서버가 받는 목록 항목(R0McManifestEntry 모양)과 (b) T-0366 화면이 받는 **키 없는** 공개 서술을 만든다.
//   개정 값은 손으로 적은 판본명이 아니라 입력 그대로의 내용에서 계산한다:
//     draft = 초안 ID · source = sha256([원문 UUID, 원문 본문 sha]) · excerpt = 발췌 sha(지문 UTF-8)
//     prompt = sha256([지문, 묻는 말, 선택지]) · rubric = rubric.json sha · 자격 개정 = qualification.json sha
//   contentHash = 이름 붙은 고정 순서 필드(출처 · 과제 · 루브릭 맥락)의 UTF-8 sha256 — 선택 · 사람 · 시각은 넣지 않는다.
//   정답 키는 rubric.json sha 로 묶인다(키 값 자체는 해시 입력에 없다 — 공개 해시로 키를 맞혀 볼 수 없게). 키는 이 파일에만 있다.
// 무엇을 하지 않나: 자격을 올리지 않는다. 기본 자격은 HOLD · 설치 없음 · 사람 노출 UNKNOWN · 자료는 후보뿐이다.
//   출판사 텍스트 허가(증거 sha 12443fad…)는 출처 표기 의무로만 반영하고 평가 승인으로 바꾸지 않는다.
//   미디어(오디오 · 사진 · AP/Reuters/AFP · 브랜드 자산)는 싣지 않는다. 원문 제목 · URL 은 공개 서술에 넣지 않는다.
//   DB · 네트워크 · 라우트 · env 없음. 이 모듈은 server-only 다(클라이언트 번들 금지 — 정답 키가 있다).
import 'server-only'

import { createHash } from 'node:crypto'

import {
  parseStoredRow,
  type R0McManifestEntry,
  type R0McReceipt,
  type R0McStatusResult,
  type R0McSubmitResult,
} from './r0-single-mc-server'
import type { R0McStore, StoredAttemptRow } from './r0-single-mc-store'

/** T-0365(dc244e90) rubric.json · qualification.json 파일 sha256 */
export const R0_RUBRIC_SHA256 = '1b0fd963a5343d12d2412c6efdcdd6ecdcdc11bac5ff7fd9ebb71a5bb2cbcc09'
export const R0_RUBRIC_REVISION_NAME = 'r0-bound-mc-rubric-20261101-v1'
export const R0_QUALIFICATION_SHA256 = 'b393cc3e27d73ce51c3351165708cbe528b69dc3d71946727db19c62f05120a0'
/** Root 가 따로 작성한 출판사 텍스트 허가 증거 — 표기 의무의 근거일 뿐 평가 승인이 아니다 */
export const R0_PUBLISHER_PERMISSION_EVIDENCE_SHA256 = '12443fad9249f0823f10dfddc9498c66fa3ca2004c7fd7b518d798b41e5ac6ee'

const CONTENT_SCHEMA = 'r0.single-mc.material/1'
const PUBLIC_SCHEMA = 'r0.single-mc.public/1'

type Choice = 1 | 2 | 3 | 4 | 5
type Five = readonly [string, string, string, string, string]

interface AuthoredUnit {
  materialId: string
  draftId: string
  sourceArticleId: string
  sourceBodySha256: string
  excerptCharRange: readonly [number, number]
  excerptSha256: string
  passage: string
  stem: string
  options: Five
  key: Choice
}

/** T-0361(2ef905af) learner-prompts.json + T-0365 rubric.json 원문 그대로 — 테스트가 원본 파일과 대조한다 */
const UNITS: readonly AuthoredUnit[] = [
  {
    materialId: "r0-grass-main-01",
    draftId: "r0pr-draft-grass-main-01",
    sourceArticleId: "9c168596-028f-4517-a2f1-e97c942590a9",
    sourceBodySha256: "094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a",
    excerptCharRange: [59,1004] as const,
    excerptSha256: "b84f3dfeee11887f02f2de370032e8c8e318d00ea56826eefedd626ca95a639c",
    passage: "Springtime is a time of renewal and growth. Many plants end their long winter sleep and form new buds and shoots. Beautiful flowers will soon be showing their bright colors. And the grass will grow thicker and greener again.\nSome flowers bloom in a very noticeable way but that is not the case with grass. Imagine you are sitting in a grassy field. And you have only one job – to watch the grass grow. That does not sound very interesting. In fact, it sounds really boring.\nThat idea is what gives us the expression “like watching grass grow.” We use this expression to describe an experience that is uninteresting. Another good word to describe it is tedious.\nWe use this expression in many situations. Let’s hear a few examples:\nAfter the politician won his campaign, he gave a two-hour long acceptance speech. Two hours! It was as much fun as watching grass grow.\nI really don’t like watching long sports games. It’s like watching grass grow.",
    stem: "Which of the following best states the main idea of the passage?",
    options: ["Spring is the season when plants wake up and begin to grow again.","The expression \"like watching grass grow\" is used to describe an experience that is very boring.","Politicians usually give acceptance speeches that last about two hours.","Grass grows more slowly than flowers, so people rarely notice it.","Sitting in a grassy field is a good way to relax and enjoy spring."] as const,
    key: 2,
  },
  {
    materialId: "r0-spread-main-01",
    draftId: "r0pr-draft-spread-main-01",
    sourceArticleId: "9eb7e569-b9de-40ab-b45d-5e4eb1a77626",
    sourceBodySha256: "1bd1594063df20588d8ba9d2aecfb3187bed3659f5a3688ef5216f3481f54e13",
    excerptCharRange: [61,904] as const,
    excerptSha256: "2d2d59696875952bfcb40747e3d0d312e239f01dcb44bd649c039168ee4aada6",
    passage: "Today we talk about our busy lives. Many people have family and work responsibilities. We might have religious or community activities. Taking care of our health is also important. And let’s not forget about our personal projects, our interests, and our friendships.\nWith everything on our plate, it is easy to feel overwhelmed, overextended, and overcommitted.\nHowever, if we try to do too much, we may spread ourselves too thin. This expression means we have taken on too much. We are pushed to the limit.\nPeople who are spread too thin, take on too many jobs, projects, or goals. The heavy load requires more energy or attention than they possess.\nIf we work on many projects simultaneously, or at the same time, it is possible that none will get done well, if they get done at all. And it is possible such multitasking could stress us out.",
    stem: "Which of the following best states the main idea of the passage?",
    options: ["Many people have both family and work responsibilities.","Working on many projects at the same time is the best way to finish them.","Religious and community activities matter more than personal projects.","If we take on more than we can handle, we may do nothing well and feel stressed.","Taking care of our health is the most important responsibility we have."] as const,
    key: 4,
  },
]

/** 출판사 표기 — 두 글 모두 같은 저자 · 같은 출판사. 원문 제목 · URL 은 넣지 않는다 */
const ATTRIBUTION = Object.freeze({
  credit: 'Anna Matteo wrote this story for VOA Learning English',
  publisher: 'VOA Learning English',
  publisherHome: 'https://learningenglish.voanews.com',
  media: 'excluded' as const,
})

function sha256(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex')
}

/** 이름 붙은 고정 순서 쌍 배열 — 객체 키 순서 · 문자열 이어 붙이기의 경계 모호함에 기대지 않는다 */
function canonical(fields: ReadonlyArray<readonly [string, unknown]>): string {
  return JSON.stringify(fields)
}

export interface R0McRevisionsShape {
  draft: string
  source: string
  excerpt: string
  prompt: string
  rubric: string
}

/** T-0367 R0McManifestEntry 와 같은 모양(구조 타입) */
export interface R0McManifestEntryShape {
  materialId: string
  revisions: R0McRevisionsShape
  qualification: { revision: string; status: 'qualified' | 'hold' | 'unsupported' }
  contentHash: string
  optionCount: 5
  key: Choice
  protocolHelp: 'independent'
}

/** 공개 서술 — 표시 · 맥락 · 표기만. 정답 · 해설 · 결정 인용 · 과제 성공 플래그 · 원문 제목/URL 없음 */
export interface R0McPublicDescriptor {
  schema: typeof PUBLIC_SCHEMA
  materialId: string
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  qualificationRevision: string
  contentHash: string
  qualificationStatus: 'HOLD'
  installation: 'NOT_INSTALLED'
  personExposure: 'UNKNOWN'
  materialStatus: 'CANDIDATE_MATERIAL_ONLY'
  passage: string
  /** T-0366 표시 필드 이름(stemKo)을 따르되 값은 원문 영어 묻는 말 그대로 — 번역하지 않는다 */
  stemKo: string
  choices: [string, string, string, string, string]
  attribution: { credit: string; publisher: string; publisherHome: string; media: 'excluded' }
}

export function promptSha(u: Pick<AuthoredUnit, 'passage' | 'stem' | 'options'>): string {
  return sha256(canonical([['passage', u.passage], ['stem', u.stem], ['options', [...u.options]]]))
}

export function sourceRevision(u: Pick<AuthoredUnit, 'sourceArticleId' | 'sourceBodySha256'>): string {
  return sha256(canonical([['sourceArticleId', u.sourceArticleId], ['sourceBodySha256', u.sourceBodySha256]]))
}

function revisionsOf(u: AuthoredUnit): R0McRevisionsShape {
  return { draft: u.draftId, source: sourceRevision(u), excerpt: u.excerptSha256, prompt: promptSha(u), rubric: R0_RUBRIC_SHA256 }
}

function contentHashOf(u: AuthoredUnit): string {
  return sha256(
    canonical([
      ['schema', CONTENT_SCHEMA],
      ['materialId', u.materialId],
      ['draftId', u.draftId],
      ['sourceArticleId', u.sourceArticleId],
      ['sourceBodySha256', u.sourceBodySha256],
      ['excerptCharRange', [...u.excerptCharRange]],
      ['excerptSha256', u.excerptSha256],
      ['passage', u.passage],
      ['stem', u.stem],
      ['options', [...u.options]],
      ['promptSha256', promptSha(u)],
      ['rubricRevisionName', R0_RUBRIC_REVISION_NAME],
      ['rubricSha256', R0_RUBRIC_SHA256],
    ]),
  )
}

/** 고정 목록 항목 — 자격은 HOLD 고정. 기술 합성 검사는 테스트가 **명시적으로** 덮어쓴 사본으로만 한다 */
function manifestOf(u: AuthoredUnit): R0McManifestEntryShape {
  return {
    materialId: u.materialId,
    revisions: revisionsOf(u),
    qualification: { revision: R0_QUALIFICATION_SHA256, status: 'hold' },
    contentHash: contentHashOf(u),
    optionCount: 5,
    key: u.key,
    protocolHelp: 'independent',
  }
}

export const R0_MC_MATERIAL_IDS: readonly string[] = UNITS.map((u) => u.materialId)

// 구조 타입이 실제 T-0367 목록 항목에 그대로 들어가는지 컴파일 시점에 고정
const _manifestFits = (e: R0McManifestEntryShape): R0McManifestEntry => e
void _manifestFits

/** T-0367 deps.lookupManifest 에 그대로 넣는 조회 — 매번 새 객체(호출자가 고쳐도 목록은 그대로) */
export async function lookupR0McManifest(materialId: string): Promise<R0McManifestEntryShape | null> {
  const u = UNITS.find((x) => x.materialId === materialId)
  return u ? manifestOf(u) : null
}

/**
 * 사전 접촉 판독(T-0369)에 넘길 **신뢰 출처 참조** — 이 목록의 원문 기사 UUID 만(T-0375 서버 전용 접근자).
 *   연결 문항 · 노출 ref 는 이 목록에 근거가 없으므로 빈 목록이다(지어내지 않는다 — 빈 목록은 조회하지 않는다).
 */
export function r0McSourceArticleRef(materialId: string): { articleId: string } | null {
  const u = UNITS.find((x) => x.materialId === materialId)
  return u ? { articleId: u.sourceArticleId } : null
}

/** 키 없는 공개 서술 — 허용 목록 필드만 새 객체로 */
export function r0McPublicDescriptor(materialId: string): R0McPublicDescriptor | null {
  const u = UNITS.find((x) => x.materialId === materialId)
  if (!u) return null
  const rev = revisionsOf(u)
  return {
    schema: PUBLIC_SCHEMA,
    materialId: u.materialId,
    draftId: rev.draft,
    sourceId: rev.source,
    excerptId: rev.excerpt,
    promptVersion: rev.prompt,
    rubricRevision: rev.rubric,
    qualificationRevision: R0_QUALIFICATION_SHA256,
    contentHash: contentHashOf(u),
    qualificationStatus: 'HOLD',
    installation: 'NOT_INSTALLED',
    personExposure: 'UNKNOWN',
    materialStatus: 'CANDIDATE_MATERIAL_ONLY',
    passage: u.passage,
    stemKo: u.stem,
    choices: [...u.options] as R0McPublicDescriptor['choices'],
    attribution: { ...ATTRIBUTION },
  }
}

// ── 전송 봉투(서버 쪽) ───────────────────────────────────────────
// T-0367 은 저장 당시 content_hash 를 안에서 검증하지만 공개 영수증(R0McReceipt)에는 싣지 않는다.
// 그래서 서버 쪽에서만 **최소 봉투**를 만든다: stored 일 때 { status, receipt, contentHash } — contentHash 는
// 이 요청이 읽은 자기 행(user_id + mutation id 로 거른 readOwn 결과)을 parseStoredRow 로 검증한 값이다.
// 클라이언트 입력 · 현재 목록 값 · 추정으로 채우지 않는다. 그 밖의 상태는 { status } 만 싣는다(사유 · 키 없음).
//
// 캡처는 **요청마다 새로** 만든다 — 요청끼리 공유하는 「마지막 행」이 있으면 동시에 도는 다른 시도의 행 해시가
// 이 영수증에 붙을 수 있다. 붙이기 전에 행 영수증이 돌려줄 영수증과 정확히 같은지 확인하고, 없거나 다르면 보류한다.

/** 요청 하나 전용 — 이 요청 안에서 readOwn 이 돌려준 자기 행의 **사본**만 모은다(쓰기 · 다른 메서드는 원래 객체 그대로) */
export function ownRowCapture<S extends R0McStore>(store: S): { store: S; rows: () => readonly StoredAttemptRow[] } {
  const seen: StoredAttemptRow[] = []
  const wrapped = Object.create(store) as S
  wrapped.readOwn = async (a) => {
    const row = await store.readOwn(a)
    if (row) seen.push(structuredClone(row))
    return row
  }
  return { store: wrapped, rows: () => [...seen] }
}

export type R0McEnvelope =
  | { status: 'stored'; receipt: R0McReceipt; contentHash: string }
  | { status: Exclude<R0McSubmitResult['status'] | R0McStatusResult['status'], 'stored'> }

const REV_KEYS = ['draft', 'source', 'excerpt', 'prompt', 'rubric'] as const

function sameReceipt(a: R0McReceipt, b: R0McReceipt): boolean {
  return (
    a.attemptSessionId === b.attemptSessionId &&
    a.materialId === b.materialId &&
    REV_KEYS.every((k) => a.revisions[k] === b.revisions[k]) &&
    a.choice === b.choice &&
    a.qualificationRevision === b.qualificationRevision &&
    a.correct === b.correct &&
    a.answeredAt === b.answeredAt
  )
}

/**
 * 서버 결과 + 이 요청이 읽은 자기 행들 → 최소 봉투. stored 인데 돌려줄 영수증과 정확히 같은 행
 * (시도 · 자료 · 개정 다섯 · 선택 · 자격 개정 · 정오 · 시각)이 없으면 해시를 붙이지 않고 보류(mismatched)한다.
 */
export function toR0McEnvelope(result: R0McSubmitResult | R0McStatusResult, ownRows: readonly StoredAttemptRow[]): R0McEnvelope {
  if (result.status !== 'stored') return { status: result.status }
  for (const row of ownRows) {
    const parsed = parseStoredRow(row)
    if (parsed && sameReceipt(parsed.receipt, result.receipt)) {
      return { status: 'stored', receipt: result.receipt, contentHash: parsed.contentHash }
    }
  }
  return { status: 'mismatched' }
}
