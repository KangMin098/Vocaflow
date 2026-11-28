// apps/web/src/app/__tests__/link-graph-ratchet.test.ts
//
// **링크 그래프를 자동 테스트로 잠근다** — 죽은 링크 0 과 고아 목록을 라쳇으로 고정한다.
//
// 왜 필요한가 (실측 2026-09-06):
// `scripts/audit/learner-linkgraph.mjs` 는 사람이 손으로 돌려야만 답을 주는 감사였다.
// 그래서 두 가지가 오래 방치됐다 —
//   · 고아 10건 중 **9건이 오보**였다(삼항·중첩 템플릿·경로 생성 함수로 만든 링크를
//     정규식이 못 봤다). 오보가 쌓이면 목록 전체가 "원래 그런 것" 으로 읽혀 아무도 안 본다.
//   · 정작 사람 감사가 major 로 적어 둔 진짜 고아(`/hub-lab`, M12)는 **그 10건 안에 없었다.**
// 계측기를 고쳤으니 이제 **다시 썩지 않게** 회귀로 잠근다.
//
// ⚠️ 이 테스트는 **라쳇**이다. 화면·API 를 더하는 것은 자유지만, **들어오는 길이 없는 것**을
//    더하면 여기서 걸린다. 늘려야 할 정당한 사유가 생기면 아래 상수를 고치되,
//    **왜 그 화면에 들어오는 길이 없어도 되는지**를 같은 커밋에 적는다.
//
// ⚠️ 감사 스크립트는 **저장소 루트**에서 돌아야 한다(`apps/web/src/app` 을 스스로 찾는다).
//    vitest 는 `apps/web` 에서 도므로 cwd 를 올려서 실행한다.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { beforeAll, describe, expect, it } from 'vitest'

const ROOT = resolve(process.cwd(), '..', '..')
const SCRIPT = join(ROOT, 'scripts', 'audit', 'learner-linkgraph.mjs')

/**
 * 들어오는 길이 없어도 되는 화면 — **이유가 있는 것만.**
 *
 * · `/hub-lab`     — 재설계 실험용. 학습자 동선이 아니고 robots 에서 noindex 다.
 *                    (사람 감사 M12 가 "고아 라우트" 로 적어 둔 바로 그 화면 — 남겨 둔 상태를
 *                     테스트가 알고 있어야 한다. 없애든 링크를 달든, 그때 이 목록도 줄인다.)
 * · `/join/[code]` — 교사가 QR·초대 링크로 **밖에서** 들여보내는 화면. 앱 안에 링크가 없는 것이
 *                    정상이다(`lib/teacher/invite-link.ts` 가 주소를 만들어 교사에게 준다).
 * · `/csat/listening` — 듣기 근거 추적 도구(T-0157 · I5·I8). 로컬 픽스처 두 문항(2023 수능 7 · 10번)뿐이고 원음 없음 ·
 *                    선지 층 BLOCKED_EVIDENCE · 「서버·DB 연동 미검증」(docs/ROUTES.md · docs/csat-listening/READINESS.md).
 *                    만들 때(43e9477c6)부터 기출 홈 · 레일에 진입 링크를 단 적이 없고, 학습자 매니페스트(section 연습과 세션)로
 *                    `/sitemap` 에만 있다. 실자료(선지 · 원음 · DB 적재)가 생겨 홈에 걸 때 이 목록에서 뺀다 — 그 전엔 홈에서 팔지 않는다.
 * (`/csat/practice/[slug]` 는 2026-10-09 E11 에서 기출 문항 확인 과제 아래 진입 링크를 달아 목록에서 뺐다.)
 * · `/csat/goal` — 학습지도 v5 「목표까지」. 엔진 스위치(`CSAT_MAP_ENGINE=v5` · 기본 꺼짐) 뒤에 있고, 꺼져 있으면 `/csat` 으로 돌려보낸다.
 *                    **들어오는 링크를 일부러 달지 않았다**(2026-11-15 사용자 결정 — `docs/csat-learner/v5/SWITCH_PLAN.md` §5-1 ㉠ 「링크 없이 주소로만」).
 *                    2026-11-16(S25) 같은 스위치 뒤의 교재 꼭지 화면(`/csat/goal/lesson/…`)이 「학습지도로 돌아가기」 로 이 주소를 건다 —
 *                    그래서 링크 그래프로는 고아가 아니게 되어 이 목록에서 뺐다. **스위치 밖에서 들어오는 링크가 없다는 결정은 그대로**이고,
 *                    그것은 아래 「/csat/goal 로 가는 링크는 학습지도 v5 안에만 있다」 가 지킨다.
 *                    2026-11-18(S45) §5 #1 을 ㉡ 으로 구현 — 기출 홈 · 레일의 「목표까지」 링크를 **스위치에 묶어** 단다(꺼지면 그리지 않는다).
 *                    그 링크는 `GoalEntry.tsx` 한 파일에만 둘 수 있고, 아래 두 검사가 「그 밖 파일 0 · 그 파일은 스위치에 묶임」 을 지킨다.
 */
