// apps/web/src/app/(marketing)/__tests__/single-main-landmark.test.ts
//
// (marketing) 레이아웃이 <main> 을 그린다 — 그 아래 화면이 <main> 을 또 그리면 main 랜드마크가 둘이 된다.
//   J02 점검(2026-11-12)에서 /fit/link(로그인 복귀 착지)가 그렇게 겹쳐 있었다. 그룹 전체를 훑어 재발을 막는다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : walk(p)
    return /\.tsx$/.test(name) ? [p] : []
  })
}

describe('(marketing) main 랜드마크는 레이아웃 하나뿐', () => {
  it('레이아웃이 <main> 을 그린다', () => {
    expect(readFileSync(join(ROOT, 'layout.tsx'), 'utf8')).toMatch(/<main[\s>]/)
  })

  it('하위 화면·컴포넌트는 <main> 을 그리지 않는다', () => {
    const offenders = walk(ROOT)
      .filter((f) => relative(ROOT, f) !== 'layout.tsx')
      .filter((f) =>
        readFileSync(f, 'utf8')
          .split(/\r?\n/)
          .some((line) => !/^\s*(\/\/|\*)/.test(line) && /<main[\s>]/.test(line)),
      )
      .map((f) => relative(ROOT, f))
    expect(offenders).toEqual([])
  })
})
