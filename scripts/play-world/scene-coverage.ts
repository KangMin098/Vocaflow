// scripts/play-world/scene-coverage.ts
// 뜻 장면이 며칠에 나오는지 · 아직 장면이 없는 낱말이 무엇인지 센다(docs/vocaflow-2.0/play-world/WORD_SCENE_MAP.md 의 표). 코드의 코스만 읽고 DB 를 보지 않는다.
// 돌리기: 이 파일을 apps/web/src/components/kids/papercut/motion/day/__tests__/zz-coverage.test.ts 로 잠시 복사하고
//   cd apps/web && OUT=<폴더> npx vitest run src/components/kids/papercut/motion/day/__tests__/zz-coverage.test.ts   → 끝나면 복사본을 지운다(커밋하지 않는다).
// 나오는 것: <폴더>/coverage.json(days · two · scenes · rows · miss · where) 과 <폴더>/coverage.md(날마다 표 · 장면 없는 낱말, 괄호 = 활동 수). 하나도 틀리지 않은 날의 모습이다.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { it } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { UNGRADED, handledWords, meaningScene, planScenes } from '../word-scenes'

it('장면이 나오는 날을 센다', () => {
  const dir = process.env.OUT ?? '.', out: Record<string, unknown> = {}, md: string[] = []
  mkdirSync(dir, { recursive: true })
  for (const [n, island] of [[1, buildIslandOne()], [2, buildLetterIsland()], [3, buildPhonicsIsland()]] as const) {
    const rows: Record<string, Record<number, string>> = {}, miss: Record<string, number> = {}, where: Record<string, string[]> = {}
    let days = 0, two = 0, scenes = 0
    for (const c of island.courses) {
      const plan = [...planScenes(c, WORD_ART)].sort((a, b) => a[0] - b[0]), day = c.dayInUnit ?? 0;
      (rows[c.unitId ?? '?'] ??= {})[day] = plan.map(([i, s]) => `${i + 1} ${s.word}`).join(' · ')
      if (plan.length) days++
      if (plan.length > 1) two++
      scenes += plan.length
      for (const [i, s] of plan) (where[s.word] ??= []).push(`${c.unitId}/${day} 활동 ${i + 1} ${s.scene}`)
      for (const a of c.activities) if (!UNGRADED.has(a.kind)) for (const w of new Set(handledWords(a).map(x => x.word.toLowerCase()))) if (!meaningScene(w, WORD_ART, handledWords(a).find(x => x.word.toLowerCase() === w))) miss[w] = (miss[w] ?? 0) + 1
    }
    out[n] = { total: island.courses.length, days, two, scenes, rows, miss, where }
    md.push(`### 섬 ${n} — ${island.courses.length}일 가운데 ${days}일, 장면 ${scenes}번`, '', '| 유닛 | 1일 | 2일 | 3일 | 4일 | 5일 |', '| --- | --- | --- | --- | --- | --- |',
      ...Object.entries(rows).map(([u, r]) => `| \`${u}\` | ${[1, 2, 3, 4, 5].map(d => r[d] || '–').join(' | ')} |`), '',
      `장면이 없는 낱말 ${Object.keys(miss).length}개: ${Object.entries(miss).sort((a, b) => b[1] - a[1]).map(([w, k]) => `${w}(${k})`).join(' · ')}`, '')
  }
  writeFileSync(join(dir, 'coverage.json'), JSON.stringify(out)); writeFileSync(join(dir, 'coverage.md'), md.join('\n'))
})
