// apps/web/src/components/csat/__tests__/css-module-pure-selectors.test.ts
//
// CSS 모듈은 지역 클래스·id 가 없는 선택자(`:global(...)` 만으로 된 것)를 받지 않는다 — Next 빌드가
// 「Selector is not pure」로 실패하고 /csat 전체가 500 이 된다(2026-12-05 길 강의 강조 줄).
// 단위 테스트는 CSS 를 읽지 않으므로 여기서 components/csat 아래 모든 *.module.css 를 직접 훑는다.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : walk(p)
    return p.endsWith('.module.css') ? [p] : []
  })
}

/** 괄호 밖의 쉼표로만 나눈다(:is(a, b) 는 한 선택자) */
function splitTop(head: string): string[] {
  const out: string[] = []
  let d = 0
  let cur = ''
  for (const ch of head) {
    if (ch === '(') d++
    else if (ch === ')') d--
    if (ch === ',' && d === 0) { out.push(cur.trim()); cur = '' } else cur += ch
  }
  out.push(cur.trim())
  return out.filter(Boolean)
}

/** 규칙 머리(선택자)만 — @media 등 at-rule 머리와 선언 블록은 뺀다 */
function selectorsOf(css: string): string[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: string[] = []
  let buf = ''
  for (const ch of src) {
    if (ch === '{') {
      const head = buf.trim()
      buf = ''
      if (head && !head.startsWith('@') && !/^(from|to|\d+%)/.test(head)) out.push(...splitTop(head))
    } else if (ch === '}') { buf = '' } else if (ch === ';') { buf = '' } else buf += ch
  }
  return out
}

/** :global(...) 를 걷어 낸 뒤 지역 클래스(.x)나 id(#x)가 남는가 */
function isPure(sel: string): boolean {
  let s = sel
  for (;;) {
    const i = s.indexOf(':global(')
    if (i < 0) break
    let d = 0
    let j = i + ':global('.length - 1
    for (; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')') { d--; if (d === 0) break } }
    s = s.slice(0, i) + ' ' + s.slice(j + 1)
  }
  return /[.#][A-Za-z_-]/.test(s)
}

describe('components/csat CSS 모듈 — 순수하지 않은 :global 선택자 금지', () => {
  it('검사기 자체: :global 만 있는 선택자를 잡는다', () => {
    expect(isPure(":global([data-lecture-on='true'])")).toBe(false)
    expect(isPure(".map :global([data-x='1'])")).toBe(true)
    expect(selectorsOf('@media (x) { .a, :global(b) { c: d } }')).toEqual(['.a', ':global(b)'])
  })

  it('모든 *.module.css 의 선택자가 지역 클래스·id 를 가진다', () => {
    const bad: string[] = []
    for (const f of walk(ROOT)) {
      for (const sel of selectorsOf(readFileSync(f, 'utf8'))) {
        if (!isPure(sel)) bad.push(`${relative(ROOT, f)}: ${sel}`)
      }
    }
    expect(bad).toEqual([])
  })
})
