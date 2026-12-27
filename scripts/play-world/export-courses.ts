// scripts/play-world/export-courses.ts
// 섬 1 · 2 · 3 의 코스와 뜻 장면 계획을 courses.json 으로 뽑는다(solve-course.mjs 의 입력). 코드의 코스만 읽고 DB 를 보지 않는다.
// 돌리기(앱의 별칭 @ 와 그림 표를 그대로 쓰려고 vitest 로 돌린다): 이 파일을 apps/web/src/components/kids/papercut/motion/day/__tests__/zz-export.test.ts 로 잠시 복사하고
//   cd apps/web && OUT=<파일> npx vitest run src/components/kids/papercut/motion/day/__tests__/zz-export.test.ts   → 끝나면 복사본을 지운다(커밋하지 않는다).
import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { planScenes } from '../word-scenes'

it('코스와 계획을 뽑는다', () => {
  const out: Record<string, unknown> = {}
  for (const c of [...buildIslandOne().courses, ...buildLetterIsland().courses, ...buildPhonicsIsland().courses]) out[`${c.unitId}/${c.dayInUnit}`] = { activities: c.activities, plan: [...planScenes(c, WORD_ART)].sort((a, b) => a[0] - b[0]).map(([i, s]) => ({ i, scene: s.scene, word: s.word })) }
  writeFileSync(process.env.OUT ?? 'courses.json', JSON.stringify(out))
})
