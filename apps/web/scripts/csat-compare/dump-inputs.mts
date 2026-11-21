// apps/web/scripts/csat-compare/dump-inputs.mts
//
// A2 적용 짝 작성 입력 — 공개 v3 평가원 문항의 원문(발문 · 문장 단위 · 선지 · 정답 · 유형)을 개발 DB 에서 읽어
// `scripts/csat/inquiry-drain/chunk-a2-inputs.json`(gitignore 의 chunk-*.json) 으로 낸다(compare-v3-new-export.mjs 가 읽는다). 읽기 전용 · 재실행 안전(통째로 다시 쓴다).
// 문장은 화면의 「N번 문장」 과 같은 함수(passage-skeleton.splitSentences)로 지문을 나눈다(옛 평가원 문항은 csat_item_units 행이 없다). 1부터 번호.
// ⚠️ 출력에 기출 원문이 실린다 — gitignore 폴더 · 외부 서비스로 보내지 않는다.
//   npx tsx scripts/csat-compare/dump-inputs.mts
import fs from 'node:fs'
import path from 'node:path'
import { serviceDb } from '../csat-lecture/env.mts'
import { byIdChunks } from '../csat-lecture/keyset.mts'
import { splitSentences } from '../../src/lib/csat/passage-skeleton'

const OUT = path.resolve('../../scripts/csat/inquiry-drain/chunk-a2-inputs.json')
const pub = JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/inquiry-data.json'), 'utf8')).items as Record<string, { review?: string; v3?: { units_hash?: string } }>
const ids = Object.keys(pub).filter((id) => !id.startsWith('H') && pub[id].review === 'verified' && pub[id].v3)
const db = await serviceDb()

type Item = { id: string; type_id: string | null; stem: string | null; passage: string | null; choices: unknown[] | null; answer: number | null }
const items = await byIdChunks<Item>(db, 'csat_items', 'id,type_id,stem,passage,choices,answer', 'id', ids)
const out: unknown[] = []
let missing = 0
for (const it of items) {
  const sents = it.passage ? splitSentences(it.passage) : []
  if (!sents.length) { missing++; continue }
  out.push({ id: it.id, type_id: it.type_id, answer: it.answer, stem: it.stem, choices: it.choices, sentences: sents.map((s, i) => ({ n: i + 1, text: it.passage!.slice(s.start, s.end).trim() })) })
}
fs.writeFileSync(OUT, JSON.stringify({ items: out }))
console.log(JSON.stringify({ public_kice: ids.length, written: out.length, no_passage: missing }))
