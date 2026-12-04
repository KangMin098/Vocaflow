// apps/web/scripts/csat-bundle/reveal-fixture.mts
//
// 묶음의 공개 자료를 화면에 내려가는 모양 그대로 한 JSON 으로 뽑는다(시안 작업용 · 원문 문장 없음).
//   NODE_OPTIONS=--conditions=react-server npx tsx scripts/csat-bundle/reveal-fixture.mts <bundleId> <out>
import fs from 'node:fs'

import { contrastRevealOf, getBundle, getBundleLecture, itemRevealOf, pickFragment, publicBundleOf } from '../../src/lib/csat/bundles/load'

const [id, out] = process.argv.slice(2)
const def = id ? getBundle(id) : null
const lec = id ? getBundleLecture(id) : null
if (!def || !out) {
  console.error('사용: reveal-fixture.mts <bundleId> <out>')
  process.exit(1)
}
const pub = publicBundleOf(def, {}, '')
const items = def.items.map((ref) => {
  const lure = (c: number) => (lec ? pickFragment(lec, { kind: 'lure', itemId: ref.id, choice: c, size: 'long', reveal: true }) : null)
  const reveal = itemRevealOf(def, ref.id)
  return {
    id: ref.id,
    role: ref.role,
    reveal,
    fragments: lec
      ? {
          open: pickFragment(lec, { kind: 'open', itemId: ref.id, choice: null, size: null, reveal: true }),
          transform: pickFragment(lec, { kind: 'transform', itemId: ref.id, choice: null, size: null, reveal: true }),
          lures: Object.fromEntries(Object.keys(reveal?.pairs.lures ?? {}).map((c) => [c, lure(Number(c))])),
        }
      : null,
  }
})
const fixture = {
  bundle: def.id,
  note: '화면에 내려가는 공개 자료 그대로(publicBundleOf · itemRevealOf · contrastRevealOf · pickFragment). 지문 원문 문장은 없다. 생성: scripts/csat-bundle/reveal-fixture.mts',
  public: pub,
  task: { accept: def.task.accept, why: def.task.why },
  items,
  contrast: { ...contrastRevealOf(def), fragment: lec ? pickFragment(lec, { kind: 'contrast', itemId: null, choice: null, size: null, reveal: true }) : null },
}
fs.writeFileSync(out, JSON.stringify(fixture, null, 2) + '\n')
console.log('wrote', out)
