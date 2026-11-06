// apps/web/src/components/library/textbooks/__tests__/volume-vocabulary-recall.test.tsx
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { Children, isValidElement, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VolumeContents } from '@/lib/textbook/volume-contents'
import { VolumeWordList } from '../VolumeContents'
import { VolumeVocabularyRecall } from '../VolumeVocabularyRecall'

const hooks = vi.hoisted(() => ({
  run: null as unknown,
  refs: [] as { current: unknown }[],
  refIndex: 0,
  effect: undefined as (() => void) | undefined,
  dependencies: undefined as readonly unknown[] | undefined,
}))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useState: () => [hooks.run, (next: unknown) => { hooks.run = typeof next === 'function' ? next(hooks.run) : next }],
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++
    return hooks.refs[index] ?? (hooks.refs[index] = { current: initial })
  },
  useId: () => 'recall-meaning',
  useEffect: (effect: () => void, deps: readonly unknown[]) => { hooks.effect = effect; hooks.dependencies = deps },
}))

const contents: VolumeContents = {
  seriesId: 'reading', band: 5, step: 5, title: '교재', schoolBand: '고1', units: [], totalItems: 0, totalMinutes: 0, stoppedBecause: null,
  sample: { no: 2, minutes: null, vocabulary: [{ word: 'river', meaningKo: '강' }, { word: 'forest', meaningKo: '숲' }], items: [] },
}
const words = contents.sample!.vocabulary
type Props = { children?: ReactNode; onClick?: () => void; disabled?: boolean; 'aria-expanded'?: boolean; 'aria-controls'?: string; className?: string }
function find(node: ReactNode, matches: (props: Props) => boolean): Props | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child.props)) return child.props
    const found = find(child.props.children, matches)
    if (found) return found
  }
}
// Execute the real child component's element callbacks with in-memory hook values.
// React owns remounting on key changes; no browser, persistence or network is run.
function render() {
  hooks.refIndex = 0
  const element = VolumeVocabularyRecall({ words, scope: 'reading:5:2' })!
  return (element.type as (props: { words: typeof words }) => ReactNode)(element.props)
}
function button(label: string) {
  const props = find(render(), (p) => p.children === label && Boolean(p.onClick))
  if (!props) throw new Error(`없는 단추: ${label}`)
  return props
}
const click = (label: string) => button(label).onClick!()
const html = () => renderToString(<>{render()}</>)
beforeEach(() => { hooks.run = null; hooks.refs = []; hooks.effect = undefined; hooks.dependencies = undefined; hooks.refIndex = 0 })

