// apps/web/src/components/diagnostic/DiagnosticClient.tsx
//
// 진단 클라이언트 — test-agnostic (V-Level + 시험별 진단 지원)
//
// 흐름:
//   1. start: 주 진단 1개 단일 CTA + 특정 시험 진단(접힘) + 지난 결과 요약
//   2. question: 단어 카드 + 알아요/모릅니다
//   3. submitting: spinner
//   4. results: 레벨 + 추천 단어장 (+ 관심 도메인)

'use client'

import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { subscribeSet } from '@/app/(main)/library/vocab/actions'
import { isImportPending } from '@/components/library/vocab/subscribe-outcome'
import { useToast } from '@/components/ui/Toast'
import { SealMark } from '@/components/ui/press'
import { createClient } from '@/lib/supabase/client'
import { useStoryAuthGuard, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import {
  PROGRESS_TTL_MS,
  RESUME_REASON_TEXT,
  acceptFetch,
  answerLocked,
  canSubmit,
  pickResumeSource,
  clearProgress,
  submitOwnerOk,
  completeFor,
  hasLegacyProgress,
  ownerTag,
  planResume,
  questionSig,
  readProgress,
  resumeNextIndex,
  writeProgress,
  type KV,
  type ProgressRecord,
} from './progress-store'
import { DiagnosticUnknownWords } from './DiagnosticUnknownWords'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Info,
  Loader2,
  Target,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react'

type Phase = 'start' | 'question' | 'review' | 'submitting' | 'results'

interface TestInfo {
  id: string
  name_ko: string
  test_type: string
  target_axis: string
  target_track_id: string | null
  question_count: number
  estimated_minutes: number
  description_ko: string | null
}

interface Question {
  id: string
  word: string
  target_v_level: number | null
  target_track_level: number | null
  display_order: number
}

interface Response {
  question_id: string
  knew: boolean
}

interface Recommendation {
  set_id: string
  slug: string
  title: string
  category: string
  word_count: number
  cover_emoji: string | null
  recommendation_type: string
  reason: string
  priority: number
}

const INTEREST_OPTIONS = [
  { key: 'medical', label: '의학 영어' },
  { key: 'business', label: '비즈니스 영어' },
  { key: 'literary', label: '영문학' },
  { key: 'academic', label: '학술 영어' },
] as const

// 추천 유형 → 사용자 친화 라벨 (내부 키 노출 방지)
const REC_LABEL: Record<string, string> = {
  primary: '딱 맞아요',
  stretch: '도전',
  review: '복습',
}

// 진단 유형 → 사용자 친화 표현 (DB description_ko 는 내부 용어 위주라 UI 에서 재작성)
interface Presentation {
  title: string
  blurb: string
  who: string
  recommended?: boolean
}
const TEST_PRESENTATION: Record<string, Presentation> = {
  base_v_level: {
    title: '전체 어휘 진단',
    blurb: '내 전반적인 영어 어휘 수준(V-Level)을 측정해요.',
    who: '처음이거나 전반적인 수준이 궁금하다면',
    recommended: true,
  },
  comprehensive: {
    title: '종합 진단',
    blurb: '전체 수준 + 수능·비즈니스·학술 영역을 한 번에 측정해요.',
    who: '여러 목표를 함께 점검하고 싶다면',
  },
  csat_korean: {
    title: '수능 어휘 진단',
    blurb: '수능 빈출 어휘 기준으로 측정해요.',
    who: '수능을 준비한다면',
  },
  business_english: {
    title: '비즈니스·TOEIC 진단',
    blurb: '직장·TOEIC 비즈니스 어휘 기준으로 측정해요.',
    who: 'TOEIC·직장 영어를 준비한다면',
  },
  academic_english: {
    title: '학술·TOEFL/IELTS 진단',
    blurb: '대학원·유학 학술 어휘 기준으로 측정해요.',
    who: 'TOEFL·IELTS·유학을 준비한다면',
  },
}

// TestInfo → presentation key
function presoKey(t: TestInfo): string {
  return t.test_type === 'track' ? (t.target_track_id ?? 'track') : t.test_type
}

// 유형별 안내 팝업 콘텐츠 — 스캔 가능한 구조 (한 줄 목적 / 활용 체크리스트 / 학습 흐름 단계)
interface TestInfoContent {
  summary: string // 목적 한 줄 (headline)
  usagePoints: string[] // 결과 활용 — 짧은 항목
  steps: string[] // 학습 흐름 — 3단계 칩
}
const TEST_INFO: Record<string, TestInfoContent> = {
  base_v_level: {
    summary: '내 전반적인 영어 어휘 수준(V1~V11)을 측정해요.',
    usagePoints: [
      '결과가 내 기준 레벨이 돼요',
      '단어 추출·추천이 이 레벨에 맞춰져요 (i+1)',
      '학습이 쌓이면 레벨이 자동으로 올라가요',
    ],
    steps: ['진단', '추천 단어장 학습', '재진단으로 점검'],
  },
  comprehensive: {
    summary: '전체 수준 + 수능·비즈니스·학술을 한 번에 측정해요.',
    usagePoints: ['전체 레벨 + 3개 영역 레벨 동시 설정', '영역별 추천이 함께 활성화돼요'],
    steps: ['종합 진단', '영역별 단어장', '필요 영역 정밀 진단'],
  },
  csat_korean: {
    summary: '수능 빈출 어휘 기준으로 내 수준을 측정해요.',
    usagePoints: ['수능 트랙 레벨 설정', '수능 단어장 우선 추천'],
    steps: ['진단', '수능 단어장 집중', '시험 전 재진단'],
  },
  business_english: {
    summary: '직장·TOEIC 어휘 기준으로 내 수준을 측정해요.',
    usagePoints: ['비즈니스 트랙 레벨 설정', 'TOEIC·실무 단어장 우선 추천'],
    steps: ['진단', '비즈니스 단어장 집중', '목표 점수 시점 재진단'],
  },
  academic_english: {
    summary: '대학원·유학(TOEFL·IELTS) 학술 어휘 기준으로 측정해요.',
    usagePoints: ['학술 트랙 레벨 설정', '학술 단어장 우선 추천'],
    steps: ['진단', '학술 단어장 집중', '시험 전 재진단'],
  },
}

// V-Level 정의 — vocaflow_levels (SSoT) 런타임 fetch. 한국 학제·수능 기준.
interface LevelDef {
  level: number
  korean_name: string
  /** 학습자에게 보이는 이름 — 없으면 korean_name */
  capability_name_ko: string | null
  /** 기본 경로 · 영어유치원 경로 · 시험 요구선 (kr_public_line 은 관리자 전용이라 읽지 않는다) */
  kr_reality_line: string | null
  kr_advanced_line: string | null
  kr_exam_line: string | null
  english_name: string | null
  cefr_min: string | null
  cefr_max: string | null
  test_score_hints: string | null
  description_ko: string | null
}

// 레벨별 한국 학습 경로 — 기본 경로 · 영어유치원 경로 · 시험 요구선. V0~V5 는 잠정값.
//   kr_public_line(공교육 선)은 관리자 전용이라 학습자 화면에서 읽지도 보이지도 않는다.
const PROVISIONAL_MAX_V = 5
function LevelPaths({ def }: { def: LevelDef }) {
  const rows: { label: string; text: string | null }[] = [
    { label: '기본 경로', text: def.kr_reality_line },
    { label: '영어유치원 경로', text: def.kr_advanced_line },
    { label: '시험 요구선', text: def.kr_exam_line },
  ]
  const shown = rows.filter((r) => r.text)
  if (shown.length === 0) return null
  const provisional = def.level <= PROVISIONAL_MAX_V
  return (
    <dl className="mt-2 flex flex-col gap-1 break-keep">
      {shown.map((r) => (
        <div key={r.label} className="font-body text-[12px] leading-snug text-[var(--t2)]">
          <dt className="inline font-display font-[700] text-[var(--t1)]">
            {r.label}
            {provisional && (
              <span className="ml-1 rounded-[var(--r-full)] bg-[var(--bg3)] px-1.5 py-0.5 font-display text-[10px] font-[700] text-[var(--t2)]">
                잠정
              </span>
            )}
          </dt>{' '}
          <dd className="inline">{r.text}</dd>
        </div>
      ))}
    </dl>
  )
}

// ══════════════════════════════════════════════════════════════
// 진행 중 응답 보관 — 40문항이 오클릭 한 번에 사라지던 자리
//
// 진단은 최대 40문항인데 답은 React state 에만 쌓였고, `/diagnostic` 은 풀스크린 라우트가
// 아니라 진단 중에도 사이드바·나침반 띠·하단 탭이 그대로 떠 있다. 30문항을 푼 상태에서
// 셸 링크를 잘못 누르거나 새로고침하면 **30개가 전부 사라졌고 확인 대화도 없었다.**
// 제출이 실패해도 재시도 경로가 없어 처음부터 다시 풀어야 했다.
//
// 저장이 되면 확인 대화(모달)는 필요 없다 — CLAUDE.md 는 모달로 학습을 끊는 것을 금지하고,
// "나가도 잃지 않는다" 가 "나가지 마세요" 보다 낫다. 그래서 **막지 않고 보관한다.**
// ══════════════════════════════════════════════════════════════

// 보관 형식 · 결속 판정은 ./progress-store 가 한다(DIAG-RESUME-BIND-01) — 본인 · 같은 진단 · 같은 문항판일 때만 이어 간다.

/** localStorage 는 사파리 프라이빗 모드 등에서 접근 자체가 던진다 — 실패해도 진단은 계속된다(메모리만). */
function browserKV(): KV | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** 제출 · 다시 제출이 쓰는 한 묶음 — 이전 렌더의 selectedTest 를 읽지 않도록 값으로 넘긴다. */
interface SubmitCtx {
  test: TestInfo
  questions: Question[]
  responses: Response[]
  token: number
  /** 이 묶음을 만든 화면의 주인(서버 viewer) — 제출 때 지금 viewer · getUser 와 셋이 같아야 보낸다 */
  owner: string | null
  /** 이 묶음을 만든 시작 · 재개 요청 세대 — 그 뒤 새 시작 · 재개가 있었으면 이 제출은 낡았다 */
  req: number
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const days = Math.floor((Date.now() - then) / 86_400_000)
  if (days <= 0) return '오늘'
  if (days === 1) return '어제'
  if (days < 7) return `${days}일 전`
  if (days < 30) return `${Math.floor(days / 7)}주 전`
  return `${Math.floor(days / 30)}개월 전`
}

export function DiagnosticClient({
  viewerId = null,
  authSource,
  now = Date.now,
  storage,
}: {
  /** 서버가 쿠키 세션으로 확인한 본인 uid — 보관분의 주인. 비교에만 쓰고 DOM · URL 에 싣지 않는다. 비로그인이면 null. */
  viewerId?: string | null
  /** 시험 · 하네스용 인증 원천(없으면 브라우저 세션) */
  authSource?: StoryAuthSource
  /** 시각 주입(시험 · 하네스) */
  now?: () => number
  /** 저장소 주입(시험 · 하네스) — 없으면 localStorage */
  storage?: KV | null
} = {}) {
  const router = useRouter()
  const supabase = createClient()
  const toast = useToast()
  // 기존 Story 인증 경계를 그대로 쓴다 — 확인 전(checking) · 바뀜(changed)에는 개인 보관분을 읽지도 쓰지도 제출하지도 않는다.
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId, authSource)
  const owner = viewerId && authStatus === 'same' ? ownerTag(viewerId) : null
  const kv = (): KV | null => (storage === undefined ? browserKV() : storage)
  /** 시작 · 이어서 하기 요청 세대 — 늦게 온 문항 조회가 더 새 선택을 덮지 않는다. */
  const req = useRef(0)

  const [phase, setPhase] = useState<Phase>('start')
  /** 결과 화면의 1차 CTA(구독 + 학습 시작)가 진행 중인가 — 이중 제출 방지. */
  const [starting, setStarting] = useState(false)
  const startingRecommendation = useRef(false)
  /** 보관된 진행 — 시작 화면에서 "이어서 하기" 로 제시한다. 없으면 null. 본인 · 확인된 신원일 때만 채운다. */
  const [saved, setSaved] = useState<ProgressRecord | null>(null)
  /** 이어서 할 수 없는 이유(문항판이 바뀜 등) — 섞지 않고 말한 뒤 새 시작을 고르게 한다. */
  const [resumeBlocked, setResumeBlocked] = useState<{ text: string; testId: string | null } | null>(null)
  /** 이번 화면에서 답한 최신 응답(본인 · 시험 · 문항판 결속) — 저장이 실패했어도 이어서 하기는 이것을 먼저 쓴다 */
  const memProgress = useRef<ProgressRecord | null>(null)
  /** 옛 형식 보관분이 있다 — 알리기만 한다(이어 받기 · 지우기 없음). */
  const [legacy, setLegacy] = useState(false)
  /** 마지막 보관이 성공했는가 — 실패하면 「보관됨」을 약속하지 않는다. */
  const [storeOk, setStoreOk] = useState(true)
  /** 제출 묶음(다시 제출용) */
  const [lastCtx, setLastCtx] = useState<SubmitCtx | null>(null)
  /** 이어서 하기로 문항을 다시 받는 중 — 버튼 이중 클릭 방지. */
  const [resuming, setResuming] = useState(false)
  const [tests, setTests] = useState<TestInfo[]>([])
  const [loadingTests, setLoadingTests] = useState(true)
  /** 진단 목록을 **읽지 못했다**(조회 오류 · 거부) — 「진단 없음」(오류 없는 빈 목록)과 다르고, 제출 오류(error)와도 섞지 않는다 */
  const [catalogFailed, setCatalogFailed] = useState(false)
  /** 읽지 못한 목록을 다시 읽는 중 — 안내와 단추는 그대로 두고 단추만 대기로 */
  const [catalogRetrying, setCatalogRetrying] = useState(false)
  /** 목록 조회 세대 — 시작 화면을 떠나거나 내려가면 올려 늦은 응답을 버린다 */
  const catalogReq = useRef(0)
  /** 목록 조회 진행 중(동기 잠금) — 다시 읽기 Enter · 클릭이 겹쳐도 조회는 하나 */
  const catalogBusy = useRef(false)
  const [selectedTest, setSelectedTest] = useState<TestInfo | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [responses, setResponses] = useState<Response[]>([])
  const [estimatedLevel, setEstimatedLevel] = useState<number | null>(null)
  const [confidence, setConfidence] = useState<number | null>(null)
  const [interests, setInterests] = useState<string[]>([])
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  /** 관심 분야 추천 다시 읽기(T-0437) — 마지막 누름의 응답만 받는다. 실패하면 이전 목록을 두고 안내만 */
  const interestReq = useRef(0)
  const [interestFailed, setInterestFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastLevel, setLastLevel] = useState<{ level: number; when: string } | null>(null)
  const [infoTest, setInfoTest] = useState<TestInfo | null>(null)
  const [levelGuideOpen, setLevelGuideOpen] = useState(false)
  const [levels, setLevels] = useState<LevelDef[]>([])
  /** 지금 결과를 만든 문항 · 응답 묶음(T-0332) — 결과로 넘어갈 때만 채우고, 새 시작 · 재개가 받아들여지면 비운다 */
  const [resultSource, setResultSource] = useState<{ key: number; questions: Question[]; responses: Response[] } | null>(null)
  const resultSeq = useRef(0)
  /** 늦게 온 관심 분야 응답이 결과 화면을 떠난 뒤 화면을 바꾸지 않게 지금 phase 를 본다 */
  const phaseRef = useRef<Phase>(phase)
  phaseRef.current = phase
  // 결과 화면을 떠나면 진행 중인 관심 분야 요청을 모두 무효로 한다(다시 돌아와도 옛 응답은 버린다 · Root P2)
  useEffect(() => {
    if (phase !== 'results') interestReq.current += 1
  }, [phase])

  // V-Level 정의(SSoT) — 결과 평가 + 레벨 안내에 사용
  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from('vocaflow_levels')
        .select('level, korean_name, capability_name_ko, kr_reality_line, kr_advanced_line, kr_exam_line, english_name, cefr_min, cefr_max, test_score_hints, description_ko')
        .order('level', { ascending: true })
      if (data) setLevels(data as unknown as LevelDef[])
    })()
  }, [supabase])

  // 개인 진행이 가려지는 동안(확인 중 · 바뀜) 레벨 안내 모달을 닫는다 — 모달의 「내 레벨」 강조가 이전 계정 것으로 남지 않게
  const personalVisible = viewerId === null || authStatus === 'same'
  useEffect(() => {
    if (!personalVisible) setLevelGuideOpen(false)
  }, [personalVisible])

  // 팝업 Esc 닫기 (유형 안내 + 레벨 안내 공통)
  useEffect(() => {
    if (!infoTest && !levelGuideOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInfoTest(null)
        setLevelGuideOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [infoTest, levelGuideOpen])

  // 진단 목록 + 지난 결과 — 시작 화면에 들어올 때 한 번, 그리고 읽지 못했을 때 학습자가 누를 때만(같은 SELECT · 자동 재시도 없음).
  //   ⚠️ 예전에는 조회 오류를 전역 error 로 보냈다 — 오류 화면의 「처음으로」는 이미 start 인 phase 를 다시 start 로 둘 뿐이라
  //   조회가 다시 돌지 않았고, 돌아온 화면은 빈 목록을 「사용 가능한 진단이 없어요」로 말했다. 조회가 거부되면 로딩이 끝나지 않았다.
  const loadCatalog = useCallback(async (manual: boolean) => {
    if (catalogBusy.current) return
    catalogBusy.current = true
    const my = ++catalogReq.current
    if (manual) setCatalogRetrying(true)
    else {
      setLoadingTests(true)
      setCatalogFailed(false)
    }
    let testsData: unknown
    let userData: { user: { id: string } | null } | null = null
    try {
      const [testsRes, userRes] = await Promise.all([
        supabase
          .from('vrl_diagnostic_tests')
          .select(
            'id, name_ko, test_type, target_axis, target_track_id, question_count, estimated_minutes, description_ko',
          )
          .eq('is_active', true)
          .order('test_type', { ascending: true }),
        supabase.auth.getUser(),
      ])
      if (testsRes.error) throw testsRes.error
      testsData = testsRes.data
      userData = userRes.data
    } catch {
      if (my !== catalogReq.current) return
      catalogBusy.current = false
      setLoadingTests(false)
      setCatalogRetrying(false)
      setCatalogFailed(true)
      return
    }
    if (my !== catalogReq.current) return
    catalogBusy.current = false
    setLoadingTests(false)
    setCatalogRetrying(false)
    setCatalogFailed(false)
    setTests((testsData ?? []) as TestInfo[])

    if (userData?.user?.id) {
      try {
        const { data: snap } = await supabase
          .from('user_level_snapshots')
          .select('v_level, taken_at')
          .eq('user_id', userData.user.id)
          .order('taken_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (snap && my === catalogReq.current) setLastLevel({ level: snap.v_level as number, when: snap.taken_at as string })
      } catch {
        /* 지난 결과는 보조 정보 — 못 읽으면 표시하지 않는다(기존과 같다) */
      }
    }
  }, [supabase])

  // start phase mount — fetch tests + last result
  useEffect(() => {
    if (phase !== 'start') return
    void loadCatalog(false)
    return () => {
      // 시작 화면을 떠나거나 내려가면 진행 중 조회는 무효 — 늦은 응답은 목록 · 상태를 바꾸지 않는다
      catalogReq.current += 1
      catalogBusy.current = false
    }
  }, [phase, loadCatalog])

  // 보관된 진행 — 본인 신원이 확인된(same) 뒤에만 읽는다. 자동으로 이어 붙이지 않고 "이어서 하기" 로 제시한다.
  //   신원이 바뀌거나 확인 전이면 보이지 않는다. 옛 형식은 알리기만 한다.
  useEffect(() => {
    if (phase !== 'start') return
    if (!owner) {
      setSaved(null)
      setLegacy(false)
      return
    }
    const store = kv()
    const r = readProgress(store, owner, now())
    // 저장소보다 이번 화면의 메모리 응답이 최신이다(저장 실패 · 늦은 쓰기) — 결속이 맞는 메모리를 먼저 쓴다
    const pick = pickResumeSource(memProgress.current, r.kind === 'ok' ? r.rec : null, owner)
    setSaved(pick)
    setLegacy(!pick && hasLegacyProgress(store, now()))
    if (!pick && r.kind === 'invalid') setResumeBlocked({ text: RESUME_REASON_TEXT.invalid, testId: null })
    // 만료도 조용히 숨기지 않는다 — 이유와 「새로 시작」을 보인다
    if (!pick && r.kind === 'expired') setResumeBlocked({ text: RESUME_REASON_TEXT.expired, testId: r.testId })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kv · now 는 주입 값(렌더마다 같은 원천)
  }, [phase, owner])

  /** 문항 목록 — 시작과 이어서 하기가 같은 쿼리를 쓴다(둘이 갈라지면 이어붙일 수 없다). */
  async function fetchQuestions(testId: string): Promise<{ data: Question[] } | { err: string }> {
    const { data, error: qErr } = await supabase
      .from('vrl_diagnostic_questions')
      .select('id, word, target_v_level, target_track_level, display_order')
      .eq('test_id', testId)
      .order('display_order', { ascending: true })
    if (qErr || !data) return { err: qErr?.message ?? '문항을 불러올 수 없어요' }
    return { data: data as Question[] }
  }

  /** 요청이 아직 유효한가 — 더 새 시작 · 이어서 하기가 없었고, 로그인 화면이면 신원이 그대로다. */
  const stillMine = (my: number, token: number) => acceptFetch(my, req.current, viewerId === null || guard.isCurrent(token))
  /** 제출 진행 중 — 같은 묶음을 두 번 보내지 않는다 */
  const submittingReq = useRef<number | null>(null)
  /** 새 시작의 문항 조회가 진행 중(그 요청 세대) — 그동안 진행 화면의 답 단추를 잠근다(이전 진단 문항에 답해 새 시험으로 보관되지 않게) */
  const [startPending, setStartPending] = useState<number | null>(null)
  /** 답 단추 잠김 — 잠근 시작 요청이 **지금 세대**일 때만. 재개 · 다른 시작이 대체하면 저절로 풀린다 */
  const startLocked = answerLocked(startPending, req.current)
  /** 완답 확인 화면 잠금 = 새 시작 조회 잠금과 같다(「처음부터 새로 풀기」가 그 조회를 연다). 그 조회가 끝나거나 대체되면 풀린다 */
  const reviewLocked = startLocked

  async function startTest(test: TestInfo) {
    const my = ++req.current
    const token = guard.token()
    // 진행 중이던 이어서 하기는 이 시작이 대체한다 — 그 요청의 finally 는 세대가 달라 resuming 을 풀지 않는다
    setResuming(false)
    setError(null)
    setResumeBlocked(null)
    setStartPending(my)
    // selectedTest · questions · responses 는 이 요청이 받아들여질 때 **한 묶음으로** 바꾼다 —
    //   먼저 selectedTest 만 바꾸면, 조회가 버려졌을 때 이전 진단의 문항 · 답이 새 시험 이름으로 보이고 보관된다
    let got: Awaited<ReturnType<typeof fetchQuestions>>
    try {
      got = await fetchQuestions(test.id)
    } finally {
      if (my === req.current) setStartPending(null)
    }
    if (!stillMine(my, token)) return
    if ('err' in got) {
      setError(got.err)
      return
    }
    const data = got.data
    setSelectedTest(test)
    // 새로 시작하면 본인 보관분은 버린다 — 두 진단의 답이 섞이면 안 된다. 옛 형식 · 다른 계정 보관분은 건드리지 않는다.
    if (owner) clearProgress(kv(), owner)
    memProgress.current = null
    setSaved(null)
    setLastCtx(null)
    setStoreOk(true)
    setResultSource(null)
    setQuestions(data)
    setCurrentIdx(0)
    setResponses([])
    setPhase('question')
  }

  /**
   * 보관된 진행을 이어서 푼다 — 같은 진단 · 같은 문항판에서 끊김 없이 답한 접두 다음 문항부터.
   * 문항판이 바뀌었거나 순서 · 중복이 어긋나면 섞지 않고 이유를 말한다(새 시작은 학습자가 고른다).
   * 모든 문항에 답한 보관분이어도 **저절로 제출하지 않는다** — 확인 화면에서 명시적으로 제출한다.
   */
  async function resumeTest(progress: ProgressRecord) {
    if (resuming || !owner || progress.owner !== owner) return
    const my = ++req.current
    const token = guard.token()
    setStartPending(null)
    setResuming(true)
    try {
      // 시작 화면에서 읽은 뒤 시간이 흘렀을 수 있다 — 이어서 하는 순간 주입 시각으로 다시 잰다
      if (now() - progress.savedAt > PROGRESS_TTL_MS) {
        setSaved(null)
        setResumeBlocked({ text: RESUME_REASON_TEXT.expired, testId: progress.testId })
        return
      }
      const test = tests.find((t) => t.id === progress.testId)
      if (!test) {
        // 진단 자체가 사라졌다(비공개 전환 등) — 보관분은 지우지 않고 이유만 말한다.
        setResumeBlocked({ text: RESUME_REASON_TEXT.test, testId: null })
        return
      }
      setError(null)
      const got = await fetchQuestions(test.id)
      if (!stillMine(my, token)) return
      if ('err' in got) {
        setError(got.err)
        return
      }
      const data = got.data
      const plan = planResume(progress, test.id, data)
      if (!plan.ok) {
        setResumeBlocked({ text: RESUME_REASON_TEXT[plan.reason], testId: test.id })
        return
      }
      setResumeBlocked(null)
      setResultSource(null)
      setSelectedTest(test)
      setQuestions(data)
      setResponses(plan.responses)
      memProgress.current = { v: 2, owner, testId: test.id, sig: questionSig(data), responses: plan.responses.map((x) => ({ ...x })), savedAt: progress.savedAt }
      setLastCtx(null)
      if (plan.complete) {
        setCurrentIdx(Math.max(0, data.length - 1))
        setPhase('review')
        return
      }
      setCurrentIdx(resumeNextIndex(plan) ?? 0)
      setPhase('question')
    } finally {
      if (my === req.current) setResuming(false)
    }
  }

  function handleAnswer(knew: boolean) {
    const q = questions[currentIdx]
    if (!q || !selectedTest) return
    if (startLocked) return
    if (viewerId !== null && authStatus !== 'same') return
    const next: Response[] = [...responses, { question_id: q.id, knew }]
    setResponses(next)
    // ⚠️ **답할 때마다** 보관한다. 마지막에 한 번 저장하면 잃는 경우가 정확히 유실 사례다.
    //   본인 신원이 확인된 경우에만 · 이 문항판 서명과 함께. 실패하면 「보관됨」 문구를 거둔다.
    if (owner) {
      const rec = { owner, testId: selectedTest.id, sig: questionSig(questions), responses: next }
      memProgress.current = { v: 2, ...rec, savedAt: now() }
      setStoreOk(writeProgress(kv(), rec, now()))
    }
    if (currentIdx + 1 >= questions.length) void submit({ test: selectedTest, questions, responses: next, token: guard.token(), owner: viewerId, req: req.current })
    else setCurrentIdx(currentIdx + 1)
  }

  async function submit(ctx: SubmitCtx) {
    const { questions: qs, responses: finalResponses } = ctx
    // 판정은 순수 함수(canSubmit) — 시작 · 재개 요청 세대 · 묶음 owner · 인증 세대 · 완답 · 진행 중 여부를 한 곳에서 본다
    const block = canSubmit({
      ctxReq: ctx.req,
      curReq: req.current,
      ctxOwner: ctx.owner,
      viewerId,
      authOk: viewerId === null || guard.isCurrent(ctx.token),
      complete: completeFor(finalResponses, qs),
      // 같은 세대 안의 진행 중 제출만 막는다 — 이전 세대 제출이 대기 중이어도 새 세대 제출은 막히지 않는다
      busy: answerLocked(submittingReq.current, req.current),
    })
    if (block === 'stale' || block === 'busy') return
    setLastCtx(ctx)
    if (block === 'owner' || block === 'auth') {
      setError('로그인한 계정이 바뀌어 제출하지 않았어요. 새로 고침해 주세요.')
      return
    }
    if (block === 'incomplete') {
      setError('답이 지금 문항과 맞지 않아 제출하지 않았어요. 처음부터 다시 풀어 주세요.')
      return
    }
    submittingReq.current = ctx.req
    try {
      await submitChecked(ctx)
    } finally {
      // 화면의 제출 세대(submittingReq)가 아직 이 제출일 때만 정리한다(answerLocked 와 같은 세대 규칙) —
      //   더 새 세대의 제출이 화면을 맡았으면 이 늦은 finally 는 busy 도 phase 도 건드리지 않는다
      const mine = answerLocked(submittingReq.current, ctx.req)
      if (mine) submittingReq.current = null
      // 새 시작 · 재개가 이 제출을 대체했는데 그 요청이 화면을 아직 못 바꿨으면(예: 신원 확인 중이라 버려짐)
      //   「결과 분석 중」에 갇히지 않게 시작 화면으로 돌린다
      if (mine && !acceptFetch(ctx.req, req.current, true)) setPhase((cur) => (cur === 'submitting' ? 'start' : cur))
    }
  }

  async function submitChecked(ctx: SubmitCtx) {
    const { test: selectedTest, questions: qs, responses: finalResponses } = ctx
    /** 기다린 뒤마다 — 새 시작 · 재개가 이 제출을 대체했으면 조용히 그만둔다(새 화면을 덮지 않는다) */
    const replaced = () => !acceptFetch(ctx.req, req.current, true)
    setPhase('submitting')
    setError(null)

    // 제출 직전 문항판을 다시 받아 시작 · 재개 때 고정한 판(ctx.questions)의 서명과 맞춘다 —
    //   그 사이 서버의 본문 · 난도 · 순서가 바뀌었으면 옛 판의 답을 새 판 결과로 보내지 않는다.
    const fresh = await fetchQuestions(selectedTest.id)
    if (replaced()) return
    if (viewerId !== null && !guard.isCurrent(ctx.token)) {
      setError('로그인한 계정이 바뀌어 제출하지 않았어요. 새로 고침해 주세요.')
      return
    }
    if ('err' in fresh) {
      setError(fresh.err)
      return
    }
    if (questionSig(fresh.data) !== questionSig(qs)) {
      setError('그 사이 진단 문항이 바뀌어 제출하지 않았어요. 처음부터 다시 풀어 주세요.')
      return
    }

    const { data: userData } = await supabase.auth.getUser()
    if (replaced()) return
    const userId = userData.user?.id
    if (!userId) {
      setError('로그인이 필요해요')
      return
    }
    // 제출 경계 — 지금 요청의 계정이 이 화면의 주인(서버 viewer)과 다르면 거부한다.
    //   클라이언트가 고른 owner 를 권한 근거로 쓰지 않고, 같은 제출 코드 안에서 getUser 와 맞춘다.
    if (!submitOwnerOk(ctx.owner, viewerId, userId) || !guard.isCurrent(ctx.token)) {
      setError('로그인한 계정이 바뀌어 제출하지 않았어요. 새로 고침해 주세요.')
      return
    }

    const { data: insertData, error: insertErr } = await supabase
      .from('user_diagnostic_results')
      .insert({
        user_id: userId,
        test_id: selectedTest.id,
        responses: finalResponses as unknown as never,
      })
      .select('id')
      .single()

    const authGone = () => {
      if (replaced()) return true
      if (guard.isCurrent(ctx.token)) return false
      setError('로그인한 계정이 바뀌어 결과 반영을 멈췄어요. 새로 고침해 주세요.')
      return true
    }
    if (authGone()) return
    if (insertErr || !insertData) {
      setError(insertErr?.message ?? '결과 저장 실패')
      return
    }

    // ⚠️ rpc() 인자는 반드시 문자열 리터럴로 둘 것 (변수로 넘기지 말 것).
    //   RPC 권한 감사는 코드에서 호출되는 함수 이름을 정적으로 모아 "아무도 안 부르는데
    //   anon 에 열린 함수" 를 찾아낸다. 예전엔 여기가 `rpc(rpcName)` 이라 그 수집에서
    //   빠졌고, 하마터면 진단 3종의 EXECUTE 를 회수해 이 흐름을 조용히 죽일 뻔했다.
    //   회귀 락: src/lib/auth/__tests__/rpc-call-sites.test.ts
    const p = { p_result_id: insertData.id }
    if (authGone()) return
    const { data: applyData, error: applyErr } =
      selectedTest.test_type === 'track'
        ? await supabase.rpc('analyze_and_apply_track_diagnostic_result', p)
        : selectedTest.test_type === 'comprehensive'
          ? await supabase.rpc('analyze_and_apply_comprehensive_diagnostic_result', p)
          : await supabase.rpc('analyze_and_apply_diagnostic_result', p)

    // 오류도 반영 전에 세대 · 인증을 본다 — 이전 제출의 분석 실패가 새 진단 화면을 덮지 않게
    if (authGone()) return
    if (applyErr) {
      setError(applyErr.message)
      return
    }

    const result = Array.isArray(applyData) ? applyData[0] : applyData
    const r = result as unknown as
      | { estimated_v_level?: number; estimated_track_level?: number; confidence?: number }
      | null
    const lvl =
      selectedTest.test_type === 'track' ? r?.estimated_track_level : r?.estimated_v_level
    if (authGone()) return
    setEstimatedLevel(lvl ?? null)
    setConfidence(r?.confidence ?? null)

    // 결과가 DB 에 남았으므로 본인 보관분은 역할이 끝났다 — 남겨 두면 다음 방문에
    // 이미 끝낸 진단을 "이어서 하기" 로 권하게 된다.
    clearProgress(kv(), ownerTag(userId))
    memProgress.current = null
    setSaved(null)

    // 추천을 기다리는 사이 다른 진단 시작 · 인증 재확인이 있었으면 이 결과로 새 화면을 덮지 않는다
    //   authGone = 같은 요청 세대(acceptFetch) · 같은 인증 세대 — 대체됐으면 조용히, 인증이 바뀌었으면 안내하고 멈춘다
    if (selectedTest.test_type === 'base_v_level' || selectedTest.test_type === 'comprehensive') {
      if (authGone()) return
      const recs = await loadRecommendations(userId, [])
      if (authGone()) return
      setRecommendations(recs)
    }
    if (authGone()) return
    setPhase('results')
    // 단어 목록은 이 제출 묶음(ctx)에서만 — 화면 state 의 questions · responses 를 다시 읽지 않는다(같은 틱이라 한 번에 그려진다)
    setResultSource({ key: ++resultSeq.current, questions: qs, responses: finalResponses })
  }

  async function loadRecommendations(userId: string, selectedInterests: string[]): Promise<Recommendation[]> {
    const { data } = await supabase.rpc('recommend_word_sets_for_user', {
      p_user_id: userId,
      p_interests: selectedInterests.length > 0 ? selectedInterests : undefined,
    })
    return (data ?? []) as Recommendation[]
  }

  /**
   * 관심 분야를 바꿀 때의 추천 다시 읽기(T-0437).
   * - 누를 때마다 세대를 하나 올리고, 응답은 마지막 세대이고 아직 결과 화면일 때만 받는다(늦은 [A] 가 [A,B] 를 덮지 않는다).
   * - rpc 오류 · 거부는 「추천 없음」이 아니다 — 이전 목록을 그대로 두고 안내만 한다. 자동 재시도 없음.
   */
  async function refreshInterestRecommendations(selectedInterests: string[]) {
    const my = ++interestReq.current
    // 보낸 때의 결과 세대도 묶는다 — 기다리는 사이 다른 진단으로 새 결과가 나오면 옛 응답은 버린다(Root P2)
    const forResult = resultSeq.current
    const current = () => my === interestReq.current && forResult === resultSeq.current && phaseRef.current === 'results'
    let recs: Recommendation[] | null = null
    try {
      const { data: userData } = await supabase.auth.getUser()
      const userId = userData.user?.id
      if (!userId) return
      const { data, error: recErr } = await supabase.rpc('recommend_word_sets_for_user', {
        p_user_id: userId,
        p_interests: selectedInterests.length > 0 ? selectedInterests : undefined,
      })
      if (!recErr) recs = (data ?? []) as Recommendation[]
    } catch {
      recs = null
    }
    if (!current()) return
    if (recs === null) {
      setInterestFailed(true)
      return
    }
    setInterestFailed(false)
    setRecommendations(recs)
  }

  /**
   * 결과 화면의 1차 CTA — **진단이 끝난 자리에서 곧장 첫 학습으로 들어간다.**
   *
   * 왜 이렇게 바꿨나 (D5 · 가입 후 첫 학습까지 화면 전환 ≤3):
   *   예전 목적지는 `/wordvault` 였는데 **방금 가입·진단한 사람의 단어장은 정의상 비어 있다** —
   *   빈 상태 화면이 다시 `/library` 로 내보내는, 아무 결정도 받지 않는 중간 화면이었다.
   *   여기서 추천 세트 하나를 구독하면 `subscribeSet` 이 첫 세션 분량(최대 40개, 도서 챕터
   *   세트는 `commit_chapter_vocab` 이 정하는 8~30개)을 `vocabularies` 에 넣고,
   *   성공 뒤에는 그 세트의 정본 표제어와 본인 단어가 겹치는 개인 카드만 연다.
   *   다른 출처에서 먼저 보유했던 단어도 기존 개인 ID·뜻·FSRS를 그대로 쓴다.
   *
   * ⚠️ **자동 구독이 아니라 버튼이 하는 일이다.** 학습자 데이터에 쓰는 동작을 화면이 조용히
   *    대신하지 않는다 — 라벨이 세트 이름을 말하고, 구독은 `/library/vocab` 에서 해지된다.
   *
   * 실패해도 막다른 화면을 만들지 않는다(D4) — 사유를 말하고 `/hub` 로 보낸다.
   */
  async function startWithRecommendation(rec: Recommendation) {
    if (starting || startingRecommendation.current) return
    startingRecommendation.current = true
    setStarting(true)
    try {
      const res = await subscribeSet(rec.set_id)
      if (!res.ok) {
        toast.error(
          res.reason === 'not_published'
            ? '이 단어장은 지금 담을 수 없어요. 오늘 할 일에서 다른 걸 골라볼까요?'
            : isImportPending(res)
              // 구독은 기록됐다 — 「담지 못했어요」로만 말하면 공용 단어장에서 「구독 중 · 단어 0개」를 보고 어리둥절하다
              ? '구독은 됐지만 단어를 담지 못했어요. 공용 단어장에서 「다시 담기」로 마칠 수 있어요.'
              : (res.message ?? '단어장을 담지 못했어요. 오늘 할 일에서 이어가 주세요.'),
        )
        router.push('/hub')
        return
      }
      const query = new URLSearchParams({ set: rec.set_id, owned: '1', limit: '40', from: '/diagnostic' })
      router.push(`/flashcard/play?${query.toString()}`)
    } catch {
      toast.error('단어장을 담지 못했어요. 오늘 할 일에서 이어가 주세요.')
      router.push('/hub')
    } finally {
      startingRecommendation.current = false
      setStarting(false)
    }
  }

  function toggleInterest(key: string) {
    const next = interests.includes(key)
      ? interests.filter((i) => i !== key)
      : [...interests, key]
    setInterests(next)
    void refreshInterestRecommendations(next)
  }

  // ── Render ──
  // 개인 진행(문항 위치 · 응답 · 보관분 · 지난 결과 · 오류 속 응답 수)은 **본인 신원이 확인된(same) 동안만** 그린다.
  //   확인 중(checking — 첫 진입 · 뒤로/앞으로 캐시 복귀)이나 바뀜(changed)에는 공개 시작 화면(설명 · 목록)만 남기고 안내를 얹는다.
  //   비로그인(viewer 없음)은 원래대로 메모리 진행만 — 보관분이 없다.
  const personalOk = viewerId === null || authStatus === 'same'
  const view: Phase = personalOk ? phase : 'start'
  const authNotice =
    authStatus === 'changed' ? (
      <div role="status" className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4" data-testid="diag-auth-changed">
        <p className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">로그인한 계정이 바뀌어 진단을 멈췄어요</p>
        <p className="mt-1 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
          진행 중이던 답은 이전 계정의 것이라 보이거나 제출하지 않아요. 새로 고침하면 지금 계정으로 다시 시작할 수 있어요.
        </p>
      </div>
    ) : viewerId !== null && authStatus === 'checking' && phase !== 'start' ? (
      <p role="status" className="mb-6 break-keep rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4 font-body text-[13px] text-[var(--t2)]" data-testid="diag-auth-checking">
        로그인 상태를 다시 확인하는 중이에요. 확인되면 진단을 이어서 보여 드려요.
      </p>
    ) : null

  if (error && personalOk) {
    return (
      <div className="mx-auto max-w-[var(--ios-content-max)] px-4 py-6 md:px-6 md:py-8">
        <div className="rounded-[var(--r-lg)] border border-[var(--bde)] bg-[var(--error-light)] p-6">
          <p className="break-keep font-body text-[var(--error-ink)]">{error}</p>
          {/* ⚠️ 제출이 실패했을 때 유일한 버튼이 「처음으로」였다 — 40문항을 처음부터 다시 풀라는
              말이다. 답은 아직 메모리에도 보관함에도 살아 있으므로 **같은 답으로 다시 제출**한다. */}
          {lastCtx && lastCtx.responses.length > 0 && (viewerId === null || authStatus === 'same') && (
            <>
              <p className="mt-2 break-keep font-body text-[13px] text-[var(--t2)]">
                답한 {lastCtx.responses.length}문항은 그대로 남아 있어요. 다시 보내볼까요?
              </p>
              <button
                onClick={() => {
                  setError(null)
                  void submit({ ...lastCtx, token: guard.token() })
                }}
                className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97]"
              >
                답한 그대로 다시 제출
              </button>
            </>
          )}
          <div className="mt-3">
            <button
              onClick={() => {
                setError(null)
                setPhase('start')
              }}
              className="inline-flex min-h-[44px] items-center font-display text-[12px] font-[600] text-[var(--p)] underline transition-colors duration-[var(--dur-normal)] hover:text-[var(--p-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            >
              처음으로
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (view === 'start') {
    const primary =
      tests.find((t) => presoKey(t) === 'base_v_level') ??
      tests.find((t) => TEST_PRESENTATION[presoKey(t)]?.recommended) ??
      tests[0] ??
      null
    const secondary = tests.filter((t) => t.id !== primary?.id)

    // 목표 라벨 (means-end: 사용자의 목표 → 진단 매핑)
    const GOAL: Record<string, string> = {
      comprehensive: '여러 목표를 한 번에',
      csat_korean: '수능 준비',
      business_english: '토익·직장 영어',
      academic_english: '토플·IELTS·유학',
      base_v_level: '전반적인 영어',
    }

    // 추천 기본값 — 압도적으로 부각 (default effect + 불안 완화)
    const renderHero = (t: TestInfo) => {
      const p = TEST_PRESENTATION[presoKey(t)]
      if (!p) return null
      return (
        // Tines 진한 면 — 그라데이션 없이 단색 한 장(참조 보라 통판).
        <div className="rounded-[var(--r-2xl)] bg-[var(--p)] p-6 text-[var(--on-p)] shadow-[var(--sh-md)]">
          <span className="inline-flex items-center gap-1 rounded-[var(--r-full)] bg-[var(--active)] px-3 py-1 font-display text-[11px] font-[700] text-[var(--on-active)]">
            처음이라면 여기서 시작
          </span>
          <h2 className="mt-3 font-display text-[24px] font-[700] leading-tight">{p.title}</h2>
          <p className="mt-1.5 font-body text-[14px] leading-relaxed opacity-90">
            목표가 뚜렷하지 않다면, 이 진단 하나로 충분해요.
          </p>
          <p className="mt-3 inline-block rounded-[var(--r-full)] bg-white/15 px-3 py-1 font-body text-[12px]">
            {t.question_count}문항 · 약 {t.estimated_minutes}분
          </p>
          <ScanRungs last={personalOk && lastLevel ? lastLevel.level : null} />
          <div className="mt-5 flex gap-2">
            <button
              onClick={() => void startTest(t)}
              data-testid="diag-test-start"
              className="group flex flex-1 items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--ti)] px-5 py-3 font-display text-[15px] font-[700] text-[var(--p)] shadow-[var(--sh-sm)] transition-transform hover:scale-[1.01] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--p)]"
            >
              진단 시작
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </button>
            <button
              onClick={() => setInfoTest(t)}
              className="inline-flex items-center gap-1 rounded-[var(--r-md)] border border-[color-mix(in_srgb,var(--on-p)_40%,transparent)] px-4 py-3 font-display text-[14px] font-[600] text-[var(--on-p)] transition-colors hover:bg-white/10"
            >
              <Info size={14} aria-hidden /> 안내
            </button>
          </div>
        </div>
      )
    }

    // 목표 기반 보조 진단 — 조용한 위계 (recognition over recall: 목표 라벨 우선)
    // 목표별 진단 — Tines 옅은 색 면을 돌려 쓴다(흰 상자만 이어지던 목록에 색 구획 리듬).
    const GOAL_TINTS = ['tone-lavender', 'tone-green', 'tone-peach', 'tone-teal'] as const
    const renderGoal = (t: TestInfo, i = 0) => {
      const p = TEST_PRESENTATION[presoKey(t)]
      if (!p) return null
      const goal = GOAL[presoKey(t)] ?? p.title
      return (
        <div
          key={t.id}
          className={`${GOAL_TINTS[i % GOAL_TINTS.length]} flex items-center gap-3 rounded-[20px] border border-transparent p-5 transition-colors hover:border-[var(--p)]`}
        >
          <SealMark label={goal} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[14px] font-[700] text-[var(--t1)]">{goal}</p>
            <p className="truncate font-body text-[11px] text-[var(--t2)]">
              {p.title} · {t.question_count}문항 · {t.estimated_minutes}분
            </p>
          </div>
          <button
            onClick={() => setInfoTest(t)}
            aria-label={`${goal} 안내`}
            // 44px 하한 — 실측 32x32 (목표 4종 전부). 아이콘(16px)은 그대로, 히트영역만 키운다.
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-full)] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <Info size={16} />
          </button>
          <button
            onClick={() => void startTest(t)}
            // 44px 하한 — 실측 69x34. 진단 목록의 **시작 버튼**이라 가장 자주 눌린다.
            className="group inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[var(--r-md)] bg-[var(--bg3)] px-4 py-2 font-display text-[12px] font-[700] text-[var(--t1)] transition-colors hover:bg-[var(--ju)] hover:text-[var(--on-ju)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)]"
          >
            시작
            <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>
        </div>
      )
    }

    return (
      <div className="mx-auto max-w-[var(--ios-content-wide-max)] px-4 py-6 md:px-6 md:py-8">
        <header className="tone-lavender mb-8 rounded-[28px] px-6 py-8 md:px-12 md:py-12">
          {/* Tines 머리 문법 — 라벤더 머리 면 안에 모노 눈썹 → 큰 제목 */}
          <p className="mb-3 font-mono text-[12px] font-[700] uppercase tracking-[0.08em] text-[var(--p)]">Diagnostic · 단계 점검</p>
          <h1 className="font-display text-[36px] font-[800] leading-[1.05] tracking-[-0.02em] text-[var(--t1)] md:text-[52px]">
            어휘 진단
          </h1>
          <p className="mt-3 font-body text-[15px] leading-relaxed text-[var(--t2)]">
            단어를 보고 <strong className="text-[var(--t1)]">안다/모른다</strong>만 고르면 돼요.
            3~6분이면 끝나고, <strong className="text-[var(--t1)]">언제든 다시</strong> 받을 수
            있어요.
          </p>
        </header>

        {/* 하다 만 진단 — 보관된 답을 되돌려 준다. 자동으로 이어 붙이지 않고 고르게 한다. */}
        {authNotice}

        {owner && resumeBlocked && (
          <div role="status" className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4" data-testid="diag-resume-blocked">
            <p className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">이어서 할 수 없어요</p>
            <p className="mt-1 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
              {resumeBlocked.text} 보관된 답은 지금 문항과 섞지 않아요.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              {resumeBlocked.testId && tests.some((t) => t.id === resumeBlocked.testId) && (
                <button
                  type="button"
                  data-testid="diag-restart"
                  onClick={() => {
                    const t = tests.find((x) => x.id === resumeBlocked.testId)
                    if (t) void startTest(t)
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97]"
                >
                  이 진단 처음부터 새로 시작
                </button>
              )}
              <button
                type="button"
                onClick={() => setResumeBlocked(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[14px] font-[600] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
              >
                닫기
              </button>
            </div>
          </div>
        )}

        {owner && legacy && !saved && (
          <p role="status" className="mb-6 break-keep rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[13px] leading-relaxed text-[var(--t2)]" data-testid="diag-legacy">
            {RESUME_REASON_TEXT.legacy} 아래에서 진단을 새로 시작할 수 있어요.
          </p>
        )}

        {owner && saved && saved.owner === owner && !resumeBlocked && tests.some((t) => t.id === saved.testId) && (
          <div className="mb-6 rounded-[var(--r-lg)] border border-[var(--p)] bg-[var(--p-light)] p-4">
            <p className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">
              하다 만 진단이 있어요 — {saved.responses.length}문항까지 답했어요
            </p>
            <p className="mt-1 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
              이어서 하면 답한 문항은 건너뛰고 그다음부터 물어봐요.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => void resumeTest(saved)}
                disabled={resuming}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resuming ? (
                  <>
                    <Loader2 size={14} className="mr-2 animate-spin" aria-hidden /> 불러오는 중…
                  </>
                ) : (
                  '이어서 하기'
                )}
              </button>
              <button
                onClick={() => {
                  if (owner) clearProgress(kv(), owner)
                  memProgress.current = null
                  setSaved(null)
                }}
                disabled={resuming}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[14px] font-[600] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
              >
                지우고 처음부터
              </button>
            </div>
          </div>
        )}

        {/* 지난 결과 — 컴팩트 요약 */}
        {personalOk && lastLevel && (
          <div className="mb-6 flex items-center justify-between rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3">
            <span className="flex items-center gap-1 font-body text-[13px] text-[var(--t2)]">
              지난 결과{' '}
              <strong className="font-display text-[var(--t1)]">V{lastLevel.level}</strong>
              <button
                onClick={() => setLevelGuideOpen(true)}
                aria-label="레벨 안내 보기"
                // 44px 하한 — 실측 20x20. 아이콘(13px)은 그대로 두고 히트영역만 키운다.
                className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--r-full)] text-[var(--t2)] transition-colors hover:bg-[var(--bg3)] hover:text-[var(--p)]"
              >
                <Info size={13} aria-hidden />
              </button>
              <span className="text-[var(--t2)]">· {relativeTime(lastLevel.when)}</span>
            </span>
            <button
              onClick={() => router.push('/diagnostic/history')}
              // 44px 하한 — 실측 50x18. 글자 크기는 유지하고 세로 여백으로 채운다.
              className="inline-flex min-h-[44px] items-center px-2 font-display text-[12px] font-[600] text-[var(--p)] hover:underline"
            >
              기록 보기
            </button>
          </div>
        )}

        {/* 진단 선택 — 추천 기본값 부각(default effect) + 목표 기반 분기(means-end) */}
        {catalogFailed ? (
          // 읽지 못함 — 「진단 없음」이 아니다. 같은 목록 조회를 학습자가 누를 때만 다시 한다(자동 재시도 없음).
          <div role="alert" data-diag-catalog="unavailable" className="flex flex-col items-start gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4">
            <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
              진단 목록을 지금 불러오지 못했어요. 진단이 없다는 뜻은 아니에요. 잠시 뒤 다시 불러와 주세요.
            </p>
            <button
              type="button"
              onClick={() => void loadCatalog(true)}
              disabled={catalogRetrying}
              aria-busy={catalogRetrying || undefined}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            >
              {catalogRetrying && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {catalogRetrying ? '다시 불러오는 중…' : '진단 목록 다시 불러오기'}
            </button>
          </div>
        ) : loadingTests ? (
          <div className="flex items-center gap-2 font-body text-[13px] text-[var(--t2)]">
            <Loader2 size={14} className="animate-spin" /> 진단 목록 불러오는 중…
          </div>
        ) : tests.length === 0 ? (
          <p className="font-body text-[13px] text-[var(--t2)]">사용 가능한 진단이 없어요.</p>
        ) : (
          <>
            {primary && renderHero(primary)}

            {secondary.length > 0 && (
              <section aria-label="목표별 진단" className="mt-7">
                <div className="mb-3 flex items-center gap-3">
                  <span className="font-display text-[12px] font-[700] uppercase tracking-[0.06em] text-[var(--t2)]">
                    또는, 목표가 분명하다면
                  </span>
                  <span className="h-px flex-1 bg-[var(--bd)]" aria-hidden />
                </div>
                <div className="grid gap-3 md:grid-cols-2">{secondary.map((t, i) => renderGoal(t, i))}</div>
              </section>
            )}
          </>
        )}

        {/* 유형별 안내 팝업 */}
        {infoTest && (
          <InfoModal test={infoTest} onClose={() => setInfoTest(null)} onStart={() => { const t = infoTest; setInfoTest(null); void startTest(t); }} />
        )}
        {/* 레벨 안내 팝업 */}
        {levelGuideOpen && (
          <LevelGuideModal
            levels={levels}
            currentLevel={personalOk ? (lastLevel?.level ?? null) : null}
            isTrack={false}
            onClose={() => setLevelGuideOpen(false)}
          />
        )}
      </div>
    )
  }

  if (view === 'review' && selectedTest) {
    return (
      <div className="mx-auto max-w-[var(--ios-content-max)] px-4 py-6 md:px-6 md:py-8" data-testid="diag-review">
        <div className="rounded-[var(--r-lg)] border border-[var(--p)] bg-[var(--p-light)] p-6">
          <p className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">모든 문항에 답한 진단이에요 — {responses.length}문항</p>
          <p className="mt-1 break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
            보관된 답을 그대로 제출할까요? 제출하기 전에는 결과가 저장되지 않아요.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-testid="diag-review-submit"
              disabled={reviewLocked}
              onClick={() => void submit({ test: selectedTest, questions, responses, token: guard.token(), owner: viewerId, req: req.current })}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 font-display text-[14px] font-[700] text-[var(--on-ju)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
            >
              이 답으로 제출
            </button>
            <button
              type="button"
              disabled={reviewLocked}
              onClick={() => {
                // startTest 가 세대를 올리며 동기적으로 startPending 을 잠근다 — 두 단추가 즉시 잠기고, 조회가 끝나거나 대체되면 풀린다
                void startTest(selectedTest)
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[14px] font-[600] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {reviewLocked ? '새로 불러오는 중…' : '처음부터 새로 풀기'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (view === 'submitting') {
    return (
      <div className="mx-auto max-w-[var(--ios-content-max)] px-6 py-8 text-center">
        <Loader2 size={32} className="mx-auto animate-spin text-[var(--p)]" />
        <p className="mt-4 font-display text-[14px] font-[600] text-[var(--t2)]">결과 분석 중…</p>
      </div>
    )
  }

  if (view === 'question') {
    const q = questions[currentIdx]
    if (!q) return null
    const progress = ((currentIdx + 1) / questions.length) * 100
    return (
      <div className="mx-auto max-w-[var(--ios-content-max)] px-4 py-6 md:px-6 md:py-8">
        <div className="mb-8">
          {/* 나가는 것을 막지 않는다(모달 금지) — 대신 답이 남는다는 사실을 라벨이 말한다.
              답은 매 문항 localStorage 에 보관되고 시작 화면이 "이어서 하기" 로 되돌려 준다. */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPhase('start')}
              aria-label={owner && storeOk ? '진단 멈추기 — 답한 문항은 보관되고 나중에 이어서 할 수 있어요' : '진단 멈추기 — 이 브라우저에 답을 보관하지 못해 멈추면 답이 사라져요'}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-sm)] px-2 font-display text-[12px] font-[600] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            >
              ← 멈추기
            </button>
            {responses.length > 0 && (
              <span className="break-keep font-body text-[11px] text-[var(--t2)]" data-testid="diag-store-note">
                {owner && storeOk ? `여기까지 답한 ${responses.length}문항은 이 브라우저에 보관돼요` : '이 브라우저에 답을 보관하지 못했어요 — 멈추면 이어서 할 수 없어요'}
              </span>
            )}
          </div>
          <div className="mb-2 flex items-center justify-between font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
            <span>
              {currentIdx + 1} / {questions.length}
            </span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[var(--r-full)] bg-[var(--bg3)]">
            <div
              className="h-full rounded-[var(--r-full)] bg-[var(--p)] transition-[width] duration-[var(--dur-slow)] ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mb-8 rounded-[var(--r-xl)] border border-[var(--bd)] bg-[var(--bg)] p-12 text-center shadow-[var(--sh-sm)]">
          <p className="font-editorial text-[56px] font-[500] leading-tight tracking-[-0.015em] text-[var(--t1)]">
            {q.word}
          </p>
          <p className="mt-3 font-body text-[12px] text-[var(--t2)]">이 단어의 뜻을 알고 있나요?</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button
            disabled={startLocked}
            onClick={() => handleAnswer(false)}
            className="flex items-center justify-center gap-2 rounded-[var(--r-md)] border-2 border-[var(--bd)] bg-[var(--bg)] px-6 py-4 font-display text-[16px] font-[600] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:border-[var(--t3)] hover:bg-[var(--bg2)] active:scale-[0.97]"
          >
            <XCircle size={20} /> 모릅니다
          </button>
          <button
            disabled={startLocked}
            onClick={() => handleAnswer(true)}
            className="flex items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-6 py-4 font-display text-[16px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] active:scale-[0.97]"
          >
            <CheckCircle2 size={20} /> 알아요
          </button>
        </div>
      </div>
    )
  }

  // phase === 'results'
  const isTrack = selectedTest?.test_type === 'track'
  const lvl = estimatedLevel
  const levelLabel = isTrack ? `L${lvl ?? '-'}` : `V${lvl ?? '-'}`
  const band = lvl != null ? (levels.find((l) => l.level === lvl) ?? null) : null
  const cefrRange = band?.cefr_min
    ? band.cefr_max && band.cefr_max !== band.cefr_min
      ? `${band.cefr_min}~${band.cefr_max}`
      : band.cefr_min
    : null
  const pct = confidence != null ? Math.round(confidence * 100) : null
  const tone: 'high' | 'mid' | 'low' =
    pct == null ? 'mid' : pct >= 85 ? 'high' : pct >= 60 ? 'mid' : 'low'
  const confLine =
    tone === 'high'
      ? '여유 있게 통과했어요. 한 단계 위 단어에 도전해도 좋아요.'
      : tone === 'low'
        ? '기초를 다지는 단계예요. 쉬운 단어부터 차근히 쌓아요.'
        : '적정 난이도예요. 지금 수준을 다지며 조금씩 올려가요.'

  const improvePoints: string[] = [
    lvl != null
      ? `지금보다 살짝 어려운 ${isTrack ? `L${Math.min(lvl + 1, 11)}` : `V${Math.min(lvl + 1, 11)}`} 단어에 집중하면 가장 빠르게 늘어요 (i+1).`
      : '내 수준보다 살짝 어려운 단어에 집중하는 것이 효과적이에요.',
    '진단에서 모른 단어를 단어장에 담아 반복 학습하세요.',
    tone === 'low'
      ? '한 번에 많이보다 매일 조금씩이 더 오래 남아요.'
      : '아는 단어는 빠르게 넘기고, 모르는 단어에 시간을 쓰세요.',
  ]
  const nextPoints: string[] = isTrack
    ? [
        '해당 시험 단어장에 집중해 학습하세요.',
        '전체 어휘 진단으로 전반적인 수준도 함께 확인해보세요.',
      ]
    : [
        '‘딱 맞아요’로 표시된 추천 단어장부터 시작하세요.',
        '하루 학습 목표를 정해 꾸준히 이어가세요.',
        '단어가 충분히 늘면 다시 진단해 레벨을 확인하세요 (자동 상향도 돼요).',
      ]

  return (
    <div className="mx-auto max-w-[var(--ios-content-max)] px-4 py-6 md:px-6 md:py-8" data-testid="diag-result">
      <header className="mb-6 rounded-[var(--r-xl)] bg-gradient-to-br from-[var(--p-dark)] to-[var(--p)] p-8 text-center text-[var(--on-p)] shadow-[var(--sh-md)]">
        <p className="font-body text-[14px] opacity-85">진단 완료 · 내 수준은</p>
        <p className="mt-1 font-editorial text-[72px] font-[500] leading-none tracking-[-0.018em] text-[var(--active)]">
          {levelLabel}
        </p>
        {band && !isTrack && (
          <p className="mt-2 font-display text-[15px] font-[700]">{band.capability_name_ko ?? band.korean_name}</p>
        )}
        {cefrRange && (
          <p className="mt-1 font-body text-[12px] opacity-80">CEFR {cefrRange}</p>
        )}
        {pct !== null && (
          <p className="mt-2 font-body text-[13px] opacity-80">정답률 {pct}%</p>
        )}
        <button
          onClick={() => setLevelGuideOpen(true)}
          className="mt-4 inline-flex items-center gap-1 rounded-[var(--r-full)] border border-[color-mix(in_srgb,var(--on-p)_40%,transparent)] px-3 py-2 font-display text-[12px] font-[600] text-[var(--on-p)] transition-colors hover:bg-white/10"
        >
          <Info size={13} aria-hidden /> 이 레벨이 뭔가요?
        </button>
      </header>

      {/* 결과 평가 */}
      <section className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]">
        <h2 className="font-display text-[15px] font-[700] text-[var(--t1)]">결과 평가</h2>
        {band &&
          (!isTrack ? (
            <>
              <p className="mt-2 font-body text-[13px] leading-relaxed text-[var(--t2)]">
                <strong className="text-[var(--t1)]">
                  {levelLabel} · {band.capability_name_ko ?? band.korean_name}
                </strong>
                {band.description_ko ? ` — ${band.description_ko}` : ''}
              </p>
              <LevelPaths def={band} />
              {(cefrRange || band.test_score_hints) && (
                <p className="mt-1 font-body text-[12px] text-[var(--t2)]">
                  {cefrRange && `CEFR ${cefrRange}`}
                  {cefrRange && band.test_score_hints && ' · '}
                  {band.test_score_hints}
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 font-body text-[13px] leading-relaxed text-[var(--t2)]">
              <strong className="text-[var(--t1)]">{levelLabel}</strong> — 이 영역에서{' '}
              {cefrRange ? `CEFR ${cefrRange}` : `약 ${lvl}단계`} 수준이에요.
            </p>
          ))}
        <p className="mt-2 font-body text-[13px] leading-relaxed text-[var(--t2)]">{confLine}</p>
      </section>

      {/* 맞춤 단어장 (base/comprehensive) */}
      {!isTrack && recommendations.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 font-display text-[15px] font-[700] text-[var(--t1)]">맞춤 단어장</h2>
          <div className="flex flex-col gap-2">
            {recommendations.map((rec) => (
              <button
                key={rec.set_id}
                onClick={() => router.push(`/library/vocab#set-${rec.set_id}`)}
                className="flex items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4 text-left shadow-[var(--sh-sm)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-md)] bg-[var(--bg2)] text-[var(--t2)]" aria-hidden>
                  <BookOpen size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-display text-[14px] font-[700] text-[var(--t1)]">
                      {rec.title}
                    </span>
                    {REC_LABEL[rec.recommendation_type] && (
                      <span className="rounded-[var(--r-full)] bg-[var(--p-light)] px-2 py-1 font-display text-[10px] font-[700] text-[var(--on-p-tint)]">
                        {REC_LABEL[rec.recommendation_type]}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block font-body text-[12px] text-[var(--t2)]">
                    {rec.word_count}개 단어
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 개선 방안 */}
      <section className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]">
        <h2 className="flex items-center gap-2 font-display text-[15px] font-[700] text-[var(--t1)]">
          <Target size={16} className="text-[var(--p)]" aria-hidden /> 개선 방안
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {improvePoints.map((pt, i) => (
            <li key={i} className="flex gap-2 font-body text-[13px] leading-relaxed text-[var(--t2)]">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--p)]" aria-hidden />
              {pt}
            </li>
          ))}
        </ul>
      </section>

      {/* 내가 모른다고 답한 단어 — 이번 결과 묶음 · 본인 확인 동안만(view 가 results 일 때) */}
      {resultSource && (
        <DiagnosticUnknownWords sourceKey={resultSource.key} questions={resultSource.questions} responses={resultSource.responses} />
      )}

      {/* 진행 방안 */}
      <section className="mb-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 shadow-[var(--sh-sm)]">
        <h2 className="flex items-center gap-2 font-display text-[15px] font-[700] text-[var(--t1)]">
          <TrendingUp size={16} className="text-[var(--success)]" aria-hidden /> 진행 방안
        </h2>
        <ol className="mt-3 flex flex-col gap-2">
          {nextPoints.map((pt, i) => (
            <li key={i} className="flex gap-3 font-body text-[13px] leading-relaxed text-[var(--t2)]">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--r-full)] bg-[var(--bg3)] font-display text-[11px] font-[700] text-[var(--t2)]">
                {i + 1}
              </span>
              {pt}
            </li>
          ))}
        </ol>
      </section>

      {/* 관심 분야 (base/comprehensive) */}
      {!isTrack && (
        <section className="mb-6">
          <h2 className="mb-1 font-display text-[15px] font-[700] text-[var(--t1)]">
            관심 분야가 있나요?
          </h2>
          <p className="mb-3 font-body text-[12px] text-[var(--t2)]">
            선택하면 관련 단어장을 함께 추천해드려요. (선택)
          </p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {INTEREST_OPTIONS.map((opt) => {
              const selected = interests.includes(opt.key)
              return (
                <button
                  key={opt.key}
                  onClick={() => toggleInterest(opt.key)}
                  aria-pressed={selected}
                  className={`flex flex-col items-center gap-2 rounded-[var(--r-md)] border-2 p-3 transition-all duration-[var(--dur-normal)] ${
                    selected
                      ? 'border-[var(--p)] bg-[var(--p-light)]'
                      : 'border-[var(--bd)] bg-[var(--bg)] hover:border-[var(--t3)]'
                  }`}
                >
                  <SealMark label={opt.label} size="sm" />
                  <span className="font-display text-[12px] font-[600] text-[var(--t1)]">
                    {opt.label}
                  </span>
                </button>
              )
            })}
          </div>
          {interestFailed && (
            <p role="status" className="mt-3 break-keep font-body text-[13px] text-[var(--t2)]" data-testid="diag-interest-failed">
              관심 분야 추천을 불러오지 못했어요. 지금 보이는 단어장은 이전 선택 기준이에요.
            </p>
          )}
        </section>
      )}

      {/* ── 다음 한 걸음 ──
          `/wordvault`(빈 화면)로 보내던 자리다. 진단 → 첫 학습 사이에 결정을 받지 않는
          중간 화면을 두지 않는다: 추천이 있으면 그 세트로 바로 카드 세션, 없으면 오늘 할 일. */}
      {(() => {
        if (isTrack) {
          return (
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setError(null)
                  setPhase('start')
                }}
                className="min-h-[44px] w-full rounded-[var(--r-md)] bg-[var(--ju)] px-6 py-4 font-display text-[16px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97]"
              >
                다른 진단 받기
              </button>
              {/* T-0338 — 첫 읽을거리는 학습자가 직접 고른다. 어휘 진단과 별개이고 읽기 수준 맞춤 추천이 아니다(조회 플래그 · 자동 이동 없음) */}
              <Link
                href="/library/scripts"
                prefetch={false}
                className="flex min-h-[44px] w-full items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-6 font-display text-[14px] font-[600] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
                data-testid="diag-first-reading"
              >
                <span className="break-keep">읽을 짧은 글 직접 고르기</span>
              </Link>
              <p className="break-keep text-center font-body text-[12px] text-[var(--t2)]" data-testid="diag-first-reading-note">
                어휘 진단과는 별개예요 — 이 결과에 맞춘 읽기 수준 추천이 아니라, 글 목록에서 직접 고르는 길이에요.
              </p>
            </div>
          )
        }

        // 1순위 추천 — RPC 가 priority 순으로 준다. 'primary'(딱 맞아요)가 있으면 그것.
        const first =
          recommendations.find((r) => r.recommendation_type === 'primary') ?? recommendations[0]

        if (!first) {
          return (
            <button
              onClick={() => router.push('/hub')}
              className="min-h-[44px] w-full rounded-[var(--r-md)] bg-[var(--ju)] px-6 py-4 font-display text-[16px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97]"
            >
              오늘 할 일 보러 가기
            </button>
          )
        }

        return (
          <div className="flex flex-col gap-2">
            <button
              onClick={() => void startWithRecommendation(first)}
              disabled={starting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-6 py-4 font-display text-[16px] font-[700] text-[var(--on-ju)] shadow-[var(--sh-sm)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {starting ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden />
                  <span>단어장을 담는 중…</span>
                </>
              ) : (
                <span className="break-keep">
                  「{first.title}」 담고 첫 카드 학습 시작
                </span>
              )}
            </button>
            <p className="break-keep text-center font-body text-[12px] text-[var(--t2)]">
              담은 단어장은 내 단어장에서 언제든 뺄 수 있어요.
            </p>
            <button
              onClick={() => router.push('/hub')}
              disabled={starting}
              className="min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-6 font-display text-[14px] font-[600] text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
            >
              나중에 · 오늘 할 일 보기
            </button>
          </div>
        )
      })()}

      {/* 레벨 안내 팝업 */}
      {levelGuideOpen && (
        <LevelGuideModal
          levels={levels}
          currentLevel={lvl}
          isTrack={isTrack}
          onClose={() => setLevelGuideOpen(false)}
        />
      )}
    </div>
  )
}

// ── 유형별 안내 팝업 (배경 클릭 / X / Esc 닫기) ──
/**
 * 칸 훑기 — 진단이 하는 일(열두 칸을 훑어 내 칸을 찾는다)을 시작 전에 미리 보여 준다.
 * 눈금이 V0→V11 로 한 번씩 밝아지고(`vf-scan`), 지난 결과가 있으면 그 칸만 밝게 남는다.
 * 같은 사실(지난 결과 V)은 아래 요약 줄이 글로 말하므로 그림은 화면 읽기에서 숨긴다.
 */
function ScanRungs({ last }: { last: number | null }) {
  return (
    <div aria-hidden data-scan-rungs className="mt-5 flex items-end gap-1">
      {Array.from({ length: 12 }, (_, lv) => (
        <span key={lv} className="flex flex-1 flex-col items-center gap-1">
          <span
            // 지난 결과 칸은 훑기가 끝난 뒤(12칸 × 70ms + 한 박자) 찍힌다.
            className={`w-full rounded-[3px] ${lv === last ? 'vf-pop' : 'vf-scan'}`}
            style={{
              height: `${10 + lv * 2.5}px`,
              '--i': lv,
              '--pop-delay': '1150ms',
              '--scan-off': 'rgba(255,255,255,0.18)',
              '--scan-on': 'var(--active)',
              ...(lv === last ? { backgroundColor: 'var(--active)' } : null),
            } as CSSProperties}
          />
          <span className={`font-mono text-[10px] tabular-nums ${lv === last ? 'font-[700]' : 'opacity-60'}`}>
            {lv === last ? `V${lv}` : lv}
          </span>
        </span>
      ))}
    </div>
  )
}

function InfoModal({
  test,
  onClose,
  onStart,
}: {
  test: TestInfo
  onClose: () => void
  onStart: () => void
}) {
  const key = test.test_type === 'track' ? (test.target_track_id ?? 'track') : test.test_type
  const p = TEST_PRESENTATION[key]
  const info = TEST_INFO[key]
  if (!p || !info) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${p.title} 안내`}
      data-learner-popup-backdrop=""
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-learner-popup-surface="diagnostic"
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[var(--r-2xl)] bg-[var(--bg)] shadow-[var(--sh-xl)] sm:rounded-[var(--r-2xl)]"
      >
        {/* 헤더 밴드 */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--bd)] p-5">
          <div className="flex items-start gap-3">
            <SealMark label={p.title} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-[17px] font-[700] text-[var(--t1)]">{p.title}</h2>
                {p.recommended && (
                  <span className="rounded-[var(--r-full)] bg-[var(--p)] px-2 py-1 font-display text-[10px] font-[700] text-[var(--on-p)]">
                    추천
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="rounded-[var(--r-full)] bg-[var(--bg2)] px-2 py-1 font-body text-[11px] text-[var(--t2)]">
                  {test.question_count}문항
                </span>
                <span className="rounded-[var(--r-full)] bg-[var(--bg2)] px-2 py-1 font-body text-[11px] text-[var(--t2)]">
                  ⏱ 약 {test.estimated_minutes}분
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="relative after:absolute after:-inset-[6px] after:content-[''] -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-full)] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          {/* 목적 — 강조 박스 */}
          <div className="flex items-start gap-3 rounded-[var(--r-md)] bg-[var(--p-light)] p-4">
            <Target size={18} className="mt-0.5 shrink-0 text-[var(--p)]" aria-hidden />
            <p className="font-display text-[14px] font-[600] leading-snug text-[var(--t1)]">
              {info.summary}
            </p>
          </div>

          {/* 이런 분께 */}
          <div className="flex items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-3">
            <Users size={15} className="shrink-0 text-[var(--t2)]" aria-hidden />
            <p className="font-body text-[13px] text-[var(--t2)]">
              <span className="font-[600] text-[var(--t1)]">이런 분께</span> · {p.who}
            </p>
          </div>

          {/* 결과 활용 */}
          <div>
            <h3 className="mb-2 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
              결과 활용
            </h3>
            <ul className="flex flex-col gap-2">
              {info.usagePoints.map((pt, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 font-body text-[13px] leading-snug text-[var(--t2)]"
                >
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--success)]" aria-hidden />
                  {pt}
                </li>
              ))}
            </ul>
          </div>

          {/* 학습 흐름 */}
          <div>
            <h3 className="mb-2 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
              학습 흐름
            </h3>
            <div className="flex items-stretch gap-1">
              {info.steps.map((s, i) => (
                <Fragment key={i}>
                  <span className="flex flex-1 flex-col items-center justify-center gap-1 rounded-[var(--r-md)] bg-[var(--bg2)] px-2 py-2 text-center">
                    <span className="font-display text-[10px] font-[700] text-[var(--p)]">
                      {i + 1}
                    </span>
                    <span className="font-display text-[11px] font-[600] leading-tight text-[var(--t1)]">
                      {s}
                    </span>
                  </span>
                  {i < info.steps.length - 1 && (
                    <ArrowRight
                      size={13}
                      className="shrink-0 self-center text-[var(--t2)]"
                      aria-hidden
                    />
                  )}
                </Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* 푸터 밴드 */}
        <div className="flex gap-2 border-t border-[var(--bd)] p-5">
          <button
            onClick={onClose}
            className="flex-1 rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-3 font-display text-[14px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)]"
          >
            닫기
          </button>
          <button
            onClick={onStart}
            className="group flex flex-[2] items-center justify-center gap-2 rounded-[var(--r-md)] bg-[var(--ju)] px-4 py-3 font-display text-[14px] font-[700] text-[var(--on-ju)] transition-colors hover:bg-[var(--ju-ink)]"
          >
            이 진단 시작
            <ArrowRight
              size={15}
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </button>
        </div>
      </div>
    </div>
  )
}

// ── 다차원 레벨 안내 팝업 (vocaflow_levels SSoT — V0~V11, 한국 학제·수능 기준) ──
function LevelGuideModal({
  levels,
  currentLevel,
  isTrack,
  onClose,
}: {
  levels: LevelDef[]
  currentLevel: number | null
  isTrack: boolean
  onClose: () => void
}) {
  const sorted = [...levels].sort((a, b) => a.level - b.level)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="레벨 안내"
      data-learner-popup-backdrop=""
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-learner-popup-surface="diagnostic"
        className="flex max-h-[88vh] w-full max-w-md flex-col rounded-t-[var(--r-2xl)] bg-[var(--bg)] shadow-[var(--sh-xl)] sm:rounded-[var(--r-2xl)]"
      >
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--bd)] p-5">
          <div>
            <h2 className="font-display text-[17px] font-[700] text-[var(--t1)]">레벨 안내</h2>
            <p className="mt-1 font-body text-[12px] leading-relaxed text-[var(--t2)]">
              everyEn은 어휘를 <strong className="text-[var(--t2)]">V0~V11</strong> 등급으로 나눠요.
              한국 학제·수능·시험 기준에 맞춰 설계됐어요.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="relative after:absolute after:-inset-[6px] after:content-[''] -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-full)] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <X size={18} />
          </button>
        </div>

        {/* 트랙 레벨 안내 */}
        {isTrack && (
          <p className="border-b border-[var(--bd)] bg-[var(--bg2)] px-5 py-3 font-body text-[12px] leading-relaxed text-[var(--t2)]">
            수능·비즈니스·학술 진단의 <strong className="text-[var(--t1)]">L 레벨</strong>은 같은
            단계 척도를 쓰되, 전체가 아닌{' '}
            <strong className="text-[var(--t1)]">해당 영역 안에서</strong>의 수준을 뜻해요.
          </p>
        )}

        {/* V0~V11 사다리 (SSoT) */}
        <div className="flex flex-col gap-1 overflow-y-auto p-4">
          {sorted.length === 0 ? (
            <p className="p-3 font-body text-[13px] text-[var(--t2)]">레벨 정보를 불러오는 중…</p>
          ) : (
            sorted.map((b) => {
              const active = currentLevel === b.level
              const cefr =
                b.cefr_min && b.cefr_max && b.cefr_min !== b.cefr_max
                  ? `${b.cefr_min}~${b.cefr_max}`
                  : (b.cefr_min ?? '')
              return (
                <div
                  key={b.level}
                  className={`flex items-start gap-3 rounded-[var(--r-md)] border p-3 transition-colors ${
                    active ? 'border-[var(--p)] bg-[var(--p-light)]' : 'border-transparent'
                  }`}
                >
                  <span
                    className={`flex h-8 w-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] font-display text-[12px] font-[700] ${
                      active ? 'bg-[var(--p)] text-[var(--on-p)]' : 'bg-[var(--bg3)] text-[var(--t2)]'
                    }`}
                  >
                    {isTrack ? `L${b.level}` : `V${b.level}`}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-display text-[13px] font-[700] text-[var(--t1)]">
                        {b.capability_name_ko ?? b.korean_name}
                      </span>
                      {cefr && (
                        <span className="rounded-[var(--r-full)] bg-[var(--bg3)] px-2 py-1 font-mono text-[10px] text-[var(--t2)]">
                          CEFR {cefr}
                        </span>
                      )}
                      {active && (
                        <span className="rounded-[var(--r-full)] bg-[var(--p)] px-2 py-1 font-display text-[10px] font-[700] text-[var(--on-p)]">
                          현재
                        </span>
                      )}
                    </div>
                    {b.description_ko && (
                      <p className="font-body text-[12px] leading-snug text-[var(--t2)]">
                        {b.description_ko}
                      </p>
                    )}
                    {b.test_score_hints && (
                      <p className="font-body text-[11px] leading-snug text-[var(--t2)]">
                        {b.test_score_hints}
                      </p>
                    )}
                    {!isTrack && <LevelPaths def={b} />}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* 푸터 */}
        <div className="border-t border-[var(--bd)] p-4">
          <button
            onClick={onClose}
            className="w-full rounded-[var(--r-md)] border border-[var(--bd)] px-4 py-3 font-display text-[14px] font-[600] text-[var(--t2)] transition-colors hover:bg-[var(--bg2)]"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
