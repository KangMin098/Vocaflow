// output/claude-team/library-resume-read/harness/vitest.harness.config.ts
// 앱 vitest 설정(별칭 · JSX)을 그대로 쓰고, 루트를 이 harness 폴더로, include 를 harness 파일로만 바꾼다.
// harness 가 저장소 밖 폴더라 react · next 를 apps/web/node_modules 로 직접 가리킨다.
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import base from '../../../../apps/web/vitest.config'
const here = fileURLToPath(new URL('.', import.meta.url))
const nm = resolve(here, '../../../../apps/web/node_modules')
const alias = [
  ...Object.entries(base.resolve?.alias ?? {}).map(([find, replacement]) => ({ find, replacement: replacement as string })),
  { find: /^(react|react-dom|next)(\/.*)?$/, replacement: `${nm}/$1$2` },
]
export default { ...base, root: here, resolve: { ...base.resolve, alias }, test: { ...base.test, include: ['*.harness.test.tsx'], exclude: [] } }
