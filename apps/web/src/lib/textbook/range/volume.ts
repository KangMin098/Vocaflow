import type { Unit } from './types'

// Internal editorial minima, not publisher specifications, official exam
// requirements or thresholds for student progress. Index is profile id - 1.
const plans: [number,string][] = [
  [8,'박자별 챈트|동작 전환|무음 회상'],
  [8,'장면 그림|보호자 발문|아동의 새 장면 응답'],
  [12,'글자와 첫소리|라임 대조|처음 듣는 낱말'],
  [8,'그림 카드|짝 잇기|운필 칸'],
  [8,'패턴 시범|역할 전환|새 문장 발화'],
  [12,'글자와 소리 진도표|해독 가능한 본문|예외어 표시'],
  [10,'목표 철자|받아쓰기|새 문장 인출'],
  [8,'수준별 이야기|본문 낭독|독립 이해 확인'],
  [8,'이야기 흐름|역할극 대본|역할 교대'],
  [8,'교실 지시 음원|듣고 선택|화자 교체'],
  [10,'그림 표제어|주제 분류|누적 인출'],
  [10,'문법 시범|문장 배열|일기 적용'],
  [8,'교과 개념|논픽션 근거|자료표 완성'],
  [8,'해독 오류 분류|반복 낭독|새 지문 유창성'],
  [8,'수준별 완결 이야기|요약|지연 회상'],
  [10,'독해 근거|문법 대조|문맥 어휘'],
  [6,'수준별 모의 과제|구두 발표|기준별 채점표'],
  [8,'이메일과 소개문|구두 응답|수행평가표'],
  [10,'생활 동사|역할이 바뀌는 장면|무보기 인출'],
  [12,'빈출 근거|숙어와 연어|다의어 문맥'],
  [12,'개념 설명|워크북|서술형 허용 답안'],
  [10,'중심 의미|문장 근거|반례 선지'],
  [8,'듣기 음원|받아쓰기|따라 말하기 대본'],
  [8,'교과서 판본과 범위|허가된 원문|변형 대조표'],
  [10,'논리 연결|추론 반증|문장 삽입 위치'],
  [8,'토론 쟁점|반론 반영 글쓰기|독립 채점표'],
  [8,'능동과 수동 대조|행위자|핵심어 확인'],
  [10,'구문 경계|직독직해|어법 적용'],
  [10,'장문 빈칸|문단 순서|문장 삽입'],
  [8,'자료별 권리와 판본|범위 배합|모의 문항'],
  [12,'학술 표제어|어근과 파생|어법 적용'],
  [8,'시사 출처와 날짜|상반 근거 종합|발표'],
  [8,'유형별 단서|제한 및 무제한 기록|원인 재확인'],
  [6,'회차별 유형 배합|제한 시간|번호와 정답 대조'],
  [8,'빈칸과 함축|순서와 삽입|대안 반증'],
  [8,'도표 원자료|안내문 조건|단위 재계산'],
  [4,'전체 회차 청사진|듣기 음원 및 간격|독해와 정답표 대조'],
  [8,'기출 또는 연계 출처|판본별 허가|자체 변형과 원문 대조'],
  [6,'대학별 공지 판본|구두 반론|통합 논술 채점표'],
  [6,'배치와 진단|형성 및 성취 확인|노출 분리와 재검사'],
  [6,'오답 유형|교정 활동|지연 재확인'],
  [8,'분반 지도안|시간표|동형 시험지와 답안'],
  [6,'보호자 시범|확대 및 대독|독립 수행 기록'],
  [6,'시험별 규격과 날짜|유학 실용 과제|채점 및 시간 환산 근거'],
]
const nonempty=(v:unknown):v is string => typeof v==='string' && !!v.trim()
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)

