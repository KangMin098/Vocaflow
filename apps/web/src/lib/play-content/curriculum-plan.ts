// apps/web/src/lib/play-content/curriculum-plan.ts
import type { KidsActivity } from '@/components/kids/contracts'

/**
 * everyEn Play 전체 범위·순서 v2 (2026-12-13 사용자 지시) — 섬 6 × 레벨 5 × 유닛 6 = 180 유닛, 900일.
 * 낱말 원천: 2022 개정 교육과정 기본 어휘(shared_dictionary list_tags kcurr2022_1 초등 · kcurr2022_2 중학 추가),
 * 고정본 scripts/kids/curriculum-v2/kcurr2022.json (export-kcurr.mts). 섬 1은 island-one.ts 의 기존 30 유닛을 그대로 비춘다.
 * 유닛은 이 데이터에서 다시 만들 수 있다(화면이 바뀌면 재생성). 생산 관문(dictionary_kid_core·kid_safe)은 별도다.
 */
export type PlayActivityKind = KidsActivity['kind']
export type WritingStep = 'sentence-build' | 'sentence-blank' | 'sentence-copy'
export type DayTemplateId = 'I1_BASE' | 'I1_THEME' | 'I1_THEME_COLOR' | 'I2' | 'I2_CVC' | 'I2_REVIEW' | 'I3' | 'I3_REVIEW' | 'I4' | 'I4_REVIEW' | 'I5' | 'I5_REVIEW' | 'I6' | 'I6_REVIEW'
export type IslandId = 'sound-island' | 'letter-island' | 'phonics-island' | 'word-island' | 'sentence-island' | 'story-island'
export type RungLevel = 0 | 1 | 2

type RawUnit = {
  id: string; title: string; levelOrder: number; kind: 'teach' | 'review'; focus: string
  newWords: readonly string[]; sightWords?: readonly string[]
  /**
   * 새로 가르치지 않고 활동에 다시 쓰는 이미 아는 낱말. 섬 1은 유닛 낱말 줄, 섬 2는 그 글자 소리에 맞는 섬 1 낱말(sun·cat·dog·bed…).
   * 섬 2 newWords 는 IPA(kcurr2022.json ipa)로 검증한다 — 자음 글자는 첫 음소가 그 글자의 기본 소리, 모음 글자는 첫 음소가 짧은 모음
   * (o·u는 목록에 그런 낱말이 모자라 첫 모음이 그 짧은 모음인 낱말로 보충), 레벨 10은 짧은 모음 CVC. 맞는 그림 낱말이 모자라면 8개를 채우지 않는다(최소 3).
   */
  practiceWords?: readonly string[]
  reader: { title: string; pattern: string }; days: DayTemplateId; writing?: WritingStep
}
export type CurriculumUnitPlan = Omit<RawUnit, 'days'> & {
  islandId: IslandId; island: number; unitInLevel: number; dayTemplate: DayTemplateId
  /** 5일 × 하루 활동(등록부 kind). 쓰기 칸은 writing 단계로 채운다. */
  activities: readonly (readonly PlayActivityKind[])[]
  rung: RungLevel; grade: string; todoLevel: string
}
export type CurriculumLevelPlan = { order: number; islandId: IslandId; title: string; rung: RungLevel; grade: string; todoLevel: string; unitIds: readonly string[] }
export type CurriculumIslandPlan = { id: IslandId; order: number; title: string; vLevel: string; rung: RungLevel; grade: string; newWordsPerUnit: number | null; can: string; levels: readonly CurriculumLevelPlan[] }

/** 'write' = 그 레벨의 쓰기 사다리 단계. 한 문장 베껴 쓰기는 sentence-build(완성 문장을 먼저 보여 준 뒤 조각 맞추기)로 채점한다 — 자유 입력 채점 없음. */
type Slot = PlayActivityKind | 'write'
const DAY_TEMPLATES: Record<DayTemplateId, readonly (readonly Slot[])[]> = {
  I1_BASE: Array.from({ length: 5 }, () => ['listen', 'trace', 'initial', 'repeat', 'book'] as const),
  I1_THEME: [
    ['picture-card', 'listen', 'listen-find', 'repeat', 'chant', 'book'], ['sound-compare', 'listen-move', 'listen-order', 'repeat', 'chant', 'book'],
    ['picture-match', 'word-find', 'word-bingo', 'repeat', 'chant', 'book'], ['listen-find', 'listen-order', 'sound-compare', 'repeat', 'picture-card', 'book'],
    ['listen', 'word-bingo', 'picture-match', 'repeat', 'chant', 'book'],
  ],
  I1_THEME_COLOR: [
    ['picture-card', 'listen', 'listen-find', 'repeat', 'chant', 'book'], ['sound-compare', 'listen-move', 'listen-order', 'repeat', 'chant', 'book'],
    ['picture-match', 'word-find', 'word-bingo', 'repeat', 'chant', 'book'], ['listen-find', 'listen-order', 'listen-color', 'repeat', 'picture-card', 'book'],
    ['listen', 'word-bingo', 'picture-match', 'repeat', 'chant', 'book'],
  ],
  I2: [
    ['picture-card', 'listen', 'trace', 'case-match', 'chant', 'book'], ['sound-compare', 'initial', 'trace', 'listen-find', 'repeat', 'book'],
    ['initial', 'word-find', 'case-match', 'word-bingo', 'repeat', 'book'], ['listen-order', 'trace', 'initial', 'picture-match', 'chant', 'book'],
    ['listen', 'case-match', 'word-bingo', 'picture-match', 'repeat', 'book'],
  ],
  I2_CVC: [
    ['picture-card', 'listen', 'initial', 'final', 'chant', 'book'], ['sound-compare', 'final', 'missing-letter', 'trace', 'repeat', 'book'],
    ['letter-tiles', 'missing-letter', 'read-pick', 'word-bingo', 'repeat', 'book'], ['rhyme-match', 'letter-tiles', 'read-match', 'picture-match', 'chant', 'book'],
    ['listen', 'read-pick', 'odd-one-out', 'letter-tiles', 'repeat', 'book'],
  ],
  I2_REVIEW: [
    ['listen', 'case-match', 'word-bingo', 'initial', 'chant', 'book'], ['sound-compare', 'trace', 'picture-match', 'final', 'repeat', 'book'],
    ['word-find', 'missing-letter', 'case-match', 'listen-order', 'repeat', 'book'], ['picture-card', 'initial', 'word-bingo', 'listen-find', 'chant', 'book'],
    ['listen', 'case-match', 'picture-match', 'initial', 'repeat', 'book'],
  ],
  I3: [
    ['picture-card', 'listen', 'initial', 'final', 'chant', 'book'], ['sound-compare', 'rhyme-match', 'odd-one-out', 'missing-letter', 'repeat', 'book'],
    ['word-change', 'letter-tiles', 'read-pick', 'word-bingo', 'repeat', 'book'], ['read-match', 'spell-pick', 'sentence-picture', 'listen-order', 'repeat', 'book'],
    ['book', 'read-pick', 'word-sort', 'rhyme-match', 'repeat', 'picture-match'],
  ],
  I3_REVIEW: [
    ['read-pick', 'rhyme-match', 'odd-one-out', 'word-change', 'repeat', 'book'], ['word-sort', 'letter-tiles', 'read-match', 'sound-compare', 'chant', 'book'],
    ['spell-pick', 'missing-letter', 'word-bingo', 'read-pick', 'repeat', 'book'], ['sentence-picture', 'word-change', 'odd-one-out', 'listen-order', 'repeat', 'book'],
    ['book', 'read-match', 'word-sort', 'spell-pick', 'repeat', 'picture-match'],
  ],
  I4: [
    ['picture-card', 'sight-pop', 'listen', 'read-match', 'chant', 'book'], ['sight-pop', 'spell-pick', 'letter-tiles', 'word-sort', 'repeat', 'book'],
    ['read-pick', 'word-change', 'missing-letter', 'word-bingo', 'repeat', 'book'], ['sentence-picture', 'write', 'sight-pop', 'read-match', 'repeat', 'book'],
    ['book', 'read-pick', 'write', 'spell-pick', 'repeat', 'odd-one-out'],
  ],
  I4_REVIEW: [
    ['sight-pop', 'read-match', 'word-sort', 'spell-pick', 'repeat', 'book'], ['read-pick', 'letter-tiles', 'odd-one-out', 'sight-pop', 'chant', 'book'],
    ['sentence-picture', 'write', 'word-bingo', 'read-match', 'repeat', 'book'], ['word-change', 'spell-pick', 'sight-pop', 'listen-order', 'repeat', 'book'],
    ['book', 'write', 'read-pick', 'word-sort', 'repeat', 'sight-pop'],
  ],
  I5: [
    ['picture-card', 'listen', 'sentence-picture', 'chant', 'repeat', 'book'], ['sentence-picture', 'listen-order', 'sentence-build', 'read-match', 'repeat', 'book'],
    ['read-pick', 'spell-pick', 'word-sort', 'sentence-blank', 'repeat', 'book'], ['scene-order', 'write', 'sentence-picture', 'sight-pop', 'repeat', 'book'],
    ['book', 'sentence-blank', 'write', 'read-match', 'repeat', 'word-bingo'],
  ],
  I5_REVIEW: [
    ['sentence-picture', 'sentence-build', 'read-match', 'listen-order', 'chant', 'book'], ['sentence-blank', 'spell-pick', 'word-sort', 'read-pick', 'repeat', 'book'],
    ['scene-order', 'write', 'sentence-picture', 'word-bingo', 'repeat', 'book'], ['read-match', 'sentence-blank', 'odd-one-out', 'sight-pop', 'repeat', 'book'],
    ['book', 'write', 'sentence-picture', 'scene-order', 'repeat', 'read-pick'],
  ],
  I6: [
    ['picture-card', 'book', 'listen', 'scene-order', 'chant', 'repeat'], ['book', 'sentence-picture', 'read-pick', 'sentence-blank', 'repeat', 'scene-order'],
    ['read-match', 'spell-pick', 'word-sort', 'sentence-build', 'repeat', 'book'], ['book', 'scene-order', 'write', 'sentence-blank', 'repeat', 'read-pick'],
    ['book', 'write', 'sentence-picture', 'odd-one-out', 'repeat', 'scene-order'],
  ],
  I6_REVIEW: [
    ['book', 'scene-order', 'sentence-picture', 'read-match', 'repeat', 'chant'], ['book', 'sentence-blank', 'read-pick', 'word-sort', 'repeat', 'scene-order'],
    ['book', 'write', 'spell-pick', 'sentence-build', 'repeat', 'odd-one-out'], ['book', 'scene-order', 'sentence-blank', 'read-match', 'repeat', 'listen-order'],
    ['book', 'write', 'sentence-picture', 'scene-order', 'repeat', 'read-pick'],
  ],
}

