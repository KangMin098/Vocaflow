// apps/web/src/components/kids/__tests__/play-rotate-gate.test.ts
import fs from 'node:fs'
import path from 'node:path'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PlayRotateGate } from '../PlayRotateGate'

const kids = path.resolve(__dirname, '..')
const read = (file: string) => fs.readFileSync(path.resolve(kids, file), 'utf8')
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('Play 가로 패드 전용 문', () => {
  it('renders one English line for the child and a Korean line only for screen readers', () => {
    const html = renderToStaticMarkup(createElement(PlayRotateGate))
    expect(html).toContain('class="play-rotate-gate"')
    expect(html).toContain('Turn your pad sideways')
    expect(html).toMatch(/class="kids-sr" lang="ko">패드를 가로로 돌려 주세요/)
  })

  it('opens exactly outside the landscape pad range used by play-landscape.css', () => {
    expect(strip(read('play-landscape.css'))).toContain('@media (orientation:landscape) and (min-width:960px)')
    const gate = strip(read('play-rotate.css'))
    expect(gate).toMatch(/^\.play-rotate-gate \{ display: none; \}/m)
    expect(gate).toContain('@media (orientation: portrait), (max-width: 959.98px) {')
    expect(gate).toMatch(/\.play-rotate-gate ~ \* \{ visibility: hidden !important; \}/)
    // 돌아가는 그림은 움직임 줄이기(OS·앱 토글)에서 멈춘다
    expect(gate).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*html:not\(\[data-reduced-motion=on\]\) \.play-rotate-device/)
  })

  it('stands first in both the web Play layout and the pad app shell', () => {
    const web = fs.readFileSync(path.resolve(kids, '../../app/kids/layout.tsx'), 'utf8')
    expect(web).toContain("import '@/components/kids/play-rotate.css'")
    expect(web.match(/<div className="kids-root">/g)?.length).toBe(3)
    expect(web.match(/<div className="kids-root"><PlayRotateGate \/>/g)?.length).toBe(3)
    const shell = fs.readFileSync(path.resolve(kids, '../../../../play/app/layout.tsx'), 'utf8')
    expect(shell).toContain("import '@/components/kids/play-rotate.css'")
    expect(shell).toContain('<body><PlayRotateGate /><Shell>')
  })

  it('locks the Android pad app to landscape', () => {
    const manifest = fs.readFileSync(path.resolve(kids, '../../../../play/android/app/src/main/AndroidManifest.xml'), 'utf8')
    expect(manifest).toMatch(/android:name="\.MainActivity"\s+android:screenOrientation="sensorLandscape"/)
  })

  it('does not grow the dead portrait/phone CSS behind the gate', () => {
    // 문 뒤에 남은 세로·휴대폰 규칙은 보이지 않는다. 새로 더하면 실패한다 — 지우면 이 상한도 같이 낮춘다.
    const PORTRAIT_OR_PHONE_LIMIT = 93
    const rule = /@media[^{]*(orientation:\s*portrait|max-width:\s*[3-7][0-9]{2}(\.[0-9]+)?px|max-aspect-ratio)/g
    let count = 0
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name)
        if (entry.isDirectory()) { if (entry.name !== '__tests__') walk(file) }
        else if (file.endsWith('.css') && entry.name !== 'play-rotate.css') count += fs.readFileSync(file, 'utf8').match(rule)?.length ?? 0
      }
    }
    walk(kids)
    expect(count).toBeLessThanOrEqual(PORTRAIT_OR_PHONE_LIMIT)
  })
})
