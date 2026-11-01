// output/claude-team/dashboard-auth-capture-r3/collector.r3.mjs
// R3 — 실제 대시보드 클라이언트 모듈 캡처 · 컴파일 소스 검증. run.r3.mjs 와 무인증 시험이 같은 코드를 쓴다.
// R2 결함: 「load + 그때까지 쌓인 응답」만 기다려 대시보드 클라이언트 청크가 합류하기 전에 검증했고,
//   브라우저를 닫은 뒤 늦은 response.text() 가 처리되지 않은 거부로 터졌다.
// R3: ① 응답 본문 읽기는 즉시 안전하게 정착(settle)시킨다 — 거부도 코드 하나로 기록, 결코 던지지 않는다.
//     ② 검증 전, 필요한 클라이언트 소스가 실제 캡처될 때까지 기한 안에서 기다린다(없으면 MISSING · 다르면 STALE).
//     ③ close() 뒤 도착하는 응답은 버리고, settleAll(기한) 로 대기 약속을 정착시킨 뒤 끝낸다.
//     ④ 두 기다림 모두 기한이 있다 — 끝나지 않는 response.text() 를 기다리지 않는다(Root 리뷰: 무기한 대기).
// 진단은 닫힌 코드만 — 인증 · 응답 본문 · URL · 자격 정보는 담지 않는다.
import { createHash } from 'node:crypto'

export const sha = (v) => createHash('sha256').update(v).digest('hex')
const lf = (s) => s.replace(/\r\n/g, '\n')

/** 닫힌 진단 코드 — 이 밖의 값은 기록하지 않는다 */
export const CODES = Object.freeze([
  'CAPTURE_BODY_UNAVAILABLE',
  'CAPTURE_AFTER_CLOSE_IGNORED',
  'DASHBOARD_CLIENT_MODULE_MISSING',
  'SERVED_SOURCE_STALE',
  'SERVER_SOURCE_MISSING',
  'COLLECTOR_CLOSED',
  'CAPTURE_SETTLE_TIMEOUT',
])

/** sourceMappingURL(data:) 안 sourcesContent 중 rel 로 끝나는 것들 */
export function compiledSources(text, rel) {
  const suffix = '/' + rel.replace(/^apps\/web\//, '')
  const found = []
  for (const m of text.matchAll(/sourceMappingURL=data:application\/json[^,]*;base64,([A-Za-z0-9+/=]+)/g)) {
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

/**
 * 응답 수집기. accept(pathname,status) 가 참인 응답만 본문을 읽는다.
 * response 는 { url(): string, status(): number, text(): Promise<string> } 모양(Playwright Response · 시험 이중 공통).
 */
export function createScriptCollector({ origin, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const scripts = []
  const pending = new Set()
  const codes = []
  let closed = false
  const note = (code) => {
    if (CODES.includes(code)) codes.push(code)
  }
  return {
    scripts,
    codes,
    get closed() {
      return closed
    },
    get pendingCount() {
      return pending.size
    },
    onResponse(response) {
      let u
      try {
        u = new URL(response.url())
      } catch {
        return
      }
      if (u.origin !== origin || !u.pathname.startsWith('/_next/static/') || !u.pathname.endsWith('.js') || response.status() !== 200) return
      if (closed) return note('CAPTURE_AFTER_CLOSE_IGNORED')
      // 즉시 정착 — 페이지 · 브라우저가 닫혀 text() 가 거부돼도 처리되지 않은 거부가 생기지 않는다
      const p = Promise.resolve()
        .then(() => response.text())
        .then(
          (body) => {
            if (closed) note('CAPTURE_AFTER_CLOSE_IGNORED')
            else scripts.push({ pathname: u.pathname, body })
          },
          () => note('CAPTURE_BODY_UNAVAILABLE'),
        )
        .finally(() => pending.delete(p))
      pending.add(p)
    },
    /** 필요한 모든 rel 의 컴파일 소스가 캡처될 때까지(또는 기한) 기다린다. 찾으면 true, 기한이면 false. 닫혔으면 false. */
    async waitForSources(rels, timeoutMs, stepMs = 50) {
      const deadline = now() + timeoutMs
      for (;;) {
        // 진행 중인 읽기는 기다리지 않는다 — 끝난 읽기는 스스로 scripts 에 들어온다. 매 단계 기한을 먼저 본다.
        if (closed) {
          note('COLLECTOR_CLOSED')
          return false
        }
        if (rels.every((rel) => scripts.some((s) => compiledSources(s.body, rel).length > 0))) return true
        if (now() >= deadline) {
          note('DASHBOARD_CLIENT_MODULE_MISSING')
          return false
        }
        await sleep(stepMs)
      }
    },
    close() {
      closed = true
    },
    /** 남은 읽기를 모두 정착시킨다(거부하지 않는다) */
    async settleAll(timeoutMs = 5000) {
      // 기한 경주 — 끝나지 않는 본문이 남으면 코드 하나를 남기고 돌아온다. 남은 약속은 이미 처리기가 붙어 있어 나중에 거부돼도 새지 않는다.
      const deadline = now() + timeoutMs
      while (pending.size) {
        const left = deadline - now()
        if (left <= 0) {
          note('CAPTURE_SETTLE_TIMEOUT')
          return false
        }
        await Promise.race([Promise.all([...pending]), sleep(Math.min(left, 50))])
      }
      return true
    },
  }
}

/**
 * 컴파일 소스 검증 — 기대 원본(LF 정규화)과 관찰된 sourcesContent 가 모두 같아야 통과. 하나라도 없거나 다르면 실패.
 * targets: [['server'|'client', rel]] · expectedText(rel) → 저장소 원본 문자열
 */
export function attestSources({ serverText, clientScripts, targets, expectedText }) {
  const checks = []
  for (const [side, rel] of targets) {
    const expected = sha(lf(expectedText(rel)))
    const observed = side === 'server' ? compiledSources(serverText, rel) : clientScripts.flatMap((s) => compiledSources(s.body, rel))
    const hashes = [...new Set(observed.map((s) => sha(lf(s))))]
    const pass = observed.length > 0 && hashes.every((h) => h === expected)
    const code = pass ? null : observed.length === 0 ? (side === 'server' ? 'SERVER_SOURCE_MISSING' : 'DASHBOARD_CLIENT_MODULE_MISSING') : 'SERVED_SOURCE_STALE'
    checks.push({ side, source_path: rel, normalized_expected_sha256: expected, observed_sha256: hashes, occurrences: observed.length, pass, code })
  }
  return { checks, pass: checks.every((c) => c.pass) }
}
