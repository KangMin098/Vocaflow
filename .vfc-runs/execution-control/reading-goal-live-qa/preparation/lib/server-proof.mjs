// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/server-proof.mjs
//
// Root F01/F04(T-0384) — 첫 목표 쓰기 전에 「지금 서빙 중인 서버가 고정 원본으로 빌드된 그 프로세스」임을 증명한다.
//   수용된 R3 방식(T-0374 · T-0383 r0-trial-link-r3-prep/packet: run.pilot.mjs · collector.pilot.mjs attestServed)을 그대로 따른다:
//   ① 서버 영수증(start 가 wx 로 쓴 것) — source_head · host · port · cwd · 새 dist_dir · source_pins_sha256 일치
//   ② RECEIPT_PROCESS_OWNS_PORT — 포트를 듣는 pid 의 조상에 영수증 pid 가 있고, dist_dir 의 .dev-server-owner.json pid 가 듣는 pid · cwd 일치
//   ③ SERVED_FROM_FROZEN_SOURCE — 서빙 산출물 인라인 소스맵의 sourcesContent(LF) sha256 이 고정 blob 과 모두 같다
//   ④ 액션 id — 같은 산출물에서 export 이름으로(registerServerReference) 정확히 하나씩. 아니면 STOP
//   git manifest 자기 점검(verify-pin)은 저장소 원본만 증명할 뿐 서빙을 증명하지 않는다 — 그래서 이 단계가 따로 있다.
//   여기는 순수 판정이다. 프로세스 · 파일 읽기는 runner 가 주입한다(시험은 대역).
import { createHash } from 'node:crypto'

import { ACTION_EXPORTS, findNamedActionId } from './driver.mjs'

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
 * @param x { receipt, expect: { source_head, host, port, cwd, source_pins_sha256 }, listenPid, ancestry: number[], owner: { pid, cwd }, artifactText, pins: {rel: sha} }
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
  const actionIds = Object.fromEntries(Object.entries(ACTION_EXPORTS).map(([k, name]) => [k, findNamedActionId(x.artifactText ?? '', name)]))
  if (Object.values(actionIds).some((v) => !v) || new Set(Object.values(actionIds)).size !== 3) problems.push('ACTION_BINDING_UNRESOLVED')
  return { ok: problems.length === 0, problems, actionIds: problems.length === 0 ? actionIds : null }
}
