// art-src/game/tools/words-merge-judge.cjs — 낱말 판정 파일(1회차 세 조각·r2·r3·r4)을 W/words-judge.json 하나로 합친다(같은 낱말은 나중 회차가 이긴다).
// 실행: node tools/words-merge-judge.cjs W  → 다음 node tools/words-build.cjs
const fs = require('fs'); const D = process.argv[2]
const parts = ['words-judge-part1.json', 'words-judge-part2.json', 'words-judge-part3.json', 'words-judge-r2.json', 'words-judge-r3.json', 'words-judge-r4.json']
const out = {}; const rounds = {}
for (const p of parts) { if (!fs.existsSync(D + '/' + p)) continue; const j = JSON.parse(fs.readFileSync(D + '/' + p, 'utf8')); for (const [k, v] of Object.entries(j)) { if (k === '_meta') continue; out[k] = { ...v, round: j._meta?.round ?? p }; rounds[k] = (rounds[k] || 0) + 1 } }
const pass = Object.entries(out).filter(([, v]) => v.verdict === 'pass' && v.confusable === 'no').map(([k]) => k)
out._meta = { judge: 'claude-subagent-independent', merged: parts, date: '2026-12-22', pass: pass.length, total: Object.keys(out).length - 0 }
fs.writeFileSync(D + '/words-judge.json', JSON.stringify(out, null, 2))
console.log('pass', pass.length, 'of', Object.keys(out).length - 1, 'fail:', Object.entries(out).filter(([k, v]) => k !== '_meta' && !(v.verdict === 'pass' && v.confusable === 'no')).map(([k]) => k).join(' '))
