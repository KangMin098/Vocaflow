// apps/web/src/lib/analytics/__tests__/play-expansion-events.test.ts
import { describe, expect, it } from 'vitest'
import { isSafeProps, kidsPropsValid } from '../events'

describe('Play expansion event privacy boundary', () => {
  it.each(['save', 'assemble', 'review', 'preview', 'publish', 'withdraw', 'media_requests', 'age_band', 'story_request', 'story_intake'])('accepts closed factory interaction %s under the existing event', adminInteraction => {
    expect(isSafeProps({ screen: 'other', group: 'app', known: false, adminInteraction })).toBe(true)
    expect(isSafeProps({ screen: 'other', group: 'app', known: false, adminInteraction: 'private_free_text' })).toBe(false)
  })
  it.each(['listen', 'trace', 'initial', 'repeat', 'book', 'listen-order', 'listen-color', 'listen-find', 'sound-compare', 'listen-move', 'picture-card', 'picture-match', 'word-find', 'word-bingo', 'chant'])('accepts the closed published %s activity', activity => {
    expect(kidsPropsValid('kids_action', { action: 'advance', activity })).toBe(true)
  })
  it.each(['space_open', 'map_open', 'assessment_open', 'guardian_schedule', 'guardian_preview', 'guardian_accessibility', 'guardian_notifications', 'guardian_worksheets', 'guardian_export', 'magazine_open', 'magazine_select', 'chant_select', 'story_select', 'free_choice_open', 'free_choice_select', 'challenge_open', 'challenge_complete', 'read_aloud_open', 'read_aloud_replay'])('accepts %s without adding child identifiers', action => {
    expect(kidsPropsValid('kids_action', { action, activity: 'none' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action, activity: 'none', childId: 'private' })).toBe(false)
  })
  it('rejects arbitrary activity, text, audio and new surfaces', () => {
    expect(kidsPropsValid('kids_action', { action: 'space_open', activity: 'spoken transcript' })).toBe(false)
    expect(kidsPropsValid('kids_action', { action: 'upload_voice', activity: 'none' })).toBe(false)
    expect(kidsPropsValid('kids_action', { action: 'space_open', activity: 'none', text: 'child voice' })).toBe(false)
    expect(kidsPropsValid('kids_viewed', { surface: 'theater' })).toBe(false)
    expect(kidsPropsValid('kids_viewed', { surface: 'home' })).toBe(true)
  })
})
