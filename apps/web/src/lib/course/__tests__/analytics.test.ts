// apps/web/src/lib/course/__tests__/analytics.test.ts
import { expect, it } from 'vitest'
import { ALLOWED_EVENTS, kidsPropsValid } from '@/lib/analytics/events'

it('allows course entry and action only with closed properties', () => {
  expect(ALLOWED_EVENTS).toContain('course_viewed')
  expect(ALLOWED_EVENTS).toContain('course_action')
  expect(kidsPropsValid('course_viewed', { enrolled: true, priority: 'plan' })).toBe(true)
  expect(kidsPropsValid('course_action', { action: 'pause', budget: 40 })).toBe(true)
  expect(kidsPropsValid('course_viewed', { enrolled: 'yes', priority: 'plan' })).toBe(false)
  expect(kidsPropsValid('course_viewed', { enrolled: true, priority: 'my-course' })).toBe(false)
  expect(kidsPropsValid('course_action', { action: 'custom', budget: 40 })).toBe(false)
  expect(kidsPropsValid('course_action', { action: 'open', budget: '40' })).toBe(false)
  expect(kidsPropsValid('course_action', { action: 'open', budget: 35 })).toBe(false)
  expect(kidsPropsValid('course_action', { action: 'open', budget: 20, course_id: 'private' })).toBe(false)
})

it('preserves Kids validation and ignores unrelated events', () => {
  expect(kidsPropsValid('kids_viewed', { surface: 'home' })).toBe(true)
  expect(kidsPropsValid('kids_action', { action: 'listen', activity: 'book' })).toBe(true)
  for (const action of ['room_open', 'room_buy', 'room_equip', 'guardian_report', 'guardian_limit']) expect(kidsPropsValid('kids_action', { action, activity: 'none' })).toBe(true)
  expect(kidsPropsValid('kids_action', { action: 'room_buy', activity: 'none', childId: 'private' })).toBe(false)
  expect(kidsPropsValid('kids_action', { action: 'listen', activity: 'book', name: 'child' })).toBe(false)
  for (const action of ['device_open', 'device_sound', 'device_record', 'device_replay', 'device_install']) {
    expect(kidsPropsValid('kids_action', { action, activity: 'none' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action, activity: 'none', recording: 'blob:private' })).toBe(false)
  }
  expect(kidsPropsValid('hub_viewed', {})).toBeNull()
})

it('allows progress entry and interactions without private identifiers', () => {
  expect(ALLOWED_EVENTS).not.toContain('course_progress_viewed')
  expect(ALLOWED_EVENTS).not.toContain('course_progress_action')
  expect(kidsPropsValid('course_viewed', { surface: 'growth', enrolled: true })).toBe(true)
  expect(kidsPropsValid('course_action', { surface: 'map', action: 'unit' })).toBe(true)
  expect(kidsPropsValid('course_action', { surface: 'map', action: 'unit', childId: 'private' })).toBe(false)
  expect(kidsPropsValid('course_viewed', { surface: 'other', enrolled: true })).toBe(false)
  expect(kidsPropsValid('course_action', { surface: 'growth', action: 'arbitrary' })).toBe(false)
})
