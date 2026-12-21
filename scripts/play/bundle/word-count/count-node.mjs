// scripts/play/bundle/word-count/count-node.mjs
// 셈 1(Node) — pages.json 의 본문 쪽 글을 센다. 구현: NFC 정규화 → 공백으로 나눔 → 조각 앞뒤 문장 부호 떼기 →
// 조각 안의 글자·숫자·'·- 가 아닌 문자에서 다시 나눔(띄어쓰기 빠진 「art.A」·「mind—she」·「4/13」) → '·- 가 둘 이상 이어진 곳에서 나눔 →
// 앞뒤 '·- 떼기 → 글자·숫자가 든 조각만 센다. 셈 2(count.py, 정규식 한 번)와 같은 규칙을 다른 방식으로 구현한다.
// 규칙(pages@1): 낱말 = 유니코드 글자·숫자의 연속, 그 사이를 ' 또는 - 하나로 이은 것까지 한 낱말. 굽은 따옴표는 곧은 것으로(pages.mjs).
//   node scripts/play/bundle/word-count/count-node.mjs <pages.json> <counts-node.json>
import fs from 'node:fs'

const [inPath, outPath] = process.argv.slice(2)
if (!inPath || !outPath) { console.error('사용: count-node.mjs <pages.json> <counts-node.json>'); process.exit(2) }

export function countText(text) {
  let n = 0
  for (const raw of text.normalize('NFC').split(/\s+/)) {
    const tok = raw.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '')
    for (const piece of tok.split(/[^\p{L}\p{N}'-]+/u)) {
      for (const sub of piece.split(/['-]{2,}/)) {
        const w = sub.replace(/^['-]+/, '').replace(/['-]+$/, '')
        if (/[\p{L}\p{N}]/u.test(w)) n++
      }
    }
  }
  return n
}

const pages = JSON.parse(fs.readFileSync(inPath, 'utf8'))
const out = {}
for (const p of pages) out[p.bundle_id] = p.kept.reduce((s, t) => s + countText(t), 0)
fs.writeFileSync(outPath, JSON.stringify(out))
console.log(JSON.stringify({ counted: Object.keys(out).length }))
