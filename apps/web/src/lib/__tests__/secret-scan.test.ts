// apps/web/src/lib/__tests__/secret-scan.test.ts
//
// **추적 파일 전체에 비밀값이 없다** — CI verify(turbo test)에서 돈다. 규칙 정본: scripts/security/secret-scan.mjs.
// 왜: 2026-09-19 검증 계정 비밀번호가 문서 1곳 + 코드 56곳에 평문(`process.env.X || '<값>'` 대체값)으로 박혀 있었다.
//     한 번 들어가면 히스토리에 남는다 — 들어오는 순간 떨어뜨리는 것이 유일한 방어다(design/DECISIONS DD-48).
// 떨어지면: 값을 .env* 로 옮기고 코드는 process.env 만 읽게 한다. 오탐이면 스캐너의 제외 규칙을 고친다(값을 허용 목록에 넣지 않는다).
//
// 모양 규칙 블록(2026-11-10): 이름에 password/token/secret 이 들어도 값이 CSS 속성 선택자 · 정규식 원본 · 이메일 · not-a-… 자리표시자면
//   자격증명이 아니다. 그 규칙이 실제 값 모양까지 가리지 않는지 함께 못 박는다. 픽스처 값은 런타임에 조립한다 — 이 파일도 검사 대상이다.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../../../..')

type Scanner = {
  scanTracked: (root: string) => { files: number; hits: { kind: string; at: string }[] }
  scanFiles: (list: string[], root: string) => { files: number; hits: { kind: string; at: string }[] }
}

async function loadScanner(): Promise<Scanner> {
  return (await import(/* @vite-ignore */ pathToFileURL(resolve(ROOT, 'scripts/security/secret-scan.mjs')).href)) as Scanner
}

describe('비밀값 검사 — 추적 파일 전체', () => {
  it('비밀값 패턴이 0건이다', async () => {
    const mod = await loadScanner()
    const { files, hits } = mod.scanTracked(ROOT)
    expect(files).toBeGreaterThan(1000) // git ls-files 가 비면 검사가 눈이 먼 것이다
    expect(hits.map((h) => `[${h.kind}] ${h.at}`), '값을 .env* 로 옮기고 process.env 만 읽게 한다').toEqual([])
  }, 120_000)
})

describe('비밀값 검사 — 모양 규칙(값이 아닌 것만 거른다)', () => {
  let mod: Scanner
  let dir: string
  beforeAll(async () => {
    mod = await loadScanner()
    dir = mkdtempSync(join(tmpdir(), 'secret-scan-'))
  })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  /** 한 줄짜리 임시 파일을 스캐너에 물린다 — 저장소를 건드리지 않는다 */
  function kindsOf(line: string): string[] {
    writeFileSync(join(dir, 'probe.ts'), `${line}\n`, 'utf8')
    return mod.scanFiles(['probe.ts'], dir).hits.map((h) => h.kind)
  }

  it('CSS 속성 선택자 · 정규식 원본 · 이메일 · not-a- 자리표시자는 잡지 않는다', () => {
    const selector = ['input[type=', 'password', ']'].join('"') // input[type="password"]
    expect(kindsOf(`const login = { email: 'input[type="email"]', password: '${selector}' }`)).toEqual([])
    expect(kindsOf(`export const LOOKUP_TOKEN_SOURCE = "([A-Za-z][A-Za-z'’\\\\-]*)|([^A-Za-z]+)"`)).toEqual([])
    expect(kindsOf(`const SECRET_EMAIL = 'qa-learner+b7@example.test'`)).toEqual([])
    expect(kindsOf(`const session = { user, access_token: 'harness-not-a-token' }`)).toEqual([])
    expect(kindsOf(`dictionary: { tokenizer: 'vocaflow-wlp', matching: 'surface_guarded_lemma_v2' }`)).toEqual([])
  })

  it('실제 값 모양은 그대로 잡는다 — 모양 규칙이 검사를 눈멀게 하지 않는다', () => {
    const password = ['Pw', 'Qx9', 'k2m', 'Zt'].join('-')
    expect(kindsOf(`const password = '${password}'`)).toEqual(['secret literal'])
    const apiKey = ['AK', '7f3c', '9e2d', 'b1'].join('')
    expect(kindsOf(`const api_key = '${apiKey}'`)).toEqual(['secret literal'])
    // 이메일처럼 보이려면 도메인에 점이 있어야 한다 — `x@y` 만으로는 거르지 않는다
    const notEmail = ['qa', 'learner@local'].join('-')
    expect(kindsOf(`const secret = '${notEmail}'`)).toEqual(['secret literal'])
  })
})
