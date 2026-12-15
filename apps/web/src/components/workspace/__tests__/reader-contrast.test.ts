// apps/web/src/components/workspace/__tests__/reader-contrast.test.ts
//
// R0 axe(/text 리더) 회귀 — 밝은 플레이어 위 음성 칩이 흰 글자를 쓰거나(1.03:1),
// 활성 낱말(--p 배경 · --on-p 글자)에 hover 의 옅은 배경이 덮여 글자가 사라지면(1.11:1) 실패한다.
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (f: string) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8')

describe('리더 대비 회귀', () => {
  it('음성 선택 칩은 흰 반투명 글자/배경을 쓰지 않는다(밝은 플레이어 위)', () => {
    const src = read('VoicePickerPopover.tsx')
    const chip = src.split('\n').find((l) => l.includes('<Volume2') ) ?? ''
    expect(src).not.toMatch(/text-white\/95/)
    expect(src).not.toMatch(/bg-white\/10/)
    expect(src).toMatch(/text-\[var\(--t1\)\] transition-colors group-hover:bg-\[var\(--bg3\)\]/)
    expect(chip).toBeTruthy()
  })

  it('활성 낱말에는 hover 배경을 덧씌우지 않는다', () => {
    const src = read('ReadingUniverse.tsx')
    expect(src).toContain("${isActive ? '' : 'hover:bg-[color-mix(in_srgb,var(--p)_10%,transparent)]'}")
    expect(src).not.toMatch(/duration-\[var\(--dur-fast\)\] hover:bg-\[color-mix/)
  })
})
