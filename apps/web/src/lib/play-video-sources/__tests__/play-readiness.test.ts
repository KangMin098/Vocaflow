// apps/web/src/lib/play-video-sources/__tests__/play-readiness.test.ts
import { describe, expect, it } from 'vitest'

import { PLAY_OUTLETS, assessStarter, outletsForUse, sourceReadiness, type PlayInventory } from '../play-readiness'
import { PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS, type StarterItem } from '../registry'

const inventory: PlayInventory = {
  lessonsPublished: { blender: 4, nasa: 2 },
  servedCandidates: ['blender:blender-caminandes-2', 'blender:blender-caminandes-3', 'blender:blender-daily-dweebs', 'blender:blender-wing-it'],
  storyweaver: { booksPublished: 20, booksReady: 26, booksV01: 0, catalogTotal: 19828, catalogEmergent: 2856, catalogLevel1: 5331, catalogImported: 50 },
  editionsByStatus: { in_review: 1 },
  bundlesByStatus: { approved: 1 },
}

const starter = (sourceId: keyof typeof PLAY_VIDEO_SOURCES, externalId: string) => {
  const found = PLAY_VIDEO_SOURCES[sourceId].starters.find(s => s.externalId === externalId)
  if (!found) throw new Error(`no starter ${externalId}`)
  return found
}

describe('registry ↔ outlets', () => {
  it('connects every source to at least one known outlet, without duplicates', () => {
    for (const id of PLAY_VIDEO_SOURCE_IDS) {
      const outlets = PLAY_VIDEO_SOURCES[id].playOutlets
      expect(outlets.length).toBeGreaterThan(0)
      expect(new Set(outlets).size).toBe(outlets.length)
      for (const o of outlets) expect(PLAY_OUTLETS[o]).toBeDefined()
    }
  })

  it('dates every starter review and keeps the reason in the note', () => {
    for (const id of PLAY_VIDEO_SOURCE_IDS) for (const s of PLAY_VIDEO_SOURCES[id].starters) {
      if (!s.review) continue
      expect(s.review.on).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(s.kidNote.length).toBeGreaterThan(8)
    }
  })
})

describe('sourceReadiness', () => {
  it('separates serving, ready, blocked and tool-waiting sources', () => {
    const state = (id: keyof typeof PLAY_VIDEO_SOURCES) => sourceReadiness(PLAY_VIDEO_SOURCES[id], inventory).state
    expect(state('blender')).toBe('serving')
    expect(state('nasa')).toBe('serving')
    expect(state('storyweaver')).toBe('serving')
    expect(state('voa')).toBe('blocked')
    expect(state('bookdash')).toBe('blocked')
    expect(state('smithsonian')).toBe('needs_tool')
    expect(state('pexels')).toBe('needs_tool')
  })

  it('counts StoryWeaver original books as served and says what blocks VOA', () => {
    expect(sourceReadiness(PLAY_VIDEO_SOURCES.storyweaver, inventory).served).toBe(20)
    expect(sourceReadiness(PLAY_VIDEO_SOURCES.voa, inventory).next).toContain('voa_own')
  })

  it('without an inventory, a source with a live outlet is ready but nothing is served', () => {
    const r = sourceReadiness(PLAY_VIDEO_SOURCES.blender, null)
    expect(r).toMatchObject({ state: 'ready', served: 0 })
  })
})

describe('outletsForUse', () => {
  it('maps use modes to the outlets the source actually feeds', () => {
    expect(outletsForUse(PLAY_VIDEO_SOURCES.blender, 'overlay')).toEqual(['open_video_lesson'])
    expect(outletsForUse(PLAY_VIDEO_SOURCES.storyweaver, 'remake')).toEqual(['original_book', 'play_edition', 'moving_storybook'])
    expect(outletsForUse(PLAY_VIDEO_SOURCES.bookdash, 'remake')).toEqual(['moving_storybook'])
    expect(outletsForUse(PLAY_VIDEO_SOURCES.pexels, 'footage')).toEqual(['scene_footage'])
    expect(outletsForUse(PLAY_VIDEO_SOURCES.pexels, 'overlay')).toEqual([])
  })
})

describe('assessStarter', () => {
  it('reports a served starter as serving', () => {
    expect(assessStarter(PLAY_VIDEO_SOURCES.blender, starter('blender', 'blender-wing-it'), inventory).decision).toBe('serving')
  })

  it('excludes starters judged unfit for children', () => {
    for (const id of ['blender-spring', 'blender-big-buck-bunny', 'blender-singularity', 'blender-caminandes-1', 'blender-glass-half']) {
      const a = assessStarter(PLAY_VIDEO_SOURCES.blender, starter('blender', id), inventory)
      expect(a.decision).toBe('exclude')
      expect(a.checks.find(c => c.id === 'kid')?.level).toBe('fail')
    }
  })

  it('holds every VOA starter while the source is blocked, even unreviewed ones', () => {
    for (const s of PLAY_VIDEO_SOURCES.voa.starters) {
      const a = assessStarter(PLAY_VIDEO_SOURCES.voa, s, inventory)
      expect(a.decision).toBe('hold')
      expect(a.checks.find(c => c.id === 'rights')?.level).toBe('fail')
    }
  })

  it('asks for review when rights and an outlet are there but the child check is not done', () => {
    const a = assessStarter(PLAY_VIDEO_SOURCES.blender, starter('blender', 'blender-hero'), inventory)
    expect(a.decision).toBe('review')
    expect(a.next).toContain('아이 적합')
  })

  it('proceeds with a fit starter on a live outlet that is not served yet', () => {
    const fit: StarterItem = { ...starter('blender', 'blender-hero'), externalId: 'blender-new-fit', review: { verdict: 'fit', on: '2026-12-13' } }
    expect(assessStarter(PLAY_VIDEO_SOURCES.blender, fit, inventory).decision).toBe('proceed')
  })

  it('holds footage starters until the scene outlet has a tool', () => {
    const a = assessStarter(PLAY_VIDEO_SOURCES.pexels, PLAY_VIDEO_SOURCES.pexels.starters[0], inventory)
    expect(a.decision).toBe('hold')
    expect(a.checks.find(c => c.id === 'outlet')?.level).toBe('warn')
  })

  it('sends StoryWeaver book starters to the live book outlets', () => {
    const a = assessStarter(PLAY_VIDEO_SOURCES.storyweaver, PLAY_VIDEO_SOURCES.storyweaver.starters[0], inventory)
    expect(a.checks.find(c => c.id === 'outlet')).toMatchObject({ level: 'pass', note: '원작 그림책 · Play 판 · 책 꾸러미' })
    expect(a.decision).toBe('review')
  })

  it('excludes a starter whose license the source does not allow', () => {
    const bad: StarterItem = { ...PLAY_VIDEO_SOURCES.storyweaver.starters[0], license: 'CC-BY-NC-4.0' }
    expect(assessStarter(PLAY_VIDEO_SOURCES.storyweaver, bad, inventory).decision).toBe('exclude')
  })

  it('does not claim progress without an inventory', () => {
    const a = assessStarter(PLAY_VIDEO_SOURCES.blender, starter('blender', 'blender-wing-it'), null)
    expect(a.decision).toBe('proceed')
    expect(a.checks.find(c => c.id === 'progress')?.note).toBe('재고 미집계')
  })
})
