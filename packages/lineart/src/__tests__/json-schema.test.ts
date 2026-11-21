// packages/lineart/src/__tests__/json-schema.test.ts
// 저장된 spec.schema.json 이 코드(registry 상수)와 같은지 — 다르면 `pnpm --filter @vocaflow/lineart schema:json` 으로 다시 쓴다.
import { describe, expect, it } from 'vitest'

import { buildJsonSchema } from '../json-schema'

describe('spec.schema.json', () => {
  it('registry 에서 만든 스키마와 저장본이 같다', async () => {
    await expect(JSON.stringify(buildJsonSchema(), null, 2) + '\n').toMatchFileSnapshot('../../spec.schema.json')
  })
})