// /csat/listening 은 메뉴 v3 「기출 익히기 › 해부 · 듣기」 탭에 붙었다(2026-11-29)
const ALLOWED_ORPHAN_PAGES = ['/join/[code]']
/** 학습지도 v5 의 파일 — 이 안에서만 `/csat/goal` 로 가는 링크를 둔다(SWITCH_PLAN §5-1 ㉠) */
// learner-routes.ts 는 화면 목록(라우트 등록부)이지 링크가 아니다 — 2026-11-15 부터 있던 등록 줄
const GOAL_AREA = ['apps/web/src/app/(app)/csat/goal/', 'apps/web/src/components/csat/goal/', 'apps/web/src/lib/csat/map/v5/', 'apps/web/src/lib/framework/learner-routes.ts']
/**
 * 스위치 밖 화면(기출 홈 · 레일)에서 `/csat/goal` 로 들어오는 길 — **스위치에 묶인 이 파일 하나만**(S45 · SWITCH_PLAN §5 #1 ㉡).
 * 주소 문자열은 `GOAL_HREF` 한 번, 그 주소를 쓰는 조각은 모두 `if (!useGoalEntry()) return null` 로 시작하고,
 * 켜짐 값은 서버 레이아웃이 `isV5()` 로만 넣는다(기본 꺼짐 → 아무것도 그리지 않는다). 사용자가 다른 안을 고르면 이 파일과 이 상수를 함께 지운다.
 */
const GOAL_ENTRY = 'apps/web/src/components/csat/home/GoalEntry.tsx'
const GOAL_ENTRY_LAYOUT = 'apps/web/src/app/(app)/csat/layout.tsx'
/** v5에서 나간 오답의 복귀만 만든다. map_origin=goal 파싱 뒤의 고정 주소이며 새 상시 입구가 아니다. */
const GOAL_RETURN = 'apps/web/src/lib/csat/map-return.ts'
/** 메뉴 v3(2026-11-29 사용자 설계 「메뉴 넷」) — 학습지도가 레일 메뉴가 됐다. 메뉴 모델 · 대문 · 「오늘」 의 넣기 길만 이 주소를 건다. CSAT_NAV_V3=0 이면 옛 메뉴 */
const NAV_V3 = ['apps/web/src/lib/csat/nav-v3.ts', 'apps/web/src/components/csat/flows/FlowGate.tsx', 'apps/web/src/components/csat/home/TodayTopV3.tsx']

/**
 * 앱이 부르지 않는 것이 정상인 API — 손으로/외부에서 부른다.
 *
 * 여기 없는 새 고아가 생기면 둘 중 하나다: 부르는 곳을 안 붙였거나, 안 쓰는 것을 남겼거나.
 */
const ALLOWED_ORPHAN_APIS = [
  // HTTP automation is called by scripts/db/factory-i1/d3-live-check.mts; RSC uses the same server loader directly.
  '/api/admin/csat/product-order-lineage',
  // Admin-only HTTP contracts with no page caller: scripts/textbook/factory-order-draft.mjs CLI calls
  // factory-order-draft (prepare) and dcp-admission (admission-preview); authored-ai-review is a manual
  // admin POST with AI receipt files (docs/ROUTES.md 2A). All three are guarded by requireAdminApi.
  '/api/admin/csat/authored-ai-review',
  '/api/admin/csat/dcp-admission',
  '/api/admin/csat/factory-order-draft',
  // Analysis redesign preserves the old answer-reveal API for existing clients.
  '/api/csat/session/reveal',
  '/api/acp/dev-enqueue',
  '/api/admin/library/backfill-covers',
  '/api/lcp/dev-enqueue-book',
  '/api/lcp/dev-ingest-preview',
  '/api/lcp/process',
  '/api/pdcp/issue',
]

interface LinkGraphReport {
  totals: { pageRoutes: number; learnerPages: number; apiRoutes: number }
  deadLinks: Array<{ file: string; line: number; url: string; kind: string }>
  orphanLearnerPages: string[]
  orphanApiRoutes: string[]
  redirectAliasesExcluded: string[]
}

