// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/server-proof.mjs
//
// Root F01/F04(T-0384) — 첫 목표 쓰기 전에 「지금 서빙 중인 서버가 고정 원본으로 빌드된 그 프로세스」임을 증명한다.
//   수용된 R3 방식(T-0374 · T-0383 r0-trial-link-r3-prep/packet: run.pilot.mjs · collector.pilot.mjs attestServed)을 그대로 따른다:
//   ① 서버 영수증(start 가 wx 로 쓴 것) — source_head · host · port · cwd · 새 dist_dir · source_pins_sha256 일치
//   ② RECEIPT_PROCESS_OWNS_PORT — 포트를 듣는 pid 의 조상에 영수증 pid 가 있고, dist_dir 의 .dev-server-owner.json pid 가 듣는 pid · cwd 일치
//   ③ SERVED_FROM_FROZEN_SOURCE — 서빙 산출물 인라인 소스맵의 sourcesContent(LF) sha256 이 고정 blob 과 모두 같다
//   ④ 액션 id — 패킷이 기록한 설치 Next 버전(source-pin.next_version_installed)의 라벨에서 export 이름으로 정확히 하나씩, 서버 page.js · static 청크 라벨 · server-reference-manifest(workers) 세 곳이 일치. 아니면 STOP
//   (사전 probe: runner 가 attest 전에 비로그인 GET /library/scripts 한 번 — dev 지연 컴파일 산출물을 만들기 위해. Auth · 표식 없음)
//   git manifest 자기 점검(verify-pin)은 저장소 원본만 증명할 뿐 서빙을 증명하지 않는다 — 그래서 이 단계가 따로 있다.
//   여기는 순수 판정이다. 프로세스 · 파일 읽기는 runner 가 주입한다(시험은 대역).
import { createHash } from 'node:crypto'

import { ACTION_EXPORTS, findNamedActionId } from './driver.mjs'

export const ROUTE_WORKER = 'app/(main)/library/scripts/page'

const sha = (v) => createHash('sha256').update(v).digest('hex')
const lf = (s) => String(s).replace(/\r\n/g, '\n')

