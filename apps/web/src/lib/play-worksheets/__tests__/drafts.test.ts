// apps/web/src/lib/play-worksheets/__tests__/drafts.test.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLAY_WORKSHEET_ART, PLAY_WORKSHEET_UNSUPPORTED_ART, renderPlayWorksheetDocument, playWorksheetParentGuide, validatePlayWorksheetSpec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
import { validatePlayBundle, type PlayBundle } from '@/app/kids/_data/bundles'
import { buildPlayWorksheetDraft, type PlayWorksheetPlan } from '../drafts'
import { validatePlayWorksheetEntry, worksheetHash } from '../model'
const root=path.resolve(process.cwd(),'../..')
const json=(file:string)=>JSON.parse(readFileSync(path.join(root,file),'utf8'))
const bundle=validatePlayBundle(json('scripts/kids/expansion/island-one.bundle.json'))
const plans=json('scripts/kids/expansion/worksheet-plans.json') as Record<string,PlayWorksheetPlan>

describe('source-bound island worksheet production',()=>{
  it.each(bundle.units.map(unit=>unit.id))('builds an honest two-page private draft for %s',unitId=>{
    const {entry,html}=buildPlayWorksheetDraft(bundle,unitId,plans[unitId],'s1-r2')
    const unit=bundle.units.find(unit=>unit.id===unitId)!
    expect(entry.spec.words.every(word=>unit.wordIds.includes(word))).toBe(true)
    expect(entry.review).toBeNull();expect(()=>validatePlayWorksheetEntry(entry)).toThrow('review')
    expect(entry.specSha256).toBe(worksheetHash(entry.spec));expect(entry.htmlSha256).toBe(worksheetHash(html))
    expect(html.match(/data-play-worksheet-page="[12]"/g)).toHaveLength(2)
    expect(html).not.toMatch(/<script\b|\son\w+\s*=|<iframe\b|<image\b|https?:\/\//i)
    expect(entry.parentGuide).toContain('숙달 점수로 저장하지 않습니다')
    const file=path.join(root,'apps/web/content/play-worksheets',`${unitId}-s1-r2.html`)
    expect(readFileSync(file,'utf8')).toBe(html)
    if(entry.spec.mode==='trace-match'){
      expect(entry.spec.matchWords.every((word,index)=>word!==entry.spec.words[index])).toBe(true)
      expect(entry.parentGuide).toContain('정답 연결:')
    } else {
      expect(entry.spec.matchWords).toEqual([]);expect(html.match(/class="drawing-area"/g)).toHaveLength(3)
      expect(entry.parentGuide).toContain('정해진 정답이나 그림 평가는 없습니다')
      expect(html).not.toContain('맞는 그림까지')
    }
  })
  it('preserves every reviewed byte and guide of the existing representative worksheet',()=>{
    const entry=validatePlayWorksheetEntry(json('apps/web/content/play-worksheets/sky-things-r2.reviewed.json'))
    const html=readFileSync(path.join(root,'apps/web/content/play-worksheets/sky-things-r2.html'),'utf8')
    expect(renderPlayWorksheetDocument(entry.spec)).toBe(html)
    expect(worksheetHash(html)).toBe('2f47c4998d6898b3b1d625a6aa9fdab64797290670d1e73ac6387264ab829d62')
    expect(playWorksheetParentGuide(entry.spec)).toBe(entry.parentGuide)
  })
  it('covers exactly 30 source units and accounts for all source word semantics',()=>{
    expect(Object.keys(plans).sort()).toEqual(bundle.units.map(unit=>unit.id).sort())
    expect(bundle.units).toHaveLength(30)
    const words=[...new Set(bundle.units.flatMap(unit=>unit.wordIds))].sort()
    expect([...Object.keys(PLAY_WORKSHEET_ART),...Object.keys(PLAY_WORKSHEET_UNSUPPORTED_ART)].sort()).toEqual(words)
    const fragments=Object.values(PLAY_WORKSHEET_ART).map(art=>art.drawing)
    expect(new Set(fragments).size).toBe(fragments.length)
    for(const fragment of fragments)expect(fragment).not.toMatch(/<text|<script|href|style|fill=|\son\w+\s*=/i)
  })
  it('rejects words from another unit, missing source quiz and non-V0 levels',()=>{
    const plan=plans['my-room']
    expect(()=>buildPlayWorksheetDraft(bundle,'my-room',{...plan,words:['sun','moon','star']},'r1')).toThrow('source unit')
    expect(()=>buildPlayWorksheetDraft({...bundle,quizzes:[]},'my-room',plan,'r1')).toThrow('quiz')
    const changed=structuredClone(bundle);changed.islands[0].levels[0].vLevel=1
    expect(()=>buildPlayWorksheetDraft(changed,'sky-things',plans['sky-things'],'r1')).toThrow('V0')
    expect(()=>buildPlayWorksheetDraft(bundle,'missing',plan,'r1')).toThrow('V0')
  })
  it('binds the source revision and never accepts an artifact path escape',()=>{
    const current=buildPlayWorksheetDraft(bundle,'my-room',plans['my-room'],'r1')
    const changed=structuredClone(bundle) as PlayBundle
    changed.courses.find(course=>course.id===changed.units.find(unit=>unit.id==='my-room')!.courseIds[0])!.revision='new-revision'
    expect(buildPlayWorksheetDraft(changed,'my-room',plans['my-room'],'r1').entry.unitRevision).not.toBe(current.entry.unitRevision)
    expect(()=>buildPlayWorksheetDraft(bundle,'my-room',plans['my-room'],'../../escape')).toThrow('identity')
  })
  it.each(['unitId','unitRevision','artifactRevision'])('rejects missing or non-string %s instead of coercing an identity',key=>{
    const {entry}=buildPlayWorksheetDraft(bundle,'my-room',plans['my-room'],'r1')
    for(const value of [undefined,null,42,{},[]])expect(()=>validatePlayWorksheetSpec({...entry.spec,[key]:value} as never)).toThrow('identity')
  })
  it('does not treat role/color/quantity drawings as unique matching answers',()=>{
    for(const unitId of ['colors','numbers','my-family','big-small','warm-cold','feet-go','opposite-play'])expect(plans[unitId].mode).toBe('trace-create')
    const {entry}=buildPlayWorksheetDraft(bundle,'colors',plans.colors,'r1')
    expect(()=>validatePlayWorksheetSpec({...entry.spec,mode:'trace-match',createPrompts:[],matchWords:['blue','yellow','red']})).toThrow('matching')
    expect(()=>validatePlayWorksheetSpec({...entry.spec,matchWords:['red']})).toThrow('creative')
    expect(()=>validatePlayWorksheetSpec({...entry.spec,createPrompts:['draw']})).toThrow('creative')
  })
  it('escapes authored creative text and validates meaning labels',()=>{
    const {entry}=buildPlayWorksheetDraft(bundle,'colors',plans.colors,'r1')
    const html=renderPlayWorksheetDocument({...entry.spec,createPrompts:['<script>alert(1)</script>',...entry.spec.createPrompts.slice(1)]})
    expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>')
    expect(()=>validatePlayWorksheetSpec({...entry.spec,labels:{red:'빨강'}})).toThrow('labels')
  })
})
