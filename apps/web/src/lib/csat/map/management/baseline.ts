// apps/web/src/lib/csat/map/management/baseline.ts
import { definition, RULE_VERSION } from '../v4/definition'
import { MAP_SCHEMA, type MapDocument, type LearnerDescription } from './model'

const guidance: Record<string, [string,string,string]> = {
  'v.core_meaning': ['뜻을 가리고 낱말의 기본 의미를 떠올려요.','objective를 보고 명사로 쓰일 때의 기본 뜻인 「목표」를 떠올려요.','뜻을 확인하기 전에 먼저 떠올리고, 다른 날 다시 확인해요.'],
  'v.contextual_sense': ['주변 표현을 근거로 이 문장에서 맞는 뜻을 골라요.','별도 예문: The objective is clear. / We need objective evidence. 같은 단어가 「목표」와 「객관적인」으로 달라져요.','서로 다른 문맥을 비교하고 뜻을 결정한 근거를 표시해요.'],
  'v.multiword': ['여러 단어가 함께 만드는 뜻을 하나로 읽어요.','at stake는 「걸려 있는」이라는 한 표현으로 읽어요.','표현의 경계를 표시하고 전체 뜻을 가린 채 떠올려요.'],
  'v.semantic_relation': ['같은 뜻·반대 뜻·포함 관계를 구별해요.','「위험을 줄인다」와 「위험을 없앤다」는 강도가 달라요.','본문과 다른 표현을 비교하고 달라진 범위를 말해요.'],
  's.sentence_core': ['누가 무엇을 하는지 문장의 핵심을 찾아요.','긴 수식어를 잠시 괄호로 묶고 주어와 주절의 서술어를 연결해요.','핵심 명제를 먼저 말한 뒤 나머지 정보를 붙여요.'],
  's.chunk_boundary': ['구와 절의 경계를 따라 의미 단위를 나눠요.','관계절과 전치사구를 임의의 길이로 자르지 않고 한 덩어리로 읽어요.','각 덩어리가 문장에서 하는 역할을 설명해요.'],
  's.attachment': ['어떤 표현이 무엇을 꾸미는지 연결해요.','관계절이 설명하는 명사와 수식 표현을 화살표로 연결해요.','연결 대상을 바꾸면 뜻이 어떻게 달라지는지 비교해요.'],
  's.structural_relation': ['병렬·종속·삽입·생략·도치 관계를 풀어 읽어요.','not A but B에서 강조하는 대상이 B임을 구별해요.','생략한 성분을 보충하거나 기본 어순으로 풀어 써요.'],
  's.form_scope': ['부정·비교·조건이 적용되는 범위를 찾아요.','별도 예문: Not all students agreed.는 「모두가 동의한 것은 아니다」예요.','한 요소만 다른 문장 쌍을 비교해 의미 차이를 말해요.'],
  'r.reference': ['대명사·지시어가 받는 대상과 내용을 찾아요.','2024학년도 수능 36번은 앞서 설명한 협상 양상을 되받는 표현을 추적할 수 있어요.','지시어를 구체적인 대상이나 내용으로 바꾸어 읽어요.'],
  'r.relation': ['앞뒤 문장이 이유·대조·예시 중 어떤 관계인지 판단해요.','뒤 문장이 앞 주장에 사례를 제공한다면 예시 관계예요.','관계를 고르고 그 판단을 뒷받침하는 내용을 연결해요.'],
  'r.discourse_function': ['문장이 글 안에서 하는 역할을 구별해요.','글에 등장한 통념이 필자의 주장과 같은지 확인해요.','주장·이유·예시·반박 대상을 표시하고 근거를 말해요.'],
  'r.discourse_structure': ['문장들의 역할이 만드는 전체 전개를 재구성해요.','통념 → 반박 → 이유 → 제안처럼 흐름을 구성해요.','역할 이름과 실제 내용을 함께 간단히 배열해요.'],
  'r.central_meaning': ['중심과 부연을 가르고 필자의 핵심을 압축해요.','2022학년도 수능 20번은 기업의 소셜 미디어 활용이 사업 목표에 기반해야 한다는 주장을 다뤄요.','무엇에 대해 무엇을 말하는지 한 문장으로 정리해요.'],
  'r.inference': ['직접 쓰이지 않은 의미를 본문의 근거로 도출해요.','빈칸 앞뒤의 조건을 연결해 필요한 의미를 먼저 예상해요.','본문 근거 → 연결 이유 → 결론을 적고 추가 가정을 점검해요.'],
  'e.task_demand': ['발문이 요구하는 판단을 정확하게 확인해요.','내용에 나온 사실과 필자가 주장하는 바는 다를 수 있어요.','무엇을 골라야 하는지 자기 말로 바꿔요.'],
  'e.evidence_location': ['판단을 결정하는 본문 근거를 특정해요.','글 전체보다 답을 뒷받침하는 충분한 구절을 골라요.','선택한 근거가 판단을 어떻게 지지하는지 말해요.'],
  'e.option_correspondence': ['선지와 본문의 주체·범위·조건·논리를 맞대어 봐요.','같은 낱말이 있어도 누가 무엇을 하는지가 달라지면 다른 뜻이에요.','본문과 선지의 같은 부분·바뀐 부분을 구분해요.'],
}

