import {additionalHearing,fullMock,mockCount} from './full-mock'
import {apex33} from './apex33'
import type { Unit } from './types'

type T = Unit['a']
const q=(text:string,prompt:string,answer:string,why:string):T=>({text,prompt,answer,why})
const split=(s:string)=>s.trim().split('\n').map(x=>x.split('|'))
// Standalone stimulus, checkable question, answer, counterevidence, and an
// intentionally unsupported reading for contrastive editing exercises.
const notices=split(`
The aquarium opens at ten, but the ticket counter opens at nine.|관람을 시작할 수 있는 시각은?|10시|9시는 매표소 개장 시각이다.|Visitors can enter the aquarium at nine.
The last shuttle leaves at six. Passengers must be on board by 5:50.|마지막 차의 탑승 마감은?|5시 50분|6시는 출발 시각이다.|Boarding closes at six.
The studio used to close at seven. As of today, it closes at five.|오늘 작업실 문을 닫는 시각은?|5시|used to는 예전 일정을 나타낸다.|The studio still closes at seven.
The lecture ends at four. Questions begin at 3:40, after the main talk.|질문을 시작하는 시각은?|3시 40분|전체 강의 종료와 질문 시작은 다르다.|Questions begin at four.
We moved the chess club from the gym to the art room because of a match.|지금 체스 모임이 열리는 곳은?|미술실|from은 이전 장소, to는 새 장소다.|The chess club still meets in the gym.
Drop off donations at the front desk. Pick up receipts at the side window.|영수증을 받는 곳은?|옆 창구|안내대는 물품을 맡기는 곳이다.|The front desk hands out the receipts.
Use the east stairs to go up. The west stairs are for going down only.|위층에 가려면 어느 쪽 계단을 쓰는가?|동쪽|west는 내려오는 전용 계단이다.|Go up the west stairs.
Return all books to the library except atlases, which go to the map room.|지도책을 반납할 곳은?|지도실|except 다음의 예외가 일반 규칙에 우선한다.|Atlases go back to the library.
Only registered teams may use the court on Sundays. Anyone can play on Mondays.|미등록 팀이 이용할 수 있는 요일은 일요일과 월요일 중 언제인가?|월요일|일요일에는 등록 요건이 적용된다.|Both days are open to unregistered teams.
A jacket is required on the boat but optional on the dock.|재킷 착용이 의무인 곳은?|배 위|optional은 선택 사항이다.|A jacket is required on the dock.
All performers need badges. Audience members need tickets instead.|관객에게 필요한 것은?|입장권|출연자와 관객의 요건을 나눈다.|Audience members must wear badges instead of carrying tickets.
Guests can enter alone at age sixteen or older. Younger visitors need an adult.|만 16세는 혼자 들어갈 수 있는가?|가능하다|sixteen or older에는 16세가 포함된다.|A sixteen-year-old must bring an adult.
Rain delayed the race, but the concert was cancelled because the stage lights failed.|공연 취소의 직접 원인은?|무대 조명 고장|비는 경기가 늦어진 원인이다.|Rain caused the concert cancellation.
We added a second bus to shorten the queue. Both buses follow the original route.|버스를 늘린 목적은?|대기 줄 단축|to shorten이 목적이고 노선은 그대로다.|The second bus serves a new route.
A leak forced the bakery to close early. Unsold bread went to a shelter.|제과점이 일찍 문을 닫은 이유는?|누수|남은 빵을 보낸 일은 이후 조치다.|The bakery closed because it ran out of bread.
The school replaced paper forms to save storage space, not to cut postage costs.|양식 변경의 목적은?|보관 공간 절약|not to는 우편 비용 절감을 명시적으로 제외한다.|The change was made to cut postage costs.
The entrance fee covers the tour. Lunch must be purchased separately.|입장료에 포함되는 서비스는?|견학|separately는 식비가 별도라는 뜻이다.|The fee covers lunch.
Visitors may borrow helmets free of charge but must leave a refundable deposit.|돌려받을 수 있는 돈은?|보증금|무료 대여와 반환 가능한 보증금은 양립한다.|The deposit is nonrefundable.
A class pass covers four lessons. Materials are included only in the first lesson.|재료가 포함된 수업은 몇 회인가?|1회|네 번은 수강 횟수이고 재료는 첫 회뿐이다.|Materials are included in every lesson.
The campsite charges per tent. The guide fee is charged per person.|안내비를 계산할 때 세는 대상은?|사람|텐트 수는 야영 요금 기준이다.|The guide fee depends on the number of tents.
You may bring two bags at most. Each must weigh less than five kilos.|정확히 5kg인 가방 한 개는 허용되는가?|허용되지 않는다|less than은 경계값을 제외한다.|A five-kilo bag is acceptable.
Each group must include at least three students and no more than six.|학생 세 명인 조는 허용되는가?|허용된다|at least는 하한값을 포함한다.|Three students are too few.
Choose exactly two workshops. You may attend up to three talks as well.|워크숍을 한 개만 신청해도 되는가?|안 된다|exactly two는 반드시 두 개라는 뜻이다.|One workshop is enough.
Free delivery is available only on orders over thirty dollars. All other orders incur the standard shipping fee.|30달러 주문의 배송료는?|일반 배송료|over는 초과이므로 30달러는 대상 밖이다.|An order of thirty dollars ships free.
The field trip will go ahead unless the river rises above the red mark.|강물이 표시선보다 낮게 유지되면 답사는 진행되는가?|진행된다|unless 뒤 취소 조건이 성립하지 않는다.|The trip is cancelled while the river stays below the mark.
If the lift breaks down, call reception before using the service stairs.|승강기 고장 시 업무용 계단 이용 전에 할 일은?|안내 데스크에 전화하기|before가 연락을 앞 순서에 둔다.|Use the stairs first and call later.
Students who miss the rehearsal may perform only if the director gives written consent.|연습을 빠진 학생이 출연하려면 누구의 서면 동의가 필요한가?|연출자|only if 뒤의 조건은 구두 동의로 대체되지 않는다.|Verbal permission alone is sufficient.
The tent will be removed after the market closes, provided the wind has died down.|시장이 닫힌 뒤 천막 철거를 위해 확인할 기상 조건은?|바람이 잦아들었는지|provided가 추가 조건을 붙인다.|The tent comes down regardless of the wind.
The school plans to extend library hours, but no change has been approved yet.|연장 계획이 이미 승인되었는가?|아니다|plans와 실제 승인을 구분한다.|Longer hours have already been approved.
The bridge may reopen in May. An inspection will determine the exact date.|정확한 재개통 날짜를 결정할 절차는?|점검|may는 가능성일 뿐 날짜를 확정하지 않는다.|A reopening in May is guaranteed.
A draft timetable lists Friday as a holiday. The final timetable lists Friday as a school day.|확정 시간표에서 금요일은 휴일인가?|아니다|초안보다 확정본이 우선한다.|The final timetable makes Friday a holiday.
The organisers expect a larger crowd this year. Attendance figures will be released after the event.|현재 인파 증가가 실측되었다고 볼 수 있는가?|아니다|expect는 예상이며 실제 집계는 행사 뒤에 나온다.|Attendance figures already confirm an increase.
`)
const cues=['시각의 역할','장소와 방향','대상별 자격','목적과 원인','포함과 별도','수량의 경계','조건과 예외','예상과 확정']
const teach=[
  '문을 여는 때와 접수를 받는 때는 다를 수 있다. 질문의 동사에 먼저 밑줄을 긋는다.',
  '출발지와 도착지, 맡기는 곳과 찾는 곳을 두 칸에 나누어 적는다.',
  '누구에게 적용되는 규칙인지 찾고 해당 집단만 남긴다.',
  'because 뒤에는 원인이, 목적을 나타내는 to 뒤에는 의도가 나타날 수 있다. 사건 두 개를 먼저 구별한다.',
  '요금에 포함된 것과 따로 지불할 것을 분리하고 계산 단위를 쓴다.',
  'at least는 경계값을 포함하지만 over는 포함하지 않는다. 정확히 경계에 있는 예를 넣어 판단한다.',
  '일반 규칙 밑에 예외 조건을 붙이고 그 조건이 실제로 성립하는지 확인한다.',
  '계획, 전망, 결정 중 어느 단계인지 표시한다. 확정본과 초안이 충돌하면 판본부터 살핀다.',
]
const count:Record<number,number>={33:8,34:6,35:8,36:8,37:mockCount,38:8,39:6,40:6,41:6,42:8,43:6,44:6}
function assemble(id:number,k:number,title:string,goal:string,teachText:string,tasks:T[],follow:string):Unit{
  const n=tasks.length
  return {id,title:(k+1)+' · '+title,goal,teach:teachText,steps:tasks.slice(0,n-2),a:tasks[n-2]!,b:tasks[n-1]!,follow}
}
function info(id:number,k:number):Unit{
 const tasks=notices.slice(k*4,k*4+4).map(([s,p,a,w,bad],j)=>{
   const label=String.fromCharCode(65+j)
   if(id===33){
    if(j===0)return q(s!,p!+' 시간 제한 없이 한 번만 풀고 답과 근거 표현을 적으세요.',a!,w!+' 기준 문항은 한 번만 채점한다. 답과 그 근거를 각각 확인하고 풀이 시간은 평가하지 않는다.')
    const shipping=k===5&&j===3
    return q(s!,
     p!+' '+(25-k)+'초 안에 첫 답과 근거 표현을 적으세요. 이후 시간 제한 없이 다시 풀고 답과 근거를 별도로 적으세요.',
     a!,(shipping?'over thirty dollars는 30달러를 초과해야 한다는 뜻이다. 정확히 30달러는 all other orders에 해당하므로 일반 배송료를 낸다.':w!)+' 두 시도의 답과 근거를 각각 확인한다. 첫 답을 덮어쓰지 않는다.')
   }
   if(id===38){
    return q('Own '+(k+1)+label+' v1 · '+s+'\nDraft v2 · '+bad,'변형문이 원문과 어긋나는 부분을 설명하고 다음 질문에 맞춰 원문 정보를 복원하세요. '+p,a!,w!+' 초안과 원문을 구분한 뒤 원문 근거를 인용해야 한다.')
   }
   if(id===40)return q('Reading '+label+'\n'+s,p!+' 처음 읽고 답한 뒤 근거를 원문에서 찾으세요.',a!,w!+' 첫 답과 인용에 각각 1점. 단서 제공 후의 정답은 독립 결과에서 제외한다.')
   if(id===42&&k===5&&j===3)return q(
    'Class note '+label+'\nDelivery costs two dollars. It is free only if you spend over thirty dollars.\nStudent claim · I spend thirty dollars, so I pay nothing for delivery.',
    '정확히 30달러어치를 살 때 배송료는 얼마인가요? 기초반은 근거를 표시하고 심화반은 학생의 해석을 영어 원문으로 반박하세요.',
    '2달러',
    '“over thirty dollars”는 30달러를 넘어야 한다는 뜻이므로 정확히 30달러는 무료 조건에 맞지 않는다. “Delivery costs two dollars.”에서 기본 요금을 찾는다. 금액과 무료 조건을 적용한 근거를 각각 확인한다.')
   if(id===42&&k===6&&j===3)return q(
    'Class note '+label+'\nAfter the market closes, we will take down the tent only if the wind stops.\nStudent claim · We can take down the tent even if the wind is still blowing.',
    '시장이 문을 닫은 뒤 천막을 걷으려면 날씨가 어떻게 되어야 하나요? 기초반은 근거를 표시하고 심화반은 학생의 해석을 영어 원문으로 반박하세요.',
    '바람이 멎어야 한다.',
    '“only if the wind stops”는 바람이 그쳐야 한다는 조건이다. 시장이 끝나도 바람이 계속 불면 천막을 걷지 않는다. 바람이 약해졌다는 답과 완전히 그쳤다는 답을 구별하고 근거 구절을 확인한다.')
   if(id===42)return q('Class note '+label+'\n'+s+'\nStudent claim · '+bad,p!+' 기초반은 근거를 표시하고 심화반은 학생의 해석을 영어 원문으로 반박하세요.',a!,w!+' 반박 예시 “'+s+'” 정확한 답과 반박 근거를 각각 확인한다.')
   if(id===44&&k===3&&j===3)return q(
    'Campus mail · Our filing cabinets were full. The principal gave us one requirement for the new system: next year’s forms had to fit in the same office without adding a single cabinet. We switched to online forms in March. In June, the accountant reported an unexpected drop in postage costs.\nYour classmate wrote, “'+bad+'”',
    '양식 변경 당시의 목적과 변경 후 발생한 결과를 구별해 친구의 해석을 정중하게 바로잡으세요. 영어 두 문장 이상으로 쓰고 근거를 포함하세요.',
    'Thanks for checking. The school wanted to save storage space because the cabinets were full and no more could be added. Lower postage costs were an unexpected benefit reported in June.',
    '가득 찬 서류장과 추가 설치 제한에서 보관 공간 절약이라는 목적을 추론한다. 우편료 감소는 변경 뒤 확인된 예상 밖의 결과다. 목적과 결과의 구별, 원문 근거, 정중한 표현에 각각 1점을 준다.')
   if(id===44&&k===5&&j===3)return q(
    'Campus mail · The campus shop charges a standard delivery fee of $4. We waive this fee only for orders over $30.\nYour classmate wrote, “'+bad+'”',
    '주문 금액이 정확히 30달러일 때 배송료가 얼마인지 친구에게 알려 주세요. 면제 기준을 근거로 친구의 해석을 바로잡는 정중한 영어 회신을 두 문장 이상 쓰세요.',
    'Thanks for asking. The shop waives the fee only for orders over $30. Exactly $30 does not exceed that amount, so the $4 delivery fee still applies.',
    'over는 초과를 뜻하므로 경계값인 30달러는 면제 대상이 아니다. 배송료 4달러, 초과 조건을 정확히 적용한 근거, 정중한 표현에 각각 1점을 준다.')
   return q('Campus mail · '+s+'\nYour classmate wrote, “'+bad+'”',p!+' 잘못된 해석을 바로잡는 정중한 영어 회신을 두 문장 이상 쓰세요.','Thanks for checking. '+s,w!+' 상대의 질문을 존중하고 핵심 사실을 바로잡은 영어 회신을 인정한다.')
 })
 const topic=cues[k]!
 const tip=id===42&&k===5
   ? '“You can take one or two cards.”에서 허용하는 수를 동그라미로 그린다. 세 장을 집은 친구에게 어떤 말이 근거인지 보여 준다.'
   : id===42&&k===7
   ? '“I want a puppy. I have a fish.”에서 지금 기르는 동물은 무엇일까? want는 바람을, have는 지금 가진 것을 나타낸다. 두 동사를 각각 알맞은 그림에 연결한다.'
   : teach[k]!
 if(id===33)return assemble(id,k,'Apex · '+topic,topic+' 단서를 먼저 시간 제한 없이 찾고 이후 제한 시간 안에도 구별한다.','자체 모의 연습. '+tip+' 첫 문항은 시간 제한 없이 한 번만 푼다. 나머지 세 문항은 각각 '+(25-k)+'초가 지나면 무응답도 그대로 남기고 시간 제한 없이 다른 색으로 다시 푼다.',tasks,'첫 문항에서는 근거를 정확히 찾았는지 확인한다. 나머지 문항에서 두 번째에만 맞혔다면 '+topic+' 단서를 찾는 순서부터 연습한다. 두 번 모두 틀리면 어휘와 해석을 먼저 확인한다.')
 if(id===38)return assemble(id,k,'두 판본의 '+topic,'원문의 '+topic+' 정보를 훼손한 변형을 찾는다.','기출 분석법 자체 모의. 실제 기출이나 연계 교재가 아니다. 외부 판본과 허가는 미확인이라 사용을 보류한다. '+tip,tasks,'자체 원전 코드와 v1을 보존한다. 다음 글에서 '+topic+' 정보만 바꾼 변형을 만들고 짝에게 반증을 요청한다.')
 if(id===40)return assemble(id,k,'첫 판단 기록 · '+topic,topic+' 판단과 근거 추적을 분리한다.','배치 참고용 자체 과제. A를 먼저 별지로 실시한다. 이후 진단과 형성 연습에서 다음 원리를 익힌다. '+tip+' B는 새 자료로 성취를 다시 확인한다.',tasks,'A와 B의 도움 여부 및 근거 점수를 대조한다. '+topic+' 하나의 성적으로 등급을 확정하지 않는다.')
 if(id===42)return assemble(id,k,'두 분반 수업 · '+topic,topic+' 판단이 엇갈린 위치를 서로 설명한다.','도입 2분, 짝 연습 5분, 확인 3분. 교사 “What is the key detail?” 학생은 해당 구절을 인용한다. '+tip,tasks,'A와 B를 서로 다른 짝에 배부하고 '+topic+' 오독과 영어 표현 문제를 분리한다. 두 시험의 난도 동등성은 미검증이다.')
 return assemble(id,k,'유학 영어 · '+topic,topic+' 정보를 확인해 회신한다.','자체 모의 과제. 특정 공인시험의 실제 형식과 점수 환산은 공식 규격 확인 전까지 보류한다. '+tip+' 3분 안에 상대의 말을 정중히 수정한다.',tasks,'사실·근거·정중한 표현을 각각 1점으로 기록한다. '+topic+' 부분만 바꿔 다시 답하고 공식 점수로 환산하지 않는다.')
}
const young=split(`
The bead is inside the jar.|구슬은 병 안과 밖 중 어디에 있나요?|안|inside는 안쪽이다.
The hat is under the chair.|모자는 의자 위인가요, 아래인가요?|아래|under가 아래를 뜻한다.
A clock hangs above the door.|시계는 문보다 높은가요, 낮은가요?|높다|above는 더 높은 위치다.
A cat sleeps beside the basket.|고양이는 바구니 안인가요, 옆인가요?|옆|beside는 바로 옆을 가리킨다.
The puppy runs into the house.|강아지는 집 안으로 가나요, 밖으로 나오나요?|안으로|into는 안으로 들어가는 움직임이다.
The frog jumps out of the pond.|개구리는 연못에 들어가나요, 나오나요?|나온다|out of는 밖으로 나오는 방향이다.
The bus goes across the bridge.|버스는 다리를 건너나요, 아래로 가나요?|건넌다|across는 한쪽에서 다른 쪽으로 가는 말이다.
The bird flies toward the tree.|새는 나무 쪽으로 가나요, 멀어지나요?|나무 쪽|toward는 목표를 향한다.
Wash the apple before you cut it.|먼저 씻나요, 자르나요?|씻는다|before 뒤에 나온 자르기가 나중이다.
After you roll the ball, clap.|손뼉 치기와 공 굴리기 중 먼저 할 일은?|공 굴리기|after가 이끄는 행동이 먼저다.
First fold the paper. Then open it.|종이를 접을까요, 펼칠까요? 먼저 할 일을 고르세요.|접는다|First가 첫 행동을 표시한다.
Put on your socks before your shoes.|양말과 신발 중 먼저 신는 것은?|양말|before your shoes가 신발을 나중으로 정한다.
There are three shells and two stones.|조개껍데기와 돌 중 어느 쪽이 더 많은가요?|조개껍데기|three는 셋, two는 둘이다.
I have four toy cars but only one kite.|한 개인 장난감은 무엇인가요?|연|one은 kite 앞에 있다.
Two ducks swim away. One duck stays.|남은 오리는 몇 마리인가요?|한 마리|stays가 남는 동작을 말한다.
I see five ants and six bees.|벌은 개미보다 몇 마리 더 많은가요?|한 마리|six에서 five를 빼면 하나다.
The red bag is heavier than the blue one.|더 무거운 가방의 색은?|빨강|heavier 앞의 red bag을 찾는다.
The yellow rope is shorter than the green rope.|더 긴 줄의 색은?|초록|노란 줄이 더 짧으니 초록 줄이 더 길다.
The black rabbit runs faster than the white rabbit.|더 빠른 토끼는?|검은 토끼|faster는 검은 토끼가 더 빠르다는 뜻이다.
The small box costs more than the large box.|더 싼 상자는?|큰 상자|작은 상자의 가격이 더 높다.
Do not touch the paint. Point to the paper.|손으로 가리킬 것은?|종이|물감에는 손을 대지 말아야 한다.
Pick up the spoon, not the fork.|집어야 할 것은?|숟가락|not 뒤의 포크는 제외한다.
Leave the book closed and open the window.|열어야 하는 것은?|창문|책은 닫은 상태로 둔다.
Draw a circle but do not color it.|색칠도 해야 하나요?|아니요|do not이 색칠을 금지한다.
`)
const pairs=split(`
I own this bike. Can I ___ it to you?|lend|borrow|물건을 내주는 주어
May I ___ your ruler until lunch?|borrow|lend|상대 물건을 받아 쓰는 주어
The bank will ___ us money to buy a van.|lend|borrow|돈을 제공하는 은행
We need to ___ a ladder from our neighbor.|borrow|lend|from 뒤가 빌려주는 이웃
I am here by the door. Come here and ___ your ticket with you.|bring|take|화자에게 다가오는 이동
Please ___ these boxes away from me to the garage.|take|bring|화자에게서 멀어지는 이동
I am waiting here at the beach. Can you ___ my towel when you come here?|bring|take|come here가 보여 주는 화자 쪽으로의 이동
I am staying here. Please ___ the rubbish away from here to the bin outside.|take|bring|화자가 남은 곳에서 밖으로 이동
I ___ the key on the shelf yesterday.|put|putting|과거 서술의 본동사
The boy is ___ his coat on a hook right now.|putting|put|is와 결합하는 진행형
We have ___ all the cards in order.|put|putting|완료형에 필요한 과거분사
They are ___ the final pieces together now.|putting|put|are 뒤에 이어지는 진행형
We ___ the flag every morning.|raise|rise|목적어 the flag를 직접 올리는 동작
Warm air can ___ above cooler air.|rise|raise|공기 자체가 올라가는 동작
Will the store ___ its prices next month?|raise|rise|가격을 올리는 주체가 가게인 타동사
Water levels may ___ during the storm.|rise|raise|수위가 스스로 높아지는 자동사
Please ___ me the truth.|tell|say|사람 목적어 me가 바로 뒤에 옴
What did she ___ to the driver?|say|tell|to the driver가 말의 상대를 표시함
Can you ___ us a story?|tell|say|tell 사람 a story의 어순
I cannot hear you. Please ___ that again.|say|tell|상대의 발언을 그대로 반복해 달라는 부탁
I want to ___ a photo of the tower.|take|make|사진을 찍는 일반적인 결합
We need to ___ a decision before noon.|make|do|결정한다는 뜻의 관용 결합
Can I ___ a break after the test?|take|do|쉬는 시간을 갖는다는 표현
Remember to ___ your homework tonight.|do|make|학습자가 숙제를 해내는 행위
`)
function support(id:number,k:number):Unit{
 if(id===43){
   const theme=['자리','방향','행동 순서','수량','비교','금지와 지시'][k]!
   return assemble(id,k,'가정 활동 · '+theme,theme+' 단서를 듣거나 읽고 말과 몸짓으로 나타낸다.',
    '먼저 혼자 읽고 답할 시간을 준다. 보호자가 문장만 대독하거나 글자를 확대할 수 있다. 정답을 가리키지 않는다. 말하기 대신 손짓이나 키보드도 허용한다.',
    young.slice(k*4,k*4+4).map(([s,p,a,w])=>q(s!,p!,a!,w!+' 의미가 같은 말이나 정확한 동작도 인정한다.')),
    '독립, 대독, 힌트 제공을 구분한다. '+theme+' 단서를 흑백 인쇄물에서도 찾아보고 새 물건으로 바꾸어 본다.')
 }
 const lesson=['빌리는 쪽과 주는 쪽','가져오는 쪽과 가져가는 쪽','본동사와 진행형','올리는 동작과 올라가는 변화','발화와 전달','일상 동사 결합'][k]!
 return assemble(id,k,lesson,lesson+'의 혼동을 고친다.','보기를 고르기 전에 주어와 빈칸 주변을 짝지어 읽는다. 첫 오답은 그대로 두고 고친 이유를 그 옆에 쓴다.',
 pairs.slice(4*k,4*k+4).map(([s,a,b,w],j)=>q(s!,'빈칸에 '+(j===0||j===3?a+' 또는 '+b:b+' 또는 '+a)+' 중 자연스러운 말을 쓰고 단서를 표시하세요.',a!,w+'에 맞는 선택은 '+a+'이다. 두 단어의 차이를 말로 다시 설명한다.')),
 '교정 후 보기를 가리고 재시도한다. '+lesson+' 오류가 새 글에서도 반복되는지 일주일 후 점검한다.')
}
const data=split(`
orchard|apples|pears|peaches|plums|kg
bike shop|helmets|locks|bells|baskets|items
day camp|swimming|rowing|cycling|climbing|minutes
recycling center|paper|metal|plastic|glass|kg
aquarium|reef tanks|river tanks|pond tanks|touch pools|liters
arts fair|postcards|prints|bookmarks|badges|dollars
nature reserve|wetland|forest|grassland|shore|hectares
museum|east wing|west wing|north wing|south wing|visits
`)
function dataTask(k:number,j:number):T{
 const [place,...cols]=data[k]!
 const unit=cols.pop()!
 const topic=cols[j]!,x=12+5*k+j*3,y=x+(j%2?4:8),z=x-3
 const label=['Morning','Afternoon','Evening','Night'][j]!
 const table=place+' · '+topic+' · '+unit+'\nGroup I: '+x+'    Group II: '+y+'    Group III: '+z
 const head=j===0?'표의 단위와 집단 번호를 먼저 확인하세요. ':j===1?'필요한 수를 골라 식을 세워 보세요. ':''
 const pairs:[string,number,string][]=[
  ['첫 두 집단의 합계',x+y,x+' + '+y],
  ['최댓값과 최솟값의 차이',y-z,y+' − '+z],
  ['세 집단의 합계',x+y+z,x+' + '+y+' + '+z],
  ['두 번째 값이 첫 번째보다 큰 양',y-x,y+' − '+x],
  ['세 집단 중 중앙값',x,z+' < '+x+' < '+y],
  ['첫 집단 값을 두 배로 바꿀 때의 새 총합',2*x+y+z,'2 × '+x+' + '+y+' + '+z],
  ['세 번째 값에 5를 더했을 때의 새 총합',x+y+z+5,x+' + '+y+' + '+z+' + 5'],
  ['세 집단을 합친 값에서 두 번째 값이 차지하는 비율(가장 가까운 정수 %)',Math.round(100*y/(x+y+z)),y+' ÷ '+(x+y+z)+' × 100'],
 ]
 const t=k
 const [what,num,formula]=pairs[t]!
 const u=t===7?'%':unit
 const answer=num+' '+u
 return q('Report · '+label+'\n'+table+'\nNotice: The three groups do not overlap. Values are exact.',head+'구할 값은 ‘'+what+'’입니다. 답에 단위를 표시하세요.',answer,
   (t===4?'작은 수부터 정렬하면 '+formula+'이므로 가운데 값은 '+answer+'이다.':t===7?'분모는 세 집단의 합이다. '+formula+'의 계산 결과를 소수 첫째 자리에서 반올림하면 '+answer+'이다.':formula+' = '+answer+'. 집단 번호는 수량에 포함하지 않는다.'))
}
function tables(k:number):Unit{
 const [focus,goal,method]=[
  ['두 항목 합계','첫 두 집단의 합계를 구한다.','I과 II의 값만 더한다. III의 값은 제외한다.'],
  ['범위','최댓값과 최솟값의 차이를 구한다.','세 값 중 가장 큰 값에서 가장 작은 값을 뺀다. 두 값의 위치는 표마다 다를 수 있다.'],
  ['전체량','세 집단의 합계를 구한다.','세 집단은 서로 겹치지 않으므로 각 값을 한 번씩 더한다.'],
  ['증가 폭','집단 II의 값이 집단 I보다 얼마나 큰지 계산한다.','II의 값에서 I의 값을 뺀다. 최댓값과 최솟값의 차이를 구하는 문제와 구별한다.'],
  ['중앙값','세 값의 중앙값을 찾는다.','세 값을 작은 수부터 정렬한다. 가운데 놓인 수가 중앙값이다.'],
  ['배수 변경','집단 I의 값을 두 배로 바꾼 뒤 새 총합을 구한다.','I의 값에만 2를 곱한다. 그 결과에 II와 III의 값을 더한다.'],
  ['보정값 반영','집단 III의 값에 5를 더한 뒤 새 총합을 구한다.','III의 값만 5만큼 늘린다. I과 II의 값은 그대로 더한다.'],
  ['비율과 반올림','집단 II가 전체에서 차지하는 비율을 정수 백분율로 나타낸다.','II의 값을 세 집단의 합으로 나누고 100을 곱한다. 마지막에 소수 첫째 자리에서 반올림하고 %를 붙인다.'],
 ][k]!
 return assemble(36,k,'자료 해석 · '+focus,goal!,'자체 모의 자료다. 표 머리에서 측정 단위를 먼저 확인한다. '+method,
 [0,1,2,3].map(j=>dataTask(k,j)),'마지막 표에서 집단 II의 값만 3만큼 늘리세요. 같은 문제를 다시 풀고 답이 달라졌는지 이유와 함께 설명하세요.')
}


