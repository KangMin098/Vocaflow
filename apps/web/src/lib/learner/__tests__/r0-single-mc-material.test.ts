// apps/web/src/lib/learner/__tests__/r0-single-mc-material.test.ts
//
// T-0368 서버 자료 목록 — 원본 입력(T-0361 · T-0365 · 허가 증거)과 대조하고, 공개 서술에 키가 없음을 확인한다.
// R0_FREEZE_OUT 을 주면 두 공개 서술과 서버 목록 요약(키 제외)을 그 폴더에 쓴다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  R0_MC_MATERIAL_IDS,
  R0_PUBLISHER_PERMISSION_EVIDENCE_SHA256,
  R0_QUALIFICATION_SHA256,
  R0_RUBRIC_REVISION_NAME,
  R0_RUBRIC_SHA256,
  lookupR0McManifest,
  promptSha,
  r0McPublicDescriptor,
  sourceRevision,
} from '../r0-single-mc-material'

const ROOT = path.resolve(__dirname, '../../../../../..')
const MAT = path.join(ROOT, 'output/claude-team/r0-paired-reading-material')
const PERMISSION = 'D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-grass-spread-qualification/primary-publisher-text-permission-20261101.json'
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'))

const T0361 = {
  'manifest.json': '1b52bdfc1d845f915596f18ae1b7ae901637f0ab36ae7b080ead125a2521213e',
  'learner-prompts.json': 'f3e7b4b4ce8c9f2f26c41313ebc3c104c72dc22e5eb0765bb5037f1e7099628a',
  'review-keys.json': '3ef10e37f94030ff12e934681d05eb84e0f786cdb1e9ccc9751c299cdb9dbe4b',
}

const prompts = readJson(path.join(MAT, 'learner-prompts.json'))
const rubric = readJson(path.join(MAT, 'qualification/rubric.json'))
const keys = readJson(path.join(MAT, 'review-keys.json'))
const manifest = readJson(path.join(MAT, 'manifest.json'))

describe('원본 입력 고정', () => {
  it('T-0361 세 파일 · T-0365 rubric/qualification sha 가 계약값과 같다', () => {
    for (const [f, h] of Object.entries(T0361)) expect(sha(fs.readFileSync(path.join(MAT, f)))).toBe(h)
    expect(sha(fs.readFileSync(path.join(MAT, 'qualification/rubric.json')))).toBe(R0_RUBRIC_SHA256)
    expect(sha(fs.readFileSync(path.join(MAT, 'qualification/qualification.json')))).toBe(R0_QUALIFICATION_SHA256)
    expect(rubric.rubric_revision).toBe(R0_RUBRIC_REVISION_NAME)
  })

  it.skipIf(!fs.existsSync(PERMISSION))('허가 증거 sha 12443fad… — 텍스트만 · 미디어 제외 · 저자 표기', () => {
    expect(sha(fs.readFileSync(PERMISSION))).toBe(R0_PUBLISHER_PERMISSION_EVIDENCE_SHA256)
    const p = readJson(PERMISSION)
    for (const it of p.items) expect(it.author_credit).toBe('Anna Matteo wrote this story for VOA Learning English')
  })
})