describe('준비된 교재 미리보기 단원 낱말 회상', () => {
  it('기존 단어 목록을 보존하고 이 단원의 뜻을 가려 떠올리는 명시적 진입을 제공한다', () => {
    const html = renderToString(<VolumeWordList contents={contents} />)
    expect(html).toContain('river')
    expect(html).toContain('forest')
    expect(html).toContain('강')
    expect(html).toContain('숲')
    expect(html).toContain('이 단원 낱말 뜻 떠올리기')
    expect(html).toContain('UNIT 02')
    expect(html).not.toContain('단어장으로 그대로 넘어가요')
  })

  it('시작하면 첫 낱말만 뜻을 가려 보여 주고, 확인 전에는 다음 낱말로 가지 않는다', () => {
    click('이 단원 낱말 뜻 떠올리기')
    expect(html()).toContain('river')
    expect(html()).not.toContain('forest')
    expect(html()).not.toContain('강')
    expect(button('다음 낱말').disabled).toBe(true)
    // Even a stale/programmatic callback cannot bypass meaning confirmation.
    click('다음 낱말')
    expect(html()).toContain('river')
    click('뜻 확인')
    expect(html()).toContain('강')
    expect(button('뜻 다시 가리기')['aria-expanded']).toBe(true)
    expect(button('다음 낱말').disabled).toBe(false)
  })

  it('뜻을 다시 가리거나 다음 낱말로 가면 뜻이 보이지 않고 이전 다음 동작은 소비된다', () => {
    click('이 단원 낱말 뜻 떠올리기')
    click('뜻 확인'); click('뜻 다시 가리기')
    expect(html()).not.toContain('강')
    click('뜻 확인')
    const next = button('다음 낱말').onClick!
    next(); next()
    expect(html()).toContain('forest')
    expect(html()).not.toContain('river')
    expect(html()).not.toContain('숲')
    expect(button('뜻 확인 마치기').disabled).toBe(true)
  })

  it('각 뜻을 확인하면 완료하고, 다시 시작은 첫 낱말을 가린 상태다', () => {
    click('이 단원 낱말 뜻 떠올리기')
    click('뜻 확인'); click('다음 낱말')
    click('뜻 확인'); click('뜻 확인 마치기')
    expect(html().replaceAll('<!-- -->', '')).toContain('2개 낱말의 뜻을 확인했어요')
    expect(html()).not.toMatch(/정답|맞혔|숙달|실력이/)
    click('한 번 더 떠올리기')
    expect(html()).toContain('river')
    expect(html()).not.toContain('강')
    expect(html()).not.toContain('forest')
  })

  it('중간에도 목록으로 돌아가 모든 낱말과 뜻을 읽을 수 있다', () => {
    click('이 단원 낱말 뜻 떠올리기')
    click('어휘 목록으로')
    expect(html()).toContain('river'); expect(html()).toContain('강')
    expect(html()).toContain('forest'); expect(html()).toContain('숲')
    expect(button('이 단원 낱말 뜻 떠올리기')).toBeDefined()
  })

  it('빈 단원은 활동을 만들지 않고 다른 단원·내용·순서는 별도 세션 key를 쓴다', () => {
    expect(VolumeVocabularyRecall({ words: [], scope: 'empty' })).toBeNull()
    const key = VolumeVocabularyRecall({ words, scope: 'unit-a' })!.key
    expect(VolumeVocabularyRecall({ words: words.map((w) => ({ ...w })), scope: 'unit-a' })!.key).toBe(key)
    for (const input of [
      { words, scope: 'unit-b' },
      { words: [...words].reverse(), scope: 'unit-a' },
      { words: [{ ...words[0]!, meaningKo: '다른 준비된 뜻' }, words[1]!], scope: 'unit-a' },
      { words: words.slice(1), scope: 'unit-a' },
    ]) expect(VolumeVocabularyRecall(input)!.key).not.toBe(key)
    expect(renderToString(<VolumeWordList contents={{ ...contents, sample: null }} />)).toBe('')
  })

  it('진행 제목과 목록 복귀에만 초점을 넘기고, 조작은 44px·보이는 초점·연결된 뜻 상태를 갖는다', () => {
    render()
    const titleFocus = vi.fn(), startFocus = vi.fn()
    hooks.refs[0]!.current = { focus: titleFocus }
    hooks.refs[1]!.current = { focus: startFocus }
    hooks.effect!()
    expect(titleFocus).not.toHaveBeenCalled(); expect(startFocus).not.toHaveBeenCalled()
    click('이 단원 낱말 뜻 떠올리기'); render(); hooks.effect!()
    expect(titleFocus).toHaveBeenCalledTimes(1)
    const dependencies = hooks.dependencies
    expect(button('뜻 확인').className).toContain('min-h-[44px]')
    expect(button('뜻 확인').className).toContain('focus-visible:ring-2')
    expect(button('뜻 확인')['aria-controls']).toBe('recall-meaning')
    click('뜻 확인'); render()
    expect(hooks.dependencies).toEqual(dependencies)
    click('어휘 목록으로'); render(); hooks.effect!()
    expect(startFocus).toHaveBeenCalledTimes(1)
  })
})

