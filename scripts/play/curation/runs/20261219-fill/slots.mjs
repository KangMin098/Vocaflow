// scripts/play/curation/runs/20261219-fill/slots.mjs — 빈 칸 14 → slots.json (파일만 읽는다)
// = 20261219-replace 미충원 8(changes.json unfilled 6 · changes-2.json 2) + 이번 제외 6(changes-exclude.json). 칸 키 = 빠진 책의 단계·유형·STEM.
import fs from 'node:fs'
import path from 'node:path'
const D = path.resolve('scripts/play/curation/runs/20261219-fill')
const R = path.resolve('scripts/play/curation/runs/20261219-replace')
const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const slots = [
  ...J(path.join(R, 'changes.json')).unfilled.map((s) => ({ ...s, from: '20261219-replace/changes.json' })),
  ...J(path.join(R, 'changes-2.json')).changes.filter((c) => c.unfilled).map((c) => ({ id: c.id, title: c.title, stage: c.stage, type: c.type, stem: !!c.stem, from: '20261219-replace/changes-2.json' })),
  ...J(path.join(D, 'changes-exclude.json')).changes.map((c) => ({ id: c.id, title: c.title, stage: c.stage, type: c.type, stem: !!c.stem, from: '20261219-fill/changes-exclude.json' })),
]
fs.writeFileSync(path.join(D, 'slots.json'), JSON.stringify({ generated_at: '2026-12-19', slots }, null, 1) + '\n')
const c = {}; for (const s of slots) { const k = `${s.stage}:${s.type}${s.stem ? ':stem' : ''}`; c[k] = (c[k] ?? 0) + 1 }
console.log(slots.length, c)
