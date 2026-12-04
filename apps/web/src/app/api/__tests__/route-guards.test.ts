// apps/web/src/app/api/__tests__/route-guards.test.ts
//
// **라우트 핸들러가 RSC 전용 가드를 부르면, 실패가 JSON 이 아니라 HTML 로 돌아온다.**
//
// `lib/auth/require-admin.ts` 의 `requireAdmin()` 은 `next/navigation` 의 `redirect()` 로
// 미통과를 처리한다. RSC 에서는 그것이 옳지만, **라우트 핸들러 안에서는 307 응답**이 된다.
// 그래서 세션이 만료된 관리자가 Admin 화면에서 버튼을 누르면:
//
//   fetch('/api/admin/...') → 307 → /login (HTML) → res.json() → SyntaxError:
//   "Unexpected token '<', "<!DOCTYPE "... is not valid JSON"
//
// 화면은 "로그인이 만료됐습니다" 대신 정체불명의 파싱 오류를 띄운다. 실제로 API 79개 중
// **20개**가 이 상태였다(acp/* · admin/articles/* · admin/library/* · ctp/* · lcp/dev-*).
//
// 정본은 `lib/auth/require-admin-api.ts` 의 `requireAdminApi()` — 미통과 시
// 401/403 **JSON** 을 돌려주므로 클라이언트가 그대로 읽어 사람이 읽을 문구로 보여줄 수 있다.
//
// 이 테스트가 고정하는 것 두 가지:
//   1. 라우트 핸들러에서 RSC `requireAdmin` 를 import 하는 파일이 **0개**
//   2. 아래 PUBLIC 목록에 없는 라우트는 `requireAdminApi` 또는 **명시적 토큰 가드**를 가진다
//
// 새 공개 라우트를 열려면 PUBLIC 에 **이유와 함께** 한 줄 적어야 통과한다 — 목록을 늘리는
// 것 자체가 나쁘지는 않지만, 늘릴 때 한 번 더 생각하게 만드는 것이 목적이다.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { describe, expect, it } from 'vitest'

const API_DIR = join(process.cwd(), 'src', 'app', 'api')

/**
 * 인증 없이(또는 admin 아닌 자체 인증으로) 열어 둔 라우트 — 이유를 **여기 적어야** 통과한다.
 * 키는 `src/app/api/` 기준 상대 경로(디렉터리), POSIX 구분자.
 */
