// scripts/kids/voice/queue/__tests__/quote-balance.test.mjs
// 연출표 쪽 글의 큰따옴표가 쪽마다 여닫힘 차례로 맞는지(Angry Akku p12s1 `said Akku."` 끝에 붙은 여는 따옴표 재발 막기).
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

import { ROOT } from '../config.mjs'

/** 쪽 글에서 따옴표 차례 어긋남을 찾는다. 앞이 시작·공백·여는 괄호면 여는 것, 아니면 닫는 것. “ ” 는 모양대로. */
export function quoteProblems(text) {
  const out = []
  let open = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c !== '"' && c !== '“' && c !== '”') continue
    const opening = c === '“' || (c === '"' && (i === 0 || /[\s(\[—–-]/.test(text[i - 1])))
    if (opening === open) out.push(`${opening ? '여는' : '닫는'} 따옴표 차례 어긋남 @${i}: …${text.slice(Math.max(0, i - 20), i + 10)}`)
    open = opening
  }
  // 쪽 끝에서 열린 채로 끝나는 것은 원서 그대로 있다(Gappu Can't Dance p6 “Everybody jump up.) — 차례 어긋남만 잡는다.
  return out
}

test('quoteProblems: 띄어쓰기 빠진 여는 따옴표를 잡는다', () => {
  assert.equal(quoteProblems('"Hi," said Akku."She ran."').length > 0, true)
  assert.deepEqual(quoteProblems('"Hi," said Akku. "She ran."'), [])
})

test('연출표 쪽마다 큰따옴표 여닫힘이 맞다', () => {
  const { directions } = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/play-content/narration-directions.json'), 'utf8'))
  const bad = []
  for (const d of directions) {
    const pages = new Map()
    for (const s of d.sentences) pages.set(s.page, [...(pages.get(s.page) ?? []), s.text])
    for (const [p, ts] of pages) for (const why of quoteProblems(ts.join(' '))) bad.push(`${d.title} p${p} ${why}`)
  }
  assert.deepEqual(bad, [])
})
