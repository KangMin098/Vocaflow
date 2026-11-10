// apps/web/src/test/__tests__/app-css-global-setup.test.ts
// vitest globalSetup(app-css-global-setup) 의 계약 — ① 손으로 준 변수는 비어 있는 것으로 세지 않는다(수동 지정 우선)
//   ② 캐시 키는 같은 입력에 같은 값(16 hex) ③ globalSetup 이 돌고 난 이 프로세스에는 여섯 변수가 모두 같은 존재하는 CSS 파일을 가리킨다
//   (변수를 손으로 줬다면 그 값이 그대로다). 컴파일 자체는 globalSetup 이 했으므로 여기서 다시 굽지 않는다.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'

import { APP_CSS_ENV_VARS, appCssCacheKey, emptyAppCssVars } from '../app-css-global-setup'

describe('app-css globalSetup', () => {
  it('비어 있는 변수만 고른다 — 설정된 변수는 건드릴 대상이 아니다', () => {
    expect(emptyAppCssVars({})).toEqual([...APP_CSS_ENV_VARS])
    expect(emptyAppCssVars({ T0513_CSS: 'x.css', APP_CSS: '' })).toEqual(['T0468_CSS', 'T0458_CSS', 'T0464_CSS', 'APP_CSS', 'CLW_CSS'])
    const all = Object.fromEntries(APP_CSS_ENV_VARS.map((k) => [k, 'given.css']))
    expect(emptyAppCssVars(all)).toEqual([])
  })

  it('캐시 키는 입력이 같으면 같고 16자 hex 다', () => {
    const a = appCssCacheKey()
    expect(a).toMatch(/^[0-9a-f]{16}$/)
    expect(appCssCacheKey()).toBe(a)
  })

  it('globalSetup 뒤에는 여섯 변수가 존재하는 CSS 파일을 가리킨다', () => {
    for (const k of APP_CSS_ENV_VARS) {
      const v = process.env[k]
      expect(v, k).toBeTruthy()
      expect(fs.existsSync(v!), `${k}=${v}`).toBe(true)
      expect(fs.readFileSync(v!, 'utf8')).toContain('--p:')
    }
  })
})
