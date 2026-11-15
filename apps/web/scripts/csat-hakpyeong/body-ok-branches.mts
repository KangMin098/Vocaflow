// apps/web/scripts/csat-hakpyeong/body-ok-branches.mts
//
// **원문 확인 전(`body_ok` 아님)이라 골격을 굽지 못하는 학평 문항 — 무엇이 확인을 막는가(읽기 전용 · S16 §1-2).**
// 판정 규칙은 `scripts/csat/lib-body-suspect.mjs`(코퍼스의 body_suspect → csat_items.body_ok)와 같은 순서 · 같은 식으로 다시 재서 갈래를 붙인다.
// `--corpus` 를 주면 고친 추출기로 다시 뜬 코퍼스에서 그 문항이 **의심 없음**으로 나오는지(= 다시 적재하면 풀리는지)를 함께 센다. 다시 적재하지 않는다.
//
//   npx tsx scripts/csat-hakpyeong/body-ok-branches.mts --out <보고 JSON> [--corpus <corpus-hakpyeong.json>]
import fs from 'node:fs'
import path from 'node:path'

// @ts-expect-error — 형 선언이 없는 스크립트 모듈(순수 함수 · 상수만 쓴다)
import { BLANK_TYPES, SYMBOL_CHOICE_TYPES, TRUNCATED_TAIL, suspectBody } from '../../../../scripts/csat/lib-body-suspect.mjs'
import { arg, serviceDb } from '../csat-lecture/env.mts'
import { byIdChunks, keysetAll } from '../csat-lecture/keyset.mts'

if (!arg('out')) throw new Error('--out 이 필요하다')
const db = await serviceDb()
const exams = new Map((await keysetAll<{ id: string; kind: string }>(db, 'csat_exams', 'id,kind', 'id')).map((e) => [e.id, e.kind]))
const items = (await keysetAll<{ id: string; exam_id: string; type_id: string | null; passage: string | null; choices: unknown[] | null; body_ok: boolean | null }>(db, 'csat_items', 'id,exam_id,type_id,passage,choices,body_ok', 'id'))
  .filter((i) => exams.get(i.exam_id) === 'hakpyeong' && i.body_ok !== true)
const pub = new Set((await byIdChunks<{ item_id: string }>(db, 'csat_item_analyses', 'item_id', 'item_id', items.map((i) => i.id), (q) => q.eq('status', 'published'))).map((a) => a.item_id))
const target = items.filter((i) => pub.has(i.id))

/** lib-body-suspect.suspectBody 와 같은 순서 — 처음 걸리는 갈래 */
function branch(passage: string | null, typeId: string | null, choices: unknown[] | null): string {
  if (!passage) return '지문 없음'
  if (!Array.isArray(choices) || choices.length === 0) return '선지 없음'
  const t = typeId ?? ''
  if ((passage.match(/[가-힣]/g) ?? []).length >= 4) return '① 한글이 섞임(발문 꼬리 · 각주 · 옆 단)'
  if (/\s\.\s/.test(passage)) return '② 홀로 선 마침표'
  if (/(?:^|\s)(?![aAI](?:$|\s))[A-Za-z](?=$|\s)/.test(passage)) return '③ 한 글자 낱말(낱말 가운데가 잘림)'
  if (BLANK_TYPES.has(t) && !passage.includes('______') && !(t === 'R-SUMMARY' && /\(A\)/.test(passage) && /\(B\)/.test(passage))) return '④ 빈칸 유형인데 빈칸 표시 없음'
  if (/(?:^|\s)\d{1,2}\.\s+[A-Z]/.test(passage)) return '⑤ 지문 안의 「숫자. 대문자」'
  if (!SYMBOL_CHOICE_TYPES.has(t) && /[①②③④⑤]/.test(passage)) return '⑥ 선지 기호가 지문에 있음'
  if ((TRUNCATED_TAIL as RegExp).test(passage.trim())) return '⑨ 기능어로 끝남(잘림)'
  return suspectBody(passage, t) ? '그 밖(규칙)' : '규칙에 안 걸림(번호 대비 짧음 · 선지 의심 등)'
}

type C = { id: string; body_suspect?: boolean; passage?: string | null; choices?: unknown[] | null; in_scope?: boolean }
const corpus = arg('corpus') ? new Map((JSON.parse(fs.readFileSync(path.resolve(arg('corpus')!), 'utf8')) as { items: C[] }).items.map((x) => [x.id, x])) : null
const rows = target.map((i) => {
  const c = corpus?.get(i.id)
  return { id: i.id, type: i.type_id ?? '(없음)', branch: branch(i.passage, i.type_id, i.choices), clears: corpus ? Boolean(c && c.passage && Array.isArray(c.choices) && c.choices.length > 0 && c.body_suspect !== true) : null }
})
const tally = (key: (r: (typeof rows)[number]) => string) => rows.reduce<Record<string, number>>((m, r) => { const k = key(r); m[k] = (m[k] ?? 0) + 1; return m }, {})
const byBranch = Object.fromEntries(Object.entries(tally((r) => r.branch)).map(([b, n]) => [b, { n, clears_with_fixed_extractor: corpus ? rows.filter((r) => r.branch === b && r.clears).length : null, types: Object.entries(rows.filter((r) => r.branch === b).reduce<Record<string, number>>((m, r) => { m[r.type] = (m[r.type] ?? 0) + 1; return m }, {})).sort((a, b2) => b2[1] - a[1]).slice(0, 4).map(([t, k]) => `${t} ${k}`).join(' · '), sample: rows.filter((r) => r.branch === b).slice(0, 4).map((r) => r.id).join(' ') }]))
const summary = { body_not_ok_published: rows.length, clears_with_fixed_extractor: corpus ? rows.filter((r) => r.clears).length : null, by_branch: byBranch }
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, rows }, null, 1))
console.log(JSON.stringify(summary))