// Opt-in existing mounted-test technique: actual React bundle and Tailwind styles,
// injected into an empty page. No HTTP server, application route or external request.
describe.skipIf(!process.env.VOLUME_RECALL_BROWSER)('격리 브라우저의 실제 회상 행동', () => {
  it('PC 1280/1440에서 키보드·뜻 가림·44px·자료 변경·완료·복귀가 연결된다', async () => {
    const web = path.resolve(__dirname, '../../../../..')
    const req = createRequire(path.join(web, 'package.json'))
    const vitestRequire = createRequire(req.resolve('vitest/package.json'))
    const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
      build(options: Record<string, unknown>): Promise<{ outputFiles: { text: string }[] }>
    }
    const source = path.resolve(__dirname, '../VolumeVocabularyRecall.tsx')
    const entry = `import { createElement } from 'react'; import { createRoot } from 'react-dom/client';
      import { VolumeVocabularyRecall } from ${JSON.stringify(source)};
      const root = createRoot(document.getElementById('root'));
      window.__setRecall = (scope, words) => root.render(createElement(VolumeVocabularyRecall, { scope, words }));
      window.__setRecall('unit-a', ${JSON.stringify(words)});`
    const built = await esbuild.build({ bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', stdin: { contents: entry, loader: 'tsx', resolveDir: web } })
    const postcss = req('postcss') as typeof import('postcss').default
    const tailwind = req('tailwindcss') as typeof import('tailwindcss')
    const loadConfig = req('tailwindcss/loadConfig') as typeof import('tailwindcss/loadConfig')
    const css = await postcss([tailwind({ ...loadConfig(path.join(web, 'tailwind.config.ts')), content: [{ raw: fs.readFileSync(source, 'utf8'), extension: 'tsx' }] })]).process('@tailwind utilities;', { from: undefined })
    const tokens = fs.readFileSync(path.join(web, '../../packages/design-tokens/src/tokens.css'), 'utf8')
    const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
    const browser = await chromium.launch()
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        await page.route('**/*', (route) => route.abort())
        await page.setContent(`<html lang="ko"><head><style>${tokens}\n${css.css}</style></head><body style="margin:40px;background:var(--bg2)"><main style="max-width:720px;margin:auto"><div id="root"></div></main><script>${built.outputFiles[0]!.text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`)
        const start = page.getByRole('button', { name: '이 단원 낱말 뜻 떠올리기', exact: true })
        await start.waitFor()
        await page.keyboard.press('Tab')
        expect(await start.evaluate((el) => el === document.activeElement)).toBe(true)
        const ring = await start.evaluate((el) => { const style = getComputedStyle(el); return el.matches(':focus-visible') && (style.boxShadow !== 'none' || style.outlineStyle !== 'none') })
        expect(ring).toBe(true)
        await page.keyboard.press('Enter')
        const heading = page.getByRole('heading', { name: 'river', exact: true })
        await heading.waitFor()
        expect(await heading.evaluate((el) => el === document.activeElement)).toBe(true)
        expect(await page.getByText('강', { exact: true }).count()).toBe(0)
        const sizes = await page.getByRole('button').evaluateAll((buttons) => buttons.map((el) => el.getBoundingClientRect().height))
        expect(sizes.every((height) => height >= 44)).toBe(true)
        await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await page.getByText('강', { exact: true }).waitFor()
        await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await page.getByRole('heading', { name: 'forest', exact: true }).waitFor()
        expect(await page.getByText('숲', { exact: true }).count()).toBe(0)
        await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await page.getByRole('heading', { name: '2개 낱말의 뜻을 확인했어요', exact: true }).waitFor()
        expect(await page.getByText(/맞혔|숙달|실력이/).count()).toBe(0)
        await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await page.getByRole('heading', { name: 'river', exact: true }).waitFor()
        expect(await page.getByText('강', { exact: true }).count()).toBe(0)
        if (process.env.VOLUME_RECALL_SHOTS) {
          fs.mkdirSync(process.env.VOLUME_RECALL_SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(process.env.VOLUME_RECALL_SHOTS, `pc${width}-hidden.png`) })
        }
        await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
        await start.waitFor()
        expect(await start.evaluate((el) => el === document.activeElement)).toBe(true)
        expect(await page.getByText('forest', { exact: true }).count()).toBe(1)
        await page.evaluate(() => (window as unknown as { __setRecall: (scope: string, words: { word: string; meaningKo: string }[]) => void }).__setRecall('unit-b', [{ word: 'cloud', meaningKo: '구름' }]))
        await page.getByText('cloud', { exact: true }).waitFor()
        expect(await page.getByText('river', { exact: true }).count()).toBe(0)
        await start.click()
        await page.getByRole('heading', { name: 'cloud', exact: true }).waitFor()
        expect(await page.getByText('구름', { exact: true }).count()).toBe(0)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        expect(errors).toEqual([])
        await page.close()
      }
    } finally { await browser.close() }
  }, 60_000)
})
