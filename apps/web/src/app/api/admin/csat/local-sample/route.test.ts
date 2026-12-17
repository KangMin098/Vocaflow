// apps/web/src/app/api/admin/csat/local-sample/route.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ guard: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
import { POST } from './route'

const volumes = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/textbook/everyen-sample-content.json'), 'utf8')).volumes
const post = (body: unknown, headers: Record<string, string> = {}) => new NextRequest('http://localhost/api/admin/csat/local-sample', {
  method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
})
beforeEach(() => { mocks.guard.mockResolvedValue({ id: 'reviewer', role: 'admin' }) })
describe('private local sample boundary', () => {
  it('enforces actual admin guard, same origin, content type and payload size', async () => {
    const body = { action: 'preview', volume: volumes[0] }
    mocks.guard.mockResolvedValueOnce(NextResponse.json({}, { status: 403 }))
    expect((await POST(post(body))).status).toBe(403)
    expect((await POST(post(body, { origin: 'http://other' }))).status).toBe(403)
    expect((await POST(post(body, { 'content-type': 'text/plain' }))).status).toBe(415)
    expect((await POST(post({ ...body, pad: '가'.repeat(200001) }))).status).toBe(413)
  })
  it('returns validated answer-free learner projection and explicit unapproved local scope', async () => {
    for (const volume of volumes) {
      const response = await POST(post({ action: 'preview', volume }))
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      const result = await response.json()
      expect(result.scope).toMatchObject({ review: 'not_approved', app_supply: false, database_writes: false })
      for (const activity of result.activities) {
        expect(activity).not.toHaveProperty('answer')
        expect(activity).not.toHaveProperty('explanation')
        expect(activity).not.toHaveProperty('evidence_quotes')
      }
      for (const a of volume.activities) expect(result.student_html).not.toContain(a.explanation.interpretation)
      volume.activities.forEach((a: { id: string; type: string; answer: string }, index: number) => {
        if (a.type !== 'blank_word') return
        const studentActivity = result.activities[index]
        expect(studentActivity.passage).not.toMatch(new RegExp(`\\b${a.answer}\\b`, 'i'))
        const section = result.student_html.split(`data-activity="activity-${index + 1}"`)[1].split('</section>')[0]
        expect(section).not.toMatch(new RegExp(`\\b${a.answer}\\b`, 'i'))
        // Every retrieval follows instruction. Reveal the word only in its earlier teaching context.
        const prior = result.activities.slice(0, index)
        expect(prior.some((item: {choices:string[];stem:string}) =>
          item.choices.length === 5 && new RegExp(`\\b${a.answer}s?\\b`, 'i').test(item.stem))).toBe(true)
        expect(result.student_html.split('</section>').slice(index).join('')).not.toMatch(new RegExp(`\\b${a.answer}\\b`, 'i'))
        expect(result.teacher_html).toContain(a.answer)
      })
    }
  })
  it('rejects malformed/forged types rather than trusting JSON claims', async () => {
    for (const change of [{ activities: [{}] }, { approved: true }, { activities: null }, { series: 'unknown' }]) {
      expect((await POST(post({ action: 'preview', volume: { ...volumes[0], ...change } }))).status).toBe(422)
    }
    expect((await POST(post({ action: 'publish', volume: volumes[0] }))).status).toBe(400)
  })
  it('binds feedback to exact volume hash and returns only the answered activity', async () => {
    const volume = volumes[0]
    const { digest } = await (await POST(post({ action: 'preview', volume }))).json()
    const body = { action: 'feedback', volume, digest, activity_id: 'activity-1', response: volume.activities[0].answer }
    const result = await (await POST(post(body))).json()
    expect(result.correct).toBe(true)
    expect(result.activity_id).toBe('activity-1')
    expect(JSON.stringify(result)).not.toContain(volume.activities[1].explanation.interpretation)
    expect((await POST(post({ ...body, volume: { ...volume, goal: 'changed' } }))).status).toBe(409)
    expect((await POST(post({ ...body, response: '6' }))).status).toBe(400)
    expect((await POST(post({ ...body, activity_id: 'absent' }))).status).toBe(400)
    const recallVolume = volumes[1]
    const preview = await (await POST(post({ action: 'preview', volume: recallVolume }))).json()
    const recall = recallVolume.activities[2]
    expect(await (await POST(post({ ...body, volume: recallVolume, digest: preview.digest, activity_id: 'activity-3', response: recall.answer }))).json()).toMatchObject({ correct: true })
  })
})