/** 섬 메타 — 교육과정 사다리(curriculum_rungs 0·1·2)·학년 근사·토도영어 레벨 문자(비교용, 26레벨을 30레벨에 선형 대응). */
const ISLAND_META: readonly Omit<CurriculumIslandPlan, 'levels'>[] = [
  { id: 'sound-island', order: 1, title: '소리 섬', vLevel: 'V0', rung: 0, grade: '초1 이전(교육과정 전 단계)', newWordsPerUnit: null, can: '생활 낱말을 듣고 고른다. 영어 소리와 리듬에 익숙해진다' },
  { id: 'letter-island', order: 2, title: '글자 섬', vLevel: 'V0', rung: 0, grade: '초1~2(초3 준비)', newWordsPerUnit: 8, can: '알파벳 이름과 소리(합성 파닉스 순서)를 알고 대·소문자를 쓰며 CVC를 이어 읽는다' },
  { id: 'phonics-island', order: 3, title: '파닉스 섬', vLevel: 'V1', rung: 1, grade: '초3', newWordsPerUnit: 12, can: '3a 두 글자 소리·이어진 자음, 3b 마법의 e·모음 짝·r 모음 낱말을 소리 내어 읽는다' },
  { id: 'word-island', order: 4, title: '낱말 섬', vLevel: 'V1', rung: 1, grade: '초4', newWordsPerUnit: 12, can: '사이트 워드를 바로 읽고 철자를 맞추며 문장 만들기→빈칸→한 문장 베껴 쓰기로 쓴다' },
  { id: 'sentence-island', order: 5, title: '문장 섬', vLevel: 'V1~V2', rung: 2, grade: '초5', newWordsPerUnit: 15, can: '기본 문형의 문장을 듣고, 말하고, 순서를 맞추고, 따라 쓴다' },
  { id: 'story-island', order: 6, title: '이야기 섬', vLevel: 'V2', rung: 2, grade: '초6', newWordsPerUnit: 15, can: '그림책을 혼자 읽고 내용을 말한다. 짧은 글을 쓴다' },
]
const LEVEL_TITLES: readonly (readonly string[])[] = [['첫 소리 산책','우리의 하루','바깥 세상','함께 해요','소리 섬 한 바퀴'],['s a t p i n','c k e h r m d','g o u l f b','j z w v y x qu · 글자 이름','CVC 이어 읽기'],['두 글자 한 소리','이어진 자음','마법의 e','모음 짝꿍','r이 바꾸는 모음'],['자주 보는 말 1 · 여럿','자주 보는 말 2 · 동작','낱말 짜임','생활 낱말 무리','교과 낱말 무리'],['좋아하는 것·가진 것','묻고 찾기','수·마음·함께','때·날씨·지금','사람·장소·약속'],['이야기의 뼈대','마음과 까닭','설명하는 글','여러 갈래 글','나의 글']]
const TODO_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** 토도영어 26레벨(A~Z)을 30레벨에 선형으로 대응한 비교용 근사치. */
export function todoLevelFor(levelOrder: number): string { return TODO_LETTERS[Math.floor(((levelOrder - 1) * 26) / 30)] }

/** 2022 교육과정 초등 목록(kcurr2022_1)에서 뺀 낱말과 까닭. 나머지 초등 낱말은 섬 5까지 모두 배치된다. */
export const KCURR1_EXCLUSIONS: Readonly<Record<string, string>> = {
  colour: '철자 변이 — color로 가르침',
  favourite: '철자 변이 — favorite로 가르침',
  grey: '철자 변이 — gray로 가르침',
  programme: '철자 변이 — program으로 가르침',
  maths: '철자 변이 — mathematics로 가르침',
  dialog: '철자 변이 — dialogue로 가르침',
  cooky: '철자 변이 — cookie로 가르침',
  cheque: '영국식 금융 낱말 — check로 가르침',
  nay: '고어·격식 낱말',
  nope: '속어',
  fat: '체형 낱말 — 외모 평가(놀림) 위험 · 2026-12-13 Codex 독립 검수 지적. 섬 2 짧은 a 자리는 van(중학 목록이지만 그림·CVC 대체 예외 — rice 와 같은 예외)',
  kill: '폭력 — 5~8세 부적합',
  war: '폭력 — 5~8세 부적합',
  death: '죽음 — 5~8세 부적합',
  dead: '죽음 — 5~8세 부적합',
  die: '죽음 — 5~8세 부적합',
  wine: '술',
  god: '종교 — 공용 유아 교재 중립성',
  campaign: '정치·광고 추상어',
}
/** 중학 추가 목록(kcurr2022_2)에서 아이 부적합·철자 변이로 뺀 낱말. */
export const KCURR2_EXCLUSIONS: Readonly<Record<string, string>> = {
  alcohol: '술',
  beer: '술',
  pub: '술집',
  cigarette: '담배',
  drug: '약물',
  bomb: '폭력',
  gun: '폭력',
  weapon: '폭력',
  army: '군사',
  military: '군사',
  navy: '군사',
  soldier: '군사',
  battle: '폭력',
  attack: '폭력',
  crime: '범죄',
  prison: '범죄',
  victim: '범죄',
  violent: '폭력',
  rob: '범죄',
  steal: '범죄',
  thief: '범죄',
  arrest: '범죄',
  accuse: '범죄',
  punish: '처벌',
  poison: '위험',
  slave: '노예',
  sex: '성',
  breast: '신체 민감어',
  pregnant: '임신',
  divorce: '이혼',
  hell: '욕설·종교',
  bless: '종교',
  pray: '종교',
  heaven: '종교',
  guilt: '정서 부담 추상어',
  wound: '상처·폭력',
  suffer: '정서 부담 추상어',
  depress: '정서 부담',
  desperate: '정서 부담',
  disgust: '정서 부담',
  politics: '정치',
  elect: '정치',
  vote: '정치',
  govern: '정치',
  tax: '경제 추상어',
  debt: '경제 추상어',
  loan: '경제 추상어',
  salary: '경제 추상어',
  wage: '경제 추상어',
  catalogue: '철자 변이',
  defence: '철자 변이',
  favour: '철자 변이',
  honour: '철자 변이',
  humour: '철자 변이',
  labour: '철자 변이',
  licence: '철자 변이',
  neighbour: '철자 변이',
  practise: '철자 변이',
  theatre: '철자 변이',
  technic: '철자 변이',
}
/** 중학 추가 목록 중 학술·행정·추상어 — 부적합이 아니라 Play 범위 밖(everyEn 초등·중등 과정)으로 미룬다. */
export const KCURR2_DEFERRED: readonly string[] = [
  'absolute','access','account','adapt','admit','advance','advertise','advise','affair','affect','agent','aid','aim','allow','alter','analysis','annual','appeal',
  'apply','appoint','appreciate','appropriate','approach','arrange','assess','assign','assist','associate','assume','atmosphere','attempt','attend','attitude','audience','automatic','average',
  'aware','basis','belief','benefit','billion','bind','bond','brand','budget','cable','capable','capital','career','cast','category','cell','century','chairman',
  'channel','characteristic','charge','circumstance','citizen','civil','claim','client','combine','command','comment','commerce','committee','community','complex','complicate','concept','concern',
  'conflict','confirm','conscious','consider','constant','consume','content','context','contract','contribute','converse','convince','cope','council','county','credit','crisis','current',
  'debate','define','definite','degree','demand','demonstrate','deny','depend','despite','detect','determine','develop','discipline','document','domestic','donate','duty','economy',
  'edit','educate','effect','element','emphasize','employ','engage','entire','establish','estimate','evidence','examine','exhaust','expand','expense','expose','extend','extreme',
  'factor','faith','finance','firm','folk','found','frankly','function','fund','gain','gear','general','glory','grant','guarantee','identity','ignore','illustrate',
  'immediate','impress','income','indicate','individual','industry','influence','inspect','instance','instruct','insure','intend','intense','intent','internal','invest','investigate','involve',
  'justice','labor','lay','lean','league','legal','license','locate','maintain','major','manufacture','mass','maximum','mental','method','minor','mission','moral',
  'moreover','motion','mount','mill','nerve','object','observe','obvious','occasion','occur','odd','oppose','otherwise','overall','particular','per','policy','possess',
  'potential','practical','presence','previous','prime','principle','privacy','probable','proceed','process','profession','profit','promote','property','propose','quote','range','rate',
  'rather','recognize','reduce','refer','reflect','regard','region','relate','release','rely','remark','represent','require','reserve','resist','resource','respond','result',
  'secure','seek','select','senior','series','session','settle','situate','somewhat','source','species','specific','spirit','sponsor','stable','standard','state','stock',
  'strategy','structure','suppose','survey','suspect','tend','tense','term','theory','therefore','thus','trace','transfer','unite','various','vary','version','vision',
  'volume','whether',
]
/**
 * 섬 2(글자 섬)는 그림 고르기가 중심이라 그림으로 그리기 어려운 낱말을 새 낱말로 쓰지 않는다(2026-12-13 후속 결정).
 * 소리 규칙에는 맞지만 그림이 필수 아닌 섬 5 문형 칸(사이트 워드 표시)으로 옮겼다.
 */
export const ISLAND2_UNPICTURABLE: readonly string[] = [
  'add','answer','act','invite','image','energy','enter','understand','ugly','luck','year','get','set','bill','quiz','internet','young',
]