describe('두 항목 — 원본과 같은 지문 · 묻는 말 · 선택지 · 키 · 개정', () => {
  expect(R0_MC_MATERIAL_IDS).toEqual(['r0-grass-main-01', 'r0-spread-main-01'])
  R0_MC_MATERIAL_IDS.forEach((id, i) => {
    const p = prompts.items[i]
    const u = rubric.units[i]
    const ex = manifest.excerpts[u.unit_name]

    it(`${id}: 공개 서술 = 원본 표시 필드 · 계산된 개정`, async () => {
      const d = r0McPublicDescriptor(id)!
      expect(d.passage).toBe(p.passage)
      expect(d.stemKo).toBe(p.stem_en)
      expect(d.choices).toEqual(p.choices)
      expect(d.draftId).toBe(u.draft_id)
      expect(d.excerptId).toBe(u.excerpt_sha256_utf8)
      expect(sha(Buffer.from(d.passage, 'utf8'))).toBe(ex.excerpt_sha256_utf8)
      expect(sha(JSON.stringify(d.choices))).toBe(u.options_sha256)
      expect(d.sourceId).toBe(sourceRevision({ sourceArticleId: ex.source_article_id, sourceBodySha256: ex.source_body_sha256 }))
      expect(d.sourceId).not.toBe(d.materialId)
      expect(d.promptVersion).toBe(promptSha({ passage: p.passage, stem: p.stem_en, options: p.choices }))
      expect(d.rubricRevision).toBe(R0_RUBRIC_SHA256)
      expect(d.qualificationRevision).toBe(R0_QUALIFICATION_SHA256)
      expect(d.passage.split(/\s+/).filter(Boolean).length).toBe(ex.word_count)
    })

    it(`${id}: 서버 목록 = 같은 개정 · rubric 키 · 기본 HOLD`, async () => {
      const m = (await lookupR0McManifest(id))!
      const d = r0McPublicDescriptor(id)!
      expect(m.key).toBe(u.key)
      expect(m.key).toBe(keys.items[i].key)
      expect(m.revisions).toEqual({ draft: d.draftId, source: d.sourceId, excerpt: d.excerptId, prompt: d.promptVersion, rubric: d.rubricRevision })
      expect(m.contentHash).toBe(d.contentHash)
      expect(m.qualification).toEqual({ revision: R0_QUALIFICATION_SHA256, status: 'hold' })
      expect(m.optionCount).toBe(5)
      // T-0367 형식 검사: 개정 ≤64 · 해시 ≤128 · 자료 ID 소문자
      for (const v of Object.values(m.revisions)) expect(v).toMatch(/^[A-Za-z0-9._:-]{1,64}$/)
      expect(m.contentHash).toMatch(/^[A-Za-z0-9._:-]{1,128}$/)
      expect(m.materialId).toMatch(/^[a-z0-9][a-z0-9-]{0,79}$/)
    })

    it(`${id}: 공개 서술에 키 · 해설 · 근거 · 원문 제목/URL · 성공 플래그 · 미디어 없음`, () => {
      const d = r0McPublicDescriptor(id)!
      expect(Object.keys(d).sort()).toEqual([
        'attribution', 'choices', 'contentHash', 'draftId', 'excerptId', 'installation', 'materialId', 'materialStatus', 'passage',
        'personExposure', 'promptVersion', 'qualificationRevision', 'qualificationStatus', 'rubricRevision', 'schema', 'sourceId', 'stemKo',
      ])
      const json = JSON.stringify(d)
      expect(json).not.toMatch(/"key"|rationale|reason|quotes|correct|success|answer/i)
      expect(json).not.toContain(ex.source_title)
      expect(json).not.toContain(ex.source_url)
      expect(json).not.toContain(ex.source_article_id)
      expect(json).not.toMatch(/AP Photo|Reuters|AFP|\.jpg|\.png|\.mp3|audio|image/i)
      for (const opt of Object.values(keys.items[i].options) as Array<{ quotes: string[]; reason: string }>) {
        expect(json).not.toContain(opt.reason)
      }
      expect(d.attribution).toEqual({
        credit: 'Anna Matteo wrote this story for VOA Learning English',
        publisher: 'VOA Learning English',
        publisherHome: 'https://learningenglish.voanews.com',
        media: 'excluded',
      })
      expect([d.qualificationStatus, d.installation, d.personExposure, d.materialStatus]).toEqual(['HOLD', 'NOT_INSTALLED', 'UNKNOWN', 'CANDIDATE_MATERIAL_ONLY'])
    })
  })

  it('두 항목의 contentHash · prompt 는 서로 다르고 호출마다 같다(결정적)', async () => {
    const [a, b] = R0_MC_MATERIAL_IDS.map((id) => r0McPublicDescriptor(id)!)
    expect(a.contentHash).not.toBe(b.contentHash)
    expect(a.promptVersion).not.toBe(b.promptVersion)
    expect(r0McPublicDescriptor(a.materialId)).toEqual(a)
  })

  it('목록 조회는 매번 새 객체 — 호출자가 고쳐도 다음 조회는 HOLD', async () => {
    const m = (await lookupR0McManifest('r0-grass-main-01'))!
    m.qualification.status = 'qualified'
    expect((await lookupR0McManifest('r0-grass-main-01'))!.qualification.status).toBe('hold')
    expect(await lookupR0McManifest('r0-unknown')).toBeNull()
    expect(r0McPublicDescriptor('r0-unknown')).toBeNull()
  })
})

describe('freeze', () => {
  it.skipIf(!process.env.R0_FREEZE_OUT)('공개 서술 · 키 없는 목록 요약을 기록한다', async () => {
    const out = path.resolve(process.env.R0_FREEZE_OUT!)
    fs.mkdirSync(out, { recursive: true })
    const descriptors = R0_MC_MATERIAL_IDS.map((id) => r0McPublicDescriptor(id))
    fs.writeFileSync(path.join(out, 'public-descriptors.json'), JSON.stringify(descriptors, null, 2) + '\n')
    const summary = await Promise.all(R0_MC_MATERIAL_IDS.map(async (id) => {
      const m = (await lookupR0McManifest(id))!
      return { materialId: m.materialId, revisions: m.revisions, qualification: m.qualification, contentHash: m.contentHash, optionCount: m.optionCount, key: 'SERVER_ONLY_NOT_RECORDED' }
    }))
    fs.writeFileSync(path.join(out, 'server-manifest-summary.json'), JSON.stringify(summary, null, 2) + '\n')
  })
})