// Three-part argument cards: background, omitted mechanism, inference.
const argumentsBank=split(`
Only visitors who stayed until closing completed the poll.|Anyone who left early was missing from the sample.|We cannot use the poll to explain early departures.|early departures|일찍 떠난 사람은 애초 응답자에 없다.
The app asks for a rating after the tenth lesson.|Users who quit after two lessons never see the prompt.|The ratings cannot tell us how those early quitters felt.|early quitters|열 번에 미달한 집단은 조사에서 제외된다.
A museum mailed surveys only to annual pass holders.|Single-ticket guests were never contacted.|The survey does not establish what casual visitors want.|casual visitors|연간 회원이 아닌 단회 입장객의 응답이 없다.
An editor interviewed only writers whose stories had won prizes.|The interviews excluded every unsuccessful entrant.|They cannot establish what all entrants thought about judging.|all entrants|수상자의 경험을 전체 응모자에게 확대할 수 없다.
The town recorded twice as many bike trips in June as in May.|A few regular riders could each have made many more trips.|The figures do not prove that the number of cyclists doubled.|cyclists|한 명이 여러 번 탈 수 있어 이용 횟수와 인원은 다르다.
A clinic counted fewer appointments this winter.|One appointment can cover several concerns.|Fewer appointments need not mean fewer medical concerns.|medical concerns|진료 한 번에 다룬 문제의 수가 일정하지 않다.
The archive recorded a million page views.|A single reader can open hundreds of pages.|Page views alone cannot establish the size of the audience.|audience|조회와 순방문자는 다른 단위다.
A box office sold fewer tickets but earned more money.|Ticket prices varied across performances.|The number sold is not a reliable guide to total revenue on its own.|total revenue|판매 수와 함께 단가를 알아야 한다.
A cafe changed its menu just as a nearby office reopened.|The returning workers brought new customers.|The rise in sales cannot be attributed solely to the menu.|menu|동시에 변한 유동 인구가 대안 설명이다.
Reading scores rose after a school installed brighter lights.|In the same term, pupils received extra tutoring.|The scores do not isolate the effect of lighting.|lighting|추가 수업이 함께 바뀌었다.
A bus line attracted more riders after adding shelters.|During the pilot, fares were also cut in half.|Increased ridership alone cannot establish how much the shelters helped.|shelters|요금 변화가 섞여 있다.
A new crop grew faster in a trial field.|That field alone was supplied with extra water.|The growth difference cannot be credited to the variety alone.|variety|품종과 급수량을 분리하지 않았다.
A faster printer reduced the cost of a page.|Staff then printed twice as many pages as before.|Total printing costs might still rise.|rise|단가 하락 폭보다 사용량 증가 폭이 클 수 있다.
A new road cut travel time at first.|The shorter journey encouraged more drivers to use it.|Traffic could eventually erase the original time saving.|time saving|차량 유입이 처음의 이득을 상쇄할 수 있다.
Automatic reminders made it easy to send notices.|Teams began sending so many notices that readers ignored them.|Easier delivery did not ensure more attention.|attention|전달 횟수와 독자의 관심을 구분해야 한다.
A store made returns free to attract buyers.|Some customers ordered several sizes and sent most of them back.|Extra orders did not necessarily produce extra profit.|profit|반품 비용이 매출 증가의 이익을 줄일 수 있다.
A camera records movement only during daylight.|The animals in question hunt after dark.|A blank recording is weak evidence of their absence.|absence|활동 시간과 관측 시간이 일치하지 않는다.
A thermometer at the entrance showed a steady reading.|The back room was separated by a thick insulated wall.|The entrance reading need not represent the back room.|back room|측정 지점이 다른 방의 온도를 대표하지 않는다.
The sensor detects sounds above a fixed volume.|A whisper may fall below that limit.|Silence in the log need not mean silence in the room.|room|감지 한계 아래의 소리는 기록되지 않는다.
A map includes only roads wide enough for trucks.|Narrow footpaths are deliberately omitted.|The map cannot settle whether two villages are connected on foot.|on foot|지도는 보행 경로를 제외했다.
The average wait fell to ten minutes.|A small group still waited more than an hour.|An improved average need not imply improvement for everyone.|everyone|남은 장시간 대기자를 평균이 드러내지 못할 수 있다.
The school bought enough tablets for every class.|Most were kept in a single building that closed early.|Total supply did not guarantee equal access.|equal access|자료가 충분해도 장소와 운영 시간이 접근을 제한한다.
Two teams reached the same final score.|One had started far behind the other.|Equal outcomes can hide different amounts of progress.|progress|출발점의 격차가 향상 폭을 바꾼다.
The river looked clean at the sampling point.|A dirty stream joined it farther downstream.|One clean sample did not establish the condition of the entire river.|entire river|채취 지점 아래에서 오염수가 합류한다.
In a rehearsal, speakers could read their notes.|In the actual debate, notes were forbidden.|Fluency in rehearsal might not transfer to the debate.|debate|과제의 도움 조건이 달라졌다.
A translation tool performed well on short notices.|Its tests included no jokes or idioms.|The tests leave its handling of humor uncertain.|humor|유머 사례를 평가하지 않았다.
The robot sorted identical white boxes in a laboratory.|Warehouse parcels varied in color and shape.|The laboratory result cannot guarantee success in the warehouse.|warehouse|실험에서 색과 형태의 변화를 다루지 않았다.
A memory study tested participants immediately after practice.|No one was tested again a week later.|The study provides no direct measure of long-term retention.|long-term retention|지연 검사 없이 장기 기억을 추론할 수 없다.
Each editor improved one paragraph in isolation.|No one checked whether the paragraphs used the same terms.|Local improvements could leave the article inconsistent.|inconsistent|부분별 용어 사용을 서로 맞추지 않았다.
Every department cut its own costs by forwarding questions elsewhere.|Customers then spent hours finding the right office.|The apparent saving shifted a burden onto customers.|customers|조직의 비용이 줄어도 고객의 시간이 소모됐다.
Two teams designed different ends of a bridge.|They used different reference points for height.|Accurate calculations on each side could still produce a mismatch.|mismatch|높이의 기준점이 다르면 계산 자체가 맞아도 연결되지 않는다.
Each player recorded a perfect solo at a chosen tempo.|The players had not agreed on a common pulse.|Combining the recordings could destroy the sense of a single performance.|single performance|개별 연주의 완성도와 합주의 박자 일치는 별개다.
`)
const logic=['표본의 경계','측정 단위','대안 원인','간접 효과','관측 한계','분포와 위치','새 조건으로의 전이','부분과 전체']
function reasoning(k:number,j:number,mode:number):T{
 const [s,m,c,key,w]=argumentsBank[k*4+j] as [string,string,string,string,string]
 if(mode===0)return q(s+' '+m+' '+c.replace(key,'___')+'\nWord bank · '+(j%2?key+' / price list':'opening hours / '+key),'문장 흐름을 완성할 표현을 보기에서 그대로 쓰고 근거를 한국어로 설명하세요.',key,w+' 운영 시간이나 가격 목록을 가리키는 결론이 아니다.')
 if(mode===1)return q('P · '+m+'\nQ · '+c+'\nR · '+s,'R을 첫 문장으로 두고, 구체적 보충 근거 뒤에 결론을 놓으세요. 순서와 이유를 쓰세요.','R → P → Q',w+' P가 구체적인 상황을 더하고 Q가 이를 종합한다.')
 if(mode===2)return q(s+' [1] '+c+' [2]\nInsert · '+m,'결론 바로 앞에 추가 근거를 넣으세요. 위치 번호와 결론의 한계를 쓰세요.','1. '+w,w+' 두 번째 문장이 결론이므로 2에 두면 근거가 결론 뒤로 밀린다.')
 return q(s+' '+m+' '+c,'마지막 문장의 함의를 한국어로 설명하고 그 근거가 되는 두 번째 문장을 인용하세요.',w+' “'+m+'”',w+' 인용만 쓰지 말고 결론과의 관계까지 밝힌다.')
}
function peak(k:number){
 const name=logic[k]!,mode=k%4
 return assemble(35,k,'Sprint Peak · '+name,name+' 관점에서 대안 논리를 반박한다.',
 '자체 모의 고난도 추론 훈련. 먼저 관찰을 표시하고 숨은 가정이 성립하는지 확인한다. 결론이 가능성인지 필연인지 구별한다.',
 [reasoning(k,0,(mode+1)%4),reasoning(k,1,(mode+2)%4),reasoning(k,2,mode),reasoning(k,3,mode)],
 '새 사례에서 '+name+' 변수를 고정할 방법 한 가지를 쓴다. 근거 없는 정답은 보완한다.')
}
function interview(k:number){
 const name=logic[k]!
 const rebuttal=[
  ['The ratings reflect the views of all users.', 'Because users who leave after two lessons never see the survey, the ratings may overrepresent satisfied users.'],
  ['The clinic had fewer medical concerns to address.', 'Fewer appointments do not necessarily mean fewer medical concerns because a single visit can cover several problems.'],
  ['The brighter lights caused the entire improvement.', 'Extra tutoring in the same term could explain the higher scores, so the improvement cannot be credited to the lights alone.'],
  ['The time savings will last.', 'The shorter trip attracted more drivers, so congestion could eventually wipe out the initial time savings.'],
  ['The temperature in the back room must also have stayed steady.', 'Because a thick insulated wall separates the rooms, a steady temperature at the entrance does not guarantee a steady temperature in the back room.'],
  ['Every class has equal access to the tablets.', 'Having enough tablets does not guarantee equal access because most are stored in a building that closes early.'],
 ][k]!
 const tasks=argumentsBank.slice(k*4,k*4+4).map(([s,m,c,key,w],j)=>{
  if(k===0&&j===3)return q('Source A · An editor interviewed all the prize winners in a writing contest. Each said the entry form was easy to complete.\nSource B · The editor did not interview any of the 80 entrants who won no prize.',
   '참가자 모두가 신청서 작성을 쉽게 느꼈다는 주장에 답하세요. 수상자의 응답, 조사에서 빠진 집단, 전체 참가자에 대해 내릴 수 있는 결론을 영어로 각각 한 문장씩 쓰세요.',
   'All the prize winners said the entry form was easy to complete. The editor did not interview the 80 entrants who won no prize. The interviews therefore cannot establish that every entrant found the form easy to complete.',
   '수상자 전원이 신청서 작성을 쉽게 느꼈다는 응답, 비수상자가 빠진 표본, 참가자 전원에게 같은 응답을 일반화할 수 없다는 결론에 각각 1점을 준다. 비수상자가 어렵게 느꼈다고 단정하면 결론 점수를 주지 않는다.')
  if(k===1&&j===3)return q('Source A · A theater collected $1,000 in admission fees on Friday and $1,200 on Saturday.\nSource B · Each audience member paid exactly $10 at the door on Friday or $12 on Saturday. There were no free admissions, and nobody paid more than once per day.',
   '토요일 입장료 수입이 늘어 관객 수도 증가했다는 주장에 답하세요. 수입 변화, 두 날의 관객 수 계산, 관객 수 변화에 대한 결론을 영어로 각각 한 문장씩 쓰세요.',
   'Admission revenue rose from $1,000 on Friday to $1,200 on Saturday. Dividing $1,000 by $10 and $1,200 by $12 gives 100 people each day. Attendance stayed the same despite the rise in revenue.',
   '수입 증가, 금요일 1,000 ÷ 10과 토요일 1,200 ÷ 12의 계산, 두 날 모두 관객이 100명으로 같다는 결론에 각각 1점을 준다. 두 날의 인당 요금이 주어져 있어 관객 수를 확정할 수 있다.')
  if(k===5&&j===2)return q('Source A · The town installed 20 public drinking fountains in two parks. The town council said both parks now had the same number of fountains.\nSource B · A site map shows 16 fountains in North Park and four in South Park.',
   '두 공원에 식수대가 똑같이 배치됐다는 주장에 답하세요. 전체 설치 수, 위치별 분포, 두 공원의 설치 수를 비교한 결론을 영어로 각각 한 문장씩 쓰세요.',
   'The town installed 20 drinking fountains across two parks. The map shows 16 in North Park and four in South Park. North Park has four times as many fountains as South Park, so the distribution is unequal.',
   '전체 20개, 북쪽 공원 16개와 남쪽 공원 4개의 위치별 분포, 두 공원의 설치 수가 같지 않다는 결론에 각각 1점을 준다. 배수 표현은 필수가 아니다. 이용자 수나 접근성은 자료로 판단할 수 없다.')
  if(k===2&&j===0)return q('Source A · A cafe attracted more customers after it changed its menu.\nSource B · A nearby office reopened that same week, bringing new customers to the cafe.',
   '손님이 늘어난 이유가 메뉴 변경뿐이라는 주장에 어떤 한계가 있는지 B를 근거로 한국어로 설명하세요.',
   '같은 주에 인근 사무실이 다시 문을 열면서 새 손님이 유입됐으므로 메뉴 변경만으로 손님이 늘었다고 단정할 수 없다.',
   '사무실 재개에 따른 손님 유입과 메뉴 변경의 단독 효과를 분리할 수 없다는 점에 각각 1점을 준다.')
  if(j===1)return q('Source A · '+s+'\nClaim · '+rebuttal[0]+'\nSource B · '+m,
   'B의 근거와 그 근거가 제시된 주장(Claim)을 약화하는 이유를 연결해 영어 한 문장으로 반론을 말하세요.',
   rebuttal[1]!,w+' 영어 한 문장에서 B의 구체적 근거와 주장이 반드시 성립하지 않는 이유에 각각 1점을 준다. B만 인용하면 근거 점수만 준다. 같은 의미의 표현도 허용한다.')
  return q('Source A · '+s+'\nSource B · '+m,
   j===0?'A만으로 성급히 내릴 결론의 한계를 한국어로 설명하세요.':'A의 관찰을 영어로 소개하고 B의 반론과 결론을 포함해 영어 세 문장으로 쓰세요.',
   j===0?w!:s+' '+m+' '+c,
   w+' '+(j===0?'근거가 같은 바꿔쓰기도 허용한다.':'A 관찰, B의 반론, 과도한 일반화를 피한 결론에 각각 1점을 준다. '+key+'에 관한 근거 없는 단정은 제외한다.'))
 })
 return assemble(39,k,'면접과 논술 · '+name,'두 제시문을 연결해 '+name+'의 한계를 설명한다.',
 '대학별 실제 공지와 판본을 확인하기 전까지 해당 전형 적용은 보류한다. 자체 모의 단원으로 구두 반론 45초, 통합 작성 5분을 배정한다.',
 tasks,'두 채점자가 독립적으로 표시한 누락 근거를 대조한다. '+name+' 반론을 빼면 결론이 어떻게 달라지는지 다시 말한다.')
}
const sounds=split(`
Train platform|The board still says platform six, but our train has moved to platform nine.|새 승강장 번호|9|six는 수정 전 표시다.
Library hours|During exams, the library stays open until eleven at night instead of nine.|시험 기간 폐관 시각|오후 11시|instead of 뒤는 평소 시간이다.
Dance fee|The class costs twelve dollars. Shoes cost three dollars extra.|신발 포함 금액|15달러|12에 3을 더한다.
Missing item|I found your scarf and your cap, but your gloves are still missing.|찾지 못한 물건|장갑|but 뒤에 없는 물건이 나온다.
Garden duty|Sam watered the flowers, and I pulled the weeds.|화자가 한 일|잡초 뽑기|Sam과 I의 행동을 구분한다.
School play|We need someone to sell tickets. Would you help at the desk?|부탁한 일|매표|sell tickets가 부탁의 핵심이다.
Broken hinge|The cabinet door is loose. Can you bring a screwdriver?|필요한 도구|드라이버|bring 뒤가 물건이다.
Food order|Make that two soups and one salad. No bread, please.|수프 수량|두 개|하나는 샐러드 수량이다.
Late arrival|I missed the meeting because the bus broke down, not because I overslept.|지각 원인|버스 고장|늦잠은 부정했다.
Weather plan|If it snows, we will practice indoors. Otherwise we will use the field.|눈이 오지 않을 때 장소|운동장|otherwise는 눈이 오지 않는 경우다.
Seat number|Your seat is in row B, number fifteen, next to the aisle.|열과 번호|B열 15번|fifteen을 fifty와 구분한다.
Delivery|The parcel is behind the blue pot, not inside the mailbox.|물건 위치|파란 화분 뒤|우편함은 제외했다.
Sports schedule|Swimming comes after yoga but before lunch.|요가 다음 활동|수영|after yoga가 순서를 정한다.
Art supplies|Each student needs two brushes. We have four students.|총 붓 수|8개|한 명당 두 개씩이다.
Building work|The main entrance is closed for repairs. Please use the rear door.|이용할 출입구|뒷문|정문은 공사 중이다.
Pet advice|Your dog looks thirsty. I suggest giving it some water first.|권한 첫 행동|물 주기|thirsty가 근거다.
Recycling talk|Keep glass separate from paper so broken pieces do not cut the workers.|분리하는 이유|작업자의 부상 예방|so 뒤는 목적이다.
Ship departure|The boat leaves at noon. Be on board twenty minutes earlier.|승선해야 하는 시각|오전 11시 40분|정오에서 20분을 뺀다.
New appointment|Your appointment has been moved from Tuesday morning to Wednesday afternoon.|변경된 요일과 시간대|수요일 오후|to 뒤가 새 일정이다.
Concert discount|Tickets are twenty dollars each. Students get a quarter off.|학생 한 명의 가격|15달러|20의 4분의 1을 뺀다.
Key search|Look under the bench. I dropped the key there while tying my shoe.|열쇠를 찾을 위치|벤치 아래|there가 앞의 장소를 받는다.
Kitchen team|I will slice the carrots. Would you wash the rice?|청자가 할 일|쌀 씻기|I와 you를 구분한다.
Camp safety|Please put out the fire before leaving the campsite.|떠나기 전에 할 일|불 끄기|put out은 불을 끄는 행동이다.
School project|We already have the photos. What we lack is a map of the area.|부족한 자료|지역 지도|lack 뒤에 필요한 자료가 나온다.
Store exchange|I bought a medium shirt. Could I exchange it for a large one?|원하는 새 크기|대형|medium은 구입한 크기다.
Flight delay|Our plane is ready, but thick fog is keeping us on the ground.|출발 지연 이유|짙은 안개|비행기 준비는 끝났다.
Outdoor movie|The film will be shown in the hall only if it rains.|실내 상영에 필요한 조건|비가 내림|only if는 필요한 조건이다.
Station exit|Take exit four and turn left at the bakery.|출구 번호와 회전 방향|4번 출구, 왼쪽|빵집에서 방향을 바꾼다.
Photo location|In this picture, the bicycle stands between two trees.|자전거의 위치|두 나무 사이|between이 두 대상을 연결한다.
Parade order|The dancers follow the band. The horses come last.|가장 먼저 오는 무리|악대|무용수가 악대 뒤를 따른다.
Lunch count|We packed thirty meals, but six guests cancelled. Each guest had ordered one meal.|취소로 남은 식사 수|6개|한 명당 하나씩 취소됐다.
Quiet time|Please switch your phones to silent mode while the poet reads.|시 낭독 중 필요한 조치|휴대전화 무음 설정|silent mode를 듣는다.
Walking advice|Take a shorter route today. The path by the lake is flooded.|호숫길을 피해야 하는 이유|침수|flooded가 근거다.
Language talk|Recording your voice helps you notice pauses you miss while speaking.|녹음으로 알아차릴 수 있는 것|말하면서 놓친 멈춤|notice 뒤에 효과가 나온다.
Research visit|The laboratory tour begins at ten thirty. Safety training takes place half an hour before that.|안전 교육 시각|10시|10시 30분에서 30분을 뺀다.
Club elections|Nominations close on Monday, but voting begins on Friday.|투표 시작일|금요일|월요일은 후보 추천 마감일이다.
Bike rental|The first hour costs five dollars and each additional hour costs two.|세 시간 대여료|9달러|추가 시간은 두 시간이다.
Cinema mistake|I chose the right movie, but I booked tickets at the wrong cinema. I meant to go to River Cinema downtown, not Hill Cinema across town.|영화와 영화관 중 잘못 선택한 항목|영화관|영화는 맞지만 시내의 River Cinema 대신 다른 지역의 Hill Cinema에서 예매했다.
Birthday plan|You invite the neighbors. I will bake the cake and decorate the table.|청자에게 맡긴 일|이웃 초대|I가 맡은 일과 구별한다.
Lost luggage|Could you describe the suitcase so we can identify it?|요청한 정보|여행 가방의 특징|describe의 목적어가 가방이다.
Study group|Bring headphones because we will compare two recordings.|필요한 물건과 이유|헤드폰, 녹음 두 개 비교|because 이하가 이유다.
Coffee order|One small coffee without sugar and a large tea with milk, please.|우유를 넣는 음료|큰 차 한 잔|without sugar는 커피 조건이다.
Printer problem|There is enough paper. The printer has run out of ink.|프린터에 보충할 것|잉크|run out of가 소진을 뜻한다.
Market rule|You can pay by card unless the network is down.|카드 결제가 제한되는 조건|통신망 장애|unless가 예외를 표시한다.
Campus route|Walk past the clock tower. Our office is the second door on the right.|시계탑을 지나 어느 문인가|오른쪽 두 번째 문|second와 right 모두 필요하다.
Shelving|Put the jars on the bottom shelf and keep the top shelf empty.|병을 놓을 선반|맨 아래|위칸은 비워 둔다.
Cooking steps|Mix the flour and butter before adding any water.|물보다 먼저 섞는 두 재료|밀가루와 버터|before 앞의 두 재료를 찾는다.
Survey totals|Of the forty responses, ten came from teachers and the rest from parents.|학부모 응답 수|30건|전체에서 교사 응답을 뺀다.
Safety announcement|The floor is wet. Please take small steps and hold the railing.|요청한 두 행동|보폭 줄이기와 난간 잡기|두 동사가 and로 연결된다.
Presentation tip|Start with a question instead of listing your qualifications.|발표를 시작할 방법|질문으로 시작|instead of 뒤는 피할 방식이다.
Forest talk|Dead trees provide homes for insects and return nutrients to the soil.|고사목의 두 기능|곤충 서식처와 토양에 양분 공급|provide와 return이 병렬이다.
Health check|The nurse will arrive at eight. The first examination starts fifteen minutes later.|첫 검진 시작 시각|8시 15분|later는 도착 후다.
Volunteer list|The sign-up deadline was extended by two days, from June third to June fifth.|새 마감일|6월 5일|from 다음 날짜가 원래 마감이다.
Theater seats|A pair of seats costs sixty dollars. A booking fee of four dollars applies to the entire order.|두 좌석을 한 번에 주문한 총액|64달러|수수료는 주문 단위다.
Storage error|I saved the file in the shared folder rather than on my desktop.|저장한 장소|공유 폴더|rather than은 바탕화면을 제외한다.
Newspaper roles|The editor chose the headline, and the reporter checked every name.|이름을 확인한 사람|기자|editor는 제목을 골랐다.
Reception call|Would you leave your room number so we can send up fresh towels?|알려 줄 정보|객실 번호|수건을 보낼 곳을 확인한다.
Hiking gear|A flashlight is essential because we will enter a dark tunnel.|필수 장비와 이유|손전등, 어두운 터널 통과|essential과 because를 연결한다.
Supply order|Send six red folders and twice as many blue ones.|파란 폴더 수|12개|twice as many는 두 배다.
Power failure|The storm damaged a cable, so the lights went out during the show.|정전의 직접 원인|전선 손상|폭풍이 손상시킨 물체가 전선이다.
Chess tournament|If the scores are tied, the players will compete in one extra game.|추가 경기를 하는 조건|동점|if절에 조건이 나온다.
Travel advice|Get off one stop before the museum and cross the footbridge.|박물관을 기준으로 내릴 곳|한 정거장 전|before를 after와 구분한다.
Stage placement|The piano is to the left of the drummer from the audience's perspective.|관객이 볼 때 피아노 방향|드럼 연주자의 왼쪽|관객 시점으로 고정한다.
Harvest schedule|We pick the fruit at dawn, sort it by size and pack it by noon.|수확과 포장 사이의 작업|크기별 분류|sort가 가운데 행동이다.
Reading challenge|Our goal is ninety pages. We have already read two thirds of that.|남은 쪽수|30쪽|남은 분량은 전체의 3분의 1이다.
Museum request|Photography is allowed, but please turn off your flash to protect the paintings.|허용된 행동과 금지된 기능|촬영 허용, 플래시 금지|but 뒤는 촬영 전체에 대한 금지가 아니다.
Exam strategy|Save the final five minutes for checking unanswered questions.|마지막 5분의 용도|무응답 문항 확인|checking의 목적어를 듣는다.
Science report|The new filter removes sand but leaves dissolved salt in the water.|물에 남는 물질|녹아 있는 소금|removes와 leaves의 목적어가 다르다.
`)
function numbered(t:T,n:number,part='독해'):T{
 return {...t,text:part+' '+n+'번 · '+t.text,prompt:n+'번  '+t.prompt}
}
function exam(k:number){
 if(k>=4)return fullMock(additionalHearing(k),k)
 const hearing=sounds.slice(k*17,k*17+17).map(([topic,audio,p,a,w],i)=>numbered(
   {...q(topic!,p+'에 해당하는 내용을 한국어로 적으세요.',a!,w!),audio:audio!},i+1,'듣기'))
 return fullMock(hearing,k)
}
function mini(k:number){
 const [text,prompt,answer,why]=notices[k*4]!
 const first=q(text!,prompt!,answer!,why!+' 처음과 두 번째 답을 따로 기록한다. 첫 시도에 정답과 근거를 모두 잡았는지 확인한다.')
 const tasks=[first,dataTask(k,1),reasoning(k,2,3),reasoning(k,3,3)]
 return assemble(34,k,'Sprint 미니 모의 · '+logic[k],'시간 안에 안내·자료·함축 유형을 나눠 해결한다.',
 '자체 모의 4문항. 1번은 30초 이내 안내문 확인, 2번은 60초 자료 계산, 3·4번은 각각 90초 추론이다. 전체 4분 30초 중 남은 시간을 번호 검산에 쓴다. 3·4번은 확인지 A와 B다.',
 tasks.map((t,i)=>numbered({...t,prompt:i===0?notices[k*4]![1]!:t.prompt},i+1)),
 '각 문항 1점으로 '+logic[k]+'의 근거를 빠뜨린 경우 해당 추론 점수를 주지 않는다. 미응답은 오답과 따로 표시한다.')
}
export function fullUpper(id:number):Unit[]{
 if(!Number.isInteger(id)||!count[id])throw Error('upper_profile')
 if(id===33)return [...Array.from({length:count[33]!},(_,k)=>info(33,k)),...apex33()]
 return Array.from({length:count[id]!},(_,k)=>{
  if(id===37)return exam(k)
  if(id===34)return mini(k)
  if(id===35)return peak(k)
  if(id===36)return tables(k)
  if(id===39)return interview(k)
  if(id===41||id===43)return support(id,k)
  return info(id,k)
 })
}