const PUBLIC: ReadonlyArray<{ route: string; why: string }> = [
  { route: 'analytics/event', why: '계측 수집 — 비로그인 방문자의 랜딩 이벤트를 받아야 한다' },
  { route: 'auth/callback', why: 'OAuth 콜백 — 로그인이 성립하기 전에 불린다' },
  { route: 'echo/session-close', why: 'EchoMatch 세션 마감 beacon 수신구 — 관리자 가드 대상이 아니다. 쿠키 세션으로 사용자를 읽고(getUser 없으면 쓰기 0) RLS 아래 본인의 열린 세션 행만 update 한다. sendBeacon 은 헤더를 못 실어 토큰 가드를 둘 수 없다 · 본문은 모양 검증 · 항상 204' },
  { route: 'comics/pd/[slug]/info', why: '공개 만화 상세 정보 (비로그인 미리보기)' },
  { route: 'search', why: '공개 헤더 전역 검색(DD-68) — 요청자 세션으로 조회해 RLS 가 걸러 낸 만큼만 돌려준다(익명은 단어 묶음이 빈다)' },
  { route: 'fit', why: '공개 진단 — 가치 확인 앞에 로그인을 두지 않는다 (CLAUDE.md D1)' },
  { route: 'lcp/process', why: 'pg_cron 워커 경로 — X-LCP-Token 으로만 연다' },
  {
    route: 'vocab/[setId]/wordlist',
    why:
      'CC BY-SA 4.0 동일조건변경허락 의무 이행 — 발행된 세트 중 BY-SA 출처가 있는 것만 표제어 목록 CSV(뜻·예문 없음)를 ' +
      '내준다. 원천 도서·지문 게이트(isDerivedSetSourceServable)를 통과하지 못하면 404. 라이선스상 접근 제한·DRM 을 둘 수 없다.',
  },
  {
    route: 'vocab/[setId]/spread',
    why:
      '공개 단어장 서가의 상세 시트 — `/library` 카탈로그는 비로그인 공개다. service-role 로 ' +
      'RLS 를 넘는 대신 **발행된 세트만** 내준다(is_published 아니면 404) 그리고 첫 며칠치만 ' +
      '조판한다. 부르는 곳은 components/library/vocab/VocabSpreadSheet.tsx',
  },
  {
    route: 'srs/flush',
    why:
      '학습자 beacon 경로(pagehide) — admin 이 아니라 본인 세션이다. 인증은 본체인 ' +
      'lib/srs/flush-actions.ts 가 쿠키로 한다 (두 곳에서 하면 반드시 갈라진다)',
  },
  { route: 'wordvault/facets', why: '학습자 본인 데이터 — 라우트 안에서 auth.getUser() 로 본다' },
  // 기출 학습자 경로 — admin 이 아니라 **로그인한 학습자**가 부른다. 셋 다 라우트 안에서
  // auth.getUser() 로 401 을 내고, 읽기는 RLS 를 따르는 클라이언트로만 한다(원문은 안 나간다).
  { route: 'csat/lecture', why: '기출 강의 대본 — 재생을 누른 학습자에게만(로그인 확인은 라우트 안)' },
  { route: 'csat/item-finder', why: '기출 찾기 팝업 메타데이터(회차 · 번호 · 유형) · 열기 직전 재검증 — 로그인 확인은 라우트 안, 보류는 요청마다 관문' },
  { route: 'csat/practice/attempt', why: '「주장과 근거」 연습 제출 — 로그인 확인은 라우트 안, 미리보기만 requireAdminApi' },
  { route: 'csat/paper', why: '기출 문제지 해시 → 문항 번호 좌표(글자 없음) — 로그인 확인은 라우트 안' },
  {
    route: 'csat/dev-paper',
    why: '개발 서버 전용 로컬 기출 PDF — 프로덕션은 devPaperEnabled() 로 무조건 404, 개발에서도 로그인 확인은 라우트 안',
  },
  {
    route: 'csat/session/record',
    why: '기출 세션 — 본인 풀이 기록 읽기·올리기·지우기. 로그인 확인은 라우트 안, 쓰기는 RLS(본인 행만)',
  },
  {
    route: 'csat/state',
    why: '기출 해부 기록 사본(docs/csat/ia-design.md §3-1) — 본인 기록 읽기·쓰기·지우기. 로그인 확인은 라우트 안, 쓰기는 RLS(본인 행만)',
  },
  {
    route: 'csat/session/reveal',
    why: '기출 세션 — 답을 고른 뒤에만 해설을 준다(docs/csat-learner-brief.md A4). 로그인 확인은 라우트 안',
  },
  // 영어 진단 학습자 경로 — learnerContext() 가 auth.getUser() 로 401 을 내고, userId 는 로그인 세션에서만
  // 온다(본문에서 받지 않는다). 쓰기는 service role 이지만 대상이 언제나 본인 행이다. 관리자 대리 입력은
  // admin/csat/diagnosis/sessions(requireAdminApi)로 따로 있다.
  { route: 'csat/diagnosis/sessions', why: '영어 진단 — 본인 시험 기록(OMR) 저장·채점. 로그인 확인은 라우트 안, 점수는 서버가 매긴다' },
  { route: 'csat/item/[slug]/task', why: '문항 확인 과제 응답 — 로그인 확인은 라우트 안(learnerContext), userId 는 세션에서만 · 채점 · 채택 사슬 게이트는 서버(product-server)' },
  { route: 'csat/item/[slug]/reveal', why: '해설 극장 공개를 서버 학습 세션에 남김(시도 아님) — 로그인 확인은 라우트 안(learnerContext), userId · 합성 여부는 세션에서만' },
  // 기출 묶음 샘플(CSAT_BUNDLE_SAMPLES 스위치 뒤 · 꺼지면 404) — bundleRouteContext 가 auth.getUser() 로 401, 정답 자료는 본인 RLS 노출 원장(answer_direct) 확인 뒤에만(fail-closed 403)
  { route: 'csat/bundle/[id]/reveal', why: '묶음 문항 메모 · 대조 장 — 로그인 확인은 라우트 안(bundleRouteContext), 정답 자료는 본인 answer_direct 노출 원장 뒤에만 · 조회 실패는 403' },
  { route: 'csat/bundle/[id]/lecture', why: '묶음 강의 조각 — 로그인 확인은 라우트 안(bundleRouteContext), open 외 조각 · 멈춤 정답은 본인 answer_direct 노출 원장 뒤에만' },
  { route: 'csat/bundle/[id]/task', why: '묶음 과제 특정 보기 판정 — 로그인 확인은 라우트 안(bundleRouteContext), 기록 없음 · 문항 정답과 무관' },
  { route: 'csat/diagnosis/map/goal', why: '학습 지도 — 본인 목표 점수(0~100). 로그인 확인은 라우트 안(learnerContext), userId 는 세션에서만 온다' },
  { route: 'csat/item/[slug]/structure', why: '글 전체 구조 예측 대조 — 로그인 확인은 라우트 안(learnerContext), Reveal Gate fail-closed · 판정은 서버가 검수 주석과 대조 · 기록은 지도 근거 키 밖' },
  { route: 'csat/delivery/bind', why: '결속 복구 — 로그인 확인은 라우트 안(learnerContext), 학습자 세션으로 본인 납품 · 시도만 · 판정은 bindDeliveryAttempt + DB(FI-001)' },
  { route: 'csat/authored', why: '받은 창작 자료 목록 — 로그인 확인은 라우트 안(learnerContext), 학습자 세션으로 본인 납품 · 결속만 읽는다' },
  { route: 'csat/authored/supply', why: '창작 자료 공급 요청 — 로그인 확인은 라우트 안(learnerContext), 수요는 서버가 계획 보기로 재계산 · 수요/공급/주문은 학습자 세션 정의자 RPC 가 소유 · 자격 · 사람 결정 · 노출을 재판정' },
  { route: 'csat/authored/[id]/attempt', why: '창작 자료 풀이 — 로그인 확인은 라우트 안(learnerContext), 납품된 자료만 · 채점은 DB Gold · 결속 판정은 DB' },
  { route: 'csat/diagnosis/map/plan', why: '학습 지도 — 본인 학습 묶음 계획 버전 조회 · 저장. 로그인 확인은 라우트 안(learnerContext), userId 는 세션에서만 · 가용량은 서버 재계산 · 알 수 없는 필드 거절' },
  { route: 'csat/diagnosis/map/goal/final-assessment', why: '학습 지도 — 본인 최신 목표 버전의 최종 평가 결속. 로그인 확인은 라우트 안(learnerContext), userId 는 세션에서만 · 목표 변경 충돌은 409' },
  // 교재공장 DCP 학습자 경로 — learnerContext() 로 401, 읽기·쓰기는 학습자 세션 클라이언트(createClient)의
  // 정의자 RPC 가 auth.uid() 로 소유 Workspace 를 정한다. 본문에서 userId · 정오 · 승인 값은 받지 않는다.
  { route: 'csat/factory', why: '공장 DCP 납품 목록 — 로그인 확인은 라우트 안(learnerContext), 학습자 세션 RPC 가 auth.uid() 로 본인 Workspace 만' },
  { route: 'csat/factory/request', why: '공장 연습 자료 요청 — 로그인 확인은 라우트 안(learnerContext) · 같은 출처 · 수요는 서버가 저장 계획으로 재계산 · 쓰기는 학습자 세션 RPC' },
  { route: 'csat/factory/[deliveryId]/attempt', why: '공장 DCP 풀이 제출 — 같은 출처 · 로그인 확인은 라우트 안(learnerContext) · 채점은 DB grade_dcp_item · 학습자 세션 RPC' },
  { route: 'csat/factory/[deliveryId]/lesson', why: '공장 요지 연습 진행 · 자기 설명 저장 — 로그인 확인은 라우트 안(learnerContext) · POST 는 같은 출처 · 학습자 세션 RPC' },
  { route: 'csat/diagnosis/map/tasks/[id]', why: '학습 지도 — 본인 과제 완료 체크. 로그인 확인은 라우트 안(learnerContext), 과제 id 는 형식 검증 + FK' },
  {
    route: 'csat/item/[slug]/answer',
    why:
      '판단 먼저 제출(2026-11-14) — 로그인 확인은 라우트 안(learnerContext · 401 도 no-store), userId · 합성 여부는 세션에서만. ' +
      '시도 저장 · 노출 원장 커밋이 성공한 뒤에만 정답 자료를 돌려준다(fail-closed). dx 는 본인 시험 기록만(아니면 404)',
  },
  {
    route: 'csat/item/[slug]/probe',
    why:
      '오답 뒤 확인(S6 · 2026-11-15) — 로그인 확인은 라우트 안(learnerContext · 401 도 no-store), userId · 합성 여부는 세션에서만. ' +
      '본인의 틀린 판단(제출 번호)에 묶인 요청만 받고, 확인 문항의 정답 · 힌트 글 · 본 문항 정답은 해당 동작의 응답에만 싣는다.',
  },
  {
    route: 'csat/item/[slug]/judgment',
    why:
      '판단 장면 정답 지연 조회(T-0147) — 로그인 확인은 라우트 안(learnerContext · 401 도 no-store), userId · 합성 여부는 세션에서만. ' +
      '보류 관문(423) → 분석 버전 결속(409) → 노출 원장 learning_exposure_record 커밋 성공 뒤에만 정답 자료(fail-closed 503)',
  },
  {
    route: 'csat/learning-map/plan',
    why:
      '학습 지도 — 본인 자료 계획 버전 조회 · 저장(docs/ROUTES.md §/api/admin/csat 학습자 경로). 로그인 확인은 라우트 안(learnerContext), ' +
      'POST 는 같은 출처(Origin) · 4000자 상한 · 닫힌 필드 파서, 적용판 결속은 서버가 정한다',
  },
  {
    route: 'fit/trial',
    why:
      '/fit 고정 예시 체험 기록 · 계정 연결(T-0359) — 공개 진단과 같은 자리(fit 항목 · CLAUDE.md D1). record · abandon 은 비로그인, ' +
      'prepare · claim · decline · GET 은 세션 getUser 로만 주체를 정한다(lib/textfit/trial-link-server.ts). ' +
      'FIT_TRIAL_LINK_ENABLED 가 아니면 404, Origin 정확 일치 · 레이트리밋 · __Host- 쿠키 · 닫힌 본문 키 — 토큰 · userId 는 받을 자리가 없다',
  },
]

