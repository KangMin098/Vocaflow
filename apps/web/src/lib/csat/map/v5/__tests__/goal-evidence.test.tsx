// apps/web/src/lib/csat/map/v5/__tests__/goal-evidence.test.tsx
import { describe,expect,it,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
vi.mock('@/lib/analytics/client',()=>({track:vi.fn()}))
import { evidenceFixture } from '../../../../../../../../scripts/design/fixtures/goal-evidence'
import { GoalEvidencePathV2 } from '@/components/csat/goal/v2/GoalEvidencePathV2'
import { evidenceSheetsOf,goalEvidenceOf } from '../goal-evidence'
import { kiceScenes,sheetOf } from './bases.fixtures'
import { composeGoalReach } from '../compose'
import { startEvidenceMotion } from '@/components/csat/goal/v2/GoalEvidenceGraph'

function motionFixture(){
  const calls:Array<{id:string;frames:Keyframe[];options:KeyframeAnimationOptions;cancel:ReturnType<typeof vi.fn>}> = []
  const element=(id:string,dataset:Record<string,string>={})=>{
    const style=new Map<string,string>()
    return {dataset,style:{getPropertyValue:(k:string)=>style.get(k)??'',setProperty:(k:string,v:string)=>style.set(k,v),removeProperty:(k:string)=>style.delete(k)},animate:(frames:Keyframe[],options:KeyframeAnimationOptions)=>{const cancel=vi.fn();calls.push({id,frames,options,cancel});return{finished:Promise.resolve(),cancel}}}
  }
  const source=element('source'),sourceInk=element('source-ink',{motionInk:'source'}),route=element('route',{motionInk:'route'}),ability=element('ability',{motionFocus:'ability'}),destination=element('destination',{motionFocus:'destination'})
  const packets=[element('source-packet',{motionPacket:'source-0'}),element('route-packet',{motionPacket:'route'})]
  const lists:Record<string,unknown[]>={'[data-motion-source]':[source],'[data-motion-ink]':[sourceInk,route],'[data-motion-packet]':packets,'[data-motion-focus]':[ability,destination]}
  const path={getTotalLength:()=>100,getPointAtLength:(n:number)=>({x:n,y:n/2})}
  const svg={dataset:{hasEvidence:'true',destination:'book',motionState:''},isConnected:true,animate:()=>{},querySelectorAll:(s:string)=>lists[s],querySelector:()=>path} as unknown as SVGSVGElement
  return {svg,calls,sourceInk,route}
}

describe('응답지 분석에서 목표 경로까지의 표시 경계',()=>{
  it('실제 v5 twoSheetsScore의 점수·필수 능력·우선순위와 최근 개선을 함께 보인다',()=>{
    const f=evidenceFixture();const m=f.model
    expect(f.view.current).toMatchObject({score:62,grade:4});expect(m.road.gate).toEqual({stable:11,total:14});expect(m.missing.map(c=>c.id)).toEqual(expect.arrayContaining(['R2-D2','R3-D2','V2-D2']));expect(m.missing.length).toBe(m.road.cells.length-m.stable.length)
    expect(m.focus?.cell).toBe('R3-D2');expect([m.focus?.status.correct,m.focus?.status.n]).toEqual([5,8]);expect(m.focusSheets.map(s=>[s.correct,s.n])).toEqual([[1,4],[4,4]])
    expect(m.reason).toContain('3등급');expect(m.reason).toContain('12.2');expect(m.reason).toContain('예상 성적 상승이 아니에요')
  })
  it('실제 등록 교재 차례·문항 수·읽기 행동을 붙이며 원인과 교재 효과를 만들지 않는다',()=>{
    const f=evidenceFixture();expect(f.model.book?.id).toBe('0393ee91-a932-4b88-8290-d7ec7b909a38');expect(f.model.lesson?.lessonId).toBe('c76541b1-d0ac-4571-b7e2-22aaf9904051');expect(f.model.lesson?.items).toBe(2)
    expect(f.model.action).toContain('화제와 관점');expect(f.model.expectation).toContain('처음 보는 적격 문제');expect(f.model.offers.length).toBeGreaterThan(1)
    const html=renderToStaticMarkup(<GoalEvidencePathV2 {...f} onBook={()=>{}} />)
    // 06 묶음 3: 길 탭은 머리 · 다음 한 걸음 · 길 · 목적지만. 「원인 확정이 아니에요」 · 「동등 후보」 · 회차 정오는 자리 카드(③ 꼭지의 근거 보기 · ① 응답)로 옮겼다
    expect(html).toContain('data-layout="today"');expect(html).toContain('data-testid="evidence-gate">11/14<');expect(html).toContain('data-testid="today-step"')
    expect(html).not.toContain('data-testid="evidence-decision"');expect(html).not.toContain('학습자 분석');expect(html).not.toContain('가중 점검 통과를')
  })
  it('새 응답지 없음·0/2·2/2를 기존 실제 점검으로 갈라 가중 통과를 목표 도달로 올리지 않는다',()=>{
    const none=evidenceFixture('none'),miss=evidenceFixture('miss'),pass=evidenceFixture('pass')
    expect([none.model.route,miss.model.route,pass.model.route]).toEqual(['collect','adjust','next'])
    expect([none.model.fresh.n,miss.model.fresh.correct,pass.model.fresh.correct]).toEqual([0,0,2]);expect(miss.model.fresh.n).toBe(2);expect(pass.model.fresh.n).toBe(2)
    expect(miss.model.check?.result.message).toContain('45%');expect(pass.model.check?.result.message).toContain('85%');expect(miss.model.action).toContain('근거가 되는 문장을 먼저')
    expect(pass.model.targetCell).toBe('R2-D2');expect(pass.view.reached).toMatchObject({cellsMet:false,scoreMet:false});expect(pass.model.stable.length).toBe(11)
  })
  it('능력 선택은 실제 해당 능력의 응답지와 교재를 바꾸며 지도·계획은 쓰지 않는다',()=>{
    const f=evidenceFixture(),before=structuredClone(f.view)
    const selected=goalEvidenceOf(f.view,f.goal,f.bank,f.sheets,'V2-D2')
    expect(selected.name).toBe('문맥 의미');expect([selected.focus?.status.correct,selected.focus?.status.n]).toEqual([5,9]);expect(selected.book?.id).not.toBe(f.model.book?.id);expect(f.view).toEqual(before)
  })
  it('점수만 있고 응답지가 없으면 특정 능력·교재에 선을 잇거나 결손 진단을 만들지 않는다',()=>{
    const f=evidenceFixture('no-data');expect(f.model.focus).toBeNull();expect(f.model.waiting).toBe(true)
    expect(goalEvidenceOf(f.view,f.goal,f.bank,f.sheets,'R3-D2').focus).toBeNull()
    const html=renderToStaticMarkup(<GoalEvidencePathV2 {...f} onBook={()=>{}} />)
    expect(html).toContain('남은 자리 판정 대기');expect(html).toContain('data-stopped="true"');expect(html).not.toContain('data-testid="evidence-book-open"')
  })
  it('기존 엔진이 목표 도달로 판정하면 새 약점을 필수 훈련으로 권하지 않는다',()=>{
    const f=evidenceFixture(),input=kiceScenes().twoSheetsScore
    const record=sheetOf('kice3',2,'reached','2026-10-20',[])
    const view=composeGoalReach({...input,records:[record],scores:[{takenAt:record.takenAt,total:null,grade:2,source:'sheet'}]})
    expect(view.reached).toMatchObject({cellsMet:true,scoreMet:true})
    const html=renderToStaticMarkup(<GoalEvidencePathV2 {...f} view={view} onBook={()=>{}} />)
    expect(html).toContain('data-testid="hero-reached"');expect(html).toContain('다음 시험 응답지로 유지 확인');expect(html).not.toContain('data-testid="evidence-book-open"')
  })
  it('이미 본 문항·찍음·미래 기록을 회차 정오 연결에서 기존 계산과 같이 다룬다',()=>{
    const input=kiceScenes().twoSheetsScore,f=evidenceFixture()
    const records=structuredClone(input.records);records[0].items[0].seenBefore=true;records[0].items[1].mark='guess'
    const sheets=evidenceSheetsOf([...records,{...records[0],takenAt:'2099-01-01T00:00:00Z'}],f.view)
    expect(sheets.length).toBe(2);expect(Object.values(sheets[0].cells).flat().filter(Boolean).length).toBeLessThan(Object.values(f.sheets[0].cells).flat().filter(Boolean).length)
    expect(goalEvidenceOf(f.view,f.goal,f.bank,[]).matches).toBe(false)
    const html=renderToStaticMarkup(<GoalEvidencePathV2 {...f} sheets={[]} onBook={()=>{}} />)
    expect(html).toContain('data-stopped="true"');expect(html).toContain('회차별 정오는 아직 연결하지 못했어요')
  })
})

describe('학습지도 근거 모션의 순서와 중단',()=>{
  it('문구와 무관한 시각 효과만 출처→능력→목적지의 토큰 순서로 예약한다',()=>{
    const f=motionFixture(),stop=startEvidenceMotion(f.svg,{duration:100,easing:'linear',reduced:false})
    expect(f.calls.find(c=>c.id==='source-packet')?.options.delay).toBe(0)
    expect(f.calls.find(c=>c.id==='ability')?.options.delay).toBe(100)
    expect(f.calls.find(c=>c.id==='route-packet')?.options.delay).toBe(200)
    expect(f.calls.find(c=>c.id==='destination')?.options.delay).toBe(200)
    expect(f.calls.every(c=>c.options.duration===100)).toBe(true)
    stop();expect(f.calls.every(c=>c.cancel.mock.calls.length===1)).toBe(true)
  })
  it('동작 줄이기는 위치/선 이동 없이 페이드와 최종 의미를 남긴다',()=>{
    const f=motionFixture(),stop=startEvidenceMotion(f.svg,{duration:100,easing:'linear',reduced:true})
    expect(f.calls.some(c=>c.frames.some(k=>'transform' in k||'strokeDashoffset' in k))).toBe(false)
    expect(f.calls.some(c=>c.id.includes('packet'))).toBe(false);expect(f.route.style.getPropertyValue('stroke-dashoffset')).toBe('0')
    stop();expect(f.route.style.getPropertyValue('stroke-dashoffset')).toBe('')
  })
  it('없는 근거는 이동시키지 않고, 취소된 전이는 마지막 선택의 완료 상태를 덮지 않는다',async()=>{
    const f=motionFixture();f.svg.dataset.hasEvidence='false';f.svg.dataset.destination='wait'
    const stop=startEvidenceMotion(f.svg,{duration:100,easing:'linear',reduced:false})
    expect(f.calls.some(c=>c.id.includes('packet'))).toBe(false);expect(f.calls.find(c=>c.id==='route')?.frames.some(k=>'strokeDashoffset' in k)).toBe(false)
    stop();f.svg.dataset.motionState='latest-selection';await Promise.resolve();await Promise.resolve();expect(f.svg.dataset.motionState).toBe('latest-selection')
  })
})
