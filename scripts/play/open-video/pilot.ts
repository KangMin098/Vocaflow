// scripts/play/open-video/pilot.ts
//
// **열린 영상 수업 파일럿 진행기 — 개발 제작·검수 계정으로 후보 등록부터 발행까지.**
//
// 한 단계씩 실행하고, 단계마다 work/<slug>/pilot-<단계>.json 수령증을 남긴다(있으면 그 단계를 다시 하지 않는다).
//   prepare   pilots/<slug>.json + work/<slug>/receipt.json → work/<slug>/candidate.json · draft.json (DB 없음 · 형식 검증)
//   register  제작 계정: 후보 등록 → 권리 관문(screen)                       → pilot-register.json
//   approve   검수 계정: Codex 후보 판정 approve·fit 일 때만 후보 승인     → pilot-approve.json
//   lesson    제작 계정: 수업 개정 등록(초안 SHA = Codex 가 본 초안 SHA)    → pilot-lesson.json
//   review    검수 계정: Codex 수업 판정 approve 일 때만 검수 통과(ai_review) → pilot-review.json
//   publish   검수 계정: 발행(파일 존재·결속은 서버가 다시 확인)           → pilot-publish.json
// 쓰기 단계는 --commit 이 있어야 DB 에 쓴다(없으면 무엇을 할지만 출력).
//
// 계정: 중앙 개발 검수 계정(VFC_STORY_DEV_PRODUCER = curator · VFC_STORY_DEV_REVIEWER = admin)으로 실제 로그인해
// 신원·역할을 확인한 뒤, 관리자 API 와 같은 서버 함수를 그 계정 ID 로 부른다(서비스 키는 서버 함수의 저장 경로에만).
// 비밀값은 출력하지 않는다. 개발 프로젝트(jajenrevcbmrpaliomxv) 외에는 멈춘다.
// Codex 판정은 AI 검수(ai_review)로만 기록한다 — 사람 검수로 바꿔 적지 않는다.
//
// 실행(apps/web 에서): pnpm exec tsx --conditions=react-server ../../scripts/play/open-video/pilot.ts <단계> --slug ov-... [--commit]

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'

import { createClient } from '@supabase/supabase-js'

const REPO = resolve(__dirname, '../../..')
const DEV_HOST = 'jajenrevcbmrpaliomxv.supabase.co'
const COHORT = 'lcp-story-dev-e2e-20261026-01'
const STEPS = ['prepare', 'register', 'approve', 'lesson', 'review', 'publish'] as const
type Step = (typeof STEPS)[number]

const step = process.argv[2] as Step
const argOf = (key: string) => { const i = process.argv.indexOf(key); return i >= 0 ? process.argv[i + 1] : undefined }
const slug = argOf('--slug') ?? ''
const commit = process.argv.includes('--commit')
assert(STEPS.includes(step), `단계: ${STEPS.join(' | ')}`)
assert(/^ov-[a-z0-9][a-z0-9-]{1,58}$/.test(slug), '--slug ov-... 가 필요합니다')