const PUBLIC_ROUTES = new Set(PUBLIC.map((p) => p.route))

/** `src/app/api` 아래 모든 route.ts 를 상대 경로(POSIX)로 수집. */
function collectRoutes(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__') continue
      found.push(...collectRoutes(full))
    } else if (entry === 'route.ts' || entry === 'route.tsx') {
      found.push(relative(API_DIR, full).split(sep).join('/'))
    }
  }
  return found.sort()
}

const ROUTE_FILES = collectRoutes(API_DIR)

/** 'acp/enqueue/route.ts' → 'acp/enqueue' */
function routeKey(file: string): string {
  return file.replace(/\/route\.tsx?$/, '')
}

/** 주석을 걷어낸 소스 — 주석 속 'requireAdmin' 언급이 오탐이 되지 않게. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

/**
 * **학습자 가드** — 로그인 필요 + 본인 자료만(공개가 아니다). 이 목록의 라우트는 PUBLIC 에 넣지 않는다.
 * 통과 조건(아래 테스트가 소스에서 확인한다):
 *   1. 내보낸 핸들러(GET · POST …)마다 `learnerContext()` 를 부르고, 그 결과가 응답(401 · 503)이면 **그대로 돌려준다**
 *   2. 로그인 확인 전에는 자료 · 본문을 읽지 않는다(그 앞에는 스위치 확인처럼 아무것도 읽지 않는 것만)
 *   3. 누구의 자료인지는 로그인 세션에서만 온다 — 본문 · 주소에서 userId 를 받지 않는다
 */
