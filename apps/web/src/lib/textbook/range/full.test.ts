// Isolated contract fixtures. Never read developer credentials, real reviews or production files.
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { full, fullUnits, inspectVolume, verdict } from './full'
import { mediaInventory } from './full-print'
import type { Unit } from './types'

const producer = randomUUID()
const reviewer = randomUUID()
const sha = (value: string) => createHash('sha256').update(value).digest('hex')
const source = 'TEST ONLY · simulated private original'
const scope = { claimAuthorized: false, publication: false, liveSupply: false, mastery: false }
let root: string
beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'everyen-test-only-')) })
afterEach(async () => { if (root) await rm(root, { recursive: true, force: true }) })

function run(action: string, id: string, user: string = producer) {
  return full(root, user, { action: 'studio.full.' + action, id })
}
function create(units: Unit[]) {
  return full(root, producer, { action: 'studio.full.create', kind: 19, units,
    original: true, source, transfer: 'claude-review-only' })
}
function syntheticVotes(units: Unit[], hold = false): Parameters<typeof verdict>[1] {
  const ids = units.flatMap((u,i) => [...u.steps.map((_,j) => String(j + 1)), 'A', 'B'].map(k => (i + 1) + '-' + k))
  const checks = Object.fromEntries(ids.map((id,i) => [id, hold && !i ? 'hold: fixture blocker' : 'pass']))
  return [{ ids, votes: [0,1,2].map(i => ({
    session: randomUUID(), models: ['claude-test-only'], promptHash: sha('synthetic-test-' + i),
    result: i === 2 ? { checks, match: 'absent', reason: 'simulated', gap: 'no real review' }
      : Object.fromEntries(ids.map(id => [id, 'simulated response ' + i])),
  })) }]
}
async function fixture(hold = false) {
  const units = fullUnits(19)
  const first = units[0]!
  first.a.text = 'PRIVATE_A_MARKER ' + first.a.text
  first.b.text = 'PRIVATE_B_MARKER ' + first.b.text
  first.a.why = 'PRIVATE_TEACHER_MARKER ' + first.a.why
  first.steps[0]!.text += ' <script>unsafeExample()</script>'
  const created = await create(units)
  if (!('id' in created) || !created.id) throw Error('fixture creation failed')
  const id = created.id
  const folder = join(root, id)
  const volume = join(folder, 'volume.json')
  const proof = join(folder, 'volume-proof.json')
  const operator = join(folder, 'volume-operator.json')
  const original = await readFile(volume, 'utf8')
  const key = randomBytes(32)
  await writeFile(join(root, '.review-key'), key, { flag: 'wx' })
  const payload = JSON.stringify({ request: sha(original), blocks: syntheticVotes(units, hold) })
  const signature = createHmac('sha256', key).update(payload).digest('hex')
  await writeFile(proof, JSON.stringify({ payload, signature }), { flag: 'wx' })
  return { id, operator, volume, original, proof, payload, signature }
}