const RAW_UNITS: readonly RawUnit[] = [
  {id:'sky-things',title:'하늘과 내 물건',levelOrder:1,kind:'teach',focus:'그림 낱말 소리 + 첫 글자 맛보기',newWords:['sun','moon','star','rain','book','cup','hat','egg','red','blue'],practiceWords:['sun','moon','star','rain','book','cup','hat','egg','red','blue'],reader:{title:'Sky Things',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_BASE'},
  {id:'colors',title:'색깔 정원',levelOrder:1,kind:'teach',focus:'그림 낱말 소리 + 첫 글자 맛보기',newWords:['yellow','green','orange','pink','brown','black','white'],practiceWords:['red','blue','yellow','green','orange','pink','brown','black','white','star'],reader:{title:'Colors',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_BASE'},
  {id:'numbers',title:'하나부터 열까지',levelOrder:1,kind:'teach',focus:'그림 낱말 소리 + 첫 글자 맛보기',newWords:['one','two','three','four','five','six','seven','eight','nine','ten'],practiceWords:['one','two','three','four','five','six','seven','eight','nine','ten'],reader:{title:'Numbers',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_BASE'},
  {id:'animals',title:'동물 친구들',levelOrder:1,kind:'teach',focus:'그림 낱말 소리 + 첫 글자 맛보기',newWords:['bear','bird','cat','cow','dog','fish'],practiceWords:['bear','bird','cat','cow','dog','fish','sun','moon','red','blue'],reader:{title:'Animals',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_BASE'},
  {id:'my-room',title:'내 방에서',levelOrder:1,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['bag','bed','box','door'],practiceWords:['bag','bed','box','door','book','cup'],reader:{title:'My Room',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'first-picnic',title:'소풍 되짚기',levelOrder:1,kind:'review',focus:'앞 유닛 낱말 소리 되짚기',newWords:[],practiceWords:['moon','red','one','dog','bag','cup'],reader:{title:'First Picnic',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME_COLOR'},
  {id:'body-friends',title:'내 몸 친구',levelOrder:2,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['hand','foot','ear','eye','head','mouth'],practiceWords:['hand','foot','ear','eye','head','mouth'],reader:{title:'Body Friends',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'my-family',title:'우리 가족',levelOrder:2,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['mom','dad','brother','sister','baby','family'],practiceWords:['mom','dad','brother','sister','baby','family'],reader:{title:'My Family',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'breakfast',title:'아침 식탁',levelOrder:2,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['bread','rice','milk','water','cake'],practiceWords:['bread','rice','milk','water','egg','cake'],reader:{title:'Breakfast',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'move-together',title:'같이 움직여',levelOrder:2,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['run','sit','eat','sleep','up','down'],practiceWords:['run','sit','eat','sleep','up','down'],reader:{title:'Move Together',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'big-small',title:'크고 작은 세상',levelOrder:2,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['big','small','tree','mouse','horse','car'],practiceWords:['big','small','tree','mouse','horse','car'],reader:{title:'Big Small',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'everyday-review',title:'하루 되짚기',levelOrder:2,kind:'review',focus:'앞 유닛 낱말 소리 되짚기',newWords:[],practiceWords:['hand','mom','bread','run','big','small'],reader:{title:'Everyday Review',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'dress-up',title:'외출 준비',levelOrder:3,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['shoe','hair'],practiceWords:['hat','shoe','bag','hair','head','foot'],reader:{title:'Dress Up',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'animal-homes',title:'동물의 집',levelOrder:3,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['horse','mouse','cat','dog','cow','bird'],reader:{title:'Animal Homes',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'warm-cold',title:'따뜻하고 시원해',levelOrder:3,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['hot','cold'],practiceWords:['hot','cold','sun','rain','milk','water'],reader:{title:'Warm Cold',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'feelings',title:'마음 날씨',levelOrder:3,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['happy','sad'],practiceWords:['happy','sad','family','baby','mom','dad'],reader:{title:'Feelings',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'garden-trip',title:'정원 산책',levelOrder:3,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['tree','bird','yellow','sun','rain','car'],reader:{title:'Garden Trip',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'outside-review',title:'바깥 되짚기',levelOrder:3,kind:'review',focus:'앞 유닛 낱말 소리 되짚기',newWords:[],practiceWords:['hat','shoe','horse','cold','happy','tree'],reader:{title:'Outside Review',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'hands-help',title:'손으로 함께',levelOrder:4,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['arm'],practiceWords:['hand','arm','box','book','cup','door'],reader:{title:'Hands Help',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'feet-go',title:'발로 출발',levelOrder:4,kind:'teach',focus:'그림 낱말 소리 대비',newWords:['leg'],practiceWords:['foot','leg','run','sit','up','down'],reader:{title:'Feet Go',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'look-listen',title:'보고 들어요',levelOrder:4,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['eye','ear','mouth','head','hair','hand'],reader:{title:'Look Listen',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'night-day',title:'낮에서 밤으로',levelOrder:4,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['sun','moon','star','sleep','bed','baby'],reader:{title:'Night Day',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'snack-party',title:'간식 잔치',levelOrder:4,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['cake','bread','milk','water','egg','happy'],reader:{title:'Snack Party',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'together-review',title:'함께 되짚기',levelOrder:4,kind:'review',focus:'앞 유닛 낱말 소리 되짚기',newWords:[],practiceWords:['arm','leg','eye','moon','cake','happy'],reader:{title:'Together Review',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'color-room',title:'알록달록 내 방',levelOrder:5,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['red','blue','green','yellow','bed','box'],reader:{title:'Color Room',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME_COLOR'},
  {id:'count-picnic',title:'소풍에서 세기',levelOrder:5,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['one','two','three','four','cup','bread'],reader:{title:'Count Picnic',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'family-trip',title:'가족 나들이',levelOrder:5,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['family','mom','dad','baby','car','tree'],reader:{title:'Family Trip',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'animal-sounds',title:'동물 다시 듣기',levelOrder:5,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['bear','bird','horse','mouse','fish','cow'],reader:{title:'Animal Sounds',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'opposite-play',title:'반대말 놀이',levelOrder:5,kind:'teach',focus:'그림 낱말 소리 대비',newWords:[],practiceWords:['up','down','big','small','hot','cold'],reader:{title:'Opposite Play',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME'},
  {id:'island-review',title:'소리 섬 되짚기',levelOrder:5,kind:'review',focus:'앞 유닛 낱말 소리 되짚기',newWords:[],practiceWords:['red','two','family','horse','cold','happy'],reader:{title:'Island Review',pattern:'그림 낱말 짝(소리로 듣기)'},days:'I1_THEME_COLOR'},
  {id:'i2-l06-u1',title:'s 소리',levelOrder:6,kind:'teach',focus:'글자 s · /s/',newWords:['sand','sea','sky','ski','snow','salad','son','spoon'],practiceWords:['sun','six','seven','sit','sad','sister'],reader:{title:'Sand and the Sea',pattern:'첫소리 s'},days:'I2'},
  {id:'i2-l06-u2',title:'a 소리',levelOrder:6,kind:'teach',focus:'글자 a · 짧은 /æ/',newWords:['apple','animal','album','aunt','ask'],practiceWords:['cat','hat','bag','hand','black','family'],reader:{title:'Apple and the Animal',pattern:'첫소리 a'},days:'I2'},
  {id:'i2-l06-u3',title:'t 소리',levelOrder:6,kind:'teach',focus:'글자 t · /t/',newWords:['toy','taxi','tire','tape','tail','tent','train','table'],practiceWords:['ten','two','tree'],reader:{title:'Toy and the Taxi',pattern:'첫소리 t'},days:'I2'},
  {id:'i2-l06-u4',title:'p 소리',levelOrder:6,kind:'teach',focus:'글자 p · /p/',newWords:['page','park','paper','pilot','piano','pizza','pencil','potato'],practiceWords:['pink'],reader:{title:'Page and the Park',pattern:'첫소리 p'},days:'I2'},
  {id:'i2-l06-u5',title:'i·n 소리',levelOrder:6,kind:'teach',focus:'글자 i·n',newWords:['nose','nurse','notebook','newspaper','inside'],practiceWords:['nine','sit','big','fish','milk'],reader:{title:'Nose and the Nurse',pattern:'첫소리 i·n'},days:'I2'},
  {id:'i2-l06-u6',title:'s a t p i n 되짚기',levelOrder:6,kind:'review',focus:'레벨 6 낱말·글자 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 6 Parade',pattern:'레벨 6 전체 되짚기'},days:'I2_REVIEW'},
  {id:'i2-l07-u1',title:'c·k 소리',levelOrder:7,kind:'teach',focus:'글자 c·k · /k/',newWords:['key','king','kitchen','card','camp','coat','candy','camera'],practiceWords:['cat','cup','cake','cow','car','cold'],reader:{title:'Key and the King',pattern:'첫소리 c·k'},days:'I2'},
  {id:'i2-l07-u2',title:'e 소리',levelOrder:7,kind:'teach',focus:'글자 e · 짧은 /ɛ/',newWords:['elephant','end','exercise'],practiceWords:['egg','red','bed','ten','leg','seven'],reader:{title:'Elephant and the Exercise',pattern:'첫소리 e'},days:'I2'},
  {id:'i2-l07-u3',title:'h 소리',levelOrder:7,kind:'teach',focus:'글자 h · /h/',newWords:['house','heart','helmet','husband','hamburger','hospital','hill','hero'],practiceWords:['hat','hand','head','horse','hot','happy'],reader:{title:'House and the Heart',pattern:'첫소리 h'},days:'I2'},
  {id:'i2-l07-u4',title:'r·m 소리',levelOrder:7,kind:'teach',focus:'글자 r·m',newWords:['room','road','ring','rabbit','mail','meat','medal','monkey'],practiceWords:['red','rain','run','rice','moon','milk','mouse','mouth'],reader:{title:'Room and the Road',pattern:'첫소리 r·m'},days:'I2'},
  {id:'i2-l07-u5',title:'d 소리',levelOrder:7,kind:'teach',focus:'글자 d · /d/',newWords:['desk','drum','doctor','daughter','doughnut','dance','dress','dinner'],practiceWords:['dog','door','down'],reader:{title:'Desk and the Drum',pattern:'첫소리 d'},days:'I2'},
  {id:'i2-l07-u6',title:'c k e h r m d 되짚기',levelOrder:7,kind:'review',focus:'레벨 7 낱말·글자 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 7 Parade',pattern:'레벨 7 전체 되짚기'},days:'I2_REVIEW'},
  {id:'i2-l08-u1',title:'g 소리',levelOrder:8,kind:'teach',focus:'글자 g · /g/',newWords:['girl','gold','glass','grass','grape','ground','garden','guitar'],practiceWords:['green'],reader:{title:'Girl and the Gold',pattern:'첫소리 g'},days:'I2'},
  {id:'i2-l08-u2',title:'o 소리',levelOrder:8,kind:'teach',focus:'글자 o · 짧은 /ɑ/ (o로 시작하는 짧은 o 낱말이 교육과정 목록에 없어 첫 모음 o 낱말로)',newWords:['bottle','body','soccer','clock','comic','hobby','model','bottom'],practiceWords:['hot','box'],reader:{title:'Bottle and the Clock',pattern:'짧은 o 소리'},days:'I2'},
  {id:'i2-l08-u3',title:'u 소리',levelOrder:8,kind:'teach',focus:'글자 u · 짧은 /ʌ/ (u로 시작하는 그림 낱말은 uncle뿐이라 첫 모음 u 낱말로 보충)',newWords:['uncle','butter','button','puppy','truck','brush'],practiceWords:['up','run','cup','sun'],reader:{title:'Uncle and the Truck',pattern:'짧은 u 소리'},days:'I2'},
  {id:'i2-l08-u4',title:'l·f 소리',levelOrder:8,kind:'teach',focus:'글자 l·f',newWords:['face','food','fire','farm','lady','lake','lion','letter'],practiceWords:['leg','five','four','fish','foot','family'],reader:{title:'Face and the Food',pattern:'첫소리 l·f'},days:'I2'},
  {id:'i2-l08-u5',title:'b 소리',levelOrder:8,kind:'teach',focus:'글자 b · /b/',newWords:['boy','bee','bank','ball','boat','bike','bone','belt'],practiceWords:['bag','bed','box','bear','bird','big','book','baby'],reader:{title:'Boy and the Bee',pattern:'첫소리 b'},days:'I2'},
  {id:'i2-l08-u6',title:'g o u l f b 되짚기',levelOrder:8,kind:'review',focus:'레벨 8 낱말·글자 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 8 Parade',pattern:'레벨 8 전체 되짚기'},days:'I2_REVIEW'},
  {id:'i2-l09-u1',title:'j·z 소리',levelOrder:9,kind:'teach',focus:'글자 j·z',newWords:['jacket','juice','jam','jump','join','zoo'],practiceWords:[],reader:{title:'Jacket and the Juice',pattern:'첫소리 j·z'},days:'I2'},
  {id:'i2-l09-u2',title:'w·v 소리',levelOrder:9,kind:'teach',focus:'글자 w·v',newWords:['wife','wall','wind','wood','woman','window','violin','vegetable'],practiceWords:['white','water'],reader:{title:'Wife and the Wall',pattern:'첫소리 w·v'},days:'I2'},
  {id:'i2-l09-u3',title:'y·x·qu 소리',levelOrder:9,kind:'teach',focus:'글자 y·x·qu',newWords:['fox','fix','queen','quick','quiet'],practiceWords:['yellow','six','box'],reader:{title:'Queen and the Fox',pattern:'첫소리 y·x·qu'},days:'I2'},
  {id:'i2-l09-u4',title:'글자 이름 A~M',levelOrder:9,kind:'teach',focus:'글자 이름 A~M · 대·소문자',newWords:['banana','carrot','cookie','father','finger','fork','mother','mountain'],practiceWords:['cat','dog','egg','fish','hat','milk'],reader:{title:'Banana and the Carrot',pattern:'첫소리 A~M'},days:'I2'},
  {id:'i2-l09-u5',title:'글자 이름 N~Z',levelOrder:9,kind:'teach',focus:'글자 이름 N~Z · 대·소문자',newWords:['rose','radio','river','robot','salt','soup','stone','tiger'],practiceWords:['nine','red','sun','ten','rain','pink'],reader:{title:'Rose and the Radio',pattern:'첫소리 N~Z'},days:'I2'},
  {id:'i2-l09-u6',title:'j z w v y x qu · 글자 이름 되짚기',levelOrder:9,kind:'review',focus:'레벨 9 낱말·글자 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 9 Parade',pattern:'레벨 9 전체 되짚기'},days:'I2_REVIEW'},
  {id:'i2-l10-u1',title:'짧은 a 이어 읽기',levelOrder:10,kind:'teach',focus:'CVC 잇기 · 짧은 a',newWords:['man','map','cap','bat','fan','van','bad','mad'],practiceWords:['cat','hat','bag','sad'],reader:{title:'Man and the Map',pattern:'짧은 a CVC 잇기'},days:'I2_CVC'},
  {id:'i2-l10-u2',title:'짧은 i 이어 읽기',levelOrder:10,kind:'teach',focus:'CVC 잇기 · 짧은 i',newWords:['pig','kid','lip','hit','win','kiss','fill'],practiceWords:['sit','big','six','fish'],reader:{title:'Pig and the Kid',pattern:'짧은 i CVC 잇기'},days:'I2_CVC'},
  {id:'i2-l10-u3',title:'짧은 o 이어 읽기',levelOrder:10,kind:'teach',focus:'CVC 잇기 · 짧은 o',newWords:['doll','rock','sock','top','job'],practiceWords:['hot','box'],reader:{title:'Doll and the Rock',pattern:'짧은 o CVC 잇기'},days:'I2_CVC'},
  {id:'i2-l10-u4',title:'짧은 u 이어 읽기',levelOrder:10,kind:'teach',focus:'CVC 잇기 · 짧은 u',newWords:['bus','duck','gum','cut','fun'],practiceWords:['sun','cup','run','up'],reader:{title:'Bus and the Duck',pattern:'짧은 u CVC 잇기'},days:'I2_CVC'},
  {id:'i2-l10-u5',title:'짧은 e 이어 읽기',levelOrder:10,kind:'teach',focus:'CVC 잇기 · 짧은 e',newWords:['pen','neck','bell','wet','sell','tell'],practiceWords:['red','bed','ten','leg'],reader:{title:'Pen and the Bell',pattern:'짧은 e CVC 잇기'},days:'I2_CVC'},
  {id:'i2-l10-u6',title:'CVC 이어 읽기 되짚기',levelOrder:10,kind:'review',focus:'레벨 10 낱말·글자 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 10 Parade',pattern:'레벨 10 전체 되짚기'},days:'I2_REVIEW'},
  {id:'i3-l11-u1',title:'sh 낱말',levelOrder:11,kind:'teach',focus:'3a sh 한 소리',newWords:['push','wash','finish','wish','short','shy','fresh','show','shop','ship','cash'],reader:{title:'Pip and the Shop',pattern:'sh 한 소리'},days:'I3'},
  {id:'i3-l11-u2',title:'ch 낱말',levelOrder:11,kind:'teach',focus:'3a ch 한 소리',newWords:['chocolate','catch','watch','teach','touch','choose','change','rich','cheap','chance','chair','lunch'],reader:{title:'Pip and the Chocolate',pattern:'ch 한 소리'},days:'I3'},
  {id:'i3-l11-u3',title:'th 낱말',levelOrder:11,kind:'teach',focus:'3a th 한 소리',newWords:['grandfather','think','thing','month','weather','south','north','earth','birth','mathematics','thirst','marathon'],reader:{title:'Pip and the Grandfather',pattern:'th 한 소리'},days:'I3'},
  {id:'i3-l11-u4',title:'두 글자 섞기 낱말',levelOrder:11,kind:'teach',focus:'3a sh·ch·th·ck·ng 섞어 읽기(wh는 섬 4 사이트 워드 what·who·where로)',newWords:['sing','sandwich','bring','hang','long','bath','strong','child','wrong','morning','clothes'],reader:{title:'Pip and the Bath',pattern:'sh·ch·th·ck·ng 섞어 읽기(wh는 섬 4 사이트 워드 what·who·where로)'},days:'I3'},
  {id:'i3-l11-u5',title:'k 소리 낱말',levelOrder:11,kind:'teach',focus:'3a k 소리 c·k·ck',newWords:['track','kick','pick','sick','check','ticket','chicken','collect','call','congratulate','come','college'],reader:{title:'Pip and the Track',pattern:'k 소리 c·k·ck'},days:'I3'},
  {id:'i3-l11-u6',title:'두 글자 한 소리 되짚기',levelOrder:11,kind:'review',focus:'레벨 11 낱말·소리 규칙 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 11 Parade',pattern:'레벨 11 전체 되짚기'},days:'I3_REVIEW'},
  {id:'i3-l12-u1',title:'ng·nk 낱말',levelOrder:12,kind:'teach',focus:'3a ng·nk 끝소리',newWords:['drink','evening','song','spring','wedding','thank'],reader:{title:'Pip and the Drink',pattern:'ng·nk 끝소리'},days:'I3'},
  {id:'i3-l12-u2',title:'l 이어 소리 낱말',levelOrder:12,kind:'teach',focus:'3a bl·cl·fl·gl·pl·sl',newWords:['fly','climb','close','play','slow','clean','glad','clever','place','plan','class','clear'],reader:{title:'Pip and the Place',pattern:'bl·cl·fl·gl·pl·sl'},days:'I3'},
  {id:'i3-l12-u3',title:'r 이어 소리 낱말',levelOrder:12,kind:'teach',focus:'3a br·cr·dr·fr·gr·pr·tr',newWords:['draw','cry','drive','print','grow','try','cross','travel','pretty','dry','bright','brave'],reader:{title:'Pip and the Draw',pattern:'br·cr·dr·fr·gr·pr·tr'},days:'I3'},
  {id:'i3-l12-u4',title:'s 이어 소리 낱말',levelOrder:12,kind:'teach',focus:'3a sk·sm·sn·sp·st·sw',newWords:['spaghetti','swim','stand','smile','speak','study','start','stop','stay','story','staff','score'],reader:{title:'Pip and the Spaghetti',pattern:'sk·sm·sn·sp·st·sw'},days:'I3'},
  {id:'i3-l12-u5',title:'끝 이어 소리 낱말',levelOrder:12,kind:'teach',focus:'3a nd·nt·mp·st·lk·ft',newWords:['pants','walk','talk','hunt','send','find','want','friend','fast','soft','kind','honest'],reader:{title:'Pip and the Kind',pattern:'nd·nt·mp·st·lk·ft'},days:'I3'},
  {id:'i3-l12-u6',title:'이어진 자음 되짚기',levelOrder:12,kind:'review',focus:'레벨 12 낱말·소리 규칙 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 12 Parade',pattern:'레벨 12 전체 되짚기'},days:'I3_REVIEW'},
  {id:'i3-l13-u1',title:'a_e 낱말',levelOrder:13,kind:'teach',focus:'3b 마법의 e · a_e',newWords:['bake','take','wake','save','make','hate','safe','late','same','case','name','age'],reader:{title:'Pip and the Wake',pattern:'마법의 e · a_e'},days:'I3'},
  {id:'i3-l13-u2',title:'i_e 낱말',levelOrder:13,kind:'teach',focus:'3b 마법의 e · i_e',newWords:['write','knife','like','ice','arrive','decide','hike','nice','fine','time','life'],reader:{title:'Pip and the Hike',pattern:'마법의 e · i_e'},days:'I3'},
  {id:'i3-l13-u3',title:'o_e 낱말',levelOrder:13,kind:'teach',focus:'3b 마법의 e · o_e',newWords:['telephone','hope','alone','home','note','phone'],reader:{title:'Pip and the Telephone',pattern:'마법의 e · o_e'},days:'I3'},
  {id:'i3-l13-u4',title:'u_e·e_e 낱말',levelOrder:13,kind:'teach',focus:'3b 마법의 e · u_e·e_e',newWords:['use','believe','future','introduce','compute'],reader:{title:'Pip and the Future',pattern:'마법의 e · u_e·e_e'},days:'I3'},
  {id:'i3-l13-u5',title:'마법의 e 모음 낱말',levelOrder:13,kind:'teach',focus:'3b 마법의 e 섞어 읽기',newWords:['line','side','base','game','sale','date','space','skate'],reader:{title:'Pip and the Line',pattern:'마법의 e 섞어 읽기'},days:'I3'},
  {id:'i3-l13-u6',title:'마법의 e 되짚기',levelOrder:13,kind:'review',focus:'레벨 13 낱말·소리 규칙 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 13 Parade',pattern:'레벨 13 전체 되짚기'},days:'I3_REVIEW'},
  {id:'i3-l14-u1',title:'ai·ay 낱말',levelOrder:14,kind:'teach',focus:'3b 모음 짝 ai·ay',newWords:['say','wait','pay','gray','afraid','way','day','airplane','paint','fail','holiday'],reader:{title:'Pip and the Way',pattern:'모음 짝 ai·ay'},days:'I3'},
  {id:'i3-l14-u2',title:'ee·ea 낱말',levelOrder:14,kind:'teach',focus:'3b 모음 짝 ee·ea',newWords:['cheese','see','cream','meet','feel','need','street','beef','free','beach','deep'],reader:{title:'Pip and the Need',pattern:'모음 짝 ee·ea'},days:'I3'},
  {id:'i3-l14-u3',title:'긴 o 낱말',levelOrder:14,kind:'teach',focus:'3b 긴 o · oa·ow·o',newWords:['know','borrow','low','goal','old','go','tomato','open','hold'],reader:{title:'Pip and the Goal',pattern:'긴 o · oa·ow·o'},days:'I3'},
  {id:'i3-l14-u4',title:'oo·ew 낱말',levelOrder:14,kind:'teach',focus:'3b 모음 짝 oo·ew·ui',newWords:['textbook','cook','look','good','cool','poor','afternoon','fool','tooth','school','new','fruit'],reader:{title:'Pip and the Textbook',pattern:'모음 짝 oo·ew·ui'},days:'I3'},
  {id:'i3-l14-u5',title:'ou·ow 낱말',levelOrder:14,kind:'teach',focus:'3b 모음 짝 ou·ow(입 벌려)',newWords:['cloud','hour','power','town','sound','flower'],reader:{title:'Pip and the Cloud',pattern:'모음 짝 ou·ow(입 벌려)'},days:'I3'},
  {id:'i3-l14-u6',title:'모음 짝꿍 되짚기',levelOrder:14,kind:'review',focus:'레벨 14 낱말·소리 규칙 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 14 Parade',pattern:'레벨 14 전체 되짚기'},days:'I3_REVIEW'},
  {id:'i3-l15-u1',title:'ar 낱말',levelOrder:15,kind:'teach',focus:'3b r 모음 ar',newWords:['hard','dark','large','far','apartment','part','market'],reader:{title:'Pip and the Market',pattern:'r 모음 ar'},days:'I3'},
  {id:'i3-l15-u2',title:'or 낱말',levelOrder:15,kind:'teach',focus:'3b r 모음 or·oar·our',newWords:['forest','form','floor','store','sport','board','corner','course','warm'],reader:{title:'Pip and the Forest',pattern:'r 모음 or·oar·our'},days:'I3'},
  {id:'i3-l15-u3',title:'er·ir·ur 낱말',levelOrder:15,kind:'teach',focus:'3b r 모음 er·ir·ur',newWords:['watermelon','hurry','turn','remember','skirt','first','number','center','return','shirt','cover','customer'],reader:{title:'Pip and the Watermelon',pattern:'r 모음 er·ir·ur'},days:'I3'},
  {id:'i3-l15-u4',title:'oi·oy·aw·au·al 낱말',levelOrder:15,kind:'teach',focus:'3b oi·oy·aw·au·al',newWords:['oil','point','autumn','fall','tall','football','baseball','voice'],reader:{title:'Pip and the Point',pattern:'oi·oy·aw·au·al'},days:'I3'},
  {id:'i3-l15-u5',title:'끝 y 낱말',levelOrder:15,kind:'teach',focus:'3b 끝 y 소리(긴 e·긴 i)',newWords:['library','busy','lazy','ready','party','money','city','company','thirty','twenty','history','buy'],reader:{title:'Pip and the Party',pattern:'끝 y 소리(긴 e·긴 i)'},days:'I3'},
  {id:'i3-l15-u6',title:'r이 바꾸는 모음 되짚기',levelOrder:15,kind:'review',focus:'레벨 15 낱말·소리 규칙 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 15 Parade',pattern:'레벨 15 전체 되짚기'},days:'I3_REVIEW'},
  {id:'i4-l16-u1',title:'여럿이면 -s',levelOrder:16,kind:'teach',focus:'자주 보는 말 + 복수 -s',newWords:['a','the','and','to','last','keep','fact','break','type','film','crayon','lie','badminton','help'],sightWords:['a','the','and','to'],reader:{title:'Pip and the Fact',pattern:'사이트 워드 a, the, and, to · 복수 -s'},days:'I4',writing:'sentence-build'},
  {id:'i4-l16-u2',title:'-es 붙는 말',levelOrder:16,kind:'teach',focus:'자주 보는 말 + 복수 -es',newWords:['in','on','at','it','business','news','focus','address','discuss','miss','church','video','delicious','guess'],sightWords:['in','on','at','it'],reader:{title:'Pip and the Business',pattern:'사이트 워드 in, on, at, it · 복수 -es'},days:'I4',writing:'sentence-build'},
  {id:'i4-l16-u3',title:'a와 an',levelOrder:16,kind:'teach',focus:'자주 보는 말 + a/an',newWords:['i','you','he','she','alright','memory','issue','idea','umbrella','agree','basketball','art','television','begin'],sightWords:['i','you','he','she'],reader:{title:'Pip and the Umbrella',pattern:'사이트 워드 i, you, he, she · a/an'},days:'I4',writing:'sentence-build'},
  {id:'i4-l16-u4',title:'this·that',levelOrder:16,kind:'teach',focus:'자주 보는 말 + 가까이·멀리',newWords:['we','they','this','that','drop','size','trip','file','style','software','speed','gas','build','blood'],sightWords:['we','they','this','that'],reader:{title:'Pip and the Drop',pattern:'사이트 워드 we, they, this, that · 가까이·멀리'},days:'I4',writing:'sentence-build'},
  {id:'i4-l16-u5',title:'문장 첫 대문자',levelOrder:16,kind:'teach',focus:'자주 보는 말 + 대문자·마침표',newWords:['what','who','where','when','left','burn','live','skin','plastic','give','dialogue','website','listen','double'],sightWords:['what','who','where','when'],reader:{title:'Pip and the Left',pattern:'사이트 워드 what, who, where, when · 대문자·마침표'},days:'I4',writing:'sentence-build'},
  {id:'i4-l16-u6',title:'자주 보는 말 1 · 여럿 되짚기',levelOrder:16,kind:'review',focus:'레벨 16 낱말·자주 보는 말 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 16 Parade',pattern:'레벨 16 전체 되짚기'},days:'I4_REVIEW',writing:'sentence-build'},
  {id:'i4-l17-u1',title:'-ing 동작',levelOrder:17,kind:'teach',focus:'자주 보는 말 + 지금 하는 동작 -ing',newWords:['why','how','be','do','right','true','laser','wear','recreation','ribbon','learn','habit','danger','country'],sightWords:['why','how','be','do'],reader:{title:'Pip and the Laser',pattern:'사이트 워드 why, how, be, do · 지금 하는 동작 -ing'},days:'I4',writing:'sentence-build'},
  {id:'i4-l17-u2',title:'-ed 지난 일',levelOrder:17,kind:'teach',focus:'자주 보는 말 + 지난 일 -ed',newWords:['have','can','will','not','nation','next','frog','pet','sheep','snake','balloon','rainbow','great','group'],sightWords:['have','can','will','not'],reader:{title:'Pip and the Frog',pattern:'사이트 워드 have, can, will, not · 지난 일 -ed'},days:'I4',writing:'sentence-build'},
  {id:'i4-l17-u3',title:'물음표 문장',levelOrder:17,kind:'teach',focus:'자주 보는 말 + 묻는 문장',newWords:['no','yes','of','for','castle','island','giraffe','zebra','dolphin','whale','ant','bug','put','couple'],sightWords:['no','yes','of','for'],reader:{title:'Pip and the Castle',pattern:'사이트 워드 no, yes, of, for · 묻는 문장'},days:'I4',writing:'sentence-build'},
  {id:'i4-l17-u4',title:'반대말 짝',levelOrder:17,kind:'teach',focus:'자주 보는 말 + 반대말',newWords:['with','from','by','but','nest','leaf','seed','bean','lemon','melon','pear','strawberry','scissors','cousin'],sightWords:['with','from','by','but'],reader:{title:'Pip and the Nest',pattern:'사이트 워드 with, from, by, but · 반대말'},days:'I4',writing:'sentence-build'},
  {id:'i4-l17-u5',title:'같은 소리 다른 철자',levelOrder:17,kind:'teach',focus:'자주 보는 말 + 소리 같고 철자 다른 말',newWords:['or','so','all','some','honey','pie','toast','tea','snack','picnic','pocket','glove','favorite','carry'],sightWords:['or','so','all','some'],reader:{title:'Pip and the Honey',pattern:'사이트 워드 or, so, all, some · 소리 같고 철자 다른 말'},days:'I4',writing:'sentence-build'},
  {id:'i4-l17-u6',title:'자주 보는 말 2 · 동작 되짚기',levelOrder:17,kind:'review',focus:'레벨 17 낱말·자주 보는 말 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 17 Parade',pattern:'레벨 17 전체 되짚기'},days:'I4_REVIEW',writing:'sentence-build'},
  {id:'i4-l18-u1',title:'합쳐진 낱말',levelOrder:18,kind:'teach',focus:'합성어 나누기',newWords:['any','many','much','very','week','weekend','homework','subway','human','scarf','sweater','jeans','move','marry'],sightWords:['any','many','much','very'],reader:{title:'Pip and the Scarf',pattern:'사이트 워드 any, many, much, very · 합성어 나누기'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l18-u2',title:'두 마디 낱말',levelOrder:18,kind:'teach',focus:'두 음절로 나눠 읽기',newWords:['too','here','there','now','problem','question','second','program','present','control','design','condition','love','early'],sightWords:['too','here','there','now'],reader:{title:'Pip and the Problem',pattern:'사이트 워드 too, here, there, now · 두 음절로 나눠 읽기'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l18-u3',title:'소리 안 나는 글자',levelOrder:18,kind:'teach',focus:'kn·wr·mb·gh',newWords:['again','also','always','never','night','light','member','fight','weight','uniform','towel','shower','welcome','area'],sightWords:['again','also','always','never'],reader:{title:'Pip and the Uniform',pattern:'사이트 워드 again, also, always, never · kn·wr·mb·gh'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l18-u4',title:'부드러운 c·g',levelOrder:18,kind:'teach',focus:'c=/s/ · g=/dʒ/',newWords:['often','only','just','please','bridge','race','science','prince','twice','circle','stairs','roof','become','forget'],sightWords:['often','only','just','please'],reader:{title:'Pip and the Bridge',pattern:'사이트 워드 often, only, just, please · c=/s/ · g=/dʒ/'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l18-u5',title:'무리 짓기',levelOrder:18,kind:'teach',focus:'같은 무리 낱말 분류',newWords:['well','off','out','over','curtain','fence','garage','lamp','mirror','shelf','blanket','bowl','sure','sorry'],sightWords:['well','off','out','over'],reader:{title:'Pip and the Curtain',pattern:'사이트 워드 well, off, out, over · 같은 무리 낱말 분류'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l18-u6',title:'낱말 짜임 되짚기',levelOrder:18,kind:'review',focus:'레벨 18 낱말·자주 보는 말 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 18 Parade',pattern:'레벨 18 전체 되짚기'},days:'I4_REVIEW',writing:'sentence-blank'},
  {id:'i4-l19-u1',title:'때 낱말',levelOrder:19,kind:'teach',focus:'시간 낱말',newWords:['under','into','about','after','summer','season','winter','dish','plate','pan','pot','oven','nature','work'],sightWords:['under','into','about','after'],reader:{title:'Pip and the Dish',pattern:'사이트 워드 under, into, about, after · 시간 낱말'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l19-u2',title:'자리 낱말',levelOrder:19,kind:'teach',focus:'장소 낱말',newWords:['before','because','if','than','court','front','land','heavy','west','east','middle','wheel','culture','world'],sightWords:['before','because','if','than'],reader:{title:'Pip and the Wheel',pattern:'사이트 워드 before, because, if, than · 장소 낱말'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l19-u3',title:'사람 낱말',levelOrder:19,kind:'teach',focus:'사람 낱말',newWords:['as','around','away','back','team','guy','adult','partner','parent','people','police','rocket','near','word'],sightWords:['as','around','away','back'],reader:{title:'Pip and the Team',pattern:'사이트 워드 as, around, away, back · 사람 낱말'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l19-u4',title:'마음 낱말',levelOrder:19,kind:'teach',focus:'느낌·생각 낱말',newWords:['every','both','another','enough','mind','worry','dream','planet','coin','gift','certain','stamp','visit','restaurant'],sightWords:['every','both','another','enough'],reader:{title:'Pip and the Planet',pattern:'사이트 워드 every, both, another, enough · 느낌·생각 낱말'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l19-u5',title:'날씨·자연',levelOrder:19,kind:'teach',focus:'날씨·자연 낱말',newWords:['could','should','must','may','heat','envelope','diary','dictionary','magazine','photo','puzzle','mask','service','beauty'],sightWords:['could','should','must','may'],reader:{title:'Pip and the Envelope',pattern:'사이트 워드 could, should, must, may · 날씨·자연 낱말'},days:'I4',writing:'sentence-blank'},
  {id:'i4-l19-u6',title:'생활 낱말 무리 되짚기',levelOrder:19,kind:'review',focus:'레벨 19 낱말·자주 보는 말 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 19 Parade',pattern:'레벨 19 전체 되짚기'},days:'I4_REVIEW',writing:'sentence-blank'},
  {id:'i4-l20-u1',title:'수 11~100',levelOrder:20,kind:'teach',focus:'큰 수',newWords:['might','nothing','ago','already','eleven','hundred','third','thirteen','twelve','crown','ghost','giant','care','full'],sightWords:['might','nothing','ago','already'],reader:{title:'Pip and the Crown',pattern:'사이트 워드 might, nothing, ago, already · 큰 수'},days:'I4',writing:'sentence-copy'},
  {id:'i4-l20-u2',title:'학교 낱말',levelOrder:20,kind:'teach',focus:'학교·교과 낱말',newWords:['almost','ahead','along','above','test','music','project','lesson','picture','example','tower','palace','office','high'],sightWords:['almost','ahead','along','above'],reader:{title:'Pip and the Tower',pattern:'사이트 워드 almost, ahead, along, above · 학교·교과 낱말'},days:'I4',writing:'sentence-copy'},
  {id:'i4-l20-u3',title:'먹는 것',levelOrder:20,kind:'teach',focus:'식사·음식 낱말',newWords:['across','below','behind','beside','steak','taste','breakfast','smell','sugar','biscuit','coffee','pool','air','little'],sightWords:['across','below','behind','beside'],reader:{title:'Pip and the Steak',pattern:'사이트 워드 across, below, behind, beside · 식사·음식 낱말'},days:'I4',writing:'sentence-copy'},
  {id:'i4-l20-u4',title:'놀이·운동',levelOrder:20,kind:'teach',focus:'놀이·운동 낱말',newWords:['between','during','against','however','club','movie','festival','tennis','bubble','brick','field','basket','read','difficult'],sightWords:['between','during','against','however'],reader:{title:'Pip and the Club',pattern:'사이트 워드 between, during, against, however · 놀이·운동 낱말'},days:'I4',writing:'sentence-copy'},
  {id:'i4-l20-u5',title:'우리 마을',levelOrder:20,kind:'teach',focus:'마을·직업 낱말',newWords:['together','today','tomorrow','tonight','color','cost','gentleman','knee','toe','cheek','shoulder','tongue','pass'],sightWords:['together','today','tomorrow','tonight'],reader:{title:'Pip and the Knee',pattern:'사이트 워드 together, today, tomorrow, tonight · 마을·직업 낱말'},days:'I4',writing:'sentence-copy'},
  {id:'i4-l20-u6',title:'교과 낱말 무리 되짚기',levelOrder:20,kind:'review',focus:'레벨 20 낱말·자주 보는 말 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 20 Parade',pattern:'레벨 20 전체 되짚기'},days:'I4_REVIEW',writing:'sentence-copy'},
  {id:'i5-l21-u1',title:'좋아하는 것 말하기',levelOrder:21,kind:'teach',focus:'문형 I like ~.',newWords:['yesterday','brain','fur','wing','cage','lamb','mushroom','pepper','airport','hotel','cinema','museum','dentist','triangle','zero'],sightWords:['yesterday'],reader:{title:'Pip and the Brain',pattern:'I like ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l21-u2',title:'가진 것 말하기',levelOrder:21,kind:'teach',focus:'문형 I have ~.',newWords:['hello','dozen','calendar','menu','other','mean','energy','still','leave','own','let','hear','order','happen','luck'],sightWords:['hello','energy','luck'],reader:{title:'Pip and the Dozen',pattern:'I have ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l21-u3',title:'소개하기',levelOrder:21,kind:'teach',focus:'문형 This is ~.',newWords:['goodbye','spend','person','price','yet','past','matter','share','language','subject','half','minute','gate','cottage','village'],sightWords:['goodbye'],reader:{title:'Pip and the Person',pattern:'This is ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l21-u4',title:'모습 말하기',levelOrder:21,kind:'teach',focus:'문형 It is ~.',newWords:['ok','moment','rule','event','maybe','flag','health','step','practice','bench','sign','list','ugly','neat','toilet'],sightWords:['ok','ugly'],reader:{title:'Pip and the Moment',pattern:'It is ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l21-u5',title:'할 수 있는 것',levelOrder:21,kind:'teach',focus:'문형 I can ~.',newWords:['yeah','piece','laugh','tool','understand','surprise','shell','skill','character','station','machine','rope','bar','match','seat'],sightWords:['yeah','understand'],reader:{title:'Pip and the Piece',pattern:'I can ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l21-u6',title:'좋아하는 것·가진 것 되짚기',levelOrder:21,kind:'review',focus:'레벨 21 낱말·문형 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 21 Parade',pattern:'레벨 21 전체 되짚기'},days:'I5_REVIEW',writing:'sentence-copy'},
  {id:'i5-l22-u1',title:'부탁·능력 묻기',levelOrder:22,kind:'teach',focus:'문형 Can you ~?',newWords:['throw','message','answer','speech','officer','imagine','add','judge','block','copy','ride','straight','flat','fair','band'],sightWords:['answer','add'],reader:{title:'Pip and the Message',pattern:'Can you ~?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l22-u2',title:'원하는 것',levelOrder:22,kind:'teach',focus:'문형 I want ~.',newWords:['pair','sentence','spot','feed','solve','smoke','hide','meal','repeat','plane','pop','engineer','coach','code','blow'],reader:{title:'Pip and the Pair',pattern:'I want ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l22-u3',title:'있는 것 말하기',levelOrder:22,kind:'teach',focus:'문형 There is ~.',newWords:['sum','concert','hurt','sight','guest','noise','shake','hall','hole','factory','grade','row','terrible','thin','medicine'],reader:{title:'Pip and the Sum',pattern:'There is ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l22-u4',title:'자리 묻고 답하기(in·on·under)',levelOrder:22,kind:'teach',focus:'문형 Where is ~?',newWords:['sweet','breathe','spell','neighbor','drama','thick','smart','tight','describe','poem','dig','greet','opera','contest','paragraph'],reader:{title:'Pip and the Spell',pattern:'Where is ~?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l22-u5',title:'무엇인지 묻기',levelOrder:22,kind:'teach',focus:'문형 What is this?',newWords:['rat','handsome','image','spy','cute','purple','pardon','fever','rude','awake','blank','correct','each','else','excuse'],sightWords:['image'],reader:{title:'Pip and the Rat',pattern:'What is this?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l22-u6',title:'묻고 찾기 되짚기',levelOrder:22,kind:'review',focus:'레벨 22 낱말·문형 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 22 Parade',pattern:'레벨 22 전체 되짚기'},days:'I5_REVIEW',writing:'sentence-copy'},
  {id:'i5-l23-u1',title:'수 묻기',levelOrder:23,kind:'teach',focus:'문형 How many ~?',newWords:['lot','once','peace','real','bill','soon','strange','super','then','year','until','which','would','interest','while'],sightWords:['year','bill'],reader:{title:'Pip and the Lot',pattern:'How many ~?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l23-u2',title:'기분 말하기',levelOrder:23,kind:'teach',focus:'문형 I am ~.',newWords:['report','system','follow','young','increase','offer','lead','level','experience','support','quite','public','possible','view','local'],sightWords:['young'],reader:{title:'Pip and the Report',pattern:'I am ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l23-u3',title:'좋아하는지 묻기',levelOrder:23,kind:'teach',focus:'문형 Do you like ~?',newWords:['lose','expect','cause','deal','suggest','value','record','force','bit','figure','reach','internet','appear','perhaps','quiz'],sightWords:['quiz','internet'],reader:{title:'Pip and the Cause',pattern:'Do you like ~?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l23-u4',title:'함께 하자고 말하기',levelOrder:23,kind:'teach',focus:'문형 Let\'s ~.',newWords:['act','research','forward','detail','raise','improve','quality','round','serve','trade','single','accept','set','choice','common'],sightWords:['act','set'],reader:{title:'Pip and the Law',pattern:'Let\'s ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l23-u5',title:'시각 말하기',levelOrder:23,kind:'teach',focus:'문형 What time is it?',newWords:['effort','complete','photograph','sense','patient','contact','prepare','knowledge','manage','feature','recent','private','opinion','notice','wonder'],reader:{title:'Pip and the Effort',pattern:'What time is it?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l23-u6',title:'수·마음·함께 되짚기',levelOrder:23,kind:'review',focus:'레벨 23 낱말·문형 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 23 Parade',pattern:'레벨 23 전체 되짚기'},days:'I5_REVIEW',writing:'sentence-copy'},
  {id:'i5-l24-u1',title:'요일 말하기',levelOrder:24,kind:'teach',focus:'문형 What day is it?',newWords:['plant','necessary','final','fit','direct','success','argue','mark','achieve','stuff','challenge','advantage','strike','unit','fear'],reader:{title:'Pip and the Plant',pattern:'What day is it?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l24-u2',title:'날씨 말하기',levelOrder:24,kind:'teach',focus:'문형 How is the weather?',newWords:['target','pull','shall','modern','express','promise','trouble','doubt','search','separate','male','operate','earn','perform','prefer'],reader:{title:'Pip and the Target',pattern:'How is the weather?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l24-u3',title:'색 묻기',levelOrder:24,kind:'teach',focus:'문형 What color is it?',newWords:['screen','female','university','shape','shoot','exchange','count','scene','mix','medical','advice','handle','text','title','extra'],reader:{title:'Pip and the Screen',pattern:'What color is it?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l24-u4',title:'지금 하는 일',levelOrder:24,kind:'teach',focus:'문형 I\'m ~ing.',newWords:['sample','trust','tour','truth','display','perfect','regular','physical','suit','satisfy','wave','roll','net','secretary','scale'],reader:{title:'Pip and the Sample',pattern:'I\'m ~ing.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l24-u5',title:'하는 일 묻기',levelOrder:24,kind:'teach',focus:'문형 What are you doing?',newWords:['flight','background','traffic','schedule','plus','secret','path','divide','tradition','award','accident','shock','pack','branch','belong'],reader:{title:'Pip and the Flight',pattern:'What are you doing?'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l24-u6',title:'때·날씨·지금 되짚기',levelOrder:24,kind:'review',focus:'레벨 24 낱말·문형 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 24 Parade',pattern:'레벨 24 전체 되짚기'},days:'I5_REVIEW',writing:'sentence-copy'},
  {id:'i5-l25-u1',title:'다른 사람 소개',levelOrder:25,kind:'teach',focus:'문형 He/She is ~.',newWords:['fashion','square','temperature','tear','fee','escape','proper','relax','lawyer','complain','indeed','frame','tie','chain','root'],reader:{title:'Pip and the Fashion',pattern:'He/She is ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l25-u2',title:'가는 곳 말하기',levelOrder:25,kind:'teach',focus:'문형 I go to ~.',newWords:['rent','till','succeed','wild','empty','instrument','lock','journey','honor','retire','tip','shout','guard','weak','tone'],reader:{title:'Pip and the Rent',pattern:'I go to ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l25-u3',title:'하루 일과',levelOrder:25,kind:'teach',focus:'문형 I get up at ~.',newWords:['rush','coast','ill','chart','countryside','knock','metal','get','diet','boss','freeze','repair','slide','sudden','favor'],sightWords:['get'],reader:{title:'Pip and the Rush',pattern:'I get up at ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l25-u4',title:'하지 말자고 말하기',levelOrder:25,kind:'teach',focus:'문형 Don\'t ~.',newWords:['fault','storm','upset','silver','mood','admire','attention','avoid','blame','cheer','compare','enter','confuse','create','destroy'],sightWords:['enter'],reader:{title:'Pip and the Fault',pattern:'Don\'t ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l25-u5',title:'할 일 말하기',levelOrder:25,kind:'teach',focus:'문형 I will ~.',newWords:['disturb','enormous','familiar','invite','popular','prevent','purpose','replace','spread','string','survive','trap','sink','pour','essay'],sightWords:['invite'],reader:{title:'Pip and the Manner',pattern:'I will ~.'},days:'I5',writing:'sentence-copy'},
  {id:'i5-l25-u6',title:'사람·장소·약속 되짚기',levelOrder:25,kind:'review',focus:'레벨 25 낱말·문형 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 25 Parade',pattern:'레벨 25 전체 되짚기'},days:'I5_REVIEW',writing:'sentence-copy'},
  {id:'i6-l26-u1',title:'누가 나올까',levelOrder:26,kind:'teach',focus:'글 갈래 인물 찾기',newWords:['scream','furniture','loose','tune','brilliant','harm','shadow','bend','alarm','flood','desert','tap','lend','expert','request'],reader:{title:'Pip and the Furniture',pattern:'인물 찾기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l26-u2',title:'어디서 언제',levelOrder:26,kind:'teach',focus:'글 갈래 배경 찾기',newWords:['ruin','bury','valley','float','electric','dust','chest','golf','weigh','injure','joy','click','fortune','pile','fancy'],reader:{title:'Pip and the Ruin',pattern:'배경 찾기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l26-u3',title:'무슨 일이 먼저',levelOrder:26,kind:'teach',focus:'글 갈래 일어난 순서',newWords:['chat','pretend','pride','wise','mystery','trick','invent','shine','stomach','bite','anxious','adventure','panic','shade','shore'],reader:{title:'Pip and the Chat',pattern:'일어난 순서'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l26-u4',title:'어제 한 일',levelOrder:26,kind:'teach',focus:'글 갈래 지난 일 -ed',newWords:['gentle','junior','bay','captain','annoy','battery','instant','lane','quit','clue','beg','swallow','boil','highway','pity'],reader:{title:'Pip and the Bay',pattern:'지난 일 -ed'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l26-u5',title:'다시 말하기',levelOrder:26,kind:'teach',focus:'글 갈래 이야기 다시 말하기',newWords:['grace','hug','bush','fry','clerk','polite','sauce','noon','brake','angel','teenage','supper','wool','sew','oak'],reader:{title:'Pip and the Grace',pattern:'이야기 다시 말하기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l26-u6',title:'이야기의 뼈대 되짚기',levelOrder:26,kind:'review',focus:'레벨 26 낱말·글 갈래 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 26 Parade',pattern:'레벨 26 전체 되짚기'},days:'I6_REVIEW',writing:'sentence-copy'},
  {id:'i6-l27-u1',title:'마음 따라가기',levelOrder:27,kind:'teach',focus:'글 갈래 인물의 마음',newWords:['pollute','bloom','crisp','blonde','fog','alive','although','among','apart','asleep','beyond','communicate','continue','crowd','delay'],reader:{title:'Pip and the Fog',pattern:'인물의 마음'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l27-u2',title:'왜 그랬을까',levelOrder:27,kind:'teach',focus:'글 갈래 까닭 because',newWords:['especial','even','ever','except','exist','explain','fantastic','few','gather','glue','include','instead','joke','lack','load'],reader:{title:'Pip and the Glue',pattern:'까닭 because'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l27-u3',title:'문제와 해결',levelOrder:27,kind:'teach',focus:'글 갈래 문제와 해결',newWords:['magic','mention','native','nowadays','plenty','pronounce','remain','remind','reply','royal','seem','several','shut','silly','similar'],reader:{title:'Pip and the Magic',pattern:'문제와 해결'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l27-u4',title:'대화 읽기',levelOrder:27,kind:'teach',focus:'글 갈래 따옴표 대화',newWords:['simple','since','smooth','such','though','thousand','toward','upon','whole','wide','within','without','able','main','rise'],reader:{title:'Pip and the Simple',pattern:'따옴표 대화'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l27-u5',title:'일기 쓰기',levelOrder:27,kind:'teach',focus:'글 갈래 하루 일기',newWords:['amount','rest','measure','risk','total','press','respect','prove','link','serious','treat','loss','worth','huge','pattern'],reader:{title:'Pip and the Amount',pattern:'하루 일기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l27-u6',title:'마음과 까닭 되짚기',levelOrder:27,kind:'review',focus:'레벨 27 낱말·글 갈래 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 27 Parade',pattern:'레벨 27 전체 되짚기'},days:'I6_REVIEW',writing:'sentence-copy'},
  {id:'i6-l28-u1',title:'동물 이야기',levelOrder:28,kind:'teach',focus:'글 갈래 동물 설명글',newWords:['protect','balance','damage','recommend','stick','beat','stress','remove','deliver','inform','flow','responsible','progress','warn','excite'],reader:{title:'Pip and the Balance',pattern:'동물 설명글'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l28-u2',title:'계절과 자연',levelOrder:28,kind:'teach',focus:'글 갈래 자연 설명글',newWords:['guide','pain','chief','surface','edge','lift','struggle','surround','shift','defense','transport','adopt','waste','equal','connect'],reader:{title:'Pip and the Guide',pattern:'자연 설명글'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l28-u3',title:'누가 더 클까',levelOrder:28,kind:'teach',focus:'글 갈래 비교 -er',newWords:['brief','desire','district','broad','experiment','monitor','cycle','vehicle','switch','studio','afford','beneath','glance','ought','register'],reader:{title:'Pip and the Desire',pattern:'비교 -er'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l28-u4',title:'만드는 순서',levelOrder:28,kind:'teach',focus:'글 갈래 방법 순서 first·then',newWords:['hire','narrow','breath','sheet','engine','recover','stretch','fellow','bore','protest','attach','rare','emotion','enemy','slip'],reader:{title:'Pip and the Breath',pattern:'방법 순서 first·then'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l28-u5',title:'초대 카드',levelOrder:28,kind:'teach',focus:'글 갈래 초대 카드 쓰기',newWords:['disc','sharp','disappoint','crash','soul','proud','climate','calculate','aside','comfort','bet','plain','volunteer','calm','graph'],reader:{title:'Pip and the Disc',pattern:'초대 카드 쓰기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l28-u6',title:'설명하는 글 되짚기',levelOrder:28,kind:'review',focus:'레벨 28 낱말·글 갈래 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 28 Parade',pattern:'레벨 28 전체 되짚기'},days:'I6_REVIEW',writing:'sentence-copy'},
  {id:'i6-l29-u1',title:'편지',levelOrder:29,kind:'teach',focus:'글 갈래 편지 읽고 쓰기',newWords:['soil','wire','slight','solid','port','attract','contain','distance','interrupt','limit','ordinary','pause','supply','threat','steady'],reader:{title:'Pip and the Soil',pattern:'편지 읽고 쓰기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l29-u2',title:'시와 운율',levelOrder:29,kind:'teach',focus:'글 갈래 짧은 시·운율',newWords:['anger','stream','height','muscle','scare','steel','tank','log','loud','iron','blind','boot','grab','rough','drag'],reader:{title:'Pip and the Anger',pattern:'짧은 시·운율'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l29-u3',title:'옛이야기',levelOrder:29,kind:'teach',focus:'글 갈래 옛이야기',newWords:['wrap','technique','twin','charm','react','dare','motor','coal','rail','laboratory','champion','pump','flash','altogether','burst'],reader:{title:'Pip and the Technique',pattern:'옛이야기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l29-u4',title:'사실과 상상',levelOrder:29,kind:'teach',focus:'글 갈래 사실과 상상 구별',newWords:['delight','entertain','forth','insist','twist','yell','poet','curious','boom','tale','fold','bin','shelter','pipe','airline'],reader:{title:'Pip and the Delight',pattern:'사실과 상상 구별'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l29-u5',title:'다른 결말',levelOrder:29,kind:'teach',focus:'글 갈래 결말 바꾸기',newWords:['bunch','hesitate','ocean','carpet','comedy','chase','innocent','leap','stir','empire','cough','hunger','exit','shame','steam'],reader:{title:'Pip and the Bunch',pattern:'결말 바꾸기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l29-u6',title:'여러 갈래 글 되짚기',levelOrder:29,kind:'review',focus:'레벨 29 낱말·글 갈래 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 29 Parade',pattern:'레벨 29 전체 되짚기'},days:'I6_REVIEW',writing:'sentence-copy'},
  {id:'i6-l30-u1',title:'일하는 사람들',levelOrder:30,kind:'teach',focus:'글 갈래 직업 이야기',newWords:['cure','bow','accent','dump','faint','cotton','dive','pin','bitter','clip','cruel','lab','nail','melt','spoil'],reader:{title:'Pip and the Bow',pattern:'직업 이야기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l30-u2',title:'우리 마을 안내',levelOrder:30,kind:'teach',focus:'글 갈래 안내글',newWords:['scratch','gesture','whisper','bang','pole','tin','cliff','tide','bounce','powder','mud','whistle','bump','bark','awkward'],reader:{title:'Pip and the Gesture',pattern:'안내글'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l30-u3',title:'여행 이야기',levelOrder:30,kind:'teach',focus:'글 갈래 여행 이야기',newWords:['fascinate','gorgeous','ambulance','shave','sore','pork','bacon','sour','fright','aloud','announce','bare','deserve','dirt','embarrass'],reader:{title:'Pip and the Ambulance',pattern:'여행 이야기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l30-u4',title:'물과 날씨 과학',levelOrder:30,kind:'teach',focus:'글 갈래 과학 이야기',newWords:['exact','forever','forgive','fortunate','humor','mess','none','nor','prize','pure','rapid','refuse','sort','stare','theater'],reader:{title:'Pip and the Humor',pattern:'과학 이야기'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l30-u5',title:'나를 소개해요',levelOrder:30,kind:'teach',focus:'글 갈래 자기소개 글',newWords:['tiny','unless','upper','purchase','route','tough','amaze','label','master','relief','chip','swing','pitch','crack','ease'],reader:{title:'Pip and the Purchase',pattern:'자기소개 글'},days:'I6',writing:'sentence-copy'},
  {id:'i6-l30-u6',title:'나의 글 되짚기',levelOrder:30,kind:'review',focus:'레벨 30 낱말·글 갈래 다시 만나기',newWords:[],reader:{title:'Pip\'s Level 30 Parade',pattern:'레벨 30 전체 되짚기'},days:'I6_REVIEW',writing:'sentence-copy'},
]

function activitiesFor(template: DayTemplateId, writing?: WritingStep): readonly (readonly PlayActivityKind[])[] {
  const write: PlayActivityKind = writing === 'sentence-blank' ? 'sentence-blank' : 'sentence-build'
  return DAY_TEMPLATES[template].map(day => day.map(slot => (slot === 'write' ? write : slot)))
}
const islandOf = (levelOrder: number) => ISLAND_META[Math.ceil(levelOrder / 5) - 1]

export const CURRICULUM_UNITS: readonly CurriculumUnitPlan[] = RAW_UNITS.map((raw, index) => {
  const { days, ...unit } = raw
  const meta = islandOf(raw.levelOrder)
  return { ...unit, islandId: meta.id, island: meta.order, unitInLevel: (index % 6) + 1, dayTemplate: days, activities: activitiesFor(days, raw.writing), rung: meta.rung, grade: meta.grade, todoLevel: todoLevelFor(raw.levelOrder) }
})

export const CURRICULUM_ISLANDS: readonly CurriculumIslandPlan[] = ISLAND_META.map(meta => ({
  ...meta,
  levels: LEVEL_TITLES[meta.order - 1].map((title, li) => {
    const order = (meta.order - 1) * 5 + li + 1
    return { order, islandId: meta.id, title, rung: meta.rung, grade: meta.grade, todoLevel: todoLevelFor(order), unitIds: CURRICULUM_UNITS.filter(u => u.levelOrder === order).map(u => u.id) }
  }),
}))

/** 섬별 새 낱말 수와 누적 — 문서 표와 테스트가 같은 값을 읽는다. */
export function curriculumTotals(units: readonly CurriculumUnitPlan[] = CURRICULUM_UNITS): { perIsland: number[]; cumulative: number[]; total: number; sightWords: number } {
  const perIsland = ISLAND_META.map(meta => units.filter(u => u.island === meta.order).reduce((sum, u) => sum + u.newWords.length, 0))
  const cumulative = perIsland.map((_, i) => perIsland.slice(0, i + 1).reduce((a, b) => a + b, 0))
  return { perIsland, cumulative, total: cumulative[cumulative.length - 1], sightWords: units.reduce((sum, u) => sum + (u.sightWords?.length ?? 0), 0) }
}

/** 레벨 order(1~30)까지 처음 소개된 낱말(소개 순서). */
export function wordsIntroducedThrough(levelOrder: number, units: readonly CurriculumUnitPlan[] = CURRICULUM_UNITS): string[] {
  return units.filter(u => u.levelOrder <= levelOrder).flatMap(u => u.newWords)
}
