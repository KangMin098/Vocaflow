// apps/web/src/components/kids/__tests__/moru.test.tsx
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Moru } from '../Moru'

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => React.createElement('img', { src, alt }) }))

for (const mood of ['welcome', 'wonder', 'happy'] as const) it(`keeps every original pose ready for ${mood} without repeating its accessible name`, () => {
  const html = renderToStaticMarkup(<Moru mood={mood} />)
  expect(html).toContain(`data-mood="${mood}"`)
  expect(html.match(/role="img"/g)).toHaveLength(1)
  expect(html.match(/alt=""/g)).toHaveLength(3)
  expect(html).toContain('/kids/pip-pose-point.webp')
  expect(html).toContain('/kids/pip-pose-listen.webp')
  expect(html).toContain('/kids/pip-pose-cheer.webp')
})
