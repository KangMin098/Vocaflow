// apps/web/src/lib/play-worksheets/drafts.ts
import { PLAY_WORKSHEET_ART, PLAY_WORKSHEET_UNSUPPORTED_ART, renderPlayWorksheetDocument, playWorksheetParentGuide, validatePlayWorksheetSpec, type PlayWorksheetV2Spec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
import type { PlayBundle } from '@/app/kids/_data/bundles'
import { playWorksheetUnitRevision, worksheetHash } from './model'

export interface PlayWorksheetPlan { mode: PlayWorksheetV2Spec['mode']; words: string[]; createPrompts?: string[] }
export interface PlayWorksheetDraft {
  unitId:string; unitRevision:string; artifactRevision:string; specSha256:string; htmlSha256:string; pages:2
  htmlPath:string; parentGuide:string; spec:PlayWorksheetV2Spec; review:null
}
const meanings: Record<keyof typeof PLAY_WORKSHEET_UNSUPPORTED_ART,string> = {
  red:'빨강',blue:'파랑',yellow:'노랑',green:'초록',orange:'주황',pink:'분홍',brown:'갈색',black:'검정',white:'하양',
  one:'하나',two:'둘',three:'셋',four:'넷',five:'다섯',six:'여섯',seven:'일곱',eight:'여덟',nine:'아홉',ten:'열',
  mom:'엄마',dad:'아빠',brother:'남자 형제',sister:'여자 형제',baby:'아기',family:'가족',
  run:'달리다',sit:'앉다',eat:'먹다',sleep:'자다',up:'위',down:'아래',big:'큰',small:'작은',hot:'더운·뜨거운',cold:'추운·차가운',happy:'기쁜',sad:'슬픈',
}
/** Source binding is deterministic. Live dictionary and independent print review remain publication gates. */
export function buildPlayWorksheetDraft(bundle:PlayBundle, unitId:string, plan:PlayWorksheetPlan, revision:string):{entry:PlayWorksheetDraft;html:string} {
  const units=bundle.units.filter(unit=>unit.id===unitId),unit=units[0]
  const levels=bundle.islands.flatMap(island=>island.levels).filter(level=>level.unitIds.includes(unitId))
  if(units.length!==1||levels.length!==1||levels[0].vLevel!==0)throw new Error('Unique V0 source unit required')
  const quizzes=bundle.quizzes.filter(quiz=>quiz.id===unit.quizId)
  if(quizzes.length!==1||quizzes[0].unitId!==unit.id||!Array.isArray(plan.words)||plan.words.some(word=>!unit.wordIds.includes(word)))throw new Error('Worksheet plan must use only its source unit words and quiz')
  const labels=Object.fromEntries(plan.words.map(word=>[word, Object.prototype.hasOwnProperty.call(PLAY_WORKSHEET_ART,word) ? PLAY_WORKSHEET_ART[word as keyof typeof PLAY_WORKSHEET_ART].label : meanings[word as keyof typeof meanings]]))
  const candidate:PlayWorksheetV2Spec={schemaVersion:2,unitId,unitRevision:playWorksheetUnitRevision(unit,bundle.courses,quizzes[0]),artifactRevision:revision,title:`${unit.title} · 손으로 놀아요`,vLevel:0,mode:plan.mode,words:[...plan.words],traceWords:plan.words.slice(0,2),matchWords:plan.mode==='trace-match'?[...plan.words.slice(1),plan.words[0]]:[],labels,createPrompts:plan.createPrompts??[]}
  const spec=validatePlayWorksheetSpec(candidate) as PlayWorksheetV2Spec,html=renderPlayWorksheetDocument(spec)
  const entry:PlayWorksheetDraft={unitId,unitRevision:spec.unitRevision,artifactRevision:revision,specSha256:worksheetHash(spec),htmlSha256:worksheetHash(html),pages:2,htmlPath:`/worksheets/everyen-play/${unitId}-${revision}.html`,parentGuide:playWorksheetParentGuide(spec),spec,review:null}
  return {entry,html}
}
