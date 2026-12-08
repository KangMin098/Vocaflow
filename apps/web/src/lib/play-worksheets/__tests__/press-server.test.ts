// apps/web/src/lib/play-worksheets/__tests__/press-server.test.ts
import { beforeEach,describe,expect,it,vi } from 'vitest'
import { PLAY_WORKSHEET_PARENT_GUIDE,renderPlayWorksheetDocument,type PlayWorksheetSpec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
import { KIDS_COURSES,KIDS_UNITS } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
import { playWorksheetUnitRevision,worksheetHash } from '../model'
const mocks=vi.hoisted(()=>({catalog:vi.fn(),read:vi.fn(),from:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('@/lib/play-factory/admin-catalog',()=>({loadFactoryBase:mocks.catalog}))
vi.mock('@/app/kids/_data/worksheets-server',()=>({readPlayWorksheetHtml:mocks.read}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:()=>({from:mocks.from})}))
import { inspectPlayWorksheetPress } from '../press-server'
const unit=KIDS_UNITS[0],quiz=KIDS_UNIT_QUIZZES.find(quiz=>quiz.id===unit.quizId)!
const spec:PlayWorksheetSpec={schemaVersion:1,unitId:unit.id,unitRevision:playWorksheetUnitRevision(unit,KIDS_COURSES,quiz),artifactRevision:'r2',title:'하늘 친구',vLevel:0,words:['sun','moon','star'],traceWords:['sun','moon'],matchWords:['star','sun','moon']}
const html=renderPlayWorksheetDocument(spec),specSha256=worksheetHash(spec),htmlSha256=worksheetHash(html)
const entry={unitId:unit.id,unitRevision:spec.unitRevision,artifactRevision:'r2',pages:2,htmlPath:`/worksheets/everyen-play/${unit.id}-r2.html`,spec,htmlSha256,specSha256,parentGuide:PLAY_WORKSHEET_PARENT_GUIDE,review:{kind:'ai_review',model:'codex',producerId:'producer',reviewerId:'reviewer',htmlSha256,specSha256,checks:{word_picture:true,word_safety:true,trace:true,unique_match:true,print_layout:true},notes:'Independent inspection of actual sheet semantics, source and print layout.'}}
const colophon={playWorksheet:{schemaVersion:1,units:[entry]}}
const sourceCatalog={units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES,islands:[{id:'sound',vLevel:0,levels:[{id:'level',vLevel:0,unitIds:KIDS_UNITS.map(unit=>unit.id)}]}],sourceRefs:[{kind:'worksheet',id:'everyen-play:0',unitId:unit.id}]}
beforeEach(()=>{vi.clearAllMocks();mocks.catalog.mockResolvedValue(sourceCatalog);mocks.read.mockResolvedValue(html);mocks.from.mockImplementation(()=>({select:()=>({in:()=>Promise.resolve({data:unit.wordIds.map(word=>({word,kid_safe:true,kid_v_level:0})),error:null})})}))})
describe('existing press approval fresh Play admission',()=>{
 it('reads real private artifacts only after current catalog and word checks',async()=>{expect(await inspectPlayWorksheetPress(colophon)).toEqual({valid:true,issues:[]});expect(mocks.read).toHaveBeenCalledWith(expect.objectContaining({unitId:unit.id}))})
 it('does not accept a missing independent review',async()=>{expect((await inspectPlayWorksheetPress({playWorksheet:{schemaVersion:1,units:[{...entry,review:null}]}})).valid).toBe(false);expect(mocks.read).not.toHaveBeenCalled()})
 it('blocks a withdrawn kid-safe decision or core word',async()=>{mocks.from.mockImplementation(()=>({select:()=>({in:()=>Promise.resolve({data:[],error:null})})}));expect((await inspectPlayWorksheetPress(colophon)).valid).toBe(false);expect(mocks.read).not.toHaveBeenCalled()})
 it('blocks quiz revision drift even if all course revisions stay the same',async()=>{mocks.catalog.mockResolvedValue({...sourceCatalog,quizzes:KIDS_UNIT_QUIZZES.map(item=>item.id===quiz.id?{...item,revision:'later'}:item)});expect((await inspectPlayWorksheetPress(colophon)).valid).toBe(false);expect(mocks.read).not.toHaveBeenCalled()})
 it('blocks missing, non-V0 or ambiguous source positions before reading private bytes',async()=>{
  for(const islands of [[],[{...sourceCatalog.islands[0],vLevel:1}],[{...sourceCatalog.islands[0],levels:[{...sourceCatalog.islands[0].levels[0],vLevel:1}]}],[...sourceCatalog.islands,...sourceCatalog.islands]]){mocks.catalog.mockResolvedValue({...sourceCatalog,islands});expect((await inspectPlayWorksheetPress(colophon)).valid).toBe(false)}
  expect(mocks.read).not.toHaveBeenCalled()
 })
 it('blocks a worksheet detached from its published source reference',async()=>{mocks.catalog.mockResolvedValue({...sourceCatalog,sourceRefs:[]});expect((await inspectPlayWorksheetPress(colophon)).valid).toBe(false);expect(mocks.read).not.toHaveBeenCalled()})
 it('turns missing/changed/symlink artifact reader failures into blocking evidence',async()=>{mocks.read.mockRejectedValue(new Error('artifact hash changed'));expect(await inspectPlayWorksheetPress(colophon)).toEqual({valid:false,issues:['artifact hash changed']})})
})
