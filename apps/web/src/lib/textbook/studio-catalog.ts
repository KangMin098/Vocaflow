import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'
import { SAMPLE_TYPE_SUPPORT, type LocalSampleVolume } from './local-sample'

export const profiles = [
  ['역할 전환 어휘','중등 기초','V3','혼동 동사·인출','쓰기'],
  ['제목의 범위','초등 고학년~중등','V4','중심 의미','선택'],
  ['한 단어의 차이','중등','V4','선지 대응','선택'],
  ['답과 근거','중등','V4','근거 위치','선택'],
  ['수식 범위','중등','V4','수식 범위','선택'],
  ['새 지문 재확인','중등','V4','인과 근거','지연'],
  ['그림과 목소리','유아','V0','듣고 가리키기','보호자·음성'],
  ['함께 읽는 해독책','유아~초등 저학년','V1','해독','보호자·낭독'],
  ['수준별 공동 토론','초등 고학년~중등','V3–4','말하기','짝 활동'],
  ['변하는 도표','초등 고학년','V3','자료 해석','도표'],
  ['반론과 수정','중등 심화~고등','V5','영작','서술'],
  ['제한 시간 대조','고등 기초 보완','V4','목적 파악','시간 비교'],
].map(([name,age,level,skill,medium],i)=>({kind:i+1,name,age,level,skill,medium,
  role:'guided_practice', independentAssessment:false, calibrated:false, applicationSupply:false}))

export function routeMatrix() {
  return SERIES_CATALOG.flatMap(series=>series.rungs.map(r=>{
    const enabled=series.intent==='active' && ['reading','syntax','vocab'].includes(series.id)
    const types=r.types.filter(t=>Object.hasOwn(SAMPLE_TYPE_SUPPORT,t))
    const local=enabled && types.length>0
    return { series:series.id, title:series.brand, step:r.step, levels:r.vLevels, types, local,
      path:local?'비공개 시제품':series.id==='everyen-play'?'Play 워크시트':'정규 조판 자격 확인 필요',
      reason:!enabled?'별도 제작 경로':!local?'로컬 처리 유형 없음':'정규 발행·공급 별도 확인',
      unavailable:r.types.filter(t=>!types.includes(t)) }
  }))
}

// A route is not proof that an arbitrary manuscript belongs to this level.
export function objectiveError(v:LocalSampleVolume) {
  const types=new Set(v.activities.map(a=>a.type))
  if(v.series==='reading' && !['main_point','topic','title'].some(t=>types.has(t))) return 'reading_objective_missing'
  if(v.series==='syntax' && !types.has('grammar_choice')) return 'syntax_objective_missing'
  if(v.series==='vocab' && (!types.has('vocab_choice') || !types.has('blank_word'))) return 'vocab_objective_missing'
  return null
}

// Operators must state why older learners are being given a lower-band exercise.
// Evidence is a planning record, never a calibrated claim about proficiency.
export function placementValid(value:unknown,step:number){
  if(!value||typeof value!=='object'||Array.isArray(value)) return false
  const x=value as Record<string,unknown>
  const fields=['age','band','use','medium','minutes','evidence','reason','curriculum']
  return Object.keys(x).length===fields.length && fields.every(k=>Object.hasOwn(x,k)) &&
    ['age','evidence','reason','curriculum'].every(k=>typeof x[k]==='string' && x[k].trim().length>0 && x[k].length<500) &&
    ['print','screen'].includes(String(x.medium)) && typeof x.medium==='string' &&
    typeof x.minutes==='number' && Number.isInteger(x.minutes) && x.minutes>=1 && x.minutes<=180 &&
    typeof x.band==='number' && Number.isInteger(x.band) && x.band>=0 && x.band<=8 &&
    ((x.use==='target' && x.band===step) || (x.use==='remedial' && x.band<step))
}
