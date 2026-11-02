// apps/web/src/components/wordvault/__tests__/browse-source-bar-a11y.test.tsx
// @vitest-environment node
// T-0472 — 도서 단어장 챕터 바: 챕터 선택 44px · 키보드 초점 고리 · 조작 터치 영역 겹침 없음.
// (a) 정적 markup — 현재 원문 · 수정 전 main e4c65896 원문을 같은 방식으로 그려 비교한다(기준선은 실패해야 한다).
// (b) 실제 앱 CSS + 실제 Chromium(실제 http://127.0.0.1) PC 1280/1440 측정 — 하네스 output/claude-team/browse-source-bar-a11y/harness.mts.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }))

import { BrowseSourceBar } from '../BrowseSourceBar'

const WEB = path.resolve(__dirname, '../../../..')
const REPO = path.resolve(WEB, '../..')
const BASE_REF = 'e4c65896b'
const chapters = [1, 2, 3].map((i) => ({ id: `ch-${i}`, chapterIdx: i, title: `Part ${i}`, isCurrent: i === 2 }))
const selectClass = (html: string) => /<select[^>]*class="([^"]*)"/.exec(html)?.[1] ?? ''

describe('(a) 정적 markup', () => {
  const html = renderToStaticMarkup(<BrowseSourceBar bookId="b" chapterIdx={2} currentTextId="t" chapters={chapters} wordCount={10} onGoToChapter={() => {}} />)
  const base = execFileSync('git', ['show', `${BASE_REF}:apps/web/src/components/wordvault/BrowseSourceBar.tsx`], { cwd: REPO, encoding: 'utf8' })
  it('현재: 선택은 44px 높이 · focus-visible 고리를 갖는다', () => {
    const c = selectClass(html).split(/\s+/)
    expect(c).toContain('h-11')
    expect(c).not.toContain('h-8')
    expect(c).toContain('focus-visible:ring-2')
  })
  it('기준선(e4c65896): 선택이 h-8 이고 outline 을 지운 뒤 고리가 없다 — 반례', () => {
    const c = (/<select[\s\S]*?className="([^"]*)"/.exec(base)?.[1] ?? '').split(/\s+/)
    expect(c).toContain('h-8')
    expect(c).toContain('focus:outline-none')
    expect(c.some((x) => x.startsWith('focus-visible:ring'))).toBe(false)
  })
  it('챕터 선택 동작은 그대로(값 · 선택지)', () => {
    expect(html).toContain('aria-label="챕터 선택"')
    expect((html.match(/<option/g) ?? []).length).toBe(3)
  })
})

type Res = { tabReachedSelect: boolean; select: { h: number; focusVisible: boolean }; overlaps: string[]; edge: Record<string, string>; overflow: { scrollW: number; clientW: number }; keyboardChange: string[]; pageErrors: string[] }
let run: { results: Record<string, Res> }
beforeAll(() => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 't0472-')), 'run.json')
  execFileSync(process.execPath, [path.join(REPO, 'node_modules/tsx/dist/cli.mjs'), '--tsconfig', 'scripts/tsconfig.harness.json', path.join(REPO, 'output/claude-team/browse-source-bar-a11y/harness.mts'), out], { cwd: WEB, stdio: 'pipe' })
  run = JSON.parse(fs.readFileSync(out, 'utf8'))
}, 300_000)

describe('(b) PC 1280/1440 실제 앱 CSS', () => {
  it.each(['1280', '1440'])('기준선 %s: 32px · 초점 고리 없음 · 겹침 · 오른쪽 가장자리를 화살표가 받는다', (w) => {
    const r = run.results[`baseline-${w}`]
    expect(r.select.h).toBeLessThan(44)
    expect(r.select.focusVisible).toBe(false)
    expect(r.overlaps.length).toBeGreaterThan(0)
    expect(r.edge.right).toBe('BUTTON')
  })
  it.each(['1280', '1440'])('현재 %s: Tab 도달 · 44px · 보이는 고리 · 겹침 0 · 가장자리 모두 선택 · 넘침 없음 · 키보드 변경 동작', (w) => {
    const r = run.results[`current-${w}`]
    expect(r.tabReachedSelect).toBe(true)
    expect(r.select.h).toBeGreaterThanOrEqual(44)
    expect(r.select.focusVisible).toBe(true)
    expect(r.overlaps).toEqual([])
    expect(Object.values(r.edge)).toEqual(['SELECT', 'SELECT', 'SELECT', 'SELECT', 'SELECT'])
    expect(r.overflow.scrollW).toBeLessThanOrEqual(r.overflow.clientW)
    expect(r.keyboardChange).toEqual(['ch-4'])
    expect(r.pageErrors).toEqual([])
  })
})
