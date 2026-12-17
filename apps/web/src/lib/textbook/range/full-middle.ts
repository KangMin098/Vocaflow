import { long01 } from './long-01'
import { long04 } from './long-04'
import { long07 } from './long-07'
import { read29 } from './read-29'
import { read28 } from './read-28'
import { read27 } from './read-27'
import { read13 } from './read-13'
import { read16 } from './read-16'
import { read19 } from './read-19'
import { readingCourse } from './reading-course'
import { read01 } from './read-01'
import { read05 } from './read-05'
import { read09 } from './read-09'
import {firstForms} from './listen-01'
import {middleForms} from './listen-08'
import {lastForms} from './listen-15'
import {listeningCourse} from './listening-course'
import { grammarExtra } from './full-grammar-extra'
import type { Task, Unit } from './types'
import { fullVerbs } from './full-verbs'

const q=(text:string,prompt:string,answer:string,why:string,audio?:string):Task=>({text,prompt,answer,why,...(audio?{audio}:{})})
const at=(i:number)=>['기본','대조','적용','누적'][Math.min(3,Math.floor(i/3))]
const review=(i:number)=>i===0?'다음 시간에 오늘의 예를 가리고 한 번 더 풀어 본다.':'앞에서 '+Math.min(i,3)+'단원 전 활동을 한 개 다시 풀고 두 판단 근거의 차이를 설명한다.'
function unit(id:number,title:string,goal:string,teach:string,x:Task,y:Task,a:Task,b:Task,follow:string,headwords?:string[]):Unit{
 return {id,title,goal,teach,steps:[x,y],a,b,follow,...(headwords?{headwords}:{})}
}
function phrases():Unit[]{
 const rows=[
 ['take','break','We take a break at noon.','잠시 쉬다','Planes take off here.','이륙하다','I need to ___ a break after this hike.','Our flight will ___ off at dawn.','휴식은 take a break, 비행기가 뜨면 take off다.'],
 ['make','plan','We make a plan before each trip.','계획을 세우다','Friends can make up after a fight.','화해하다','Let us ___ a plan for the festival.','The twins want to ___ up after their argument.','목적어 plan과 다툼 뒤의 up을 구별한다.'],
 ['get','bus','I get on the bus at eight.','버스에 타다','We get along well.','잘 지내다','Where can I ___ on the train?','Do the two teammates ___ along with each other?','탈것 앞 on과 관계를 말하는 along을 확인한다.'],
 ['run','club','We run a film club.','운영하다','Batteries can run out of power.','전력이 다하다','Two families ___ the store together.','Our van may ___ out of fuel.','목적어가 운영하는 대상인지 out of 뒤의 소진되는 자원인지 본다.'],
 ['turn','light','Please turn on the light.','켜다','Leaves turn red here.','빨갛게 변하다','Please ___ on the fan.','The sky began to ___ pink.','on은 작동을 시작하게 하고 색을 나타내는 형용사는 변화의 결과를 말한다.'],
 ['look','sister','I look after my sister.','돌보다','We look up new words.','찾아보다','Can you ___ after my puppy?','Please ___ up the address online.','after 뒤에는 돌볼 대상, up에는 검색할 정보가 연결된다.'],
 ['put','coat','I put on a coat.','입다','They put off the match until June.','미루다','Please ___ on your boots.','Rain forced us to ___ off the parade until Friday.','옷을 갖춰 입는 on과 일정이 늦춰지는 off를 구분한다.'],
 ['pick','apple','You can pick an apple here.','사과를 따다','We pick up guests at the airport.','마중 가서 태우다','May I ___ a pear from this tree?','Will you ___ up the players at the station?','열매를 따는 행동과 사람을 데리러 가는 행동을 목적어와 장소로 가린다.'],
 ['keep','promise','I keep my promise even when it is hard.','약속을 지키다','We keep on walking.','계속 걷다','I intend to ___ my promise to call.','Even when it rains, they ___ on training.','명사 promise와 on 뒤의 동명사를 비교한다.'],
 ['hold','meeting','They hold a meeting every week.','회의를 열다','Please hold on while I check.','기다리다','We will ___ a meeting about the budget.','Could you ___ on for a minute while I find the file?','행사 명사를 받는 용법과 통화 중 기다려 달라는 용법이다.'],
 ['pay','attention','Please pay attention to the signs.','주의를 기울이다','I will pay back the loan.','갚다','Visitors must ___ attention to the guide.','I need to ___ back the money by May.','attention to는 주의의 대상, back은 빌린 돈을 돌려주는 방향을 가리킨다.'],
 ['bring','lunch','Please bring your lunch here.','가져오다','We should bring up the cost at the meeting.','화제로 꺼내다','Please ___ the camera here to me.','I want to ___ up a new issue during the debate.','here가 있는 물리적 이동과 토론에서 문제를 제기하는 up을 구분한다.'],
 ]
 return rows.map(([v,n,x,m,y,s,a,b,note],i)=>{
 const task=(line:string,sense:string)=>q(line,'이번 단원의 중심 동사를 원형으로 복원하고 완성한 표현의 문맥상 뜻을 쓰세요.',v+' · '+sense,note+' 뜻이 같은 자연스러운 번역도 허용한다.')
 const first=['잠시 쉬다','계획을 세우다','기차에 타다','가게를 운영하다','선풍기를 켜다','강아지를 돌보다','장화를 신다','배를 따다','전화 약속을 지키다','회의를 열다','안내자에게 주의를 기울이다','카메라를 가져오다'][i]!
 const second=['이륙하다','화해하다','사이좋게 지내다','연료가 떨어지다','분홍색으로 변하다','주소를 찾아보다','행진을 연기하다','선수들을 마중 가서 태우다','훈련을 계속하다','잠시 기다리다','돈을 갚다','새 쟁점을 꺼내다'][i]!
 return unit(20,at(i)+' · '+v+'의 두 얼굴','동일 동사의 두 결합을 문맥과 함께 기억한다.',
 '핵심 동사 '+v+'와 문맥어 '+n+'을 색인에 넣는다. '+note+' 빈출 근거는 이 권의 학습·확인 네 본문에서 같은 동사 원형을 두 번 읽고 두 번 복원하도록 편성했다는 점이다. 외부 시험 빈도는 미확인이다.',
 q(x,'동사가 포함된 표현의 뜻은?',m,'문맥어 '+n+'에 주목한다. '+note),
 q(y,'앞 문장과 달라진 동사의 뜻을 말하고 결합어를 짚으세요.',s+' · '+y,note),
 i%2?task(b,second):task(a,first),i%2?task(a,first):task(b,second),
 '연어 색인에 '+v+'를 중심으로 두 결합을 적고 다른 목적어나 상황을 넣어 변형한다. '+review(i),[v!,n!])
 })
}
function grammar():Unit[]{
 const examples=[
  'Birds fly south in winter. 여러 마리이므로 fly를 쓴다.',
  'A kitten sleeps in the basket. 한 마리이므로 sleep에 -s를 붙인다.',
  'Mia does not drive. 3인칭 단수는 does에 표시했으므로 drive를 쓴다.',
  'We met last Saturday. 지난 토요일에 끝난 일이라 meet를 met으로 바꿨다.',
  'Did Max lose his keys? 과거를 Did에 표시하고 lost 대신 lose를 쓴다.',
  'Leo is drawing a map now. 한 사람의 현재 동작이므로 is와 drawing을 묶는다.',
  'This bag is lighter than mine. light에 -er를 붙였으므로 more는 쓰지 않는다.',
  'A bird can glide. 주어가 단수여도 can 다음에는 glide를 쓴다.',
  'I enjoy making toys. 만드는 활동이 즐기는 대상이므로 making을 쓴다.',
  'We opened the window to get some air. 창문을 연 목적은 to get으로 나타낸다.',
  'If the weather improves, I will go hiking. 조건은 improves로, 예상 결과는 will go로 나타낸다.',
  'The color of these apples is unusual. 주어의 핵심은 apples가 아니라 단수인 color이므로 is를 쓴다.',
 ]
 const rows=[
 ['복수와 현재형','복수 주어 뒤 일반동사는 현재형에 -s를 붙이지 않는다.','The girls (play / plays) chess.','play','Two foxes crosses the road.','Two foxes cross the road.','My friends likes rice.','My friends like rice.','The windows opens easily.','The windows open easily.'],
 ['하나를 가리키는 주어','3인칭 단수 주어의 현재 일반동사에 -(e)s를 붙인다.','She (walk / walks) fast.','walks','The train leave at six.','The train leaves at six.','My uncle teach math.','My uncle teaches math.','This bus arrive here at noon.','This bus arrives here at noon.'],
 ['부정문','does not 다음에는 동사원형이 온다.','He does not (sing / sings).','sing','Bo does not skates.','Bo does not skate.','My cat does not likes milk.','My cat does not like milk.','The shop does not opens early.','The shop does not open early.'],
 ['어제의 동작','완료된 과거 사건은 과거형으로 쓴다.','Yesterday I (go / went) home.','went','Last week I see a fox.','Last week I saw a fox.','Yesterday we eat lunch outside.','Yesterday we ate lunch outside.','Last night she write a letter.','Last night she wrote a letter.'],
 ['질문의 did','과거 의문문에서 did가 시제를 나타내면 뒤의 본동사는 원형이다.','Did he (read / reads) it?','read','Did they won the game?','Did they win the game?','Did you bought the coat?','Did you buy the coat?','Did she took the train?','Did she take the train?'],
 ['한창 하는 일','현재진행형은 주어에 맞는 be동사와 -ing로 만든다.','We (is / are) cooking now.','are','The boys is swimming now.','The boys are swimming now.','My dog are sleeping now.','My dog is sleeping now.','I is washing the dishes.','I am washing the dishes.'],
 ['비교급','두 대상을 비교할 때 -er와 more를 겹치지 않는다.','Kai is (older / more older) than me.','older','The tower is more taller than the wall.','The tower is taller than the wall.','My room is more smaller than yours.','My room is smaller than yours.','This road is more wider than that one.','This road is wider than that one.'],
 ['조동사','can과 must 뒤에는 동사원형을 쓴다.','He can (dances / dance).','dance','You must wears a hat.','You must wear a hat.','She can fixes the clock.','She can fix the clock.','He must keeps quiet.','He must keep quiet.'],
 ['동명사','enjoy가 활동을 목적어로 받으면 동명사를 쓴다.','I enjoy (to run / running).','running','They enjoy to paint.','They enjoy painting.','We enjoy to cook.','We enjoy cooking.','Rin enjoys to swim.','Rin enjoys swimming.'],
 ['목적을 나타내는 말','목적을 나타내는 to 바로 뒤에는 동사원형을 쓴다.','I came to (help / helped) Jo.','help','I left early to caught a bus.','I left early to catch a bus.','He ran to saved time.','He ran to save time.','We stopped to drank water.','We stopped to drink water.'],
 ['조건과 결과','단순 미래 조건절은 현재형, 예상 결과는 will과 원형으로 쓴다.','If it (rains / will rain), we will wait.','rains','If the snow will melt, we will walk.','If the snow melts, we will walk.','If the gate will open, we will enter.','If the gate opens, we will enter.','If the lights will fail, we will stop.','If the lights fail, we will stop.'],
 ['수식어 너머의 일치','주절 be동사는 가장 가까운 명사 대신 주어의 핵심 명사와 수를 맞춘다.','The key to the doors (is / are) here.','is','The top of the hills are white.','The top of the hills is white.','The boxes on the shelf is heavy.','The boxes on the shelf are heavy.','The owner of the stores are away.','The owner of the stores is away.'],
 ]
 return rows.map(([title,rule,x,y,c,d,a,k,b,l],i)=>{
 const fix=(text:string,answer:string)=>q(text,i===3?'시간 표현이 가리키는 과거 시점에 맞게 동사 한 곳만 고쳐 영어 문장 전체를 다시 쓰세요.':'뜻과 시제는 유지하고 잘못된 표현 한 곳만 고쳐 영어 문장 전체를 다시 쓰세요.',answer,rule+' 수정하지 않아도 되는 어휘는 보존한다. 축약과 비축약은 모두 인정한다.')
 return unit(21,at(i)+' · '+title,'오류의 원인을 말하고 문장으로 고친다.',rule+' 시범 예문 · '+examples[i],
 q(x!,'두 형태 중 하나를 고르고 근거를 말하세요.',y!,rule!),q(c!,i===3?'Last week가 가리키는 과거 시점에 맞게 동사 한 곳만 고쳐 영어 문장 전체를 쓰고 수정 이유를 한국어로 설명하세요.':'원래 주어와 그 수, 시제 및 뜻을 유지하세요. 잘못된 표현 한 곳만 고쳐 영어 문장 전체를 쓰고 수정 이유를 한국어로 설명하세요.',d+' / '+rule,'원래 문장의 뜻을 유지하고 다음 규칙에 맞춰 수정해야 한다. '+rule),
 fix(a!,k!),fix(b!,l!),'같은 규칙으로 자신의 하루에 관한 문장을 써 본다. 형태와 내용 전달을 나눠 확인한다. '+review(i))
 })
}
function academic():Unit[]{
 const rows=[
 ['predict','predictable','예측하다','예측 가능한','The team can predict the tide.','The cycle is predictable.','This pattern is ___ because it repeats exactly.','Models help us ___ demand before winter.','-able은 가능성을 나타낸다.'],
 ['observe','observation','관찰하다','관찰','We observe the sky daily.','Each observation has a date.','Our first ___ revealed a red star.','We will ___ the eclipse at noon.','-ation이 관찰 행위를 명사화한다.'],
 ['react','reaction','반응하다','반응','Metals react with oxygen.','The reaction releases heat.','A rapid ___ caused bubbles.','These chemicals may ___ with water.','-ion은 일어나는 작용의 이름을 만든다.'],
 ['vary','variation','달라지다','변이·차이','Prices vary across regions.','The variation is small.','The observed ___ in height was slight.','Results can ___ from year to year.','vary의 y가 i로 바뀌고 -ation이 결합한다.'],
 ['measure','measurement','측정하다','측정값','We measure rainfall in millimeters.','The measurement was inaccurate.','The final ___ was twelve meters.','Use a ruler to ___ the gap.','-ment로 행위나 그 결과를 가리킨다.'],
 ['reduce','reduction','줄이다','감소','Trees reduce noise.','The reduction was significant.','A sharp ___ in waste followed.','Better seals can ___ heat loss.','reduce의 끝부분이 reduction에서 -ction으로 바뀐다.'],
 ['adapt','adaptation','적응하다','적응','Species adapt to new climates.','This adaptation takes time.','Successful ___ to the cold took months.','Some plants can ___ to dry soil.','-ation은 적응이라는 과정이나 결과를 가리킨다.'],
 ['detect','detectable','감지하다','감지 가능한','Sensors detect motion.','The sound is detectable.','The gas was barely ___ at this level.','These cameras can ___ tiny changes.','-able은 감지될 수 있는 성질을 말한다.'],
 ['compare','comparable','비교하다','비슷한(비교할 만한)','We compare two surveys.','Their samples are comparable.','The two groups are ___ in size.','We need to ___ the two reports.','-able은 여기서 나란히 비교할 수 있음을 나타낸다.'],
 ['rely','reliable','의존하다','신뢰할 만한','We rely on this sensor.','The source is reliable.','These figures seem ___ after repeated checks.','You cannot ___ on one interview.','rely의 y가 i로 바뀌고 -able이 붙는다.'],
 ['justify','justification','정당화하다','정당화 근거','These data justify the decision.','The justification was weak.','The proposal lacks a clear ___ for the expense.','The benefits must ___ the cost.','-ify와 -ification의 교체로 행위에서 근거를 나타내는 명사가 된다.'],
 ['reverse','reversible','되돌리다','되돌릴 수 있는','Cooling can reverse the change.','The process is reversible.','The damage is ___ if treated early.','A temporary measure might ___ the trend.','-ible은 가능한 성질을 나타낸다.'],
 ]
 return rows.map(([v,d,m,n,x,y,a,b,rule],i)=>{
 const adj=[0,7,8,9,11].includes(i)
 const derived=adj?'형용사':'명사'
 const task=(s:string,w:string,sense:string,reason:string)=>q(s,'이 단원의 어족에서 한 단어를 골라 빈칸을 채우고 품사와 뜻을 쓰세요.',w+' · '+sense,reason+' '+rule)
 const A=task(a!,d!,derived+' · '+n,adj?'상태를 설명하는 보어 자리다.':'명사구의 핵심 자리다.')
 const syntax=b!.includes('help us ___')?'help 뒤의 목적어 us에 이어 동사원형을 넣는다. help us to predict도 가능하지만 이 문항은 제시한 낱말 하나만 고른다.':
  b!.includes('to ___')?'부정사 to 뒤에 동사원형이 온다.':'조동사 뒤에 동사원형을 쓴다. 부정문에서는 not 뒤에 놓인다.'
 const B=task(b!,v!,'동사 · '+m,syntax)
 return unit(31,at(i)+' · '+v+' 어족','문장 구조와 학술적 의미를 함께 추론한다.',v+'는 ‘'+m+'’, '+d+'는 ‘'+n+'’이다. '+rule,
 q(x!,'이 문장의 핵심 동사와 뜻을 적으세요.',v+' · '+m,'주어가 하는 행동 또는 관계를 나타낸다. '+x),
 q(y!,'앞의 동사와 같은 어족인 단어를 찾아 품사를 쓰세요.',d+' · '+derived,rule!),
 i%2?B:A,i%2?A:B,'두 형태의 결합어를 실제 자료에서 찾아 문맥과 분야를 적는다. 이 단원의 예문 수로 분야별 사용 빈도를 단정하지 않는다. '+review(i),[v!,d!])
 })
}
const links=[
 ['A parcel reached the office.','Inside it were two stamps.','The two stamps were from Italy.','parcel','two stamps'],
 ['A drawer slid open.','Inside it lay a brass key.','The brass key fit the front door.','drawer','brass key'],
 ['A bottle washed ashore.','It held a tiny map.','The tiny map showed an island.','bottle','tiny map'],
 ['A train pulled in.','Three musicians stepped off this train.','The three musicians began to play.','train','three musicians'],
 ['A bus stopped nearby.','A dancer got off this bus.','The dancer carried a red bag.','bus','dancer'],
 ['A boat reached land.','A doctor jumped out of this boat.','The doctor ran toward a patient.','boat','doctor'],
 ['We found a locked box.','To open it, we needed a code.','The code was hidden under a chair.','locked box','code'],
 ['We saw a broken fence.','To fix it, we needed a hammer.','The hammer was in the shed.','broken fence','hammer'],
 ['They spotted a wounded owl.','To help it, they called a vet.','The vet arrived an hour later.','wounded owl','vet'],
 ['The team had a problem.','This problem led to a new design.','The new design used less steel.','problem','new design'],
 ['The school faced a shortage of desks.','This shortage led to a donation drive.','The donation drive lasted a month.','shortage','donation drive'],
 ['The lab reported a leak.','This leak triggered an inspection.','The inspection uncovered another fault.','leak','inspection'],
 ['Jo tested a metal spoon.','Unlike this spoon, a wooden stick stayed cool.','The wooden stick was easier to hold.','metal spoon','wooden stick'],
 ['I tried a heavy coat.','Unlike this coat, a thin jacket fit my bag.','The thin jacket became my choice.','heavy coat','thin jacket'],
 ['They crossed a narrow street.','Beyond this street stood a tall gate.','The tall gate was still locked.','narrow street','tall gate'],
 ['We planted six seeds.','Only two of these seeds produced shoots.','Both shoots soon developed leaves.','six seeds','two shoots'],
 ['Our class wrote ten poems.','Three of these poems won prizes.','All three prize winners appeared in print.','ten poems','three prize winners'],
 ['The club tested eight models.','Just four of these models survived the fall.','All four survivors were made of wood.','eight models','four survivors'],
 ['We had no roof.','Despite this lack of shelter, we lit a fire.','The fire kept us warm.','no roof','fire'],
 ['There was no road to the farm.','Despite this lack of access, a rescue team reached us on foot.','The rescue team brought medicine.','no road','rescue team'],
 ['The stage had no lights.','Despite this darkness, a singer began a song.','The song filled the hall.','no lights','song'],
 ['A visitor suggested a solution.','The solution was to add a mirror.','The mirror made the corner safer.','solution','mirror'],
 ['The council proposed a change.','The change would create a park.','The park would include a lake.','change','park'],
 ['The editor raised a concern.','The concern involved a missing reference.','The missing reference appeared in an earlier draft.','concern','missing reference'],
 ['The pond froze overnight.','As a result of this freezing, a layer of ice formed.','The layer was too thin for skating.','pond froze','layer of ice'],
 ['The river flooded at dawn.','This flood forced a family to move.','The family stayed with friends.','river flooded','family'],
 ['The only pump failed.','This failure caused a delay.','The delay lasted two days.','pump failed','delay'],
 ['The researchers made a surprising prediction.','According to this prediction, a rare bird would return.','The rare bird had last been seen in May.','prediction','rare bird'],
 ['The historian developed a theory.','Under this theory, a fire destroyed the archive.','The fire would explain the missing records.','theory','fire'],
 ['The board reached a compromise.','Under this compromise, a quiet zone would be added.','The quiet zone would open at noon.','compromise','quiet zone'],
]
function insertion():Unit[]{
 const models=[
  ['A courier brought a parcel. The parcel contained a scarf. The scarf was blue.','parcel → scarf'],
  ['I opened a drawer. Inside it was a compass. The compass pointed north.','drawer(it) → compass'],
  ['A poet visited us. She read a short poem. The poem made us laugh.','poet(She) → poem'],
  ['We entered a greenhouse. A vine grew inside it. The vine reached the roof.','greenhouse(it) → vine'],
  ['Tara joined a choir. The choir gave a concert. The concert lasted an hour.','choir → concert'],
  ['I bought two notebooks. I put them in a basket. The basket sat by my desk.','notebooks(them) → basket'],
  ['A pilot landed nearby. He unfolded a map. A corner of the map was torn.','pilot(He) → map'],
  ['We followed a stream. Beside it stood a mill. The mill was still in use.','stream(it) → mill'],
  ['I heard a strange noise. It came from a pipe. A plumber inspected the pipe.','noise(It) → pipe'],
  ['We found a photo album. Its cover bore a date. The date matched my birthday.','photo album(Its) → date'],
 ]
 const item=(i:number)=>{
  const [x,y,z,prev,next]=links[i]!
  const extra=['Our notes begin here.','This is the entire account.','The following incident was recorded.'][i%3]!
  const front=i%2===0
  const text=(front?extra+' ① '+x+' ② '+z+' ③':'① '+x+' ② '+z+' ③ '+extra)+'\n삽입할 문장: '+y
  return q(text,'앞에서 소개한 대상을 먼저 받고 새 대상은 처음 나온 뒤에 특정한다는 원칙에 맞춰 삽입 위치와 양쪽 단서를 쓰세요.',
   '② · '+prev+' → '+next,'①에서는 '+prev+'을 아직 소개하지 않았다. ③에서는 '+next+'을 먼저 특정해 버린다. 주변 문장과의 연결을 모두 설명해야 한다.')
 }
 return Array.from({length:10},(_,i)=>{
  const [x,y,z,prev,next]=links[3*i]!
  const A=item(3*i+1),B=item(3*i+2)
  for(const [k,t] of [A,B].entries()){
   const pos=(i+k)%3
   const [start,end]=t.text.split('\n')
   const sentences=start!.replace(/①|②|③/g,'').replace('Our notes begin here.','').replace('This is the entire account.','').replace('The following incident was recorded.','').trim().split(/\.\s+/)
   const left=sentences[0]+'.',right=sentences[1]!
   const lead=['Read this account.','Here is the recorded sequence.','Consider this example.'][i%3]!
   t.text=(pos===0?lead+' '+left+' ① '+right+' ② The record ends here. ③':pos===1?'① '+left+' ② '+right+' ③':'① '+lead+' ② '+left+' ③ '+right)+'\n'+end
   t.answer=['①','②','③'][pos]!+t.answer.slice(1)
   t.why='앞쪽 단서('+links[3*i+k+1]![3]+')가 먼저 소개되어야 하고, 뒤쪽 단서('+links[3*i+k+1]![4]+')는 삽입문 뒤에서야 특정할 수 있다. 다른 두 위치는 이 조건 중 하나를 어긴다.'
  }
  const [sample,chain]=models[i]!
  return unit(25,at(i)+' · 문장 사이의 연결 '+(i+1),'담화의 지시 대상과 논리적 연결을 함께 확인한다.',
   '시범 “'+sample+'” 둘째 문장이 앞에서 받아 온 대상과 셋째 문장에 넘긴 새 대상을 순서대로 적는다. '+chain+'. 가운데 문장을 지우면 마지막 문장에서 가리키는 대상이 앞에 나오지 않는다.',
   q(x+' '+y,'둘째 문장이 앞에서 이어받은 대상이나 사건은?',prev,'첫 문장에서 도입한 정보다. 뒤에 새로 나온 정보('+next+')와 구별한다.'),
   q(y+' '+z,'앞뒤를 잇는 새 정보는 무엇이며 두 문장을 뒤집으면 무엇이 어색해지나요?',next+' / 순서를 바꾸면 소개되기도 전에 이 대상을 특정하게 된다.','먼저 소개한 뒤 특정하는 순서다. '+z),
   A,B,'다른 두 후보를 각각 넣어 읽고 앞 문장과 뒷 문장 중 어느 쪽과 어긋나는지 말한다. '+review(i))
 })
}
function listening():Unit[]{
 const scenes=[
 ['공원에서 만나기','at the gate','by the pond','at the cafe','near the bridge','at the tower','by the fountain'],
 ['동아리 모임 요일','on Monday','on Tuesday','on Friday','on Sunday','on Thursday','on Saturday'],
 ['기차역 약속 시각','at four','at half past four','at six','at a quarter past six','at noon','at ten past twelve'],
 ['가져갈 물건','a blue bag','a red bag','a small box','a large box','a green folder','a yellow folder'],
 ['간식 준비','some apples','some pears','a cake','a fruit salad','some juice','some milk'],
 ['공연 준비 수량','three chairs','six chairs','twelve flags','twenty flags','fourteen lights','forty lights'],
 ['이동 수단','by bus','by train','by subway','by bike','on foot','by taxi'],
 ['발표 준비 역할','the introduction','the conclusion','the first chart','the second chart','the interview','the final question'],
 ]
 return scenes.map(([title,x,y,a,b,c,d],i)=>{
  const meet=i<3||i===6
  const verb=i===0?'meet':i===1?'hold the club meeting':i===2?'meet at the station':i===6?'travel':i===7?'present':'bring'
  const make=(a:string,b:string,n:number)=>{
   const request=(i===7?'Shall I ':'Shall we ')+verb+' '+a+'?'
   const correction=(i===7?'Please ':'Let us ')+verb+' '+b+' instead.'
   const audio=request+'\n'+(meet?'That will not work.':'There is a change of plan.')+' '+correction+'\nAll right. I agree.'
   return q(title+' · '+['첫 제안','수정 듣기','상황 A','상황 B'][n],n===0?'첫 화자의 제안에서 ['+verb+'] 바로 다음부터 질문이 끝날 때까지의 영어 표현만 쓰세요.':n===1?'수정을 알리는 마지막 부사를 쓰고 수정문을 따라 하세요.':'최종 결정을 영어로 쓰고, 두 번째 화자가 instead로 끝맺은 문장을 받아쓴 뒤 같은 박자로 말하세요.',
    n===0?a:n===1?'instead · '+correction:b+' / '+correction,'처음 제안은 '+a+', 수정안은 '+b+'이다. 마지막 화자가 동의했다. 숫자 표기와 대소문자 차이는 허용한다. 발화 속도와 명료도는 따로 확인한다.',audio)
  }
  const step1=make(x!,y!,0),step2=make(y!,x!,1)
  return unit(23,at(i)+' · '+title,'화자의 말차례를 추적하고 처음 제안과 최종 선택을 구별한다.',
   '두 사람이 첫째·셋째 줄과 가운데 줄로 나눠 읽는다. instead가 나오면 앞의 제안에서 바뀌는 표현에 강세를 준다. 첫 청취는 보통 속도, 두 번째는 수정문 직후 멈춘다.',
   step1,step2,make(a!,b!,2),make(c!,d!,3),'받아쓴 뒤에만 대본을 보고 두 번째 화자의 줄을 한 박자 늦게 따라 말한다. 다음에는 역할을 교대한다. '+review(i))
 })
}
const events=[
 ['open','opened','The guide','the gate','A porter','the door','The coach','the gym','A baker','the shop'],
 ['clean','cleaned','The students','the desks','A nurse','the room','The staff','the windows','Two workers','the floor'],
 ['design','designed','An architect','the bridge','The children','the flag','A painter','the poster','Two engineers','the tower'],
 ['build','built','A carpenter','the table','The volunteers','the shelter','My uncle','the cabin','Three students','the model'],
 ['write','wrote','A reporter','the article','The mayor','the letter','The captain','the report','A musician','the song'],
 ['choose','chose','A reader','the poem','The judges','the winner','Our team','the name','The director','the cast'],
 ['find','found','An explorer','the cave','The police','the wallet','A farmer','the watch','The divers','the wreck'],
 ['repair','repaired','The mechanic','the engine','My aunt','the bike','The crew','the roof','Two technicians','the printer'],
]
const upper=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1)
const lower=(s:string)=>s.charAt(0).toLowerCase()+s.slice(1)
function school():Unit[]{
 return events.map(([v,p,x,o,y,u,a,b,c,d],i)=>{
  const tag='자체 모의 교과서 M 1판 '+(i<4?'1':'2')+'학기 '+(i%4+1)+'단원'
  const change=(s:string,t:string,neg:boolean)=>q(tag+' · '+s+' '+p+' '+t+' yesterday.',
    neg?'부정문으로 바꿔 사실이 반대로 바뀐 부분과 유지된 부분을 적으세요.':'사실 여부를 묻는 과거 의문문으로 바꾸고 유지된 부분을 쓰세요.',
    (neg?s+' did not '+v+' '+t+' yesterday.':'Did '+lower(s)+' '+v+' '+t+' yesterday?')+' / '+s+' · '+t+' · yesterday',
    '과거 표지는 did로 옮기고 '+p+'를 '+v+'로 바꾼다. '+(neg?'행동하지 않았다는 뜻으로 반전된다. did not의 축약도 허용한다.':'질문 자체는 사건의 발생 여부를 확정하지 않는다.'))
  return unit(24,tag+' · '+v,'자체 단원의 과거 서술을 부정문과 의문문으로 변형한다.',
    tag+'만 사용한다. 실제 교과서의 판본·전재 허가는 미확인이라 연계는 보류한다. 대조표는 긍정 '+p+' / 부정 did not '+v+' / 질문 Did + 주어 + '+v+'이다.',
    q(tag+' · '+x+' '+p+' '+o+'.','과거 동사를 찾고 원형으로 바꾸세요.',p+' → '+v,'누가 무엇을 했는지에서 동작만 찾는다. '+o+'는 행동의 대상이다.'),
    q(tag+' · Did '+lower(y!)+' '+v+' '+u+'?','이 일이 실제로 있었다고 가정하고 평서문으로 쓰세요.',y+' '+p+' '+u+'.','Did를 없애고 동사에 과거 시제를 반영한다.'),
    change(a!,b!,i%2===0),change(c!,d!,i%2!==0),'원문과 변형문의 주어·동사·대상·시점을 대조표에 채운다. 외부 교과서 문장을 이 예시에 합치지 않는다. '+review(i))
 })
}
function passive():Unit[]{
 const mods=['near the station','in the old building','for the new festival','on the island','about the river','for the spring show','near the village','at the school']
 return events.map(([v,p,x,o,y,u,a,b,c,d],i)=>{
   const pp=({wrote:'written',chose:'chosen'} as Record<string,string>)[p!]??p!
   const form=(t:string)=>['the desks','the windows'].includes(t)?'were':'was'
   const act=(who:string,obj:string)=>who+' '+p+' '+obj
   const pass=(who:string,obj:string,modifier='')=>upper(obj)+modifier+' '+form(obj)+' '+pp+' by '+lower(who)
   const apply=(s:string,t:string,n:number)=>{
    const attr=' that '+(i<4?'we saw':'the guide mentioned')+' '+(n===0?'yesterday':'last week')
    const obj=t+attr
    const active=act(s,obj)+'.',passive=pass(s,t,attr)+'.'
    return q(passive,'주절을 능동태로 복원하고 행위자와 대상을 적으세요. 관계절과 시제를 보존하세요.',active+' / '+s+' → '+t,
     '행위자는 by 뒤에서 찾는다('+s+'). 관계절('+attr.trim()+')은 대상('+t+')을 꾸민다. 수동태의 '+form(t)+'는 이 대상의 수에 맞춘 형태다. 능동태에서는 과거분사('+pp+')를 과거형('+p+')으로 바꾼다. 목적격 관계대명사 생략도 인정한다.')
   }
   return unit(27,at(i)+' · '+v+' 사건 복원','수식절이 붙어도 행위자와 대상의 연결을 보존한다.',
     act(x!,o!)+' → '+pass(x!,o!)+'. 능동문의 목적어가 수동문의 주어로 바뀐다. by 이하에서 원래 주어를 확인한다.',
     q(pass(x!,o!)+' '+mods[i]+'.','동작을 한 쪽과 영향을 받은 쪽을 쓰세요.',x+' → '+o,'by 뒤의 행위자와 문장 첫 명사구의 역할을 뒤집지 않는다.'),
     q(upper(u!)+' '+form(u!)+' '+pp+' yesterday.','주어진 문장만으로 행위자를 확정할 수 있나요? 다음 표현을 가상의 행위자로 삼아 능동문도 쓰세요. ['+y+']','확정 불가 / '+act(y!,u!)+' yesterday.','시간은 나오지만 by와 행위자는 없다. 가정을 사실과 구분한다.'),
     apply(a!,b!,0),apply(c!,d!,1),'행위자를 임의로 단정하면 문장에서 그 판단을 뒷받침할 표현을 찾아보게 한다. '+(i===0?'다음 시간에 1단원 연습 2를 다시 풀고 실제 정보와 가정을 나눈다.':'직전 단원인 '+i+'단원의 연습 2를 다시 풀고, 이번 단원의 확인 A와 비교해 행위자를 확정할 수 있는 근거가 어느 쪽에 있는지 설명하게 한다.'))
 })
}
function parsing():Unit[]{
 const models=[
  ['The clock / that shows two time zones / is on the wall.','The clock is on the wall.','두 시간대를 보여 주는 시계가 벽에 있다.'],
  ['The coach / that trains our team / is in the gym.','The coach is in the gym.','우리 팀을 지도하는 코치가 체육관에 있다.'],
  ['The birds / that eat these berries / are in the garden.','The birds are in the garden.','이 열매를 먹는 새들이 정원에 있다.'],
  ['The singer / that won the contest / is on stage.','The singer is on stage.','대회에서 우승한 가수가 무대에 있다.'],
  ['The cakes / that were baked this morning / are on display.','The cakes are on display.','오늘 아침에 구운 케이크들이 진열되어 있다.'],
  ['The guitar / that I play every day / is in the car.','The guitar is in the car.','내가 매일 연주하는 기타가 차 안에 있다.'],
  ['The apples / that we picked / are in the fridge.','The apples are in the fridge.','우리가 딴 사과들이 냉장고에 있다.'],
  ['The jar / that holds the coins / is on the shelf.','The jar is on the shelf.','동전이 든 병이 선반 위에 있다.'],
  ['The actors / that play the twins / are backstage.','The actors are backstage.','쌍둥이를 연기하는 배우들이 무대 뒤에 있다.'],
  ['The printer / that makes the posters / is in the office.','The printer is in the office.','포스터를 찍는 프린터가 사무실에 있다.'],
 ]
 const rows=[
 ['key','opens the gate','문을 여는 열쇠','key to the lockers','열쇠','map','shows the islands','섬들을 보여 주는 지도','sign','marks the exits','출구를 표시하는 표지판'],
 ['nurse','works at night','밤에 일하는 간호사','nurse with two bags','간호사','chef','prepares school meals','급식을 만드는 요리사','artist','paints animals','동물을 그리는 화가'],
 ['tools','cut metal','금속을 자르는 도구들','tools in the box','도구들','books','explain the theory','그 이론을 설명하는 책들','buses','serve the village','그 마을을 운행하는 버스들'],
 ['student','won two prizes','상을 두 개 받은 학생','student in blue shoes','학생','player','scored three goals','세 골을 넣은 선수','teacher','wrote these books','이 책들을 쓴 교사'],
 ['pictures','were taken abroad','외국에서 찍힌 사진들','pictures of a lake','사진들','letters','were sent last May','지난 5월에 발송된 편지들','seats','were reserved yesterday','어제 예약된 좌석들'],
 ['device','we use for tests','우리가 검사에 쓰는 장치','device with two buttons','장치','camera','the students borrowed','학생들이 빌린 카메라','tent','the hikers packed','등산객들이 챙긴 텐트'],
 ['tickets','you ordered online','네가 온라인으로 주문한 표들','tickets for the play','표들','files','the editor requested','편집자가 요청한 파일들','shoes','my sister chose','내 자매가 고른 신발들'],
 ['box','contains the samples','표본이 든 상자','box under the shelves','상자','bag','holds spare keys','예비 열쇠가 든 가방','folder','contains the drawings','그림이 든 폴더'],
 ['drivers','know the route','길을 아는 운전자들','drivers on the team','운전자들','guides','speak three languages','세 언어를 쓰는 안내원들','workers','repair the roof','지붕을 고치는 일꾼들'],
 ['machine','checks each label','라벨마다 확인하는 기계','machine near the stairs','기계','robot','sorts the packages','소포들을 분류하는 로봇','sensor','detects small changes','작은 변화를 감지하는 센서'],
 ]
 return rows.map(([n,m,k,noun,ko,a,b,c,d,e,f],i)=>{
  const be=n!.endsWith('s')?'are':'is',end=['here','outside','nearby','inside','upstairs','downstairs','here','nearby','outside','inside'][i]!
  const place=['여기에','밖에','근처에','안에','위층에','아래층에','여기에','근처에','밖에','안에'][i]!
  const line=(name:string,mod:string)=>'The '+name+' that '+mod+' (is / are) '+end+'.'
  const [example,main,translation]=models[i]!
  const test=(name:string,mod:string,meaning:string)=>q(line(name,mod),'동사를 고른 뒤 수식절 경계에 /를 넣고 자연스럽게 번역하세요.',
    'The '+name+' / that '+mod+' / '+be+' '+end+'. / '+meaning+((meaning.charCodeAt(meaning.length-1)-0xac00)%28?'이':'가')+' '+place+' 있다.',
    '주어의 핵심 명사('+name+')에 맞춰 주절 동사('+be+')를 고른다. 관계절(that '+mod+')은 그 명사를 꾸민다. 같은 수식 관계를 살린 다른 자연스러운 번역과 추가 끊기도 인정한다.')
  return unit(28,at(i)+' · '+ko+'의 수식 범위','주절의 핵심 명사를 찾고 관계절과 주절을 순서대로 해석한다.',
   '시범 “'+example+'” 두 빗금 사이의 관계절을 잠시 가리면 주절이 보인다. “'+main+'” 관계절을 다시 넣어 앞의 명사를 꾸미도록 읽는다. '+translation,
   q('The '+noun+' (is / are) '+end+'.','주어의 핵심과 적절한 동사를 고르세요.',n+' · '+be,'전치사구가 주어의 수를 결정하지 않는다.'),
   q(line(n!,m!),'관계절을 빼고 주절만 쓰세요.','The '+n+' '+be+' '+end+'.','관계절까지 포함한 주어의 뜻은 “'+k+'”이다. 관계절을 빼면 어떤 대상을 가리키는지 좁혀 주는 정보가 사라진다.'),
   test(a!,b!,c!),test(d!,e!,f!),'관계절을 가렸다가 다시 붙인다. 주절의 위치 정보와 관계절 속 사건이 뒤섞이지 않았는지 확인한다. '+review(i))
 })
}
const choices=[
 ['Class meeting','the hall','seats everyone','the studio','has better sound','rent speakers'],
 ['School trip','the train','arrives before lunch','the bus','costs less','ask for a group discount on rail tickets'],
 ['Book fair','the yard','has room for more stalls','the gym','offers shelter','put up waterproof tents'],
 ['Team practice','the morning session','fits every player’s schedule','the evening session','is cooler','take extra water breaks'],
 ['Reading club','the short novel','takes less time to read','the long novel','has more background information','provide a short historical introduction'],
 ['Lunch orders','the online form','saves paper','the paper form','needs no personal device','lend school tablets to students'],
 ['Music show','the live band','can adjust its tempo','the recording','costs less','seek a local sponsor'],
 ['Garden project','the outdoor plot','gets more sunlight','the indoor plot','is easier to water','install a drip system'],
 ['Science visit','the lab','allows hands-on work','the lecture room','has more seats','split the class into two groups'],
 ['School notices','the website','can be updated immediately','the noticeboard','is visible without internet access','set up an offline display'],
 ['Travel plan','the coastal route','passes a wildlife center','the inland route','takes less time','leave earlier'],
 ['Student news','the podcast','includes real voices','the newsletter','can be read in silence','add a transcript'],
 ['Recycling','the new bin','holds more paper','the old bin','takes up less space','move a shelf'],
 ['Outdoor class','the hill','offers a wider view','the park','is easier to reach','arrange a shuttle'],
 ['School play','the new script','has roles for more students','the old script','needs less rehearsal','schedule extra practice'],
 ['Volunteer day','the beach cleanup','removes plastic from the shore','the food drive','helps local families','hold a food drive next month'],
 ['Art club','the mural','can be seen by everyone','the sketchbook','uses less paint','seek donated paint'],
 ['Digital map','the detailed map','shows every entrance','the simple map','is easier to read','let users hide extra labels'],
 ['Health campaign','the workshop','allows questions','the poster','reaches more people','repeat the workshop'],
 ['Pet care','the larger shelter','has room for more animals','the smaller shelter','costs less to heat','improve insulation'],
 ['Study group','the small team','gives each member more speaking time','the large team','includes more perspectives','invite guest speakers'],
 ['School store','the reusable bottle','reduces waste','the disposable cup','costs less at first','offer a small subsidy'],
 ['Story festival','the outdoor event','has room for visitors','the indoor event','avoids rain','prepare a backup date'],
 ['Language camp','the homestay','offers everyday conversation','the dormitory','keeps classmates together','organize daily group activities'],
]
function debate():Unit[]{
 const text=(r:string[])=>r[0]+' · A: '+upper(r[1]!)+' '+r[2]+'. B: '+upper(r[3]!)+' '+r[4]+'.'
 const essay=(r:string[])=>'I favor '+r[1]+' because it '+r[2]+'. I agree that '+r[3]+' '+r[4]+'. To address this, we could '+r[5]+'.'
 function test(j:number){
  const r=choices[j]!
  return q(text(r),'B를 지지하는 친구에게 답하세요. A를 추천하는 3~4문장의 영어 글을 쓰고 발표하세요. 두 근거와 B의 장점을 고려한 대응책을 포함하세요.',essay(r),
   '독립 채점표는 A의 근거 '+r[2]+', B의 장점 '+r[4]+', 대응책의 관련성, 영어 전달 명료성 각 1점이다. 예시와 다른 현실적 대안도 허용한다. 제안한 일을 이미 했다고 단정하지 않는다.')
 }
 return Array.from({length:8},(_,i)=>{
  const r=choices[i*3]!
  return unit(26,at(i)+' · '+r[0],'상대 근거를 인정하고 제안을 고쳐 발표한다.',
   '선택 → 상대가 제시한 이점 → 대응책 순으로 쓴다. I favor는 제안, I agree that은 인정, we could는 아직 실행하지 않은 대응을 소개한다.',
   q(text(r),'두 근거 중 A를 지지하는 내용을 인용해 영어 초고 한 문장을 쓰세요.',essay(r).split('.')[0]+'.','A를 고른 이유로 '+r[2]+'을 정확히 사용한다. 다른 어순도 인정한다.'),
   q('Your partner: “But '+r[3]+' '+r[4]+'. How would you handle that?”','반론을 소리 내어 읽고 초고에 인정과 제안을 더해 고쳐 쓰세요.',essay(r),'반론을 누락하지 않는다. '+r[5]+'처럼 가상의 대응을 제안하면 된다.'),
   test(i*3+1),test(i*3+2),'초고와 실제로 들은 반론, 수정본을 따로 보관한다. 문법 오류와 논증의 빈틈을 분리해 다시 말한다. '+review(i))
 })
}
const reports=[
 ['heavy snow','the highway','closed','hours','a crowded platform'],
 ['a power cut','the gallery','closed','minutes','an outdoor concert'],
 ['a broken pipe','the pool','closed','days','a bus accident'],
 ['strong winds','the flight','delayed','hours','a train cancellation'],
 ['a missing key','the rehearsal','delayed','minutes','a sports match'],
 ['a local strike','the museum','closed','days','a film festival'],
 ['thick fog','the ferry','delayed','hours','a cooking class'],
 ['a signal failure','the train','delayed','minutes','a school picnic'],
 ['a storm','the harbor','closed','days','a shopping trip'],
 ['a safety check','the race','delayed','minutes','a reading contest'],
 ['road repairs','the bus','delayed','hours','an art class'],
 ['a water shortage','the campsite','closed','days','a school bus'],
 ['a technical fault','the broadcast','delayed','minutes','a public meeting'],
 ['an inspection','the tunnel','closed','hours','a ticket sale'],
 ['a gas leak','the restaurant','closed','days','a beach party'],
 ['a medical emergency','the game','delayed','minutes','an exhibition'],
 ['a traffic jam','the delivery','delayed','hours','a new bridge'],
 ['a flood','the market','closed','days','a science project'],
 ['a late speaker','the ceremony','delayed','minutes','a factory tour'],
 ['a software error','the launch','delayed','hours','an exam'],
 ['a damaged roof','the library','closed','days','a music lesson'],
 ['a faulty microphone','the lecture','delayed','minutes','a tourist map'],
 ['a rescue operation','the road','closed','hours','a mountain race'],
 ['a staff shortage','the clinic','closed','days','a cooking show'],
]
function mix():Unit[]{
 const raw=(j:number)=>{
  const [cause,thing,what,time,out]=reports[j]!
  const n=j%7+2
  const tag='자체 모의 T·W·M 1판 '+(Math.floor(j/3)+1)+'단원'
  const T=upper(thing!)+' was '+what+' because of '+cause+'.'
  const W='Duration: '+n+' '+time+'.'
  const M='A separate report covered '+out+'.'
  return {tag,T,W,M,n,time,what,cause,thing}
 }
 const task=(j:number)=>{
  const r=raw(j)
  return q(r.tag+' · T '+r.T+' W '+r.W+' M '+r.M,
    'T의 원인과 W의 지속 시간을 영어 한 문장에 담고 출처 기호를 표시하세요. M을 제외할 이유도 적으세요.',
    upper(r.thing!)+' was '+r.what+' for '+r.n+' '+r.time+' [W] because of '+r.cause+' [T]. / M은 다른 사건이다.',
    'T에서 확인한 원인('+r.cause+')과 W에서 확인한 지속 시간('+r.n+' '+r.time+')을 정확히 연결한다. 같은 뜻의 다른 어순도 인정한다. M은 다른 사건에 관한 보도이므로 제외한다.')
 }
 return Array.from({length:8},(_,i)=>{
  const r=raw(3*i)
  return unit(30,r.tag+' · '+r.thing,'교과서와 부교재에서 지정한 요소만 결합하고 모의고사의 범위 밖 자료를 구분한다.',
   '이 권의 T는 교과서, W는 부교재, M은 모의고사 역할의 자체 창작 자료다. T의 원인 + W의 기간만 범위에 넣는다. 외부 판본은 자료별 허가와 대응을 확인하기 전까지 보류한다.',
   q('T · '+r.T,'사건은 주어와 서술어를 갖춘 영어 문장으로, 원인은 because of 뒤의 영어 표현으로 나누어 쓰세요.',upper(r.thing!)+' was '+r.what+'. / '+r.cause,'사건에는 대상과 그 상태 변화(was '+r.what+')가 모두 필요하다. 주어만 쓰면 사건 설명이 불완전하다. because of 뒤의 표현은 원인으로 따로 적는다.'),
   q('W · '+r.W+' M · '+r.M,'앞 사건의 지속 시간을 인용할 때 어느 자료의 무엇을 써야 하나요?','W · '+r.n+' '+r.time,'단위까지 일치해야 한다. M은 별개의 사건이고 범위 밖이다.'),
   task(3*i+1),task(3*i+2),'원인과 기간 각각의 판본·단원·근거를 대조한다. 같은 사건의 반복 인용을 새 자료로 세지 않는다. '+review(i))
 })
}
const media=[
 ['park','entries','visitors'],['website','page views','readers'],['library','loans','borrowers'],['station','trips','passengers'],
 ['museum','visits','guests'],['app','logins','users'],['podcast','episode plays','people who listened to any part of a recorded episode at least once that month'],['cafe','orders','customers'],
 ['festival','ticket purchases','buyers'],['gym','member check-ins','gym members who checked in at least once that month'],['pool','swims','swimmers'],['cinema','tickets sold','viewers'],
 ['clinic','appointments','patients'],['magazine','downloads','readers'],['video channel','views','viewers'],['bike service','rides','riders'],
 ['shop','transactions','shoppers'],['training site','tests taken','learners'],['music service','streams','listeners'],['gallery','admissions','visitors'],
 ['club','votes cast','voters'],['survey site','responses','respondents'],['game','sessions','players'],['helpline','calls','callers'],
 ['podcast','downloads','listeners'],['school canteen','meals served','students'],['online course','assignments submitted','students'],['theater','reservations','guests'],
 ['lab','samples collected','participants'],['delivery service','orders','buyers'],['sports center','bookings','teams'],['website forum','posts','writers'],
 ['shuttle','rides','riders'],['art contest','entries','artists'],['fundraiser','donations','donors'],['workshop','projects','participants'],
 ['music school','lessons booked','students'],['bookshop','books sold','customers'],['photo exhibition','photos submitted','photographers'],['bus service','boardings','passengers'],
 ['language school','classes attended','students'],['movie site','reviews','reviewers'],['quiz app','attempts','players'],['hotel','stays','guests'],
]
function press():Unit[]{
 function view(j:number){
  const [name,count,people]=media[j]!,first=100+20*j,rise=j%2===0,second=rise?first*2:first/2
  const trend=rise?'doubled':'fell by half'
  const lead=j%3===0?'From April to May 2025, the monthly number of distinct ':'The number of '
  const title=upper(name!)+' news: '+lead+people+' '+trend+'.'
  const data='April 2025: '+first+' '+count+'. May 2025: '+second+' '+count+'.'
  const note=j===0?'Each person entering the park adds one entry, even in a group. A return visit adds another entry. No visitor IDs are recorded.'
   :j===3?'Each passenger on each journey counts as one trip. Three passengers traveling together count as three trips. Repeat journeys also count. No passenger IDs are recorded.'
   :name==='club'
   ?'In this informal club poll, each member may vote more than once in the same month. Every vote counts. The club does not record who voted.'
   :'The same person may appear in the count many times in a month. No personal identifiers are recorded.'
  return {title,data,note,trend,count,people,name,first,second}
 }
 const test=(j:number)=>{
  const v=view(j)
  if(v.name==='club')return q('모의 속보 2025-06-01 · A '+v.title+' B '+v.data+' C '+v.note,
   'A를 B와 C로 검증해 영어 세 문장으로 발표하세요. 기간·단위·변화·확인 불가한 점을 포함하세요.',
   'The number of votes cast doubled from '+v.first+' in April 2025 to '+v.second+' in May 2025. Members could vote repeatedly within each month, and the club did not record their identities. We cannot tell whether the number of individual voters doubled.',
   '4월 500표에서 5월 1,000표로 늘어난 것은 표 수다. 한 회원의 같은 달 반복 투표가 허용되며 투표자 신원을 남기지 않는다. 회원 500명이 4월에 각 한 번, 5월에 각 두 번 투표해도 같은 결과가 나오므로 참여자 수가 두 배라고 단정할 수 없다. 기간과 표 수 변화, 반복 허용, 인원 변화 판단 유보가 담긴 동등한 표현도 인정한다.')
  return q('모의 속보 2025-06-01 · A '+v.title+' B '+v.data+' C '+v.note,'A를 B와 C로 검증해 영어 세 문장으로 발표하세요. 기간·단위·변화·확인 불가한 점을 포함하세요.',
   'From April to May 2025, the count of '+v.count+' '+v.trend+'. The records allow repeat counts. We cannot confirm the claim about the number of '+v.people+'.',
   'B는 '+v.count+' 단위다. C가 중복 가능성을 밝히므로 실제 인원수까지 단정할 수 없다. 기간과 방향, 중복 가능성, 판단의 유보가 모두 드러나는 대체 표현을 허용한다.')
 }
 return Array.from({length:8},(_,i)=>{
  const v=view(3*i)
  const detail=i===2?{
   note:'The app logs one play each time a recorded episode starts. One listener may replay an episode. Several people may listen together on one device. The log does not identify the people listening.',
   target:'녹음된 에피소드의 일부라도 해당 월에 실제로 들은 서로 다른 사람 수',
   measure:'녹음된 에피소드의 재생 시작 횟수',
   contrast:'한 사람이 여러 번 재생할 수도, 한 번의 재생으로 여러 명이 함께 들을 수도 있다. 재생 기록에는 실제 청취자가 표시되지 않는다.',
   method:'함께 들은 사람을 한 명씩 포함하고, 같은 사람이 여러 번 들어도 그달에 한 번만 센다.',
   exclude:'재생 기록만으로는 한 기기로 함께 들은 사람들을 구분할 수 없다.',
  }:i===3?{
   note:'Only members can check in. Each visit adds a check-in, even on a return visit that day. The log contains no member IDs. Registered members who never visit have no check-ins.',
   target:'그달 한 번 이상 실제로 체크인한 서로 다른 회원 수',
   measure:'회원의 체크인 횟수',
   contrast:'회원 한 명이 같은 날 다시 방문해도 기록이 추가된다. 등록만 하고 한 번도 체크인하지 않은 회원은 제목의 집계 대상이 아니다.',
   method:'매월 체크인한 회원만 대상으로 삼고, 같은 회원이 여러 번 방문해도 그달에 한 번만 센다.',
   exclude:'전체 등록 회원 수로는 그달 실제 방문한 회원 수를 알 수 없다. 현재 장부에는 회원 식별 정보가 없다.',
  }:null
  const check='Claim to check · '+v.title+'\nCounting policy · '+(detail?.note??v.note)+'\nMonthly records · '+v.data
  return unit(32,at(i)+' · '+v.name+' 보도 점검','제목이 가리키는 대상과 집계 대상을 구별해 공개 발언을 고친다.',
    '2025년 6월 1일자 자체 모의 뉴스다. 외부 보도·실제 기관 수치가 아니며 실제 시사 인용은 원출처 확인 전까지 보류한다. 제목의 명사와 집계 단위를 나란히 놓는다.',
    detail?q(v.title+'\n'+v.data+'\n'+detail.note,'제목의 월별 인원에 포함되는 조건과 장부가 세는 단위를 순서대로 적으세요.',
     detail.target+' / '+detail.measure,'제목은 '+detail.target+'를 말한다. 장부의 단위는 '+detail.measure+'다. '+detail.contrast)
    :q(v.title+' '+v.data,'제목과 장부가 세는 대상을 순서대로 적으세요.',v.people+' / '+v.count,'제목에 나온 대상과 기록의 단위가 다르다. 수치 변화 자체와 그 해석을 나눈다.'),
    detail?q(check,'2025년 4월과 5월 당시 별도 조사를 계획했다면, 매월 어떤 사람을 어떻게 세어야 제목을 검증할 수 있었을까요? 제시된 장부만으로 판단할 수 없는 이유도 적으세요.',
     '각 달의 '+detail.target+'를 따로 집계한다. '+detail.method+' '+detail.contrast,
     detail.exclude+' '+detail.method+' 5월 인원이 4월의 '+(v.trend==='doubled'?'두 배':'절반')+'인지 대조한다. 대상, 월별 중복 처리, 장부의 한계를 모두 설명한 같은 뜻의 답도 인정한다.')
    :q(check,
     '2025년 4월과 5월이 시작되기 전에 별도 조사를 설계한다고 가정하세요. 제목을 검증하려면 매월 누구를 세고, 같은 사람을 구별해 중복을 제거하는 방법으로 무엇을 쓸 수 있을까요?',
     '2025년 4월과 5월 각각 서로 다른 '+v.people+' 수. 예를 들어 해당 월에 한 사람당 고유한 조사 코드를 하나씩 부여해 그 사람의 모든 조사 기록에 같은 코드를 붙인다. 각 달의 기록에서 같은 코드는 한 번만 세어 두 달의 인원수를 비교한다.',
     '같은 사람이 한 달에 여러 번 기록될 수 있어 '+v.count+' 합계만으로는 '+v.people+' 수의 변화를 알 수 없다. 사람마다 구별되는 코드를 써서 각 달에 한 번만 센 뒤 5월 인원이 4월의 '+(v.trend==='doubled'?'두 배':'절반')+'인지 확인한다. 기존 장부의 합계로는 복원할 수 없으므로 당시의 별도 개인별 집계 근거가 필요하다. 예시 외에도 같은 달에 사람별 중복을 뺄 수 있는 절차를 설명하면 인정한다. 두 달을 합쳐 한 번만 세면 월별 비교가 불가능하다.'),
    test(3*i+1),test(3*i+2),'청중에게 다른 가능한 설명 하나를 부탁하고 확실한 진술과 가정을 나눠 다시 발표한다. '+review(i))
 })
}
export function fullMiddle(id:number):Unit[]{
 switch(id){
 case 19:return fullVerbs()
 case 20:return phrases()
 case 21:return [...grammar(),...grammarExtra()]
 case 22:return readingCourse([read01,read05,read09,read13,read16,read19])
 case 23:return [...listening(),...listeningCourse([...firstForms,...middleForms,...lastForms])]
 case 24:return school()
 case 25:return insertion()
 case 26:return debate()
 case 27:return [...passive(),...read27()]
 case 28:return [...parsing(),...read28()]
 case 29:return [...long01(),...long04(),...long07(),...read29()]
 case 30:return mix()
 case 31:return academic()
 case 32:return press()
 default:throw Error('unsupported_middle_profile')
 }
}
