// apps/web/src/components/csat/home/__tests__/home-browse-geometry.test.ts
//
// v3 M1 지도 홈 · 기출 탐구 조건 ↔ 3B 참조 명세(docs/design/refs/3b/home-browse/spec.json) — CSS 변수가 명세 값과 같아야 한다.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../../../../../../..')
const spec = JSON.parse(readFileSync(path.join(ROOT, 'docs/design/refs/3b/home-browse/spec.json'), 'utf8'))
const vars = (file: string, prefix: string) =>
  Object.fromEntries([...readFileSync(file, 'utf8').matchAll(new RegExp(`--(${prefix}-[a-z-]+):\\s*([^;]+);`, 'g'))].map((m) => [m[1], m[2].trim()]))
const px = (n: number) => `${n}px`
/**
 * 색 변수 — 2026-10-31 참조 팔레트 결속(4d793606b · packages/design-tokens/src/skins/csat-reference.css, 실측 display-p3) 뒤
 * `var(--csat-ref-<token>, <명세 hex>)` 꼴이다. 명세 hex 는 참조 스킨이 없을 때의 실제 색(fallback)으로 그대로 남아야 한다.
 * 기하(px)는 명세 그대로다(csat-app.css 머리: Geometry remains in spec.json).
 */
const color = (hex: string) => expect.stringMatching(new RegExp(`^(?:var\\(--csat-ref-[a-z0-9-]+,\\s*)?${hex}\\)?$`))

describe('3B 명세 = CSS 변수', () => {
  it('지도 홈(--hl-*)', () => {
    expect(vars(path.join(__dirname, '../home-landing.module.css'), 'hl')).toMatchObject({
      'hl-card-bg': color(spec.card.bg),
      'hl-card-border': color(spec.card.border),
      'hl-card-radius': px(spec.card.radius),
      'hl-card-pad-y': px(spec.card.padY),
      'hl-card-inset-x': px(spec.card.insetX),
      'hl-pill-soft-bg': color(spec.pillSoft.bg),
      'hl-primary-bg': color(spec.primary.bg),
      'hl-primary-fg': color(spec.primary.fg),
      'hl-radius-pill': px(spec.radiusPill),
      'hl-min-target': px(spec.deviations.minTarget),
    })
  })
  it('기출 탐구 조건(--bc-*)', () => {
    expect(vars(path.join(__dirname, '../../browse/browse-conditions.module.css'), 'bc')).toMatchObject({
      'bc-field-bg': color(spec.field.bg),
      'bc-field-border': color(spec.field.border),
      'bc-primary-bg': color(spec.primary.bg),
      'bc-primary-fg': color(spec.primary.fg),
      'bc-radius-pill': px(spec.radiusPill),
      'bc-min-target': px(spec.deviations.minTarget),
    })
  })
})
