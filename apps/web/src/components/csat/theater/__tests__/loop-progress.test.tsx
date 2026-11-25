// apps/web/src/components/csat/theater/__tests__/loop-progress.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LoopRail, loopProgress, loopStage, type LoopProgressInput } from '../LoopRail'

const base: LoopProgressInput = { active:null, judgeAvailable:true, recordedAnswer:false, practicedAnswer:false, viewedFirst:false, revealed:false, withheld:false, criterionAvailable:true, criterionSaved:false, phase:'practice', probeResult:null, visited:[] }
const state = { phase:'practice' as const, judging:false, probing:false, contrastOn:false, criterionKept:false }

describe('열린 본문으로만 활성 단계를 정한다', () => {
  it('해설 선열람·이전 답안·분석 미열람·평가 과제에는 기준 단계로 떨어지지 않는다', () => {
    expect(loopStage(state)).toBeNull()
    expect(loopStage({...state,criterionKept:true})).toBeNull()
  })
  it('기준 본문이 실제 열리고 자료가 있을 때만 4다', () => {
    expect(loopStage({...state,contrastOn:true,step:'criterion',hasCriterion:true})).toBe('criterion')
    expect(loopStage({...state,contrastOn:true,step:'criterion',hasCriterion:false})).toBeNull()
    expect(loopStage({...state,contentStage:'criterion'})).toBe('criterion')
  })
  it('한눈에 분석·읽기 강의는 독립 모드이며 배경의 단계는 활성화하지 않는다', () => {
    expect(loopStage({...state,contrastOn:true,step:'criterion',visible:false})).toBeNull()
    expect(loopStage({...state,judging:true,visible:false})).toBeNull()
  })
  it('적용·재확인은 판단 본문의 맥락이며 다른 실제 본문을 덮어쓰지 않는다', () => {
    expect(loopStage({...state,phase:'transfer',judging:true})).toBe('apply')
    expect(loopStage({...state,phase:'delayed',judging:true})).toBe('recheck')
    expect(loopStage({...state,phase:'transfer',contrastOn:true,step:'contrast'})).toBe('contrast')
    expect(loopStage({...state,phase:'delayed'})).toBeNull()
  })
})

describe('완료·건너뜀·이용 불가는 근거에서만 표시한다', () => {
  it('4를 열어도 1~3을 완료로 만들지 않는다', () => {
    const p=loopProgress({...base,active:'criterion',revealed:true})
    expect(p.judge.state).toBe('todo')
    expect(p.miss.state).not.toBe('done')
    expect(p.contrast.state).not.toBe('done')
    expect(p.criterion.state).toBe('now')
  })
  it('선열람은 건너뜀이며 답안·오답 확인·대조 완료가 아니다', () => {
    const p=loopProgress({...base,viewedFirst:true})
    expect(p.judge.state).toBe('skipped')
    expect(p.contrast.state).toBe('todo')
    expect(p.miss.state).not.toBe('done')
  })
  it('이전 저장 답안은 판단만 남기고 나머지 완료를 추측하지 않는다', () => {
    const p=loopProgress({...base,recordedAnswer:true})
    expect(p.judge.state).toBe('done')
    expect(p.criterion.state).toBe('todo')
    expect(p.apply.state).toBe('todo')
  })
  it('학평 승인 범위·전용 도구 결속은 공통 7단계의 노출과 분리한다', () => {
    const p=loopProgress({...base,judgeAvailable:false,judgeReason:'승인된 채점 범위가 아니에요.'})
    const html=renderToStaticMarkup(<LoopRail stage={null} progress={p}/>)
    expect((html.match(/data-step=/g)||[])).toHaveLength(7)
    expect(p.judge.state).toBe('unavailable')
    expect(p.judge.reason).toContain('승인된 채점 범위')
    expect(html).not.toContain('aria-current="step"')
  })
  it('정답 비공개를 유지하며 기존 답안은 지우거나 완료를 추가하지 않는다', () => {
    const p=loopProgress({...base,withheld:true,recordedAnswer:true})
    for(const key of ['contrast','criterion','apply','summary'] as const) expect(p[key].state).toBe('unavailable')
    expect(p.judge.state).toBe('done')
    expect(p.criterion.reason).toContain('직접 열기')
  })
  it('대조·적용 안내 열람은 수행 완료와 구분한다', () => {
    const p=loopProgress({...base,revealed:true,visited:['contrast','apply','summary']})
    expect(p.contrast.state).toBe('seen')
    expect(p.apply.state).toBe('seen')
    expect(p.summary.state).toBe('seen')
    expect(p.recheck.state).toBe('todo')
  })
  it('기준 저장과 실제 후속 확인의 결과만 완료로 쓴다', () => {
    const p=loopProgress({...base,criterionSaved:true,probeResult:'done'})
    expect(p.criterion.state).toBe('done')
    expect(p.miss.state).toBe('done')
    expect(loopProgress({...base,probeResult:'skipped'}).miss.state).toBe('skipped')
  })
  it('적용·재확인 답안은 처음 풀기 완료로 중복 표시하지 않는다', () => {
    for (const phase of ['transfer','delayed'] as const) {
      const p=loopProgress({...base,phase,recordedAnswer:true})
      expect(p.judge.state).toBe('unavailable')
      expect(p[phase==='transfer'?'apply':'recheck'].state).toBe('done')
    }
  })
  it('적용·재확인 선열람도 해당 단계의 건너뜀으로 구분한다', () => {
    expect(loopProgress({...base,phase:'transfer',viewedFirst:true}).apply.state).toBe('skipped')
    expect(loopProgress({...base,phase:'delayed',viewedFirst:true}).recheck.state).toBe('skipped')
  })
  it('옛 stage 단독 호출도 이전 단계 완료를 추론하지 않는다', () => {
    const html=renderToStaticMarkup(<LoopRail stage="criterion"/>)
    expect(html).not.toContain('data-state="done"')
    expect(html).toContain('data-stage="criterion"')
  })
})