export function baselineCatalog(): MapDocument {
  const d = definition()
  const materials: MapDocument['materials'] = [{ id:'wordvault-basic-meaning',task:'v.core_meaning',role:'practice',title:'내 단어 복습',href:'/wordvault/review?from=map&map_task=v.core_meaning&ws=ws.vocab-context',note:'복습은 학습 활동이며 독립 확인 판정이 아닙니다.' }]
  for (const w of d.templates.filter(w => !w.hold)) for (const task of w.core) materials.push({ id:`legacy-${w.id}`,task,role:'practice',title:`${w.name} · 기존 학습계획`,href:`/csat/diagnosis?tab=map&view=full&map_legacy=1&map_task=${encodeURIComponent(task)}&ws=${encodeURIComponent(w.id)}`,note:'기존 정의·계획·노출·채점 기준을 유지하는 학습 경로입니다.' })
  return {
    schema:MAP_SCHEMA,engineVersion:RULE_VERSION,
    domains:d.domains.map(x => ({id:x.axis,name:x.name,description:'',active:true})),
    tasks:d.tasks.map(t => {
      const g = guidance[t.id]
      const learner: LearnerDescription = { meaning:t.status === 'hold' ? '이 학습은 확인 방법과 자료를 준비하고 있어요.' : t.goal, action:g?.[0] ?? (t.kind === 'integrated' ? '여러 수행을 함께 사용해 의미를 설명해요.' : '지금은 별도 확인 활동을 준비하고 있어요.'),example:g?.[1] ?? '',practice:g?.[2] ?? '',criterion:t.status === 'hold' ? '확인 기준을 준비하고 있어요.' : t.kind === 'integrated' ? '여러 수행이 함께 나타나는 모습을 살펴봐요. 별도의 숙달 점수로 합치지 않아요.' : t.learner_criterion }
      return {id:t.id,domain:t.axis,name:t.name,goal:t.goal,kind:t.kind,active:true,interpretation:'preserve' as const,learner,source:'학습지도 v6.2 정본 · rev4 코드북',limitations:t.status === 'hold' ? '현재 직접 확인·추천 사용 보류' : '현재 엔진이 관찰하는 범위만 유지. 교육 효과 검증과 별개.'}
    }),
    relations:d.relations.map(r => ({id:r.id,from:r.from,to:r.to,kind:r.type,basis:r.basis,source:r.ref,approved:r.status === 'approved',use:'existing_policy' as const})),
    materials,workspaces:d.templates.filter(w => !w.hold).map(w => ({id:w.id,name:w.name,goal:w.goal,core:[...w.core],support:[...w.support],materialIds:materials.filter(m => [...w.core,...w.support].includes(m.task)).map(m => m.id)})),crosswalk:[],
  }
}