/** collector.pilot.mjs compiledSources 와 같은 규칙 — 인라인 소스맵에서 rel 로 끝나는 원본들 */
export function compiledSources(text, rel) {
  const suffix = '/' + rel.replace(/^apps\/web\//, '')
  const found = []
  for (const m of String(text).matchAll(/sourceMappingURL=data:application\/json[^,]*;base64,([A-Za-z0-9+/=]+)/g)) {
    let map
    try {
      map = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'))
    } catch {
      continue
    }
    for (let i = 0; i < (map.sources ?? []).length; i++) {
      const source = String(map.sources[i]).replaceAll('\\', '/').split('?')[0]
      if (source.endsWith(suffix) && typeof map.sourcesContent?.[i] === 'string') found.push(map.sourcesContent[i])
    }
  }
  return found
}

/** 산출물이 rel 들을 담고, 담긴 원본이 고정 sha256(LF) 과 모두 같은가 */
export function attestServed(artifactText, pins) {
  return Object.entries(pins).map(([rel, expected]) => {
    const observed = [...new Set(compiledSources(artifactText, rel).map((s) => sha(lf(s))))]
    return { source_path: rel, pass: observed.length > 0 && observed.every((x) => x === expected) }
  })
}

/** 서빙 증명에 들어가는 원본(페이지 산출물 하나에 담기는 것) */
export const SERVED_PATHS = Object.freeze([
  'apps/web/src/app/(main)/library/scripts/page.tsx',
  'apps/web/src/app/(main)/library/scripts/actions.ts',
  'apps/web/src/components/library/browse/SavedReadingGoalsEntry.tsx',
  'apps/web/src/components/library/browse/SavedReadingGoals.tsx',
  'apps/web/src/lib/learner/reading-goal-repository.server.ts',
])

/**
 * @param x { receipt, expect: { source_head, host, port, cwd, source_pins_sha256 }, listenPid, ancestry: number[], owner: { pid, cwd },
 *            artifactText(서버 page.js), clientText(static 청크 page.js), referenceManifest(server-reference-manifest.json 객체),
 *            nextVersion(서빙 체크아웃에 설치된 것), expectedNextVersion(패킷 기록), pins: {rel: sha} }
 * @returns { ok, problems: string[], actionIds: {load,append,status} | null }
 */
export function proveServer(x) {
  const problems = []
  const r = x.receipt ?? {}
  const e = x.expect ?? {}
  if (!(r.source_head === e.source_head && r.host === e.host && r.port === e.port && r.cwd === e.cwd && /^\.next-[a-z0-9-]+-[0-9a-f]{8}$/.test(r.dist_dir ?? '') && r.source_pins_sha256 === e.source_pins_sha256 && r.pins_verified_at_start === true))
    problems.push('SERVER_RECEIPT_MISMATCH')
  const ownerCwd = String(x.owner?.cwd ?? '').replaceAll('\\', '/')
  if (!(x.listenPid > 0 && (x.ancestry ?? []).includes(r.pid) && x.owner?.pid === x.listenPid && ownerCwd === e.cwd)) problems.push('RECEIPT_PROCESS_NOT_PORT_OWNER')
  const servedPins = Object.fromEntries(SERVED_PATHS.map((p) => [p, x.pins?.[p]]))
  if (Object.values(servedPins).some((v) => typeof v !== 'string')) problems.push('SERVED_PINS_MISSING')
  else if (!attestServed(x.artifactText ?? '', servedPins).every((s) => s.pass)) problems.push('NOT_SERVED_FROM_PINNED_SOURCE')
  if (typeof x.expectedNextVersion !== 'string' || x.nextVersion !== x.expectedNextVersion) problems.push('NEXT_VERSION_DIFFERS_FROM_PACKET')
  const actionIds = Object.fromEntries(Object.entries(ACTION_EXPORTS).map(([k, name]) => [k, findNamedActionId(x.artifactText ?? '', name)]))
  if (Object.values(actionIds).some((v) => !v) || new Set(Object.values(actionIds)).size !== 3) problems.push('ACTION_BINDING_UNRESOLVED')
  else {
    const client = Object.fromEntries(Object.entries(ACTION_EXPORTS).map(([k, name]) => [k, findNamedActionId(x.clientText ?? '', name)]))
    if (Object.keys(actionIds).some((k) => client[k] !== actionIds[k])) problems.push('ACTION_LABEL_CLIENT_MISMATCH')
    const node = x.referenceManifest?.node
    if (!node || Object.values(actionIds).some((id) => !Object.keys(node[id]?.workers ?? {}).includes(ROUTE_WORKER)))
      problems.push('ACTION_NOT_IN_ROUTE_MANIFEST')
  }
  return { ok: problems.length === 0, problems, actionIds: problems.length === 0 ? actionIds : null }
}

/**
 * Root run3 — attest 전 사전 probe: 비로그인 · 쿠키 없는 GET 정확히 한 번(dev 지연 컴파일 산출물을 만들기 위해).
 *   probe 전에 이 경로로 나가는 쓰기 가능 요청(GET 이 아닌 것 · 다른 경로 · 두 번째 요청)은 모두 막고 센다.
 *   리다이렉트(3xx) · 200 아님 · Set-Cookie 있음 · 네트워크 실패 → ok=false(STOP). JS 를 실행하지 않으므로 브라우저 쪽 후속 요청은 없다.
 *   서버 쪽 렌더 효과(세션 없는 getUser)는 보이지 않는다 — 기록만 하고 0 으로 가정하지 않는다.
 * @param fetchImpl  실제 fetch(runner) 또는 대역(시험)
 * @param plan       probe 전에 호출자가 시도한 요청 목록 [{ method, path }] — 하나라도 있으면 막고 STOP
 */
export async function probeOnce({ fetchImpl, origin, plan = [] }) {
  const out = { requests: 0, blockedWrites: 0, status: null, redirected: false, setCookies: null, ok: false }
  for (const r of plan) if (r) out.blockedWrites++ // 쓰기 가능 요청은 보내지 않는다
  if (out.blockedWrites) return out
  out.requests = 1
  let res
  try {
    res = await fetchImpl(new URL('/library/scripts', origin), { method: 'GET', redirect: 'manual', credentials: 'omit', headers: {} })
  } catch {
    return out
  }
  out.status = res.status
  out.redirected = res.status >= 300 && res.status < 400
  out.setCookies = typeof res.headers?.getSetCookie === 'function' ? res.headers.getSetCookie().length : null
  await res.text?.().catch(() => null)
  out.ok = res.status === 200 && out.setCookies === 0
  return out
}
