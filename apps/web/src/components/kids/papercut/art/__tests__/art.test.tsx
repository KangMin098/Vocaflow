// apps/web/src/components/kids/papercut/art/__tests__/art.test.tsx
// 임시 오린 종이 원화 세트 — 모든 그림이 같은 표식(data-papercut-art·data-style)·고정 viewBox 로 그려지고
// 선 아이콘(lucide)을 들이지 않는지, 목록(ART_MANIFEST)과 실제 내보낸 그림이 어긋나지 않는지 확인한다.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ComponentType } from 'react'
import { describe, expect, it } from 'vitest'
import * as Art from '..'
import { ART_MANIFEST } from '../manifest'

const ART_DIR = join(__dirname, '..')
type AnyArt = ComponentType<Record<string, unknown>>
const comp = (name: string) => (Art as unknown as Record<string, AnyArt>)[name]

function svgAttrs(html: string) {
  const open = html.match(/^<svg[^>]*>/)?.[0] ?? ''
  const attr = (k: string) => open.match(new RegExp(`${k}="([^"]*)"`))?.[1]
  return { open, attr }
}

describe('papercut art set', () => {
  it('목록의 이름마다 그림이 내보내져 있고 이름이 겹치지 않는다', () => {
    const names = ART_MANIFEST.map((e) => e.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(29)
    for (const n of names) expect(typeof comp(n), n).toBe('function')
  })

  it.each(ART_MANIFEST.map((e) => [e.name, e] as const))('%s — 표식·viewBox·기본 높이·장식 처리', (name, entry) => {
    const props = name === 'IslandLandmark' ? { island: 1 } : {}
    const Cmp = comp(name)
    const html = renderToStaticMarkup(<Cmp {...props} />)
    const { attr } = svgAttrs(html)
    expect(attr('data-papercut-art')).toBe(name)
    expect(attr('data-style')).toBe('papercut')
    expect(attr('viewBox')).toBe(entry.viewBox)
    expect(attr('height')).toBe(String(entry.defaultSize))
    expect(attr('aria-hidden')).toBe('true')
    expect(attr('class')).toContain('pc-art')
    expect(html).toContain('pc-art-shadow')
    expect(html).not.toMatch(/NaN|undefined/)
  })

  it('size·title 이 높이와 접근 이름을 정한다(너비는 viewBox 비)', () => {
    const html = renderToStaticMarkup(<Art.Boat size={65} title="지도" />)
    const { attr } = svgAttrs(html)
    expect(attr('height')).toBe('65')
    expect(attr('width')).toBe(String(Math.round((65 * 170) / 130)))
    expect(attr('role')).toBe('img')
    expect(attr('aria-label')).toBe('지도')
    expect(attr('aria-hidden')).toBeUndefined()
  })

  it('핍은 하나 — 분홍 아홀로틀의 머리·몸·두 팔·꼬리·눈·두 쪽 아가미 깃이 따로 묶이고 상태 일곱이 data-pip-state 로 실린다', () => {
    expect(Art.PIP_STATES).toEqual(['idle', 'point', 'show', 'cheer', 'shake', 'look', 'listen'])
    for (const state of Art.PIP_STATES) {
      const html = renderToStaticMarkup(<Art.PipFigure state={state} />)
      expect(svgAttrs(html).attr('data-pip-state')).toBe(state)
      for (const g of ['pc-pip-head', 'pc-pip-body', 'pc-pip-arm-l', 'pc-pip-arm-r', 'pc-pip-eyes', 'pc-pip-blink', 'pc-pip-tail']) expect(html, `${state} ${g}`).toContain(`class="${g}"`)
      for (const part of ['head', 'body', 'arm-l', 'arm-r', 'tail', 'eyes', 'gills-l', 'gills-r', 'hat', 'compass']) expect(html, `${state} ${part}`).toContain(`data-part="${part}"`)
    }
    // 아가미 깃은 한쪽에 셋씩
    const html = renderToStaticMarkup(<Art.PipFigure />)
    const gillsL = html.slice(html.indexOf('data-part="gills-l"'), html.indexOf('data-part="gills-r"'))
    expect(gillsL.match(/<g><g/g)).toHaveLength(3)
    // 초록 머리 아이의 흔적(새싹 잎·파란 웃옷)이 없다
    expect(html).not.toMatch(/#3D7BE0|#2B5DB8/)
  })

  it('서 있는 것은 접힌 받침을 기본으로 달고 base={false} 로 뺄 수 있다', () => {
    for (const name of ['PipFigure', 'PipHouse', 'TreeBookHouse', 'PondPlayground', 'OpenBook', 'ClosedBook', 'Stump', 'Flag', 'Stepstone']) {
      const Cmp = comp(name)
      expect(renderToStaticMarkup(<Cmp />), name).toContain('data-part="base"')
      expect(renderToStaticMarkup(<Cmp base={false} />), name).not.toContain('data-part="base"')
    }
  })

  it('종이 조각마다 위 밝은 선·아래 어두운 선(두께)이 있고 결은 색종이마다 방향이 다르다', () => {
    const html = renderToStaticMarkup(<Art.PipHouse />)
    expect(html).toContain('pc-edge-top')
    expect(html).toContain('pc-edge-bottom')
    const grains = new Set([...renderToStaticMarkup(<><Art.PipHouse /><Art.Megaphone /><Art.HornBird /><Art.OpenBook /></>).matchAll(/url\(#(pc-grain[a-z-]*)\)/g)].map((m) => m[1]))
    expect(grains.size).toBeGreaterThanOrEqual(2)
  })

  it('구름·깃발·꽃·덤불은 변형 셋이 서로 다르고 씨앗이 크기·기울기·좌우를 바꾼다', () => {
    for (const name of ['CloudPuff', 'Flag', 'Flower', 'Bush']) {
      const Cmp = comp(name)
      const shots = [0, 1, 2].map((variant) => renderToStaticMarkup(<Cmp variant={variant} />))
      expect(new Set(shots).size, name).toBe(3)
      shots.forEach((html, i) => expect(svgAttrs(html).attr('data-variant'), name).toBe(String(i)))
      const a = renderToStaticMarkup(<Cmp variant={0} seed={3} />)
      const b = renderToStaticMarkup(<Cmp variant={0} seed={4} />)
      expect(a, name).not.toBe(b)
      expect(a, name).toMatch(/rotate\(-?[\d.]+\) scale\(/)
      expect(a).not.toMatch(/NaN/)
    }
  })

  it('깃발 천에 낱말 그림을 clipPath 안에 그린다(주소 · 묶음 그림 칸) · muted 는 종이 회색', () => {
    const url = renderToStaticMarkup(<Art.Flag picture="/kids/w/sun.svg" />)
    expect(url).toContain('data-part="picture"')
    expect(url).toMatch(/<image[^>]*href="\/kids\/w\/sun.svg"/)
    expect(url).toMatch(/clip-path="url\(#pcf/)
    const sprite = renderToStaticMarkup(<Art.Flag picture={{ src: '/kids/m/objects.svg', x: 2, y: 3, columns: 4, rows: 4 }} />)
    expect(sprite).toContain('viewBox="2 3 1 1"')
    expect(sprite).toMatch(/<image[^>]*width="4"[^>]*height="4"/)
    const muted = renderToStaticMarkup(<Art.Flag muted picture="/kids/w/sun.svg" />)
    expect(svgAttrs(muted).attr('data-muted')).toBe('true')
    expect(muted).toContain('pc-flag-muted')
    expect(renderToStaticMarkup(<Art.Flag />)).not.toContain('data-part="picture"')
  })

  it('새 원화 — 소라·달팽이·나비·개구리가 같은 재료로 그려진다', () => {
    for (const name of ['Conch', 'Snail', 'Butterfly', 'Frog']) expect(renderToStaticMarkup(<>{(() => { const Cmp = comp(name); return <Cmp /> })()}</>)).toContain(`data-papercut-art="${name}"`)
    expect(renderToStaticMarkup(<Art.Butterfly />)).toContain('data-part="wing-l"')
    expect(renderToStaticMarkup(<Art.Conch singing />)).toContain('pc-horn-singing')
  })

  it('나팔새는 singing 일 때만 노래 표식을 단다', () => {
    expect(renderToStaticMarkup(<Art.HornBird singing />)).toContain('pc-horn-singing')
    expect(renderToStaticMarkup(<Art.HornBird />)).not.toContain('pc-horn-singing')
    expect(renderToStaticMarkup(<Art.HornBird singing />)).toContain('class="pc-horn-beak"')
  })

  it('섬 여섯 큰 것이 모두 같은 viewBox 로 서로 다르게 그려진다', () => {
    const shots = ([1, 2, 3, 4, 5, 6] as const).map((island) => renderToStaticMarkup(<Art.IslandLandmark island={island} />))
    shots.forEach((html, i) => {
      expect(svgAttrs(html).attr('viewBox')).toBe('0 0 240 220')
      expect(svgAttrs(html).attr('data-island')).toBe(String(i + 1))
    })
    expect(new Set(shots).size).toBe(6)
  })

  it('원화 파일은 lucide·이모지·외부 그림을 들이지 않는다', () => {
    const files = readdirSync(ART_DIR).filter((f) => /\.(tsx?|css)$/.test(f))
    for (const f of files) {
      const src = readFileSync(join(ART_DIR, f), 'utf8')
      expect(src, f).not.toMatch(/lucide/)
      expect(src, f).not.toMatch(/\.webp|\.png|temp[\\/]디자인/)
      expect(src, f).not.toMatch(/\p{Extended_Pictographic}/u)
    }
  })
})
