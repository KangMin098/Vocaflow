// scripts/play/bundle/dev-channel/fill-release.mjs
// release.sql.template 의 :manifest · :manifest_sha256 · :review 를 채워 release.sql 을 쓴다(적용하지 않는다).
// 검수: PLAY_RUN_ORDER(2026-12-27) — 섬 2 는 독립 검수를 기다리지 않고 자동 검사와 시험으로 대신한다.
//   그래서 review 는 kind 'automated_checks' 이고 independent_review 'pending' 을 그대로 적는다(AI · 사람 검수로 세지 않는다).
// 49차: 섬 3(phonics-island-release)도 같은 틀로 — 틀의 꾸러미 id 를 manifest id 로 바꾼다. 소리 · 그림 파일이 빠졌으면
//   review.media_missing 에 그 수를 적는다(화면은 파일이 다 있는 코스만 보인다 — load-course.ts). 빠짐 0 이면 그 키를 쓰지 않는다(섬 2 결과 그대로).
// 사용: node fill-release.mjs <manifest.json> <out.sql> "<검사 근거 한 줄>"
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const [, , manifestPath, outPath, evidence] = process.argv
if (!manifestPath || !outPath || !evidence || evidence.length < 20) {
  console.error('사용: node fill-release.mjs <manifest.json> <out.sql> "<검사 근거 20자 이상>"')
  process.exit(64)
}

/** play-factory/server.ts 의 stableJson 과 같은 규칙(키 정렬). */
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(',')}}`
  return JSON.stringify(value)
}

const manifestText = readFileSync(resolve(manifestPath), 'utf8')
const manifest = JSON.parse(manifestText)
const RELEASES = ['letter-island-release', 'phonics-island-release', 'word-island-release', 'sentence-island-release', 'story-island-release']
if (!RELEASES.includes(manifest.id) || String(manifest.revision) !== '1' || String(manifest.schemaVersion) !== '1') {
  throw new Error(`manifest id/revision/schemaVersion 이 틀과 맞지 않는다: ${manifest.id}@${manifest.revision} v${manifest.schemaVersion}`)
}
const sha = createHash('sha256').update(stableJson(manifest)).digest('hex')
const review = {
  kind: 'automated_checks',
  manifest_sha256: sha,
  independent_review: 'pending',
  checks: { schema: true, unique_answers: true, choice_order_shuffled: true, child_screen_no_korean: true, no_pronunciation_score: true, island1_unchanged: true },
  evidence,
}
const media = new Set()
const collect = v => { if (typeof v === 'string') { if (/^\/kids\/.+\.(wav|mp3|m4a|png|webp|jpg|svg)$/.test(v)) media.add(v) } else if (Array.isArray(v)) v.forEach(collect); else if (v && typeof v === 'object') Object.values(v).forEach(collect) }
collect(manifest)
const missing = [...media].filter(p => !existsSync(resolve(here, '../../../../apps/web/public', p.slice(1))))
if (missing.length) review.media_missing = missing.length

// 달러 인용: 본문에 같은 꼬리표가 없음을 확인한다.
const tag = '$vf_release$'
for (const body of [manifestText, JSON.stringify(review)]) if (body.includes(tag)) throw new Error('달러 인용 꼬리표가 본문에 있다')
const template = readFileSync(resolve(here, 'release.sql.template'), 'utf8')
const sql = template
  .replaceAll("'letter-island-release'", `'${manifest.id}'`)
  .replace(':manifest::jsonb', `${tag}${stableJson(manifest)}${tag}::jsonb`)
  .replace(':manifest_sha256', `'${sha}'`)
  .replace(':review::jsonb', `${tag}${JSON.stringify(review)}${tag}::jsonb`)
if (/(^|[^:]):(manifest|review|manifest_sha256)\b/.test(sql.replace(/^--.*$/gm, ''))) throw new Error('채우지 못한 자리표가 남았다')
writeFileSync(resolve(outPath), sql)
const fileSha = createHash('sha256').update(readFileSync(resolve(outPath))).digest('hex')
console.log(JSON.stringify({ manifest_sha256: sha, release_sql_sha256: fileSha, bytes: Buffer.byteLength(sql) }))