const LEARNER_GUARDED: ReadonlyArray<{ route: string; why: string }> = [
  { route: 'csat/goal-reach', why: '목표 도달 관리(v5) — 본인의 화면 한 벌 · 계획 · 점검 · 짧은 확인. 엔진 스위치가 꺼져 있으면 누구에게나 404(로그인 확인 전 · 자료를 읽지 않는다)' },
]
const LEARNER_ROUTES = new Set(LEARNER_GUARDED.map((p) => p.route))
const HANDLER = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(/g
const CONTEXT_GUARD = /const\s+(\w+)\s*=\s*await\s+learnerContext\(\)\s*;?\s*\n\s*if\s*\(\s*\1\s+instanceof\s+NextResponse\s*\)\s*return\s+\1\b/
const READS_BEFORE_GUARD = /\.from\(|\.rpc\(|createAdminClient|readJson\(/
const USER_ID_FROM_REQUEST = /\b(body|searchParams|params)\??\.\s*(userId|user_id)\b|get\(\s*['"](userId|user_id)['"]\s*\)/
/** 핸들러마다 learnerContext() → 응답이면 그대로 반환 · 그 전에 자료를 읽지 않는다 · userId 를 요청에서 받지 않는다 */
function learnerGuardProblems(src: string): string[] {
  const out: string[] = []
  const handlers = [...src.matchAll(HANDLER)]
  if (handlers.length === 0) out.push('내보낸 핸들러가 없다')
  handlers.forEach((h, i) => {
    const body = src.slice(h.index!, handlers[i + 1]?.index ?? src.length)
    const guard = CONTEXT_GUARD.exec(body)
    if (!guard) { out.push(`${h[1]}: learnerContext() 가드가 없다`); return }
    if (READS_BEFORE_GUARD.test(body.slice(0, guard.index))) out.push(`${h[1]}: 로그인 확인 전에 자료 · 본문을 읽는다`)
  })
  if (USER_ID_FROM_REQUEST.test(src)) out.push('userId 를 요청에서 받는다')
  return out
}

describe('API 라우트 가드', () => {
  it('라우트 파일을 실제로 찾았다 (스캐너가 빈손이면 이 테스트는 아무것도 지키지 않는다)', () => {
    expect(ROUTE_FILES.length).toBeGreaterThan(50)
  })

  it('RSC 전용 requireAdmin 을 import 하는 라우트가 없다', () => {
    const offenders = ROUTE_FILES.filter((file) => {
      const src = readFileSync(join(API_DIR, file), 'utf8')
      return /from\s+['"]@\/lib\/auth\/require-admin['"]/.test(src)
    })

    expect(
      offenders,
      `라우트 핸들러에서 redirect() 가드를 쓰면 401 대신 /login HTML 이 돌아가 res.json() 이 깨진다.\n` +
        `requireAdminApi() 로 바꿀 것:\n  ${offenders.join('\n  ')}`,
    ).toEqual([])
  })

  it('공개 허용 목록에 없는 라우트는 requireAdminApi 또는 명시적 토큰 가드를 가진다', () => {
    const unguarded = ROUTE_FILES.filter((file) => {
      const key = routeKey(file)
      // 학습자 가드 라우트는 아래 따로 확인한다(관리자 가드가 아니라 learnerContext)
      if (PUBLIC_ROUTES.has(key) || LEARNER_ROUTES.has(key)) return false
      const src = stripComments(readFileSync(join(API_DIR, file), 'utf8'))
      const hasAdminGuard = /requireAdminApi\s*\(/.test(src)
      const hasTokenGuard =
        /headers\.get\(\s*['"][Xx]-[\w-]*[Tt]oken['"]\s*\)/.test(src) ||
        /headers\.get\(\s*['"]authorization['"]\s*\)/i.test(src)
      return !hasAdminGuard && !hasTokenGuard
    })

    expect(
      unguarded,
      `가드가 없는 라우트다. requireAdminApi() 를 넣거나, 공개가 맞다면 PUBLIC 에 이유와 함께 등록할 것:\n  ` +
        unguarded.join('\n  '),
    ).toEqual([])
  })

  it('허용 목록은 실제로 존재하는 라우트만 가리킨다 (낡은 예외는 조용히 구멍을 남긴다)', () => {
    const keys = new Set(ROUTE_FILES.map(routeKey))
    const stale = PUBLIC.map((p) => p.route).filter((route) => !keys.has(route))
    expect(stale, `PUBLIC 에 있으나 파일이 없다 — 지울 것:\n  ${stale.join('\n  ')}`).toEqual([])
  })

  it('학습자 가드 라우트는 핸들러마다 로그인을 확인하고, 누구의 자료인지는 세션에서만 온다', () => {
    const keys = new Set(ROUTE_FILES.map(routeKey))
    for (const { route, why } of LEARNER_GUARDED) {
      expect(keys.has(route), `LEARNER_GUARDED 에 있으나 파일이 없다: ${route}`).toBe(true)
      expect(PUBLIC_ROUTES.has(route), `${route} 는 공개가 아니다 — PUBLIC 에 넣지 말 것`).toBe(false)
      expect(why.trim().length).toBeGreaterThan(10)
      const file = ROUTE_FILES.find((f) => routeKey(f) === route)!
      expect(learnerGuardProblems(stripComments(readFileSync(join(API_DIR, file), 'utf8'))), route).toEqual([])
    }
  })

  it('학습자 가드 검사는 가드가 빠진 핸들러 · 가드 앞의 읽기 · 요청에서 온 userId 를 잡아낸다', () => {
    const ok = 'export async function GET() {\n  if (!isOn()) return off()\n  const ctx = await learnerContext()\n  if (ctx instanceof NextResponse) return ctx\n  return x(ctx.db, ctx.userId)\n}\n'
    expect(learnerGuardProblems(ok)).toEqual([])
    expect(learnerGuardProblems(`${ok}export async function POST(req: Request) {\n  return y()\n}\n`)).toEqual(['POST: learnerContext() 가드가 없다'])
    expect(learnerGuardProblems(ok.replace('  if (ctx instanceof NextResponse) return ctx\n', ''))).toEqual(['GET: learnerContext() 가드가 없다'])
    expect(learnerGuardProblems(ok.replace('  const ctx', '  const b = await readJson(req)\n  const ctx'))).toEqual(['GET: 로그인 확인 전에 자료 · 본문을 읽는다'])
    expect(learnerGuardProblems(ok.replace('ctx.userId', 'body.userId'))).toEqual(['userId 를 요청에서 받는다'])
  })

  it('허용 목록의 모든 항목에 이유가 적혀 있다', () => {
    const missing = PUBLIC.filter((p) => p.why.trim().length < 10).map((p) => p.route)
    expect(missing).toEqual([])
  })
})