describe('private full-volume contracts · simulated only', () => {
  it('inventories all 44 profiles in order and reports structural gaps without authorizing delivery', async () => {
    const result = await full(root, producer, { action: 'studio.full.inventory' })
    if (!('rows' in result) || !result.rows) throw Error('inventory unavailable')
    expect(result.scope).toMatchObject(scope)
    expect(result.rows.map(row => row.id)).toEqual(Array.from({ length: 44 }, (_, i) => i + 1))
    for (const row of result.rows) {
      expect(row.count).toBeGreaterThanOrEqual(row.minimum)
      expect(row.activities).toBeGreaterThanOrEqual(row.count * 4)
      expect(row.sourceFamilies).toBe(row.count)
      expect(row.blockers, 'profile ' + row.id).toEqual([])
      expect(row.scope).toMatchObject(scope)
    }
  }, 60000)

  it('rejects missing fields, insufficient units, reuse after normalization and unapproved import', async () => {
    expect(() => fullUnits(45)).toThrow('studio_kinds')
    const units = fullUnits(19)
    await expect(full(root, producer, { action: 'studio.full.create', kind: 19, units })).rejects.toThrow('studio_originals')
    await expect(create(units.slice(0,1))).resolves.toMatchObject({ status: 'blocked' })
    const repeated = structuredClone(units)
    repeated[1]!.steps = structuredClone(repeated[0]!.steps)
    repeated[1]!.a.text = '  ' + repeated[0]!.b.text.toUpperCase() + '!?'
    repeated[1]!.headwords = []
    const { blockers } = inspectVolume(19, repeated, source)
    expect(blockers).toEqual(expect.arrayContaining(['2단원 원문군 중복','2단원 본문 중복 또는 누락','2단원 새 표제어 근거 부족']))
    await expect(create(repeated)).resolves.toMatchObject({ status: 'blocked' })
    units[0]!.a.why = ' '
    await expect(create(units)).rejects.toThrow('studio_fields')
    const listening = fullUnits(23)
    delete listening[0]!.b.audio
    expect(inspectVolume(23, listening, source).blockers).toContain('1단원 듣기 누락')
  })

  it('requires complete ballots for unique sessions and disallows repeated task IDs', () => {
    const units = fullUnits(19)
    const block = syntheticVotes(units)[0]!
    const duplicate = structuredClone(block)
    duplicate.ids[1] = duplicate.ids[0]!
    expect(() => verdict(units, [duplicate])).toThrow()
    const incomplete = structuredClone(block)
    delete incomplete.votes[0]!.result['1-A']
    expect(() => verdict(units, [incomplete])).toThrow()
    block.votes[2]!.session = block.votes[0]!.session
    expect(() => verdict(units, [block])).toThrow()
  })

  it('separates roles, requires acceptance and keeps A, B and teacher rationale apart', async () => {
    const { id } = await fixture()
    await expect(run('draft', id)).resolves.toMatchObject({ status: 'draft', original: false })
    await expect(run('draft', id, reviewer)).rejects.toThrow('studio_self')
    await expect(run('accept', id)).rejects.toThrow('studio_self')
    await expect(run('study', id)).rejects.toThrow()
    await expect(run('accept', id, reviewer)).resolves.toMatchObject({ status: 'pass', scope })
    const preview = await run('preview', id)
    if (!('files' in preview) || !preview.files) throw Error('missing export')
    const { student, teacher, a, b } = preview.files
    expect(preview.fileHashes).toEqual({student:sha(student),teacher:sha(teacher),a:sha(a!),b:sha(b!)})
    expect(preview.edition).toEqual(sha(JSON.stringify(['full/print-2',preview.digest,preview.media.hash,preview.fileHashes])))
    expect(teacher).toContain('1단원 · 확인 A')
    expect(teacher).toContain('counter(page)')
    expect(student).not.toContain('PRIVATE_')
    expect(student).not.toContain('<script>unsafeExample()')
    expect(teacher).toContain('PRIVATE_TEACHER_MARKER')
    expect(a).toContain('PRIVATE_A_MARKER')
    expect(b).toContain('PRIVATE_B_MARKER')
    expect(a).not.toMatch(/PRIVATE_(B|TEACHER)_MARKER/)
    expect(b).not.toMatch(/PRIVATE_(A|TEACHER)_MARKER/)
    await expect(run('study', id)).resolves.toMatchObject({ digest: preview.edition, status: 'pass', scope })
  })

  it('blocks study and preview for a held item even after reviewer submission', async () => {
    const { id, operator } = await fixture(true)
    await expect(run('accept', id, reviewer)).resolves.toMatchObject({ status: 'hold' })
    await expect(readFile(operator)).rejects.toMatchObject({ code: 'ENOENT' })
    for (const action of ['preview','study']) await expect(run(action, id)).rejects.toThrow('studio_not_passed')
  })

  it('blocks a changed manuscript, same JSON with changed bytes and forged signature', async () => {
    const { id, volume, original, payload, proof, signature } = await fixture()
    const body = JSON.parse(original)
    body.units[0].a.answer = 'altered'
    await writeFile(volume, JSON.stringify(body))
    await expect(run('accept', id, reviewer)).rejects.toThrow('studio_stale')
    await writeFile(volume, original + ' ')
    await expect(run('accept', id, reviewer)).rejects.toThrow('studio_receipt')
    await writeFile(volume, original)
    await writeFile(proof, JSON.stringify({ payload: payload + ' ', signature }))
    await expect(run('study', id)).rejects.toThrow('studio_receipt')
  })

  it('denies study after acceptance is rebound to the producer or the wrong proof', async () => {
    const { id, operator, original } = await fixture()
    await run('accept', id, reviewer)
    const approved = JSON.parse(await readFile(operator, 'utf8'))
    for (const patch of [{ actor: JSON.parse(original).producer }, { proof: sha('different') }]) {
      await writeFile(operator, JSON.stringify({ ...approved, ...patch }))
      await expect(run('study', id)).rejects.toThrow('studio_receipt')
    }
  })
})

it('blocks complete practice passages copied into the model',()=>{
  const units = fullUnits(19)
  units[0]!.steps[0]!.text = 'A complete practice sentence belongs in a separate exercise.'
  units[0]!.teach = '설명 ' + units[0]!.steps[0]!.text.toUpperCase()
  expect(inspectVolume(19, units, source).blockers).toContain('1단원 시범에 연습·평가 본문 노출')
})

it('binds listening variants to both script and original and rejects damaged outputs', async () => {
  const dir = join(root, 'audio')
  await mkdir(dir)
  const units = fullUnits(3)
  const line = units[0]!.steps[0]!.audio!
  const original = join(dir, 'full-' + sha(line) + '.mp3')
  const stem = join(dir, 'paced-v1-' + sha(line) + '-' + sha('first'))
  await writeFile(original, 'first')
  const base = mediaInventory(units, root)
  await writeFile(stem + '.mp3', 'paced')
  expect(mediaInventory(units, root)).toEqual(base)
  await writeFile(stem + '.sha256', sha('paced'))
  const edited = mediaInventory(units, root)
  expect(edited.hash).not.toEqual(base.hash)
  await writeFile(stem + '.mp3', 'broken')
  expect(() => mediaInventory(units, root)).toThrow('studio_audio_integrity')
  await writeFile(original, 'next')
  expect(mediaInventory(units, root).hash).not.toEqual(edited.hash)
})

