// apps/web/scripts/csat-hakpyeong/body-ok-recheck.mts
//
// **원문 확인 판정 규칙 ②(홀로 선 마침표)를 바로잡으면 `body_ok` 가 달라지는 문항 — 읽기 전용(S17 §1-1).**
// DB 의 지문에 고치기 전 규칙과 고친 규칙을 나란히 대 본다. 규칙을 바꿔 「의심 → 의심 없음」 이 되는 문항만 후보다.
//   · 평가원: 후보가 하나라도 있으면 그 목록을 낸다(지시: 평가원의 body_ok 는 하나도 바뀌면 안 된다).
//   · 학평: 후보 가운데 지금 body_ok 가 아닌 것 · 선지 5개가 있는 것 · (--corpus 를 주면) 고친 규칙으로 다시 만든 코퍼스에서도 의심이 없는 것만
//     「바꿀 문항」 으로 낸다(코퍼스 판정에는 선지 의심 · 번호 대비 짧음이 함께 들어 있다).
// DB 에 쓰지 않는다. 원문 열을 읽기만 한다.
//
//   npx tsx scripts/csat-hakpyeong/body-ok-recheck.mts --out <보고 JSON> [--corpus <고친 규칙으로 다시 만든 corpus-hakpyeong.json>] [--legacy s17|s18]
import fs from 'node:fs'
import path from 'node:path'

// @ts-expect-error — 형 선언이 없는 스크립트 모듈(순수 함수만 쓴다)
import { suspectBody } from '../../../../scripts/csat/lib-body-suspect.mjs'
import { arg, serviceDb } from '../csat-lecture/env.mts'
import { keysetAll } from '../csat-lecture/keyset.mts'

if (!arg('out')) throw new Error('--out 이 필요하다')
const db = await serviceDb()
const exams = new Map((await keysetAll<{ id: string; kind: string }>(db, 'csat_exams', 'id,kind', 'id')).map((e) => [e.id, e.kind]))
const items = await keysetAll<{ id: string; exam_id: string; type_id: string | null; passage: string | null; choices: unknown[] | null; body_ok: boolean | null }>(db, 'csat_items', 'id,exam_id,type_id,passage,choices,body_ok', 'id')
type C = { id: string; body_suspect?: boolean; in_scope?: boolean }
const corpus = arg('corpus') ? new Map((JSON.parse(fs.readFileSync(path.resolve(arg('corpus')!), 'utf8')) as { items: C[] }).items.map((x) => [x.id, x])) : null

type Row = { id: string; group: 'kice' | 'hakpyeong'; type: string; body_ok: boolean; eligible: boolean; why_not: string | null }
const rows: Row[] = []
for (const it of items) {
  if (!it.passage) continue
  // --legacy 로 「고치기 전」 을 고른다: s17 = ② 예외 전(기본) · s18 = ③ · ⑤ 예외 전
  const legacy = suspectBody(it.passage, it.type_id, arg('legacy') === 's18' ? { legacyLetter: true, legacyItemNumber: true } : { legacyLoneDot: true }) as boolean
  const now = suspectBody(it.passage, it.type_id) as boolean
  if (!(legacy && !now)) continue // 규칙을 바꿔 달라지는 문항만
  const group = exams.get(it.exam_id) === 'hakpyeong' ? 'hakpyeong' : 'kice'
  const c = corpus?.get(it.id)
  const whyNot = it.body_ok === true ? '이미 body_ok' : !Array.isArray(it.choices) || it.choices.length !== 5 ? '선지 5개 아님' : corpus && group === 'hakpyeong' && (!c || c.body_suspect === true) ? '다시 만든 코퍼스에서는 여전히 의심(선지 · 길이 등 다른 사유)' : null
  rows.push({ id: it.id, group, type: it.type_id ?? '(없음)', body_ok: it.body_ok === true, eligible: whyNot === null, why_not: whyNot })
}
const tally = (list: Row[], key: (r: Row) => string) => list.reduce<Record<string, number>>((m, r) => { const k = key(r); m[k] = (m[k] ?? 0) + 1; return m }, {})
const sum = (g: 'kice' | 'hakpyeong') => {
  const x = rows.filter((r) => r.group === g)
  const e = x.filter((r) => r.eligible)
  return { changed_by_rule: x.length, to_flip: e.length, by_type: tally(e, (r) => r.type), not_flipped: tally(x.filter((r) => !r.eligible), (r) => r.why_not ?? '') }
}
const summary = { kice: sum('kice'), hakpyeong: sum('hakpyeong') }
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, to_flip: rows.filter((r) => r.eligible).map((r) => r.id), rows }, null, 1))
console.log(JSON.stringify(summary))
