// apps/web/tests/e2e/work-f-supa-proxy.mjs
//
// 작업 F · 6단계(2026-11-19) — **시험용 로컬 Supabase 중계(프록시)**. 개발 서버의 「서버 쪽」 교재 조회만 실패시키려고 쓴다
// (Playwright page.route 는 서버가 내는 요청을 막지 못한다). 제품 코드 · DB 는 건드리지 않는다.
//
//   node --tls-max-v1.2 apps/web/tests/e2e/work-f-supa-proxy.mjs
//     WORKF_PROXY_PORT   (기본 3160) — 개발 서버를 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:<포트> 로 띄운다(브라우저도 같은 주소로 간다)
//     WORKF_PROXY_FLAG   스위치 파일 경로 — 파일이 있으면 막는다. 내용 'drop' = 연결을 끊는다(fetch failed) · '500' = 500 응답 · 비어 있으면 drop
//     WORKF_PROXY_MATCH  막을 경로 앞부분(쉼표) — 기본 '/rest/v1/rpc/bank_products_for'
//     WORKF_PROXY_LOG    막은 요청을 한 줄씩 남길 파일(경로 · 시각 · 방식만 — 머리글 · 본문 · 키는 남기지 않는다)
//     WORKF_PROXY_ENV    대상 주소를 읽을 .env 파일(기본 apps/web/.env.local) — 값은 출력하지 않는다
// 그 밖의 요청은 그대로 진짜 Supabase 로 보낸다(본문 · 머리글 그대로 · host 만 바꿈).

import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.WORKF_PROXY_PORT || 3160)
const FLAG = process.env.WORKF_PROXY_FLAG || ''
const LOG = process.env.WORKF_PROXY_LOG || ''
const MATCH = (process.env.WORKF_PROXY_MATCH || '/rest/v1/rpc/bank_products_for').split(',').map((s) => s.trim()).filter(Boolean)
const ENV_FILE = process.env.WORKF_PROXY_ENV || path.resolve(here, '../../.env.local')

/** .env 에서 대상 주소 하나만 읽는다(출력하지 않는다) */
function targetUrl() {
  const text = fs.readFileSync(ENV_FILE, 'utf8')
  const line = text.split(/\r?\n/).find((l) => l.startsWith('NEXT_PUBLIC_SUPABASE_URL='))
  if (!line) throw new Error('대상 주소를 찾지 못했다(NEXT_PUBLIC_SUPABASE_URL)')
  return new URL(line.slice('NEXT_PUBLIC_SUPABASE_URL='.length).trim().replace(/^["']|["']$/g, ''))
}
const target = targetUrl()
const agent = new https.Agent({ keepAlive: true, maxSockets: 32 })

function modeNow() {
  if (!FLAG || !fs.existsSync(FLAG)) return ''
  const v = fs.readFileSync(FLAG, 'utf8').trim()
  return v === '500' ? '500' : 'drop'
}
function note(line) {
  if (LOG) fs.appendFileSync(LOG, `${line}\n`)
}

const server = http.createServer((req, res) => {
  const mode = modeNow()
  const url = req.url || '/'
  if (mode && MATCH.some((m) => url.startsWith(m))) {
    note(JSON.stringify({ at: new Date().toISOString(), mode, method: req.method, path: url.split('?')[0] }))
    if (mode === 'drop') { req.socket.destroy(); return }
    res.writeHead(500, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ message: 'work-f proxy: blocked for test', code: 'WF500' }))
    return
  }
  const headers = { ...req.headers, host: target.host }
  delete headers.connection
  const up = https.request({ protocol: 'https:', hostname: target.hostname, port: 443, method: req.method, path: url, headers, agent }, (r) => {
    res.writeHead(r.statusCode || 502, r.headers)
    r.pipe(res)
  })
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end() })
  req.pipe(up)
})
server.listen(PORT, '127.0.0.1', () => { console.log(`work-f proxy listening on 127.0.0.1:${PORT} · match ${MATCH.join(',')}`) })