it('keeps alphabet and short vowel expansion in the student edition', () => {
  expect(fullUnits(3)).toHaveLength(32)
  expect(fullUnits(6)).toHaveLength(19)
  const lessonVowels=fullUnits(6).filter(u=>/^[aeiou] 소리로 읽기/.test(u.title)).map(u=>u.title[0])
  expect(lessonVowels.sort().join('')).toBe('aaeeiouu')
  expect(inspectVolume(6,fullUnits(6),'테스트').blockers).toEqual([])
  expect(fullUnits(3).flatMap(u => [...u.steps, u.a, u.b]).every(t => t.audio)).toBe(true)
})

it('detects a previously taught anchor or target in independent phonics checks', () => {
  for (const id of [3, 6]) {
    const units = fullUnits(id)
    const u = units[0]!
    if (id === 3) u.a.audio = 'mat. cat. mop.'
    else u.a.text = 'Dan ran.'
    expect(inspectVolume(id, units, 'test').blockers).toContain('1단원 새 낱말 평가에 연습 낱말 재사용')
  }
})

it('covers five short vowels in every cumulative reading and keeps A/B words unseen', () => {
  const units = fullUnits(6)
  const mixed = units.find(u => u.title.includes('다섯 단모음 누적 확인'))!
  for (const t of [...mixed.steps, mixed.a, mixed.b]) {
    expect(new Set(t.text.toLowerCase().match(/[aeiou]/g))).toEqual(new Set('aeiou'))
  }
  mixed.a.text = 'Dan hid.'
  expect(inspectVolume(6, units, 'test').blockers).toContain('12단원 새 낱말 평가에 연습 낱말 재사용')
})

it('validates each reading, vocabulary and grammar task independently in the bridge course',()=>{
 const u=fullUnits(16)
 const audit=()=>inspectVolume(16,u,'테스트 원고')
 expect(audit().extended?.passages).toBe(48)
 expect(audit().blockers).toEqual([])
 u[0]!.a.prompt='① 내용 ② 단어'
 u[1]!.a.answer='① 내용 ③ ② 단어'
 u[2]!.b.why='① 내용 ② 뜻 ③ '
 u[3]!.a.text='Only two.'
 u[4]!.b.text='word '.repeat(91)
 const message=audit().blockers.join(' ')
 for(const issue of ['발문 세 영역','정답 세 영역','해설 세 영역','70단어 미만','90단어 초과'])expect(message).toContain(issue)
})

it('keeps each nonfiction context and its two assessed skills independent',()=>{
 const u=fullUnits(13)
 const audit=()=>inspectVolume(13,u,'테스트 원고')
 expect(audit().extended?.passages).toBe(48)
 expect(audit().blockers).toEqual([])
 u[1]!.a.text=u[2]!.b.text+' More.'
 u[3]!.a.why='① 설명 ② '
 u[4]!.b.prompt='① 정보 정리'
 const message=audit().blockers.join(' ')
 for(const issue of ['연속 12단어','해설 두 영역','발문 두 영역'])expect(message).toContain(issue)
})

it('enforces the reader progression and independent assessment ranges',()=>{
 const u=fullUnits(15)
 const audit=()=>inspectVolume(15,u,'테스트 원고')
 expect(audit().minimum).toBe(16)
 expect(inspectVolume(15,u.slice(0,-1),'테스트 원고').blockers).toContain('최소 단원 수 미달')
 expect(audit().extended?.passages).toBe(64)
 expect(audit().blockers).toEqual([])
 u[0]!.a.text='Red.'.repeat(96)
 u[4]!.b.text='blue '.repeat(99)
 u[8]!.a.answer='① 사건'
 u[12]!.steps[1]!.text=u[12]!.a.text
 u[13]!.b.text=u[14]!.steps[0]!.text
 const message=audit().blockers.join(' ')
 for(const issue of ['95단어 초과','장면 구분','100단어 미만','정답 두 영역','255단어 미만','185단어 초과','연속 12단어'])expect(message).toContain(issue)
})

it('keeps a withdrawn key on hold without changing its signed evidence',()=>{
 const units=fullUnits(42)
 const blocks=syntheticVotes(units)
 blocks[0]!.votes[2]!.promptHash='1d233f5b3832016e8f4bb601a806d68bbb4b5afbafb27310c4a81a4a17277220'
 const before=JSON.stringify(blocks)
 const result=verdict(units,blocks)
 expect(result.status).toBe('hold')
 expect(result.holds.map(([k])=>k)).toEqual(['6-B','7-B','8-A'])
 expect(JSON.stringify(blocks)).toBe(before)
 expect(result.proof).toBe(sha(before))
})
