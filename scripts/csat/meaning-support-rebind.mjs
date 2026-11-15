// scripts/csat/meaning-support-rebind.mjs
//
// v3.1 원문 이해 교수 설명 — **분석 판본 번호만 오른 문항을 새 판본에 다시 묶는다.** (2026-11-15 S16)
//
// 공개 분석 기록(inquiry-data.json)의 분석 판본이 오르면 그 문항의 교수 설명은 「낡음」 이 되어 화면에서 빠진다.
// 판본이 올랐지만 **기록의 내용이 한 글자도 바뀌지 않은 경우**(판본 번호만 다름)에 한해, 작성 결과의 결속(analysisVersion · basePublicHash)만 새 값으로 바꾼다.
// 내용(명제 · 단위 · 관계 · 설명 글)은 건드리지 않는다. 결속이 바뀌면 내용 해시가 바뀌므로 **독립 검수를 다시 받아야 공개된다**(이 도구는 검수를 대신하지 않는다).
//
//   node scripts/csat/meaning-support-rebind.mjs --item 2026#30 [--dry]
//
// 멈추는 경우(아무것도 쓰지 않는다):
//   · 지금 기록에서 판본 번호만 옛 값으로 되돌린 것의 해시가 작성 결과의 basePublicHash 와 다르다 → 내용이 바뀐 것이다(다시 쓰고 다시 검수).
//   · units_hash 가 다르다(문장 분할이 바뀜) · 이미 지금 판본에 묶여 있다 · manifest 의 결속이 지금 기록과 다르다(먼저 export 를 다시 돌린다).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { basePublicHash, supportContentHash } from './lib-meaning-support.mjs'

const ROOT = process.cwd()
const DIR = join(ROOT, 'scripts/csat/meaning-support-drain')
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }
const id = arg('--item')
const DRY = process.argv.includes('--dry')
if (!id) { console.error('--item <문항 id> 가 필요하다'); process.exit(1) }
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const stop = (why) => { console.error(`${id}: 다시 묶지 않는다 — ${why}`); process.exit(1) }

const rec = readJson(join(ROOT, 'apps/web/src/lib/csat/inquiry-data.json')).items[id]
if (!rec || !rec.v3) stop('공개 v3 기록이 없다')
const outPath = join(DIR, `support-${id.replace('#', '-')}.out.json`)
const out = readJson(outPath)
const b = out.support?.binding
if (!b) stop('작성 결과에 결속이 없다')
if (b.analysisVersion === rec.analysis_version && b.basePublicHash === basePublicHash(rec)) stop('이미 지금 판본에 묶여 있다')
if (b.unitsHash !== rec.v3.units_hash) stop('문장 분할(units_hash)이 바뀌었다 — 다시 써야 한다')
// 판본 번호만 옛 값으로 되돌린 기록의 해시 = 작성 결과가 묶여 있던 해시인가(= 내용은 그대로인가)
if (basePublicHash({ ...rec, analysis_version: b.analysisVersion }) !== b.basePublicHash) stop('공개 기록의 내용이 바뀌었다(판본 번호만의 차이가 아니다) — 다시 쓰고 다시 검수해야 한다')
const manifest = readJson(join(DIR, 'pilot-manifest.json')).items.find((x) => x.itemId === id)
const next = { ...b, analysisVersion: rec.analysis_version, basePublicHash: basePublicHash(rec) }
if (!manifest || manifest.binding.analysisVersion !== next.analysisVersion || manifest.binding.basePublicHash !== next.basePublicHash || manifest.binding.sourceSnapshotHash !== b.sourceSnapshotHash) stop('manifest 의 결속이 지금 기록과 다르다 — meaning-support-export.mjs 를 먼저 다시 돌린다')

const before = supportContentHash(out.support)
const support = { ...out.support, binding: next }
const after = supportContentHash(support)
console.log(`${id}: 분석 판본 ${b.analysisVersion} → ${next.analysisVersion} · 내용 해시 ${before} → ${after}${DRY ? ' (dry — 파일 안 씀)' : ''}`)
console.log('  내용(명제 · 단위 · 관계 · 설명)은 그대로 · 결속만 바뀜 — 새 내용 해시에 묶인 독립 검수 pass 가 있어야 공개된다')
if (!DRY) {
  // 파일의 다른 글자(들여쓰기 · 줄바꿈)를 건드리지 않게 두 값만 글자 그대로 바꾼다 — 바꾼 뒤 다시 읽어 기대한 내용인지 확인하고서 쓴다
  const raw = readFileSync(outPath, 'utf8')
  const swap = (text, from, to) => { if (text.split(from).length !== 2) stop(`파일에서 바꿀 자리를 하나로 정하지 못했다: ${from}`); return text.replace(from, to) }
  const avRe = new RegExp(`("analysisVersion"\\s*:\\s*)${b.analysisVersion}(?=\\s*[,}])`)
  if ((raw.match(new RegExp(avRe.source, 'g')) ?? []).length !== 1) stop('파일에서 analysisVersion 자리를 하나로 정하지 못했다')
  const text = swap(raw.replace(avRe, `$1${next.analysisVersion}`), `"${b.basePublicHash}"`, `"${next.basePublicHash}"`)
  if (JSON.stringify(JSON.parse(text)) !== JSON.stringify({ ...out, support })) stop('바꾼 결과가 기대한 내용과 다르다')
  writeFileSync(outPath, text)
}
