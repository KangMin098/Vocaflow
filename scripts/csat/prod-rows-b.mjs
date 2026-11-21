// scripts/csat/prod-rows-b.mjs
//
// 운영으로 옮길 B 쪽 「행」 묶음 — 내보내기 + 미리보기(지시판 B 2번 · FINAL_PATH 2). **개발 DB 읽기만** · 운영에는 아무것도 하지 않는다.
//   대상(학습지도 화면이 읽는 자료 표):
//     csat_items              문항(평가원 행 · FK 대상 · 맨 앞)
//     csat_skeleton_item_map  문항 → 칸 대응(주 과제 · 단계) — 평가원 행(기본) · --with-hak 이면 학평 행도
//     csat_skeleton_marker    대응 표지(보조)
//     csat_check_material     짧은 확인 재료
//     csat_item_response_stats 문항 응답 통계(서버 전용)
//   학습자 기록 표(csat_cause_probe · csat_goal_* · bank_attempt …)는 옮기지 않는다(운영에서 새로 쌓인다).
//   유형 평균표는 코드 파일(src/lib/csat/map/v5/*.data.json)이라 배포로 간다 — 행 이전 아님.
// 결과: <out>/<표>.jsonl(id 순 · 한 줄 한 행) · manifest.json(행 수 · sha256 · 넣는 순서 · 앞뒤 확인 SQL · 되돌리기).
//   넣는 순서는 csat_items(문항 · A 묶음) 다음. 되돌리기는 manifest 의 id 목록으로 지우는 것 — **데이터 삭제라 사용자 별도 승인**.
//   node scripts/csat/prod-rows-b.mjs --out <폴더> [--with-hak]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d }
const OUT = arg('--out')
if (!OUT) throw new Error('--out <폴더> 가 필요하다')
const WITH_HAK = process.argv.includes('--with-hak')

// 비밀 값은 읽기만 하고 어디에도 쓰지 않는다
for (const line of fs.readFileSync(path.resolve('apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

async function all(table, key = 'id') {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select('*').order(key, { ascending: true }).range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
  }
  return rows
}

/** 학평 문항인가 — 문항 표의 회차 id 로 가른다(평가원 = 수능 · 모의평가) */
async function hakItemIds() {
  const ids = new Set()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('csat_items').select('id, exam_id').order('id').range(from, from + 999)
    if (error) throw new Error(`csat_items: ${error.message}`)
    for (const r of data) if (typeof r.exam_id === 'string' && /^H/i.test(r.exam_id)) ids.add(r.id)
    if (data.length < 1000) break
  }
  return ids
}

const TABLES = [
  // 문항(평가원 802 · 학평 H* 뺌) — 아래 표들의 FK 대상. A 묶음은 싣지 않는다(A_PROD_ROW_BUNDLE 「B 질문 답」 ①) · 운영 공개 전 권리 판단은 사용자 몫
  { name: 'csat_items', examCol: 'exam_id' },
  { name: 'csat_skeleton_item_map', itemCol: 'item_id' },
  { name: 'csat_skeleton_marker', itemCol: 'item_id' },
  { name: 'csat_check_material' },
  { name: 'csat_item_response_stats', examCol: 'exam_id' }, // 이 표는 문항 id 가 아니라 회차 id 로 가른다
]

fs.mkdirSync(OUT, { recursive: true })
const hak = await hakItemIds()
const manifest = { synthetic: false, source: 'dev jajenrevcbmrpaliomxv (읽기만)', withHak: WITH_HAK, order: [], tables: {} }
for (const t of TABLES) {
  let rows
  try { rows = await all(t.name) } catch (e) {
    if (/column .*id.* does not exist/i.test(String(e))) rows = await all(t.name, t.itemCol ?? t.examCol ?? 'created_at')
    else throw e
  }
  const kept = WITH_HAK ? rows : t.itemCol ? rows.filter((r) => !hak.has(r[t.itemCol]) && !/^H/i.test(String(r[t.itemCol] ?? ''))) : t.examCol ? rows.filter((r) => !/^H/i.test(String(r[t.examCol] ?? ''))) : rows
  const body = kept.map((r) => JSON.stringify(r)).join('\n') + (kept.length ? '\n' : '')
  const file = path.join(OUT, `${t.name}.jsonl`)
  fs.writeFileSync(file, body)
  const sha = crypto.createHash('sha256').update(body).digest('hex')
  manifest.order.push(t.name)
  manifest.tables[t.name] = {
    rows: kept.length, rowsAll: rows.length, droppedHak: rows.length - kept.length, sha256: sha,
    before: `select count(*) from public.${t.name};  -- 운영: 0 이거나 같은 id 가 없어야 한다`,
    after: `select count(*) from public.${t.name};  -- 운영: 앞 + ${kept.length}`,
    rollback: `-- 별도 승인 필요(데이터 삭제): manifest 의 이 표 id 목록으로 delete`,
  }
  console.log(`${t.name}: ${kept.length}행(전체 ${rows.length} · 학평 뺌 ${rows.length - kept.length}) sha256 ${sha.slice(0, 12)}`)
}
manifest.note = '넣는 순서: A 의 문항(csat_items) → 위 order. 운영 적용 · 삭제는 사용자 몫.'
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1))
console.log('manifest', path.join(OUT, 'manifest.json'))
