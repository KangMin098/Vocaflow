// apps/web/src/components/kids/__tests__/invitation.test.tsx
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { ActivityInvitation } from '../ActivityInvitation'
import type { KidsActivity, KidsWord } from '../contracts'

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => React.createElement('img', { src, alt }) }))
const audio = '/kids/media/test.wav'
const word: KidsWord = { word: 'secret-target', ko: '정답 낱말', kind: 'shape', value: 'sun', audio }
const base = { id: 'fixture', instruction: '안내', instructionAudio: audio }
const activities: KidsActivity[] = [
  { ...base, kind: 'listen', target: word, choices: [word] },
  { ...base, kind: 'trace', letter: 'S', letterAudio: audio },
  { ...base, kind: 'initial', target: word, answer: 'S', choices: [{ letter: 'S', audio }] },
  { ...base, kind: 'repeat', target: word },
  { ...base, kind: 'book', pages: [{ image: '/kids/media/scene.webp', imageAlt: '장면', audio, words: [word], hotspots: [] }] },
]

for (const activity of activities) it(`${activity.kind} previews the action with one accessible play target`, () => {
  const html = renderToStaticMarkup(<ActivityInvitation activity={activity} busy={false} onStart={() => {}} />)
  expect(html).toContain(`data-kind="${activity.kind}"`)
  expect(html.match(/<button/g)).toHaveLength(1)
  expect(html).toContain('안내 듣고 활동 시작')
  expect(html).not.toContain('secret-target')
  expect(html).not.toContain('정답 낱말')
})
it('blocks repeated starts while authorization is pending', () => {
  const html = renderToStaticMarkup(<ActivityInvitation activity={activities[0]} busy onStart={() => {}} />)
  expect(html).toContain('aria-busy="true"')
  expect(html).toContain('disabled=""')
})
