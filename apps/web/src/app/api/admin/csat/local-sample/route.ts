// apps/web/src/app/api/admin/csat/local-sample/route.ts
// Authenticated private prototype only; no source eligibility, review approval or DB writes.
import { createHash } from 'node:crypto'

import { NextRequest, NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { canonicalJson } from '@/lib/csat/map/v62/canonical-json'
import { buildQuality } from '@/lib/textbook/quality-package'
import { parseLocalSample, renderLocalSample, sampleIntroduction, studentSamplePassage } from '@/lib/textbook/local-sample'

export const dynamic = 'force-dynamic'
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export async function POST(req: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: '요청 출처를 확인할 수 없습니다.' }, 403)
  if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'JSON 요청이 필요합니다.' }, 415)
  const raw = await req.text()
  if (Buffer.byteLength(raw, 'utf8') > 600000) return json({ error: '요청 본문이 너무 큽니다.' }, 413)
  try {
    const body: unknown = JSON.parse(raw)
    if (!obj(body) || !['preview', 'feedback'].includes(String(body.action)) || Object.keys(body).some((k) => !['action', 'volume', 'digest', 'activity_id', 'response'].includes(k))) return json({ error: 'sample_request_shape' }, 400)
    if (body.action === 'preview' && Object.keys(body).sort().join() !== 'action,volume') return json({ error: 'sample_request_shape' }, 400)
    if (body.action === 'feedback' && Object.keys(body).sort().join() !== 'action,activity_id,digest,response,volume') return json({ error: 'sample_request_shape' }, 400)
    const volume = parseLocalSample(body.volume)
    const digest = createHash('sha256').update(canonicalJson(volume)).digest('hex')
    const scope = { local_private_only: true, rights: 'uploader_statement_unverified', review: 'not_approved', app_supply: false, mastery_recorded: false, database_writes: false }
    if (body.action === 'preview') return json({ status: 'ok', digest, scope, quality:buildQuality(volume), introduction: sampleIntroduction(volume), student_html: renderLocalSample(volume, 'student'), teacher_html: renderLocalSample(volume, 'teacher'),
      activities: volume.activities.map((a, index) => ({ id: `activity-${index + 1}`, title: a.title, stem: a.stem, passage: studentSamplePassage(volume, a), choices: a.choices })) })
    if (body.digest !== digest) return json({ error: 'sample_changed' }, 409)
    const activity = volume.activities.find((_, index) => `activity-${index + 1}` === body.activity_id)
    if (!activity || typeof body.response !== 'string' || body.response.length > 100 || (activity.choices.length ? !/^[1-5]$/.test(body.response) : !body.response.trim())) return json({ error: 'sample_response_invalid' }, 400)
    return json({ status: 'ok', digest, scope, activity_id: body.activity_id, correct: body.response.trim() === activity.answer,
      answer: activity.answer, evidence_quotes: activity.evidence_quotes, explanation: activity.explanation })
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'sample_json_invalid' }, 400)
    return json({ error: 'sample_invalid' }, 422)
  }
}
