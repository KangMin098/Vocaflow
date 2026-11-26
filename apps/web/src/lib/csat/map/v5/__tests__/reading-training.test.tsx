// apps/web/src/lib/csat/map/v5/__tests__/reading-training.test.tsx
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
vi.mock('next/link',()=>({default:({children,...p}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a {...p}>{children}</a>}))
vi.mock('next/navigation',()=>({usePathname:()=>'/csat/goal'}))
import type { ItemAnswer } from '@/lib/csat/attempts/item-answer'
import { applicationOutcome, insertBookReason, trainingItemHref, trainingMapHref, trainingRecheckHref, trainingLessonHref, type InsertTraining } from '../reading-training'
import { InsertTrainingV2 } from '@/components/csat/goal/v2/InsertTrainingV2'
import { InsertLessonTraining } from '@/components/csat/goal/v2/InsertLessonTraining'
import { InsertPositionContrast } from '@/components/csat/goal/v2/InsertPositionContrast'

const t:InsertTraining={cell:'R2-D2',source:{itemRef:'2026#38',sessionId:'11111111-1111-4111-8111-111111111111',no:38,facts:[]},book:null,independent:{slug:'2025-39',label:'다른 회차'},outcome:'collecting',observed:[],unavailable:null,nextCell:'R3-D2'}
const answer=(over:Partial<ItemAnswer>={}):ItemAnswer=>({attemptId:'a',itemRef:'2025#39',phase:'transfer',isCorrect:true,choice:2,evidenceSentence:3,evidenceMatch:true,origin:'app',src:'2026#38',answeredAt:'2026-11-26T00:00:00Z',...over})
describe('삽입 훈련의 근거·정답·목표 경계',()=>{
  it('첫 독립 적용의 답과 검증된 근거를 모두 요구한다',()=>{
    expect(applicationOutcome([],'2026#38')).toBe('collecting')
    expect(applicationOutcome([answer({evidenceMatch:null})],'2026#38')).toBe('evidence_missing')
    expect(applicationOutcome([answer({evidenceMatch:false})],'2026#38')).toBe('evidence_missing')
    expect(applicationOutcome([answer({isCorrect:false})],'2026#38')).toBe('retry_judgment')
    expect(applicationOutcome([answer()],'2026#38')).toBe('applied')
  })
  it('다른 원문항·단계 및 나중 재풀이 성공으로 첫 오답을 대체하지 않는다',()=>{
    expect(applicationOutcome([answer({src:'2024#38'}),answer({phase:'practice'})],'2026#38')).toBe('collecting')
    expect(applicationOutcome([answer({isCorrect:false,answeredAt:'2026-11-25T00:00:00Z'}),answer()],'2026#38')).toBe('retry_judgment')
  })
  it('오답의 dx와 새 기출 check/transfer를 섞지 않고 안전한 복귀 맥락을 유지한다',()=>{
    const wrong=new URL(trainingItemHref(t,'source')!,'http://x'),fresh=new URL(trainingItemHref(t,'independent')!,'http://x')
    expect(wrong.searchParams.get('dx')).toBe(t.source.sessionId);expect(wrong.searchParams.has('check')).toBe(false)
    expect(fresh.searchParams.get('check')).toBe('1');expect(fresh.searchParams.get('phase')).toBe('transfer');expect(fresh.searchParams.get('src')).toBe('2026-38')
    expect(fresh.searchParams.has('dx')).toBe(false);expect(fresh.searchParams.get('map_origin')).toBe('goal');expect(fresh.searchParams.get('goal_cell')).toBe('R2-D2')
    expect(trainingItemHref({...t,independent:null},'independent')).toBeNull()
    expect(trainingItemHref({...t,outcome:'applied'},'independent')).toBeNull()
    const back=new URL(trainingMapHref(t,'00000000-0000-4000-8000-000000000002'),'http://x')
    expect(back.pathname).toBe('/csat/goal');expect(back.searchParams.get('goal_cell')).toBe('R2-D2');expect(back.searchParams.get('goal_book')).toBe('00000000-0000-4000-8000-000000000002')
  })
  it('교재 분량은 등록 꼭지/실제 문항으로만 말하고 교재별 우열을 만들지 않는다',()=>{
    const offer={itemTypes:['insert'],units:2,lessonsPerUnit:3,lessonMinutes:12,fit:'exact' as const}
    expect(insertBookReason(offer)).toContain('등록된 6꼭지')
    const reason=insertBookReason(offer,{unitNo:2,lessonNo:1,items:2} as never)
    expect(reason).toContain('2단원 1꼭지');expect(reason).toContain('실제 2문항');expect(reason).toContain('우열이 확인된 것은 아니에요')
    expect(insertBookReason({...offer,itemTypes:['order']})).toBeNull()
  })
  it('결과마다 실제 다음 행동이 다르고 원인 후보·유지·도달을 확정하지 않는다',()=>{
    const html=(outcome:InsertTraining['outcome'])=>renderToStaticMarkup(<InsertTrainingV2 training={{...t,outcome}} onBook={()=>{}} />)
    expect(html('collecting')).toContain('원인 후보')
    expect(html('evidence_missing')).toContain('다음 시험 응답지 입력·확인')
    expect(html('retry_judgment')).toContain('방법 조정')
    expect(html('applied')).toContain('다음 약점의 근거·교재 확인')
    for(const mode of ['collecting','evidence_missing','retry_judgment','applied'] as const)expect(html(mode)).toContain('기존 적격 응답지 기준')
  })
  it('바꾼 꼭지와 적격 재확인은 첫 적용을 다시 만들지 않고 안전한 복귀를 싣는다',()=>{
    const repair={bookId:'00000000-0000-4000-8000-000000000002',title:'등록 교재',lesson:{lessonId:'l2',unitNo:1,lessonNo:2,items:2} as never,reason:'등록된 다른 꼭지'}
    const model={...t,outcome:'retry_judgment' as const,repair,recheck:{slug:'2024-38',label:'적격 문항',dueAt:'2026-11-26T00:00:00Z'}}
    expect(trainingItemHref(model,'independent')).toBeNull();expect(trainingLessonHref(model,true)).toContain('/l2')
    const u=new URL(trainingRecheckHref(model)!,'http://x')
    expect(u.searchParams.get('phase')).toBe('delayed');expect(u.searchParams.get('src')).toBe('2026-38');expect(u.searchParams.get('goal_book')).toBe(repair.bookId)
    const html=renderToStaticMarkup(<InsertTrainingV2 training={model} onBook={()=>{}} />)
    expect(html).toContain('다른 꼭지에서 두 위치 대조');expect(html).toContain('다음 시험 응답지 입력·확인')
    const noEvidence=renderToStaticMarkup(<InsertPositionContrast remaining={['Before.','After.']} insert="Middle." mine={0} verified={1} allowed={[0,1,2]} evidence={null} />)
    expect(noEvidence).toContain('원인은 잠정');expect(noEvidence).not.toContain('위치로 두 연결 확인')
  })
  it('풀이 시작 전에 정답 위치나 해설을 요구/노출하지 않는다',()=>{
    const html=renderToStaticMarkup(<InsertLessonTraining items={[{id:'i',type:'insert',paragraphIdx:0,payload:{remaining:['First.','After.'],insert_sentence:'Middle.',gap_count:3}}]} grade={async()=>({ok:false,error:'unused'})} onGraded={()=>{}} onExplanation={()=>{}} />)
    expect(html).toContain('First.');expect(html).toContain('Middle.');expect(html).not.toContain('data-testid="insert-verified-explanation"');expect(html).not.toContain('내 위치 1번째 · 확인된 위치');expect(html).not.toContain('evidenceMatch')
  })
})
