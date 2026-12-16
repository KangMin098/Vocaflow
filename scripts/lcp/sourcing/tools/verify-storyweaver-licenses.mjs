// scripts/lcp/sourcing/tools/verify-storyweaver-licenses.mjs
// StoryWeaver 카탈로그 행의 책별 권리 검증 — 운영자 로그인 세션(.env STORYWEAVER_SESSION_COOKIE)으로 그 책의 /read 를 읽어
// 뒷장 라이선스(CC BY / CC BY-SA 만)와 출처(글·그림 작가·출판사)를 적재 수집기와 같은 함수로 확인한다.
// 통과 행만 curation_meta.item_license_verified=true · license · item_license_verification 을 더한다(다른 키 보존).
// 실패 행은 item_license_verified=false + 사유 → computeCatalogRights 가 hold 로 둔다. 그다음 `catalog.mjs rights --commit --source storyweaver`.
// 실행: node --env-file=apps/web/.env.local --import tsx scripts/lcp/sourcing/tools/verify-storyweaver-licenses.mjs --ids <file.json> [--commit] [--delay-ms 2500]
//   <file.json> = source_id 문자열 배열. 기본 dry-run. 요청 사이 ≥2초. 세션 없으면 멈춘다(우회하지 않는다). 재실행 안전 — 같은 결과면 쓰지 않는다.
import fs from 'node:fs'

import { createClient } from '@supabase/supabase-js'

import { ingestFromStoryWeaver } from '../../../../packages/library-pipeline/src/ingest/storyweaver.ts'

const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
const argv = process.argv.slice(2)
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null }
const commit = argv.includes('--commit')
const delay = Math.max(2000, Number(arg('--delay-ms') ?? 2500))
const ids = JSON.parse(fs.readFileSync(arg('--ids'), 'utf8'))
if (!process.env.STORYWEAVER_SESSION_COOKIE?.trim()) { console.error('STORYWEAVER_SESSION_COOKIE 없음 — 멈춤'); process.exit(2) }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!url?.includes(DEV_PROJECT_REF)) { console.error('개발 DB 아님'); process.exit(3) }
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const LOADABLE = /^CC[ -]BY(?:[ -]SA)?(?:[ -]\d\.\d)?$/i

const out = []
let consecutiveAuthFail = 0
for (const [i, sid] of ids.entries()) {
  if (i) await sleep(delay)
  let res
  try {
    const raw = await ingestFromStoryWeaver(sid)
    const ok = LOADABLE.test(raw.license.replace(/\s*license$/i, '').trim())
    res = { sid, ok, license: raw.license, credit: raw.attribution, pages: raw.raw_content.split('\n\n').length }
    consecutiveAuthFail = 0
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    res = { sid, ok: false, error: msg.slice(0, 300) }
    if (/401|로그인 세션/.test(msg) && ++consecutiveAuthFail >= 3) { out.push(res); console.error('인증 실패 3회 연속 — 멈춤'); break }
  }
  out.push(res)
  console.log(JSON.stringify(res))
  if (!commit) continue
  const { data: row, error } = await db.from('library_seed_catalog').select('id,curation_meta').eq('source', 'storyweaver').eq('source_id', sid).maybeSingle()
  if (error || !row) { console.error(`카탈로그 행 없음 ${sid}`); continue }
  const prev = row.curation_meta ?? {}
  const verification = res.ok
    ? { method: 'storyweaver_read_session', read_path: `/api/v1/stories/${sid}/read`, license: res.license, attribution: res.credit, checked_on: new Date().toISOString().slice(0, 10) }
    : { method: 'storyweaver_read_session', error: res.error ?? `적재 불가 라이선스 ${res.license}`, checked_on: new Date().toISOString().slice(0, 10) }
  const next = { ...prev, item_license_verified: res.ok, item_license_verification: verification, ...(res.ok ? { license: res.license } : {}) }
  const same = prev.item_license_verified === next.item_license_verified && prev.license === next.license && prev.item_license_verification?.attribution === verification.attribution && prev.item_license_verification?.error === verification.error
  if (same) continue
  const { error: e2 } = await db.from('library_seed_catalog').update({ curation_meta: next }).eq('id', row.id)
  if (e2) console.error(`${sid} 쓰기 실패 ${e2.message}`)
}
const pass = out.filter((r) => r.ok).length
console.log(JSON.stringify({ commit, checked: out.length, pass, fail: out.length - pass }))
fs.writeFileSync(arg('--out') ?? 'sw-license-verify.json', JSON.stringify(out, null, 2) + '\n')
