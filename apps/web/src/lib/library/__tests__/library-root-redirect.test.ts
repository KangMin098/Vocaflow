// apps/web/src/lib/library/__tests__/library-root-redirect.test.ts
// R0 axe(2026-11-12): /library 가 페이지 redirect() 로 0초 meta refresh 를 남겨 meta-refresh(critical).
// 진입 리다이렉트는 설정(HTTP 307)으로만 둔다 — 페이지 파일이 되살아나면 실패.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { LIBRARY_ROOT } from '../tabs'

describe('/library root redirect', () => {
  it('설정 리다이렉트로 /library/books 에 보낸다(307)', () => {
    const cfg = readFileSync(join(process.cwd(), 'next.config.mjs'), 'utf8')
    const rule = /\{[^{}]*source: '([^']+)',\s*destination: '([^']+)',\s*permanent: (true|false),\s*\}/g
    const found = [...cfg.matchAll(rule)].find((m) => m[1] === LIBRARY_ROOT)
    expect(found?.[2]).toBe('/library/books')
    expect(found?.[3]).toBe('false')
  })
  it('페이지 redirect() 파일이 없다', () => {
    expect(existsSync(join(process.cwd(), 'src/app/(main)/library/page.tsx'))).toBe(false)
  })
})
