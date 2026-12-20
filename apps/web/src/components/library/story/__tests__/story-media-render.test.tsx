// apps/web/src/components/library/story/__tests__/story-media-render.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import type { StoryUnitMedia } from '@/lib/library/story/learner-types'
import { StoryUnitText } from '../StoryUnitText'
import { StoryReader } from '../StoryReader'
import { KIND_LABEL, completionWording } from '../story-view'
import { KEY_A, guidanceView, release, unitBody } from './fixtures'

const hash = 'b'.repeat(64)
const text = '[man] So these guys just disappeared?\n\n[thunder rumbling]'
const media: StoryUnitMedia = { releaseKey: KEY_A, unitIndex: 0, format: 'timed_captions', fps: 25,
  attribution: 'Meridian — Netflix Open Content · CC BY 4.0',
  cues: [{ cue: 1, timecodeIn: '00:00:25:21', timecodeOut: '00:00:28:10', text: '[man] So these guys just disappeared?' },
    { cue: 2, timecodeIn: '00:00:29:18', timecodeOut: '00:00:33:01', text: '[thunder rumbling]' }],
  illustrations: [{ assetId: 'cover', role: 'cover', url: `/reading-illustrations/${hash}.webp`, sha256: hash,
    altKo: '폭풍 아래 해안 바위.', width: 1024, height: 1536, afterParagraph: -1 },
  { assetId: 'scene', role: 'scene', url: `/reading-illustrations/${hash}.webp`, sha256: hash,
    altKo: '무전기를 든 형사.', width: 1536, height: 1024, afterParagraph: 1 }] }

describe('source caption presentation', () => {
  it('keeps cue labels, line text and source frame clock while placing images at reviewed boundaries', () => {
    const html = renderToString(<StoryUnitText text={text} media={media} tracing={false} />)
    expect(html).toContain('[man] So these guys just disappeared?')
    expect(html).toContain('[thunder rumbling]')
    expect(html).toContain('00:00:25:21')
    expect(html).toContain('00:00:28:10')
    expect(html).toContain('종료 프레임 포함')
    expect(html).toContain('alt="폭풍 아래 해안 바위."')
    expect(html).toContain('Meridian — Netflix Open Content · CC BY 4.0')
    expect(html.indexOf('data-story-illustration="cover"')).toBeLessThan(html.indexOf('data-story-caption="1"'))
    expect(html.indexOf('data-story-illustration="scene"')).toBeGreaterThan(html.indexOf('[thunder rumbling]'))
  })

  it('labels inherited illustrations without claiming a new production', () => {
    const inherited = { ...media, illustrations: media.illustrations.map(pic => ({ ...pic, inherited: true })) }
    const html = renderToString(<StoryUnitText text={text} media={inherited} tracing={false} />)
    expect(html).toContain('원서 삽화')
    expect(html).not.toContain('새로 제작한 삽화')
  })

  it('keeps the same word numbering when captions and illustrations are present', () => {
    const withMedia = renderToString(<StoryUnitText text={text} media={media} tracing={false} defaultWordMode />)
    const legacy = renderToString(<StoryUnitText text={text} tracing={false} defaultWordMode />)
    expect(withMedia.match(/data-word-index="\d+"/g)).toEqual(legacy.match(/data-word-index="\d+"/g))
    expect(legacy).not.toContain('data-story-caption=')
    expect(legacy).not.toContain('data-story-illustration=')
  })

  it('shows original CC rather than modernization in an anonymous first-unit preview', () => {
    const html = renderToString(<StoryReader releaseKey={KEY_A}
      state={{ status: 'preview', release: release({ kind: 'source_reader', coverage: 'excerpt', completionLabel: 'adapted_partial' }),
        unit: unitBody({ unitIndex: 0, text, media }), loginHref: '/login', guidance: guidanceView() }}
      actions={{ recordPosition: vi.fn(), completeUnit: vi.fn() }}
      authGuard={{ subscribe: () => () => {}, currentUserId: () => Promise.resolve(null), testOnlyKnownUserId: () => null }} />)
    expect(html.replace(/<!-- -->/g, '')).toContain('첫 회차 · 원문 CC')
    expect(html).not.toContain('현대화 판')
    expect(html).toContain('data-story-caption="1"')
    expect(KIND_LABEL.source_reader.name).toBe('Original Captions')
    expect(completionWording({ completedUnitCount: 2, unitCount: 2, completed: true }, 'adapted_full_work', 'complete_work', 'source_reader')?.text).toBe('이 부분 읽기 완료')
  })
})
