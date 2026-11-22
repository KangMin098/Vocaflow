// scripts/csat/__tests__/pattern-material.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const doc = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/pattern-material.json', 'utf8'))
const inq = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/inquiry-data.json', 'utf8')).items

test('문항 값은 숫자 · 계열 열거만 — 원문 글자 없음', () => {
  const fams = new Set(Object.keys(doc.families))
  for (const [id, r] of Object.entries(doc.items)) {
    assert.ok(Number.isInteger(r.answer) && r.answer >= 1 && r.answer <= 5, id)
    for (const v of Object.values(r.wrong)) assert.ok(v === null || fams.has(v), `${id} 계열 ${v}`)
    assert.ok(!(String(r.answer) in r.wrong), `${id} 정답이 오답 칸에 있다`)
  }
})

test('근거 문장 번호는 그 지문 안 · 결속 판본은 공개 탐구와 같다', () => {
  for (const [id, r] of Object.entries(doc.items)) {
    assert.ok(r.evidence.length > 0, id)
    for (const s of r.evidence) assert.ok(Number.isInteger(s) && s >= 1 && s <= r.sentence_count, `${id} 문장 ${s}`)
    assert.equal(r.analysis_version, Number(inq[id].analysis_version), id)
  }
})

test('계열은 큰 묶음만', () => {
  for (const n of Object.values(doc.families)) assert.ok(n >= doc.min_family)
})
