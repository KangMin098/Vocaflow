// apps/web/src/app/kids/_data/__tests__/worksheets-server.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { brandFingerprint } from '@vocaflow/library-pipeline'
import { PLAY_WORKSHEET_PARENT_GUIDE, renderPlayWorksheetDocument } from '@vocaflow/library-pipeline/textbook-play-worksheet'
import { playWorksheetUnitRevision, worksheetHash, type PlayWorksheetEntry } from '@/lib/play-worksheets/model'
import { KIDS_UNITS, KIDS_COURSES } from '../catalog'
import { KIDS_UNIT_QUIZZES } from '../quiz-catalog'
import { validatePlayBundle, type PlayCatalog } from '../bundles'
const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), admin: vi.fn(), catalog: vi.fn(), enabled: vi.fn(), realpath: vi.fn(), stat: vi.fn(), read: vi.fn(), table: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('../bundle-server', () => ({ loadPlayCatalog: mocks.catalog, playBundlesEnabled: mocks.enabled }))
vi.mock('node:fs/promises', () => ({ realpath: mocks.realpath, stat: mocks.stat, readFile: mocks.read }))
import { loadPlayWorksheets, readPlayWorksheet } from '../worksheets-server'
const unit = KIDS_UNITS[0], quiz = KIDS_UNIT_QUIZZES.find(quiz => quiz.id === unit.quizId)!
const island = { id: 'sound', title: '소리', vLevel: 0 as const, levels: [{ id: 'level', title: '처음', vLevel: 0 as const, order: 1, unitIds: KIDS_UNITS.map(unit => unit.id) }] }
let catalog: PlayCatalog, row: Record<string, unknown>, entry: PlayWorksheetEntry, html: string
type Result = { data: unknown; count: number | null; error: unknown }
let results: Record<string, Result>
beforeEach(() => {
  vi.clearAllMocks()
  catalog = { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES, islands: [island], bundle: { id: 'release', revision: '1' }, sourceRefs: [{ kind: 'worksheet', id: 'everyen-play:0', unitId: unit.id }] }
  const spec = { schemaVersion: 1 as const, unitId: unit.id, unitRevision: playWorksheetUnitRevision(unit, KIDS_COURSES, quiz), artifactRevision: 'r1', title: '해와 달과 별', vLevel: 0 as const, words: ['sun','moon','star'] as ('sun'|'moon'|'star')[], traceWords: ['sun','moon'] as ('sun'|'moon')[], matchWords: ['star','sun','moon'] as ('sun'|'moon'|'star')[] }
  html = renderPlayWorksheetDocument(spec)
  const specSha256 = worksheetHash(spec), htmlSha256 = worksheetHash(html)
  entry = { ...spec, spec, pages: 2, specSha256, htmlSha256, htmlPath: `/worksheets/everyen-play/${unit.id}-r1.html`, parentGuide: PLAY_WORKSHEET_PARENT_GUIDE, review: { kind: 'ai_review', model: 'codex', producerId: 'maker', reviewerId: 'reviewer', specSha256, htmlSha256, checks: { word_picture: true, word_safety: true, trace: true, unique_match: true, print_layout: true }, notes: '독립 AI 검토에서 두 장의 학습 목적과 그림·인쇄 배치를 확인했습니다.' } }
  row = { series: 'everyen-play', band: 0, status: 'published', failed_checks: [], brand_fingerprint: brandFingerprint(), colophon: { playWorksheet: { schemaVersion: 1, units: [entry] } } }
  results = { textbook_volume_renders: { data: [row], count: 1, error: null }, dictionary_kid_core: { data: unit.wordIds.map(word => ({ word })), count: unit.wordIds.length, error: null }, shared_dictionary: { data: unit.wordIds.map(word => ({ word, kid_safe: true })), count: unit.wordIds.length, error: null } }
  mocks.guardian.mockResolvedValue({ db: {}, guardianId: 'owner' }); mocks.owned.mockResolvedValue(undefined); mocks.catalog.mockImplementation(async () => catalog); mocks.enabled.mockReturnValue(true)
  mocks.admin.mockReturnValue({ from: (table: string) => { mocks.table(table); return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), then: (done: (value: Result) => unknown) => Promise.resolve(done(results[table])) } } })
  mocks.realpath.mockImplementation(async (file: string) => file); mocks.stat.mockResolvedValue({ isFile: () => true, size: html.length }); mocks.read.mockImplementation(async () => html)
})
describe('guardian-only published worksheet loader', () => {
  function publishedBatch() {
    const root=path.resolve(process.cwd(),'../..'),bundle=validatePlayBundle(JSON.parse(readFileSync(path.join(root,'scripts/kids/expansion/island-one.bundle.json'),'utf8')))
    catalog={...bundle,bundle:{id:bundle.id,revision:'3'},sourceRefs:bundle.units.map(unit=>({kind:'worksheet',id:'everyen-play:0',unitId:unit.id}))}
    row.colophon=JSON.parse(readFileSync(path.join(root,'apps/web/content/play-worksheets/island-one-s1-r2.reviewed.json'),'utf8'))
    const words=[...new Set(bundle.units.flatMap(unit=>[...unit.wordIds]))]
    results.dictionary_kid_core={data:words.map(word=>({word})),count:words.length,error:null}
    results.shared_dictionary={data:words.map(word=>({word,kid_safe:true})),count:words.length,error:null}
    mocks.read.mockImplementation(async(file:string)=>readFileSync(file,'utf8'))
    mocks.stat.mockImplementation(async(file:string)=>({isFile:()=>true,size:Buffer.byteLength(readFileSync(file,'utf8'))}))
    return bundle
  }
  it('delivers all 30 genuine reviewed sheets with one pair of dictionary reads',async()=>{
    publishedBatch();const state=await loadPlayWorksheets('child')
    expect(state.available).toBe(true);expect(state.units).toHaveLength(30);expect(mocks.read).toHaveBeenCalledTimes(30)
    expect(mocks.table.mock.calls.map(([table])=>table)).toEqual(['textbook_volume_renders','dictionary_kid_core','shared_dictionary'])
  })
  it('reads only the requested private artifact after fresh ownership and dictionary checks',async()=>{
    publishedBatch();const document=await readPlayWorksheet('child','feelings-s1-r2')
    expect(document?.summary.id).toBe('feelings-s1-r2');expect(document?.html).toContain('data-play-worksheet-mode="trace-create"')
    expect(mocks.read).toHaveBeenCalledTimes(1);expect(mocks.owned).toHaveBeenCalledOnce()
    expect(mocks.table.mock.calls.map(([table])=>table)).toEqual(['textbook_volume_renders','dictionary_kid_core','shared_dictionary'])
  })
  it('checks no private bytes or dictionary rows for a missing artifact ID',async()=>{
    publishedBatch();expect(await readPlayWorksheet('child','missing-s1-r2')).toBeNull()
    expect(mocks.read).not.toHaveBeenCalled();expect(mocks.table).toHaveBeenCalledTimes(1)
  })
  it('omits units with a withdrawn source-word decision and fails closed on truncated batch reads',async()=>{
    const bundle=publishedBatch(),safe=(results.shared_dictionary.data as {word:string;kid_safe:boolean}[]).filter(item=>item.word!=='ear')
    results.shared_dictionary={data:safe,count:safe.length,error:null}
    expect((await loadPlayWorksheets('child')).units.map(item=>item.unitId)).toEqual(bundle.units.filter(unit=>!unit.wordIds.includes('ear')).map(unit=>unit.id))
    results.shared_dictionary.count=safe.length+1;expect((await loadPlayWorksheets('child')).available).toBe(false)
  })
  it('exposes only summary fields and authenticated hash-verified private HTML', async () => {
    const state = await loadPlayWorksheets('child')
    expect(state.available).toBe(true); expect(state.units).toHaveLength(1)
    expect(Object.keys(state.units[0]).sort()).toEqual(['artifactRevision','id','pages','parentGuide','title','unitId','unitRevision'].sort())
    expect((await readPlayWorksheet('child', state.units[0].id))?.html).toBe(html)
    expect(mocks.read.mock.calls[0][0]).toContain('content'); expect(mocks.read.mock.calls[0][0]).not.toContain('public')
  })
  it('never constructs privileged access for a signed-out or foreign profile', async () => {
    mocks.guardian.mockRejectedValueOnce(new Error('auth')); expect((await loadPlayWorksheets('child')).available).toBe(false)
    mocks.owned.mockRejectedValueOnce(new Error('ownership')); expect((await loadPlayWorksheets('child')).available).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('returns honest empty prepared inventory for absent or nonpublished content', async () => {
    results.textbook_volume_renders = { data: [], count: 0, error: null }; expect(await loadPlayWorksheets('child')).toEqual({ available: true, units: [] })
    results.textbook_volume_renders = { data: [row], count: 1, error: null }; row.status = 'review'
    expect(await loadPlayWorksheets('child')).toEqual({ available: true, units: [] }); expect(mocks.read).not.toHaveBeenCalled()
  })
  it('rechecks withdrawal after a successful list instead of trusting an earlier summary', async () => {
    const state = await loadPlayWorksheets('child'); row.status = 'withdrawn'
    expect(await readPlayWorksheet('child', state.units[0].id)).toBeNull()
  })
  it.each([{ count: null }, { count: 2 }, { error: { code: '42P01' } }])('does not substitute empty stock for failed/truncated reads %j', async change => {
    results.textbook_volume_renders = { ...results.textbook_volume_renders, ...change }
    expect(await loadPlayWorksheets('child')).toEqual({ available: false, units: [] })
  })
  it('blocks stale branding, failed checks, missing sourceRefs, changed active unit revision or V-Level', async () => {
    row.brand_fingerprint = 'old'; expect((await loadPlayWorksheets('child')).units).toEqual([]); row.brand_fingerprint = brandFingerprint()
    row.failed_checks = ['layout']; expect((await loadPlayWorksheets('child')).units).toEqual([]); row.failed_checks = []
    catalog.sourceRefs = []; expect((await loadPlayWorksheets('child')).units).toEqual([]); catalog.sourceRefs = [{ kind:'worksheet',id:'everyen-play:0',unitId:unit.id }]
    catalog.courses = catalog.courses.map((course,index) => index === 0 ? { ...course, revision: 'changed' } : course)
    expect((await loadPlayWorksheets('child')).units).toEqual([]); catalog.courses = KIDS_COURSES
    catalog.islands = [{ ...island, vLevel: 1 }]; expect((await loadPlayWorksheets('child')).units).toEqual([])
  })
  it('requires current V0 and true kid_safe independently and treats query failure as unknown', async () => {
    results.shared_dictionary.data = unit.wordIds.map(word => ({ word, kid_safe: null })); expect((await loadPlayWorksheets('child')).units).toEqual([])
    results.shared_dictionary.error = { code: 'offline' }; expect((await loadPlayWorksheets('child')).available).toBe(false)
  })
  it('rejects hash drift, unreviewed preview metadata and escaped private realpaths', async () => {
    html += 'changed'; expect((await loadPlayWorksheets('child')).available).toBe(false); html = renderPlayWorksheetDocument(entry.spec)
    entry.review.checks.print_layout = false; expect((await loadPlayWorksheets('child')).available).toBe(false); entry.review.checks.print_layout = true
    mocks.realpath.mockImplementation(async (file: string) => file.endsWith('.html') ? '/outside/not-allowed.html' : file)
    expect((await loadPlayWorksheets('child')).available).toBe(false)
  })
  it.each(['/worksheets/everyen-play/../../.env', 'https://remote.example/file.html', '/worksheets/everyen-play/%2e%2e.html', '/worksheets/everyen-play/file.html?token=x'])('rejects malicious artifact paths before file access %s', async htmlPath => {
    entry.htmlPath = htmlPath
    expect((await loadPlayWorksheets('child')).available).toBe(false); expect(mocks.read).not.toHaveBeenCalled()
  })
  it('rejects missing/ambiguous sourceRefs while retaining valid references through bundle validation', () => {
    const manifest = { schemaVersion: 1 as const, id: 'release', revision:'1', units:[...KIDS_UNITS], courses:[...KIDS_COURSES], quizzes:[...KIDS_UNIT_QUIZZES], islands:[island], sourceRefs:[{kind:'worksheet' as const,id:'everyen-play:0',unitId:unit.id}] }
    expect(validatePlayBundle(manifest).sourceRefs).toEqual(manifest.sourceRefs)
    expect(() => validatePlayBundle({ ...manifest, sourceRefs:[{...manifest.sourceRefs[0],unitId:'unknown'}] })).toThrow('source references')
    expect(() => validatePlayBundle({ ...manifest, sourceRefs:[...manifest.sourceRefs,...manifest.sourceRefs] })).toThrow('source references')
  })
})
