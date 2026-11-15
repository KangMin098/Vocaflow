// apps/web/scripts/csat-check-tools/build-vocab-set.mts
//
// **어휘 확인(「짧은 확인」 · S9) 시범 문항 후보를 규칙만으로 만든다 — 읽기 전용(DB 에 쓰지 않는다 · 파일만).**
//
//   npx tsx scripts/csat-check-tools/build-vocab-set.mts --measure <measure 폴더> --out <파일> [--seed vocab-pilot-1] [--exclude <앞선 후보 파일,…>]
//       [--only c1k,b6_10k] 그 층만 · [--mult 3] 필요 수의 몇 배를 후보로(기본 1.5) · [--max-gloss 12] 뜻이 그 글자 수를 넘는 낱말은 정답 · 오답 어느 쪽에도 쓰지 않는다
//       --exclude: 앞선 벌의 후보 파일들 — 거기 나온 낱말군은 뽑지 않는다(다시 하기용 벌끼리 문항 겹침 0)
//
// 층(빈도대)마다 평가원 독해 지문에 **나오는 만큼**(토큰 가중) 낱말군을 뽑는다 — 같은 seed 면 늘 같은 표본.
// 문항 = 지문에 가장 많이 나온 형태 → 우리말 뜻 4지(정답 = 사전 뜻 · 오답 = 같은 층 · 같은 품사 다른 낱말의 뜻).
// 검수(3명 모두 통과)에서 떨어질 것을 감안해 층마다 필요한 수의 1.5배를 후보로 낸다. 기능어 · 뜻 없는 낱말 · 2글자 이하는 뺀다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { VOCAB_STRATA } from '../../src/lib/csat/check-tools/compute'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const measure = path.resolve(arg('measure') ?? '')
const outFile = path.resolve(arg('out') ?? '')
if (!arg('measure') || !arg('out')) throw new Error('--measure · --out 이 필요하다')
const seed = arg('seed', 'vocab-pilot-1')!
const used = new Set<string>()
for (const f of (arg('exclude') ?? '').split(',').filter(Boolean)) for (const i of (JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')) as { items: { family: string; word: string }[] }).items) { used.add(i.family); used.add(i.word) }
const only = arg('only') ? new Set(arg('only')!.split(',')) : null
const mult = Number(arg('mult', '1.5'))
const maxGloss = Number(arg('max-gloss', '0'))
const NEED: Record<string, number> = { c1k: 6, b2k: 8, b3k: 8, b4k: 5, b5k: 4, b6_10k: 5 }

const fam = JSON.parse(fs.readFileSync(path.join(measure, 'vocab-families-kice.json'), 'utf8')) as { function_words: string[]; by_band: Record<string, [string, number, string][]> }
const fn = new Set(fam.function_words)
const db = await serviceDb()
type Dict = { word: string; pos: string | null; meaning_ko: string | null }
const dict = new Map<string, Dict>()
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('shared_dictionary').select('word,pos,meaning_ko').order('word').range(from, from + 999)
  if (error) throw new Error(error.message)
  for (const d of (data ?? []) as Dict[]) if (d.meaning_ko && !dict.has(d.word.toLowerCase())) dict.set(d.word.toLowerCase(), d)
  if (!data || data.length < 1000) break
}
const u = (s: string) => (parseInt(createHash('sha256').update(`${seed}|${s}`).digest('hex').slice(0, 12), 16) + 1) / (2 ** 48 + 2)
/** 뜻을 보기 한 줄로 — 괄호 설명을 떼고 앞의 두 뜻까지 */
// 「— 풀이」 꼬리와 「~」 는 떼어 낸다(정답 보기만 길거나 형식이 달라 단서가 된다 — 시범 검수 지적)
const gloss = (m: string) => m.replace(/\([^)]*\)/g, '').split(/\s[—–-]\s/)[0].replace(/~/g, '').split(/[,;，]/).map((x) => x.trim()).filter(Boolean).slice(0, 2).join(', ')

const items: Record<string, unknown>[] = []
for (const s of VOCAB_STRATA) {
  if (only && !only.has(s.id)) continue
  const pool = [] as { head: string; n: number; form: string; d: Dict }[]
  for (let b = s.bands[0]; b <= s.bands[1]; b++) for (const [head, n, form] of fam.by_band[String(b)] ?? []) {
    if (fn.has(head) || form.length <= 3) continue // 3글자 이하는 주소 조각(com) · 줄임말이 섞인다
    const d = dict.get(form) ?? dict.get(head)
    if (!d || !d.pos || !gloss(d.meaning_ko!)) continue
    if (maxGloss > 0 && gloss(d.meaning_ko!).length > maxGloss) continue
    pool.push({ head, n, form: dict.has(form) ? form : head, d })
  }
  // 토큰 가중 비복원 표본(Efraimidis–Spirakis): 키 = u^(1/가중)이 큰 순
  const picked = pool.filter((p) => !used.has(p.head) && !used.has(p.form)).map((p) => ({ p, key: Math.pow(u(p.head), 1 / p.n) })).sort((a, b) => b.key - a.key).slice(0, Math.ceil(NEED[s.id] * mult)).map((x) => x.p)
  for (const p of picked) {
    const right = gloss(p.d.meaning_ko!)
    const wrong = pool
      .filter((q) => q.head !== p.head && q.d.pos === p.d.pos && gloss(q.d.meaning_ko!) !== right)
      .sort((a, b) => u(`${p.head}>${a.head}`) - u(`${p.head}>${b.head}`))
      .slice(0, 3)
    if (wrong.length < 3) continue
    const answer = 1 + Math.floor(u(`${p.head}#pos`) * 4)
    const options = wrong.map((q) => gloss(q.d.meaning_ko!))
    options.splice(answer - 1, 0, right)
    items.push({ id: `vc|${s.id}|${p.head}`, stratum: s.id, word: p.form, family: p.head, pos: p.d.pos, tokens_in_kice: p.n, options, answer, distractor_words: wrong.map((q) => q.form) })
  }
}
writeJson(outFile, { seed, need: NEED, note: '후보(필요 수의 1.5배). 검수 3명 모두 통과한 것에서 층마다 앞에서부터 필요한 수만 쓴다', items })
console.log(JSON.stringify({ candidates: items.length, by_stratum: Object.fromEntries(VOCAB_STRATA.map((s) => [s.id, items.filter((i) => i.stratum === s.id).length])) }))
