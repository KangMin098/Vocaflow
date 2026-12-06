// scripts/csat/method/m5/overlay/emit-db-sql.mjs
// 분석 overlay → DB 반영 SQL(적용하지 않는다). 검수 세션이 DB_APPLY_PLAN.md 를 보고 승인 · 적용한다.
//   입력  docs/csat-learner/method/analysis-overlay/<type>.json · scripts/csat/method/m5/overlay/in/<type>.json(원본 값 · version)
//   출력  docs/csat-learner/method/db-apply/overlay-v2.2.apply.sql · overlay-v2.2.rollback.sql (+ 각 sha256 출력)
//   · UPDATE 는 문항 id · status='published' · 내보낼 때의 version 에 묶는다 — 그 사이 새 판이 생겼으면 0행(덮지 않는다).
//   · 되돌리기는 내보낼 때의 원본 값을 같은 조건으로 되쓴다.
//   · 값은 달러 인용($ov$) — 본문에 그 표지가 있으면 멈춘다. 재실행 안전(덮어쓴다).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../../..')
const OV = path.join(ROOT, 'docs/csat-learner/method/analysis-overlay')
const OUT = path.join(ROOT, 'docs/csat-learner/method/db-apply')
const TEXT_FIELDS = new Set(['design_intent'])
const JSON_FIELDS = new Set(['solve_procedure', 'choice_analysis', 'recurring_traps'])
const Q = '$ov$'
const lit = (field, v) => {
  const body = TEXT_FIELDS.has(field) ? String(v ?? '') : JSON.stringify(v ?? null)
  if (body.includes(Q)) throw new Error(`값에 ${Q} 가 있다`)
  return v == null ? 'NULL' : TEXT_FIELDS.has(field) ? `${Q}${body}${Q}` : `${Q}${body}${Q}::jsonb`
}

const apply = []
const rollback = []
let n = 0
for (const f of fs.readdirSync(OV).filter((x) => x.endsWith('.json') && x !== 'schema.json').sort()) {
  const type = f.replace(/\.json$/, '')
  const src = JSON.parse(fs.readFileSync(path.join(D, 'in', `${type}.json`), 'utf8'))
  const orig = new Map(src.items.map((it) => [it.item_id, it]))
  const rep = (src.report ?? [])[0] ?? null
  for (const e of JSON.parse(fs.readFileSync(path.join(OV, f), 'utf8')).entries) {
    if (!TEXT_FIELDS.has(e.field) && !JSON_FIELDS.has(e.field)) throw new Error(`모르는 칸 ${e.field}`)
    if (e.item_id.startsWith('type-report:')) {
      const t = e.item_id.slice('type-report:'.length)
      const where = `WHERE type_id = '${t}' AND organizer = 'kice' AND grade = 0 AND status = 'published'`
      apply.push(`UPDATE public.csat_type_reports SET ${e.field} = ${lit(e.field, e.value)} ${where};`)
      rollback.push(`UPDATE public.csat_type_reports SET ${e.field} = ${lit(e.field, rep?.[e.field])} ${where};`)
    } else {
      const o = orig.get(e.item_id)
      if (!o) throw new Error(`원본 없음 ${e.item_id}`)
      const where = `WHERE item_id = '${e.item_id.replace(/'/g, "''")}' AND status = 'published' AND version = ${Number(o.version)}`
      apply.push(`UPDATE public.csat_item_analyses SET ${e.field} = ${lit(e.field, e.value)} ${where};`)
      rollback.push(`UPDATE public.csat_item_analyses SET ${e.field} = ${lit(e.field, o[e.field])} ${where};`)
    }
    n++
  }
}
const head = (kind) => `-- docs/csat-learner/method/db-apply/overlay-v2.2.${kind}.sql\n-- 생성: scripts/csat/method/m5/overlay/emit-db-sql.mjs · 손으로 고치지 않는다 · ${n}문\n`
const wrap = (kind, xs) => `${head(kind)}BEGIN;\n${xs.join('\n')}\nCOMMIT;\n`
fs.mkdirSync(OUT, { recursive: true })
const out = {}
for (const [kind, xs] of [['apply', apply], ['rollback', rollback]]) {
  const body = wrap(kind, xs)
  const p = path.join(OUT, `overlay-v2.2.${kind}.sql`)
  fs.writeFileSync(p, body)
  out[kind] = { file: path.relative(ROOT, p).replace(/\\/g, '/'), statements: xs.length, bytes: Buffer.byteLength(body), sha256: crypto.createHash('sha256').update(body).digest('hex') }
}
console.log(JSON.stringify(out, null, 1))
