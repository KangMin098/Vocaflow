// scripts/csat/compare-v3-new-export.mjs
//
// A2 적용 짝 — **검수된 v3 비교 쌍이 없는 평가원 문항**마다 같은 유형의 공개 v3 상대 후보를 붙여 작성 청크로 낸다.
// legacy 메모가 없는 새 쌍이다(legacy: null) — 작성자는 WRITER_PAIR.md 대로 대응을 쓰거나 not_applicable 을 쓴다.
// 문항당 후보 --per(기본 2)개 · 상대는 같은 type_id · 다른 회차 · 짝이 이미 있는 문항 우선(검증된 원리 축을 공유) · 해시 순.
// 짝 없는 문항이 많은 유형부터 낸다. 재실행 안전: 이미 작성(.out.json)되었거나 청크에 실린 pair_id 는 건너뛴다. DB 를 읽지 않는다.
// 청크에는 원문이 실린다(gitignore 대상 폴더) — 외부 서비스로 보내지 않는다.
//   node scripts/csat/compare-v3-new-export.mjs [--size 15] [--limit 30] [--per 2]
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

import { contentHash } from './lib-inquiry-review.mjs'

const ROOT = process.cwd()
const IDIR = join(ROOT, 'scripts/csat/inquiry-drain')
const ODIR = join(ROOT, 'scripts/csat/compare-drain')
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d }
const SIZE = arg('--size', 15)
const LIMIT = arg('--limit', 30)
const PER = arg('--per', 2)

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const listOf = (o) => (Array.isArray(o) ? o : o.items ?? [])
const md5 = (s) => createHash('md5').update(s).digest('hex')

const inputs = new Map()
for (const f of readdirSync(IDIR).filter((f) => /^chunk-(inq|v3)-[\w-]+\.json$/.test(f) && !f.includes('.out.'))) {
  for (const it of listOf(readJson(join(IDIR, f)))) if (!inputs.has(it.id)) inputs.set(it.id, it)
}
// inquiry-drain 입력 청크는 저장소에 없다 — apps/web/scripts/csat-compare/dump-inputs.mts 가 DB 에서 만든 chunk-a2-inputs.json 을 쓴다
const A2IN = join(IDIR, 'chunk-a2-inputs.json')
if (existsSync(A2IN)) for (const it of listOf(readJson(A2IN))) inputs.set(it.id, it)
const outs = new Map()
for (const f of readdirSync(IDIR).filter((f) => /^chunk-(inq|v3)-[\w-]+\.out\.json$/.test(f)).sort()) {
  for (const it of listOf(readJson(join(IDIR, f)))) {
    const prev = outs.get(it.id)
    if (!prev || (it.v3 && !prev.v3) || f.startsWith('chunk-v3')) outs.set(it.id, it)
  }
}
const pub = readJson(join(ROOT, 'apps/web/src/lib/csat/inquiry-data.json')).items
const paired = readJson(join(ROOT, 'apps/web/src/lib/csat/compare-v3-data.json')).items

const taken = new Set()
for (const f of readdirSync(ODIR).filter((f) => /^chunk-v3p-\d+(\.out)?\.json$/.test(f))) {
  for (const p of readJson(join(ODIR, f)).pairs ?? []) taken.add(p.pair_id)
}

const examOf = (id) => id.split('#')[0]
const ok = (id) => !id.startsWith('H') && pub[id]?.review === 'verified' && pub[id]?.v3 && inputs.has(id) && outs.has(id)
const side = (id) => {
  const inp = inputs.get(id)
  const p = pub[id]
  return {
    id, type_id: inp.type_id, answer: inp.answer, stem: inp.stem, sentences: inp.sentences, choices: inp.choices,
    units_hash: p.v3.units_hash, inquiry_hash: contentHash(outs.get(id)),
    v3: { requirement: p.v3.requirement, choices: p.v3.choices, meanings: p.v3.meanings }, principle: p.principle,
  }
}

const pool = Object.keys(pub).filter(ok)
const byType = new Map()
for (const id of pool) byType.set(inputs.get(id).type_id, [...(byType.get(inputs.get(id).type_id) ?? []), id])
const lacking = pool.filter((id) => !(paired[id]?.length))
const lackBy = new Map()
for (const id of lacking) lackBy.set(inputs.get(id).type_id, (lackBy.get(inputs.get(id).type_id) ?? 0) + 1)
// 짝 없는 문항이 많은 유형부터 · 유형 안에서는 id 순
lacking.sort((a, b) => (lackBy.get(inputs.get(b).type_id) - lackBy.get(inputs.get(a).type_id)) || a.localeCompare(b))

const cands = []
const targets = new Set()
for (const id of lacking) {
  if (targets.size >= LIMIT) break
  const mates = (byType.get(inputs.get(id).type_id) ?? [])
    .filter((o) => o !== id && examOf(o) !== examOf(id))
    .sort((a, b) => (Number(!!paired[b]?.length) - Number(!!paired[a]?.length)) || md5(id + a).localeCompare(md5(id + b)))
  let n = 0
  for (const o of mates) {
    if (n >= PER) break
    const [l, r] = [id, o].sort()
    const pair_id = `${l}~${r}`
    if (taken.has(pair_id)) { n++; continue }
    taken.add(pair_id)
    cands.push({ pair_id, target: id, legacy: null, left: side(l), right: side(r) })
    n++
  }
  if (n) targets.add(id)
}

let chunks = 0
for (let i = 0; i < cands.length; i += SIZE) {
  let k = 1
  // 옛 청크는 입력이 저장소에 없고 .out 만 남는다 — 둘 다 보고 번호를 겹치지 않게
  while (['', '.out'].some((x) => existsSync(join(ODIR, `chunk-v3p-${String(k).padStart(2, '0')}${x}.json`)))) k++
  const name = `v3p-${String(k).padStart(2, '0')}`
  writeFileSync(join(ODIR, `chunk-${name}.json`), JSON.stringify({ chunk: name, source: 'a2-new', pairs: cands.slice(i, i + SIZE) }, null, 1))
  chunks++
}
console.log(JSON.stringify({ public_kice: pool.length, lacking: lacking.length, lacking_by_type: Object.fromEntries([...lackBy].sort((a, b) => b[1] - a[1])), targets: targets.size, pairs: cands.length, chunks }))
