// apps/web/src/components/dictation/__tests__/warning-chip-contrast.test.ts
// R0 axe(2026-11-12): /dictate 의 주의 칩이 --warning 글자 on --warning-light 배경(2.8:1)으로 color-contrast serious.
// 같은 요소에 두 토큰이 함께 오면 글자는 --warning-ink(5.68:1)여야 한다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = path.resolve(__dirname, '..')
const FILES = fs.readdirSync(DIR).filter((f) => f.endsWith('.tsx'))

describe('dictation warning chip contrast', () => {
  it.each(FILES)('%s: --warning-light 배경 위 글자는 --warning-ink', (file) => {
    const src = fs.readFileSync(path.join(DIR, file), 'utf8')
    const bad = src
      .split(/\r?\n/)
      .filter((line) => /bg-\[var\(--warning-light\)\]/.test(line) && /text-\[var\(--warning\)\]/.test(line))
    expect(bad).toEqual([])
  })
})