describe('링크 그래프 라쳇', () => {
  let report: LinkGraphReport

  beforeAll(() => {
    // 스크립트가 결과 파일을 쓴다 — 표준출력을 파싱하지 않는다(사람용 서식이라 잘 바뀐다).
    execFileSync(process.execPath, [SCRIPT], { cwd: ROOT, stdio: 'pipe' })
    const out = join(ROOT, 'scripts', 'audit', 'learner-linkgraph.result.json')
    report = JSON.parse(readFileSync(out, 'utf8')) as LinkGraphReport
  }, 120_000)

  it('감사 스크립트가 그 자리에 있다', () => {
    expect(existsSync(SCRIPT)).toBe(true)
  })

  it('라우트를 실제로 세었다 — 0을 세고 통과하지 않는다', () => {
    expect(report.totals.learnerPages).toBeGreaterThan(50)
    expect(report.totals.apiRoutes).toBeGreaterThan(50)
  })

  it('죽은 링크가 없다', () => {
    const dead = report.deadLinks.map((d) => `${d.url}  <- ${d.file}:${d.line}`)
    expect(dead).toEqual([])
  })

  it('들어오는 길이 없는 화면은 허용 목록뿐이다', () => {
    const unexpected = report.orphanLearnerPages.filter((r) => !ALLOWED_ORPHAN_PAGES.includes(r))
    expect(unexpected).toEqual([])
  })

  it('허용 목록이 낡지 않았다 — 이미 링크가 붙은 화면을 계속 예외로 두지 않는다', () => {
    const stale = ALLOWED_ORPHAN_PAGES.filter((r) => !report.orphanLearnerPages.includes(r))
    expect(stale).toEqual([])
  })

  it('/csat/goal 링크는 v5·스위치 입구·검증된 v5 오답 복귀에만 있다', () => {
    // 아직 커밋 전인 새 파일도 본다(--others) — 새 화면이 커밋 전까지 이 검사를 비켜 가지 않게
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'apps/web/src'], { cwd: ROOT, encoding: 'utf8' }).split(/\r?\n/).filter((p) => /\.(tsx?|mjs)$/.test(p) && existsSync(join(ROOT, p)))
    // 시험 파일은 주소를 문자열로 다룰 뿐 링크가 아니다 — 화면 · 라이브러리 소스만 본다
    const outside = files
      .filter((p) => !GOAL_AREA.some((dir) => p.startsWith(dir)) && p !== GOAL_ENTRY && p !== GOAL_RETURN && !NAV_V3.includes(p) && !p.includes('/__tests__/'))
      .filter((p) => /["'`]\/csat\/goal(["'`/?#]|\$\{)/.test(readFileSync(join(ROOT, p), 'utf8')))
    expect(outside).toEqual([])
  })
  it('v5 오답 복귀는 파싱한 goal 지면에서만 고정 경로로 분기한다', () => {
    const src = readFileSync(join(ROOT, GOAL_RETURN), 'utf8')
    expect(src).toMatch(/function itemMapReturnHref[\s\S]*const c = parseCtx\(ctx\)[\s\S]*if \(c.mapOrigin === 'goal'\)/)
    expect(src.match(/["'`]\/csat\/goal(["'`/?#]|\$\{)/g)).toHaveLength(1)
  })

  it('스위치 밖 입구(GoalEntry)는 주소를 한 번만 적고, 그 주소를 쓰는 조각은 모두 스위치가 꺼지면 아무것도 그리지 않는다', () => {
    const src = readFileSync(join(ROOT, GOAL_ENTRY), 'utf8')
    expect(src.match(/["'`]\/csat\/goal(["'`/?#]|\$\{)/g) ?? []).toHaveLength(1)
    expect(src).toContain("const GOAL_HREF = '/csat/goal'")
    const uses = (src.match(/\{GOAL_HREF\}/g) ?? []).length
    expect(uses).toBeGreaterThan(0)
    expect((src.match(/if \(!useGoalEntry\(\)\) return null/g) ?? []).length).toBe(uses)
    // 기본 꺼짐. 서버 레이아웃에서 엔진과 V2 화면 스위치를 함께 확인한다(기존 M2 계약).
    expect(src).toContain('createContext(false)')
    expect(readFileSync(join(ROOT, GOAL_ENTRY_LAYOUT), 'utf8')).toMatch(/<GoalEntryProvider on=\{isV5\(\) && process\.env\.CSAT_MAP_SCREEN_V2 === '1'\}>/)
    const providers = execFileSync('git', ['grep', '--untracked', '-l', '<GoalEntryProvider', '--', 'apps/web/src'], { cwd: ROOT, encoding: 'utf8' }).split(/\r?\n/).filter((p) => p && !p.includes('/__tests__/'))
    expect(providers).toEqual([GOAL_ENTRY_LAYOUT])
  })

  it('아무도 안 부르는 API 는 허용 목록뿐이다', () => {
    const unexpected = report.orphanApiRoutes.filter((r) => !ALLOWED_ORPHAN_APIS.includes(r))
    expect(unexpected).toEqual([])
  })

  it('리다이렉트 별칭은 고아로 세지 않는다 — 옛 주소 호환은 목적지가 아니다', () => {
    expect(report.redirectAliasesExcluded.length).toBeGreaterThan(0)
    for (const alias of report.redirectAliasesExcluded) {
      expect(report.orphanLearnerPages).not.toContain(alias)
    }
  })
})