// Optional editorialEvidence is descriptive only. Self-reported identifiers
// cannot verify a license, a recording, a human sign-off or a release decision.
export function volumeGate(id:number,units:Unit[]):{minimum:number;requirements:string[];gaps:string[];publication:false}{
  if(!Number.isInteger(id)||id<1||id>plans.length) throw Error('volume_profile')
  const [minimum,parts]=plans[id-1]!
  const components=parts.split('|')
  const audio=[1,3,7,8,10,23,37].includes(id)
  const art=[2,4,11].includes(id)
  const vocab=[7,11,19,20,31].includes(id)
  const requirements=['내부 편집 목표 · 최소 '+minimum+'개 독립 단원. 외부 표준 아님',
    '단원마다 시범, 연습 2개 이상, 별도 확인 A·B와 해설, 후속 지도',
    '단원별 독립 원문군과 출처·권리 증빙',...components]
  if(vocab) requirements.push('단원별 신규 표제어 2개 이상과 본문 사용 근거')
  if(audio) requirements.push('듣기 대본과 실제 재생 확인')
  if(art) requirements.push('그림 자료와 인쇄 확인')
  const missing=new Set<string>()
  const families=new Set<string>(),headwords=new Set<string>(),assets=new Set<string>()
  let complete=0
  if(!Array.isArray(units)) throw Error('volume_units')
  for(const u of units){
    if(!u||u.id!==id||!Array.isArray(u.steps)){missing.add('유형과 단원 구조 확인');continue}
    const all=[...u.steps,u.a,u.b]
    if(![u.title,u.goal,u.teach,u.follow].every(nonempty)||u.steps.length<2||
      all.some(t=>!t||![t.text,t.prompt,t.answer,t.why].every(nonempty))){
      missing.add('단원별 지도와 활동·정답·해설 확인');continue
    }
    const texts=all.map(t=>norm(t.text))
    if(texts.some(x=>!x)||new Set(texts).size!==texts.length||texts.some(x=>assets.has(x))){
      missing.add('반복 자료와 독립 확인 문항의 노출 분리')
    }else complete++
    for(const t of texts)assets.add(t)
    if(audio&&(!u.steps.some(t=>nonempty(t.audio))||!nonempty(u.a.audio)||!nonempty(u.b.audio))) missing.add('듣기 대본 누락')
    if(art&&(!u.steps.some(t=>nonempty(t.art))||!nonempty(u.a.art)||!nonempty(u.b.art))) missing.add('그림 설명 누락')
    const evidence:unknown=(u as Unit & {editorialEvidence?:unknown}).editorialEvidence
    const ev=record(evidence)?evidence:{}
    const family=nonempty(ev.family)?norm(ev.family):''
    if(!family||families.has(family)) missing.add('원문군 식별자 누락 또는 중복')
    else families.add(family)
    if(!nonempty(ev.sourceRef)||!nonempty(ev.rightsRef))missing.add('출처·권리 근거 누락')
    for(const name of components){
      if(!record(ev.components)||!nonempty(ev.components[name])) missing.add(name+' 근거 확인')
    }
    if(vocab){
      const tokens=new Set(all.flatMap(t=>(t.text+' '+(t.audio??'')).toLowerCase().match(/[a-z]+/g)??[]))
      const fresh=new Set<string>()
      if(Array.isArray(ev.headwords)) for(const word of ev.headwords){
        if(nonempty(word)&&tokens.has(word.toLowerCase())&&!headwords.has(word.toLowerCase()))fresh.add(word.toLowerCase())
      }
      if(fresh.size<2)missing.add('신규 표제어와 문맥별 사용 근거 부족')
      for(const word of fresh)headwords.add(word)
    }
  }
  if(complete<minimum)missing.add('구조와 자료가 구분되는 단원 '+complete+'개 / 목표 '+minimum+'개')
  if(families.size<minimum)missing.add('확인 가능한 고유 원문군 '+families.size+'개 / 목표 '+minimum+'개')
  if(!units.length)missing.add('원고 없음')
  if(audio)missing.add('실제 음원 재생과 대본 일치 확인 필요')
  if(art)missing.add('실제 그림과 인쇄 가독성 확인 필요')
  // Unit has no trusted rights or full-volume acceptance object.
  missing.add('권 단위 권리·검수·발행 승인 별도 확인 필요')
  return {minimum,requirements,gaps:[...missing],publication:false}
}
