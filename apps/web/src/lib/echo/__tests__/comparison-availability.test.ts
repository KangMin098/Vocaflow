// apps/web/src/lib/echo/__tests__/comparison-availability.test.ts
import { expect, it } from 'vitest'
import { comparisonAvailability, compareContours } from '../dtw-comparator'
import type { PitchContour } from '../pitch-extractor'

const contour = (frequencies: number[], energies = frequencies.map(() => 1), timestamps = frequencies.map((_, i) => i * 32)): PitchContour => ({ frequencies, energies, timestamps, sampleRate: 16000, durationMs: timestamps.length ? timestamps[timestamps.length - 1] + 32 : 0 })
const voiced = (count: number) => contour(Array.from({ length: count }, () => 180))
it.each([0, 3, 4].flatMap(reference => [0, 3, 4].map(user => [reference, user])))('reference%s/user%s require four voiced frames on BOTH sides', (reference, user) => {
  expect(comparisonAvailability(voiced(reference), voiced(user))).toEqual({ available: reference >= 4 && user >= 4, referenceVoicedFrames: reference, userVoicedFrames: user })
})
it('uses strict50<f<800 and does not count silence/boundaries/nonfinite frequencies', () => {
  const boundary = contour([0, 50, 800, 801, Number.NaN, Number.POSITIVE_INFINITY, 49, 180, 200, 220])
  expect(comparisonAvailability(boundary, voiced(4))).toEqual({ available: false, referenceVoicedFrames: 3, userVoicedFrames: 4 })
  expect(comparisonAvailability(contour([50.001, 799.999, 51, 799]), voiced(4)).available).toBe(true)
})
it('retains legacy zero sentinel but distinguishes a genuine valid poor zero', () => {
  const reference = contour([51, 799, 51, 799], [1, 1, 1, 0.001], [0, 32, 64, 96])
  const poor = contour([200, 200, 200, 200], [0.001, 0.001, 0.001, 1], [0, 320, 640, 960])
  const zero = { pitch: 0, energy: 0, timing: 0, overall: 0 }
  expect(compareContours(reference, voiced(3))).toEqual(zero)
  expect(comparisonAvailability(reference, voiced(3)).available).toBe(false)
  expect(compareContours(reference, poor)).toEqual(zero)
  expect(comparisonAvailability(reference, poor).available).toBe(true)
})
it('preserves valid normal scoring and leaves input contours untouched', () => {
  const reference = contour([150, 180, 210, 180, 150]), user = structuredClone(reference), before = JSON.stringify([reference, user])
  expect(comparisonAvailability(reference, user).available).toBe(true)
  expect(compareContours(reference, user)).toEqual({ pitch: 100, energy: 100, timing: 100, overall: 100 })
  expect(JSON.stringify([reference, user])).toBe(before)
})
