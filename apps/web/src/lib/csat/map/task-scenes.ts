// apps/web/src/lib/csat/map/task-scenes.ts
// Learner-only, authored comparison examples. No research, supply or grading metadata.
export interface TaskScene {
  aim: string
  prompt: string
  variants: { label: string; before: string; focus: string; after: string; meaning: string; reason: string }[]
}
const pair=(aim:string,prompt:string,a:TaskScene['variants'][number],b:TaskScene['variants'][number]):TaskScene=>({aim,prompt,variants:[a,b]})
const v=(label:string,before:string,focus:string,after:string,meaning:string,reason:string)=>({label,before,focus,after,meaning,reason})
export const TASK_SCENES:Readonly<Record<string,TaskScene>>={
  'v.core_meaning':pair('낱말을 보고 기본 뜻을 꺼내요.','낱말을 골라 뜻과 연결해 보세요.',v('목표','', 'objective','','목표','명사 objective의 기본 뜻이에요.'),v('추정하다','','estimate','','추정하다','동사 estimate의 기본 뜻이에요.')),
  'v.contextual_sense':pair('주변 말에 맞는 뜻을 골라요.','같은 표현이 두 문장에서 어떻게 달라지는지 비교하세요.',v('문장 A','They set a clear ','objective','.','달성하려는 목표','a clear 뒤에서 명사로 쓰였어요.'),v('문장 B','We need an ','objective',' opinion.','치우치지 않은, 객관적인','opinion을 꾸미는 형용사예요.')),
  'v.multiword':pair('여러 낱말을 한 덩어리로 읽어요.','표현 덩어리를 골라 문장 속 역할을 비교하세요.',v('결과를 잇는 말','It rained. ','As a result',', we stayed home.','그 결과','앞 사건과 뒤 결과를 이어 줘요.'),v('양보하는 말','','In spite of',' the rain, we went out.','비가 왔는데도','예상과 다른 뒤 행동을 읽어야 해요.')),
  'v.semantic_relation':pair('다른 표현이 같은 뜻인지 관계를 맞춰요.','표현을 바꾸면 뜻이 유지되는지 살펴보세요.',v('줄어드는 방향','The cost ','decreased','.','비용이 줄었다','fell로 바꾸어도 방향이 같아요.'),v('늘어나는 방향','The cost ','increased','.','비용이 늘었다','rose와 같은 방향이고 decreased와는 반대예요.')),
  's.sentence_core':pair('문장의 주어와 핵심 동사를 먼저 잡아요.','주어 뒤에 끼어든 설명을 덜어 내 보세요.',v('짧은 문장','The student ','solved',' the problem.','그 학생이 문제를 풀었다','주어 The student와 핵심 동사 solved를 연결해요.'),v('설명이 낀 문장','The student, tired after class, ','solved',' the problem.','그 학생이 문제를 풀었다','tired after class를 덜어 내도 문장 뼈대는 같아요.')),
  's.chunk_boundary':pair('낱말을 의미 단위로 묶어 읽어요.','덩어리 하나가 문장에서 무엇을 맡는지 보세요.',v('대상을 묶기','I saw ','a bird with blue wings',' yesterday.','파란 날개가 달린 새 한 마리','with blue wings는 bird를 설명해요.'),v('장소를 묶기','I saw a bird ','near the river',' yesterday.','강 근처에서','장소 덩어리는 본 행동에 장소를 덧붙여요.')),
  's.modification':pair('수식어가 무엇을 설명하는지 연결해요.','설명받는 대상을 비교해 보세요.',v('명사를 설명','The ','careful',' driver stopped.','조심성 있는 운전자','careful은 driver의 특징이에요.'),v('행동을 설명','The driver stopped ','carefully','.','조심스럽게 멈췄다','carefully는 멈추는 방식을 설명해요.')),
  's.structure_relation':pair('절과 절의 관계를 찾아요.','연결 표현이 바꾸는 논리를 비교하세요.',v('이유','We stayed home ','because',' it rained.','비가 와서 집에 있었다','비가 온 것이 이유예요.'),v('양보','We went out ','although',' it rained.','비가 왔지만 나갔다','비가 와도 예상과 다른 행동을 했어요.')),
  's.form_scope':pair('부정·조건·비교가 적용되는 범위를 가려요.','not의 위치가 바꾸는 범위를 확인하세요.',v('모두는 아님','','Not all',' students agreed.','동의하지 않은 학생도 있다','일부의 동의는 가능해요.'),v('아무도 아님','','No',' students agreed.','동의한 학생이 없다','동의한 사람이 한 명도 없어요.')),
  'r.reference':pair('지시어를 구체적인 내용으로 바꾸어 읽어요.','앞 문장의 무엇을 되받는지 보세요.',v('사람을 되받기','Mina brought a book. ','She',' opened it.','She → Mina','사람을 가리키는 지시어예요.'),v('물건을 되받기','Mina brought a book. She opened ','it','.','it → a book','opened의 대상인 책을 되받아요.')),
  'r.relation':pair('앞뒤 문장을 이유·예시·대조로 연결해요.','뒤 문장을 고르면 관계가 달라져요.',v('예시','Exercise helps health. ','For example',', walking can improve sleep.','주장 → 구체적 사례','walking이 앞의 exercise를 구체화해요.'),v('대조','Exercise helps health. ','However',', too much can cause injury.','장점 → 주의할 점','앞 내용과 다른 측면을 더해요.')),
  'r.discourse_function':pair('문장이 글에서 맡는 역할을 구별해요.','같은 주제 안에서도 주장과 근거를 나눠 보세요.',v('주장','','Schools should start later.','','학교 시작 시간을 늦추자는 주장','필자가 받아들이길 원하는 생각이에요.'),v('근거','','Teenagers need enough sleep.','','주장을 지지하는 이유','시작 시간을 늦춰야 하는 이유를 제시해요.')),
  'r.discourse_structure':pair('문장 역할의 순서로 글의 전개를 읽어요.','이어지는 문장이 전개를 어떻게 바꾸는지 보세요.',v('해결을 제안','The road is crowded. ','A bus lane could help','.','문제 → 해결 제안','혼잡이라는 문제 뒤에 해결 방법을 제시해요.'),v('원인을 설명','The road is crowded. ','More people now drive','.','문제 → 원인 설명','혼잡이 생긴 원인을 뒤에서 설명해요.')),
  'r.central_meaning':pair('부연과 사례를 묶는 중심 생각을 찾아요.','사례와 그것을 포괄하는 생각을 비교하세요.',v('구체적 사례','','Birds use calls. Bees use movement.','','동물마다 다른 신호를 사용한다','둘은 서로 다른 의사소통 방식의 사례예요.'),v('중심 생각','','Animals communicate in different ways.','','동물은 다양한 방식으로 의사소통한다','새와 벌의 사례를 함께 묶는 생각이에요.')),
  'r.inference':pair('글이 허용하는 만큼만 결론을 내려요.','관찰과 결론 사이에 새 가정이 끼는지 보세요.',v('본문의 정보','','The lights are off, but a car is outside.','','불은 꺼져 있고 차는 밖에 있다','집에 사람이 있는지는 직접 말하지 않았어요.'),v('판단의 한계','','Someone must be at home.','','반드시 집에 있다고 단정할 수 없다','차가 있다는 사실만으로 사람의 위치가 확정되지는 않아요.')),
  'e.task_demand':pair('발문이 요구하는 판단을 먼저 확인해요.','발문을 고르면 찾아야 할 답이 달라져요.',v('핵심을 찾기','','What is the main idea?','','글 전체의 중심 생각','세부 사례 하나만 고르면 충분하지 않아요.'),v('예외를 찾기','','Which is NOT true?','','본문과 일치하지 않는 내용','일치하는 내용과 아닌 내용을 뒤집지 않도록 해요.')),
  'e.evidence_location':pair('답을 지지하는 본문 구절을 짚어요.','주장과 그 근거를 연결해 보세요.',v('판단','','The library closes at 3 p.m. on Fridays.','','금요일에는 오후 3시에 닫는다','주장을 뒷받침할 시간 정보를 찾아요.'),v('본문 근거','','Friday hours: 9 a.m. to 3 p.m.','','금요일 운영 시간은 오후 3시까지','금요일의 운영 시간이 위 판단을 뒷받침해요.')),
  'e.option_correspondence':pair('본문과 선지의 주체·범위·조건을 맞춰요.','작은 표현 차이가 범위를 바꾸는지 보세요.',v('본문과 같은 범위','','Some plants grow in shade.','','일부 식물은 그늘에서 자란다','some이라는 범위를 유지했어요.'),v('범위가 넓어진 선지','','All plants grow in shade.','','모든 식물은 그늘에서 자란다','some을 all로 바꾸면 본문보다 넓은 주장이 돼요.')),
}