const work = resolve(REPO, 'scripts/play/open-video/work', slug)
const pilotFile = resolve(REPO, 'scripts/play/open-video/pilots', `${slug}.json`)
const sha256 = (v: string | Buffer) => createHash('sha256').update(v).digest('hex')
const readJson = <T = any>(file: string): T => JSON.parse(readFileSync(file, 'utf8'))
const at = (name: string) => resolve(work, name)
function writeReceipt(name: string, value: unknown) {
  writeFileSync(at(name), `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' })
  console.log(JSON.stringify({ wrote: `work/${slug}/${name}`, ...((value as object) ?? {}) }, null, 2))
}
function once(name: string) {
  if (existsSync(at(name))) { console.log(`${name} 가 이미 있습니다 — 이 단계는 끝났습니다(다시 하려면 내용을 확인한 뒤 직접 옮기세요).`); process.exit(0) }
}

// ─── 환경(비밀값 출력 금지) ─────────────────────────────────────
const config = parseEnv(readFileSync(resolve(REPO, 'apps/web/.env.local'), 'utf8'))
const credentials = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8'))
function env() {
  assert(new URL(config.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname === DEV_HOST, '개발 프로젝트가 아닙니다')
  assert(credentials.VFC_STORY_DEV_COHORT === COHORT, '개발 검수 계정 묶음이 다릅니다')
  process.env.NEXT_PUBLIC_SUPABASE_URL = config.NEXT_PUBLIC_SUPABASE_URL
  process.env.SUPABASE_SERVICE_ROLE_KEY = config.SUPABASE_SERVICE_ROLE_KEY
  assert(process.env.SUPABASE_SERVICE_ROLE_KEY, '서버 저장 키가 없습니다')
}

type Role = 'PRODUCER' | 'REVIEWER'
/** 실제 비밀번호 로그인 → 신원·역할·활성 확인 → 계정 ID. 끝나면 로그아웃. */
async function signedIn<T>(role: Role, expected: 'curator' | 'admin', fn: (userId: string) => Promise<T>): Promise<T> {
  const prefix = `VFC_STORY_DEV_${role}`
  const client = createClient(config.NEXT_PUBLIC_SUPABASE_URL!, config.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data, error } = await client.auth.signInWithPassword({ email: credentials[`${prefix}_EMAIL`]!, password: credentials[`${prefix}_PASSWORD`]! })
    if (error || !data.user) throw new Error(`${role} 로그인 실패(${error?.code ?? 'no user'})`)
    assert(data.user.id === credentials[`${prefix}_USER_ID`], `${role} 신원이 기록과 다릅니다`)
    const profile = await client.from('user_profiles').select('role,status').eq('user_id', data.user.id).maybeSingle()
    if (profile.error || !profile.data) throw new Error(`${role} 역할을 읽지 못했습니다`)
    assert(profile.data.role === expected, `${role} 역할이 ${expected} 가 아닙니다`)
    assert(profile.data.status !== 'suspended' && profile.data.status !== 'deleted', `${role} 계정이 정지 상태입니다`)
    return await fn(data.user.id)
  } finally { await client.auth.signOut({ scope: 'local' }) }
}

/** Codex 판정 — 지금 파일 SHA 와 Codex 가 본 SHA 가 같아야 쓴다. */
function codexReview() {
  const file = at('codex-review.json')
  assert(existsSync(file), 'work/<slug>/codex-review.json 이 없습니다 — codex-review.mjs --execute 를 먼저 실행하세요')
  const review = readJson(file)
  assert(typeof review.reviewer_model === 'string' && /codex|gpt/i.test(review.reviewer_model), 'Codex 검수 결과가 아닙니다')
  assert(review.draftSha256 === sha256(readFileSync(at('draft.json'), 'utf8')), 'Codex 가 본 수업 초안과 지금 초안이 다릅니다 — 다시 검수하세요')
  assert(review.candidateSha256 === sha256(readFileSync(at('candidate.json'), 'utf8')), 'Codex 가 본 후보 기록과 지금 기록이 다릅니다 — 다시 검수하세요')
  return review
}

async function main() {
  const pilot = readJson(pilotFile)
  assert(pilot.slug === slug, 'pilots 파일의 slug 가 다릅니다')

  if (step === 'prepare') {
    const { validateLessonDraft } = await import('../../../apps/web/src/lib/play-video-sources/lesson')
    const { normalizeCandidateInput, evaluateGates } = await import('../../../apps/web/src/lib/play-video-sources/model')
    const { PLAY_VIDEO_SOURCES } = await import('../../../apps/web/src/lib/play-video-sources/registry')
    const receipt = readJson(at('receipt.json'))
    assert(receipt.original.url === pilot.officialDownload, '받은 원본 주소가 파일럿 정의의 공식 주소와 다릅니다')
    const sourceId = pilot.candidate.sourceId as keyof typeof PLAY_VIDEO_SOURCES
    const source = PLAY_VIDEO_SOURCES[sourceId]
    assert(source, `레지스트리에 없는 원천입니다: ${String(sourceId)}`)
    // 권리 확인 — Blender 파일럿(첫 4편)은 원천 공통 근거(공식 다운로드·CC BY 엔딩 카드)로 전 항목을 확인했다.
    // 다른 원천은 항목마다 확인 근거 문장을 rightsEvidence 에 적어야 그 항목을 확인으로 친다(빈 근거로 관문을 통과시키지 않는다).
    const evidence: Record<string, string> = pilot.rightsEvidence && typeof pilot.rightsEvidence === 'object' ? pilot.rightsEvidence : {}
    if (sourceId !== 'blender') {
      const missing = source.rightsChecks.filter(c => typeof evidence[c.id] !== 'string' || evidence[c.id].trim().length < 10).map(c => c.id)
      assert(missing.length === 0, `rightsEvidence 에 항목별 확인 근거(10자 이상)가 없습니다: ${missing.join(', ')}`)
    }
    const checks = Object.fromEntries(source.rightsChecks.map(c => [c.id, true]))
    const preserved = sourceId === 'blender'
      ? '영상 안의 제목 카드와 엔딩 크레디트(제작진·Blender/Blender Cloud 표시 포함)는 저작자가 공개한 원본 그대로 두고 자르거나 고치지 않는다 — 원작 표시 보존이며, 그 로고를 Play 의 이름·아이콘·썸네일·홍보에 쓰지 않는다(로고는 CC 범위 밖).'
      : `영상 안의 제목·크레디트 등 원작 표시는 원본 그대로 두고, ${source.name} 의 이름·로고·휘장을 Play 의 이름·아이콘·썸네일·홍보에 쓰거나 보증을 암시하지 않는다.`
    const note = [
      `공식 원본 ${pilot.officialWatch} · 파일 SHA-256 ${receipt.original.sha256}.`,
      `라이선스 근거: ${pilot.licenseBasis}`,
      ...(sourceId !== 'blender' ? [`권리 항목 근거: ${source.rightsChecks.map(c => `${c.id}=${evidence[c.id].trim()}`).join(' / ')}`] : []),
      `제작 계정 사전 확인(프레임 표본 ${pilot.producerPrecheck.framesChecked}장, 간격 ${pilot.producerPrecheck.intervalSec}s, 음성 미확인): 폭력·공포 ${pilot.producerPrecheck.violenceOrFear} — ${pilot.producerPrecheck.concerns.length}건 기록.`,
      `활용 범위: 전편을 원본 그대로 재생(720p 재인코딩)하고 그 위에 자막·멈춤 질문만 얹는다. ${preserved} Play 포스터는 영상 본편 장면에서 뽑는다.`,
    ].join(' ')
    assert(note.length <= 2000, `후보 메모가 2000자를 넘습니다(${note.length}자) — 근거 문장을 줄이세요(잘린 메모는 근거가 사라진다)`)
    const candidate = { ...pilot.candidate, rightsChecks: checks, note }
    const normalized = normalizeCandidateInput(candidate)
    const gates = evaluateGates(normalized)
    assert(gates.rights.ok && gates.kids.ok, `관문 미통과: ${[...gates.rights.issues, ...gates.kids.issues].join(' / ')}`)
    const { frames: _f, frameStepSec: _s, contactSheets: _c, sheetLabels: _l, encode: _e, createdAt: _t, source: _so, slug: _sl, ...media } = receipt
    const draft = validateLessonDraft({ slug, titleKo: pilot.titleKo, media, cues: pilot.cues, credits: candidate.attribution })
    // 승인·수업 등록 뒤에는 바꾸지 않는다(검수한 내용과 등록한 내용이 갈라진다). 그 전에는 고친 정의로 다시 만든다.
    const locked = { 'candidate.json': 'pilot-approve.json', 'draft.json': 'pilot-lesson.json' } as const
    for (const [name, value] of [['candidate.json', candidate], ['draft.json', draft]] as const) {
      const text = `${JSON.stringify(value, null, 2)}\n`
      const changed = !existsSync(at(name)) || readFileSync(at(name), 'utf8') !== text
      if (changed && existsSync(at(locked[name]))) throw new Error(`${locked[name]} 이후라 ${name} 를 바꾸지 않습니다 — 새 개정은 수업 ID·절차를 새로 잡으세요`)
      if (changed) writeFileSync(at(name), text)
    }
    console.log(JSON.stringify({ prepared: slug, cues: draft.cues.length, stops: draft.cues.filter(c => c.stop).length, words: candidate.words.length, candidateSha256: sha256(readFileSync(at('candidate.json'), 'utf8')), draftSha256: sha256(readFileSync(at('draft.json'), 'utf8')) }, null, 2))
    return
  }

  env()
  const server = await import('../../../apps/web/src/lib/play-video-sources/server')
  const lessons = await import('../../../apps/web/src/lib/play-video-sources/lesson-server')
  const candidateInput = readJson(at('candidate.json'))
  const draft = readJson(at('draft.json'))

  const candidateFileSha = sha256(readFileSync(at('candidate.json'), 'utf8'))

  // 재실행 안전: 없으면 등록, 있으면 candidate.json 내용으로 고친다(권리 지문이 바뀌면 서버가 후보로 되돌린다) → 권리 관문.
  if (step === 'register') {
    if (existsSync(at('pilot-approve.json'))) { console.log('이미 승인된 파일럿입니다 — 후보를 다시 고치지 않습니다.'); return }
    if (!commit) { console.log(JSON.stringify({ plan: 'producer: create or update candidate → screen', externalId: candidateInput.externalId, candidateFileSha })); return }
    const result = await signedIn('PRODUCER', 'curator', async producerId => {
      const existing = (await server.listVideoSourceCandidates()).find(c => c.sourceId === candidateInput.sourceId && c.externalId === candidateInput.externalId)
      if (existing) assert(existing.createdBy === producerId, '이미 있는 후보를 다른 계정이 등록했습니다 — 이 파일럿으로 이어 쓰지 않습니다')
      const saved = existing ? await server.updateVideoSourceCandidate(existing.id, candidateInput, producerId) : await server.createVideoSourceCandidate(candidateInput, producerId)
      const screened = saved.status === 'candidate' ? await server.decideVideoSourceCandidate(saved.id, 'screen', producerId, null) : saved
      return { candidateId: screened.id, status: screened.status, rightsSha256: screened.rightsSha256, createdBy: producerId, candidateFileSha, updated: Boolean(existing) }
    })
    writeFileSync(at('pilot-register.json'), `${JSON.stringify(result, null, 2)}\n`)
    console.log(JSON.stringify({ wrote: `work/${slug}/pilot-register.json`, ...result }, null, 2))
    return
  }

  const registered = readJson(at('pilot-register.json'))
  assert(registered.candidateFileSha === candidateFileSha, 'DB 후보가 지금 candidate.json 과 다릅니다 — register 를 다시 실행하세요')

  if (step === 'approve') {
    once('pilot-approve.json')
    const review = codexReview()
    const c = review.candidate
    assert(c.verdict === 'approve' && c.kidFit === 'fit' && c.violenceOrFear !== 'significant', `Codex 후보 판정이 승인 조건이 아닙니다(verdict ${c.verdict} · kidFit ${c.kidFit} · violence ${c.violenceOrFear})`)
    // 제작 점검이 표시한 민감 구간(producerPrecheck.focus "a-b:이름")은 검수자가 촘촘한 프레임으로 실제로 봐야 승인 근거가 된다.
    const wanted: string[] = Array.isArray(pilot.producerPrecheck?.focus) ? pilot.producerPrecheck.focus : []
    const seen: { from: number; to: number }[] = Array.isArray(review.focus) ? review.focus : []
    const missing = wanted.filter(w => { const [a, b] = w.split(':')[0].split('-').map(Number); return !seen.some(s => s.from <= a && s.to >= b) })
    assert(missing.length === 0, `Codex 가 제작 점검의 민감 구간을 보지 않았습니다(${missing.join(', ')}) — codex-review.mjs --focus "${wanted.join(',')}" 로 다시 검수하세요`)
    const reason = `AI 독립 검수(ai_review · codex · 세션 ${review.reviewer_session}) 후보 승인 — 프레임 표본 ${review.framesChecked}칸 확인${seen.length ? `(민감 구간 ${seen.length}곳 촘촘히)` : ''}, 폭력·공포 ${c.violenceOrFear}, 음성 미확인. 권리: ${candidateInput.license} · 로고 제외 · 엔딩 크레디트 유지. 사람 검수 아님.`
    if (!commit) { console.log(JSON.stringify({ plan: 'reviewer: approve candidate', reason })); return }
    const result = await signedIn('REVIEWER', 'admin', async reviewerId => {
      assert(reviewerId !== registered.createdBy, '검수 계정이 제작 계정과 같습니다')
      const approved = await server.decideVideoSourceCandidate(registered.candidateId, 'approve', reviewerId, reason)
      return { candidateId: approved.id, status: approved.status, approvedSha256: approved.approvedSha256, reviewedBy: reviewerId, codexSession: review.reviewer_session, review: 'ai_review(codex) — not human' }
    })
    writeReceipt('pilot-approve.json', result)
    return
  }

  if (step === 'lesson') {
    once('pilot-lesson.json')
    const review = codexReview()
    assert(review.lesson.verdict === 'approve', `Codex 수업 판정이 ${review.lesson.verdict} 입니다 — 초안을 고치고 다시 검수하세요`)
    if (!commit) { console.log(JSON.stringify({ plan: 'producer: create lesson revision', slug })); return }
    const result = await signedIn('PRODUCER', 'curator', async producerId => {
      const created = await lessons.createLessonRevision(draft, registered.candidateId, producerId)
      return { lessonId: created.id, revision: created.revision, status: created.status, lessonSha256: created.lessonSha256, draftSha256: review.draftSha256 }
    })
    writeReceipt('pilot-lesson.json', result)
    return
  }

  const lesson = readJson(at('pilot-lesson.json'))

  if (step === 'review') {
    once('pilot-review.json')
    const review = codexReview()
    assert(review.lesson.verdict === 'approve' && review.draftSha256 === lesson.draftSha256, 'Codex 수업 판정이 이 개정에 대한 approve 가 아닙니다')
    const checks = [
      ...review.candidate.checks, ...review.lesson.checks,
      `Codex 세션 ${review.reviewer_session} · 입력 SHA ${String(review.inputSha).slice(0, 16)}`,
      '프레임 표본(contact sheet)만 확인 — 음성·사이 장면은 확인하지 않음',
    ].map((s: string) => s.trim().slice(0, 200)).filter((s: string) => s.length >= 2).slice(0, 30)
    const note = `AI 독립 검수(codex, 제작 모델과 다른 모델·세션) 결과 approve. 자막·멈춤 질문을 프레임 표본 ${review.framesChecked}칸과 대조했다. 사람 검수가 아니며 학습 효과는 검증하지 않았다.`
    if (!commit) { console.log(JSON.stringify({ plan: 'reviewer: approve lesson', checks: checks.length, note })); return }
    const result = await signedIn('REVIEWER', 'admin', async reviewerId => {
      const reviewed = await lessons.reviewLesson(lesson.lessonId, 'approve', reviewerId, note, { kind: 'ai_review', model: `codex-cli · ${review.reviewer_model}`.slice(0, 80), checks, framesChecked: review.framesChecked })
      return { lessonId: reviewed.id, status: reviewed.status, reviewedBy: reviewerId, evidence: 'ai_review(codex)' }
    })
    writeReceipt('pilot-review.json', result)
    return
  }

  if (step === 'publish') {
    once('pilot-publish.json')
    readJson(at('pilot-review.json'))
    assert(existsSync(at('upload.json')), 'work/<slug>/upload.json 이 없습니다 — intake.ts --commit 으로 파일을 먼저 올리세요')
    if (!commit) { console.log(JSON.stringify({ plan: 'reviewer: publish lesson', lessonId: lesson.lessonId })); return }
    const result = await signedIn('REVIEWER', 'admin', async reviewerId => {
      const published = await lessons.publishLesson(lesson.lessonId, reviewerId)
      return { lessonId: published.id, status: published.status, publishedBy: reviewerId, revision: published.revision }
    })
    writeReceipt('pilot-publish.json', result)
  }
}

main().catch(error => { console.error(JSON.stringify({ step, slug, error: error instanceof Error ? error.message : String(error) })); process.exitCode = 1 })
