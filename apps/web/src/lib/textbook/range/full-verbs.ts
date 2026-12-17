import type { Unit } from './types'

function q(text: string,prompt: string,answer: string,why: string):Unit['a'] {
  return {text,prompt,answer,why}
}
function recall(text:string,answer:string,why:string):Unit['a'] {
  return q(text,'이 단원에서 익힌 두 동사 중 빈칸에 맞는 원형 한 단어를 보기 없이 쓰세요. 판단 근거도 한국어로 짧게 적으세요.',answer,why+' 같은 뜻의 근거 설명을 허용한다. 낱말 선택과 철자 정확도는 따로 기록한다.')
}

export function fullVerbs():Unit[]{
 return [
  {id:19,headwords:['borrow','lend'],title:'잠깐 쓰는 물건의 방향',goal:'물건을 건네는 쪽과 받는 쪽을 주어에 연결한다.',
   teach:'I borrow a pen from Su. = Su lends me a pen. 펜은 Su에게서 나에게 온다. 내가 쓸 물건을 받으면 borrow, 내 물건을 내주면 lend다.',
   steps:[
    q('I need a calculator for a test. Can I borrow yours, Jo?','화자가 원하는 이동 방향을 화자와 Jo로 표시하세요.','Jo → 화자','yours는 Jo의 계산기다. 화자는 그 물건을 받아 잠시 쓰려 한다.'),
    q('Jo answers, “I can lend you mine until lunch.”','Jo와 상대방 중 누가 점심때 계산기를 돌려줘야 하나요?','상대방','Jo가 자기 것을 내준다. 돌려줄 사람은 계산기를 받은 상대방이다.'),
   ],
   a:recall('My tent is too small for four people. Could we ___ your large one for the weekend?','borrow','주어 we가 상대의 큰 텐트를 받아 쓴다. your와 주말이라는 기한이 단서다.'),
   b:recall('You forgot your gloves. I can ___ you my spare pair for the ride.','lend','주어 I가 자기 여분의 장갑을 상대에게 잠시 내준다.'),
   follow:'방향이 틀리면 물건에 화살표를 그려 두 사람의 말을 바꾼다. 철자만 틀리면 소리 내어 읽고 가린 뒤 다시 쓴다.'},
  {id:19,headwords:['buy','sell'],title:'영수증의 두 사람',goal:'돈을 내는 사람과 물건을 파는 사람의 시점을 바꾼다.',
   teach:'Visitors buy snacks from us. We sell snacks to visitors. 간식과 돈은 서로 반대로 이동한다. 잠시 쓰고 돌려주는 거래와도 구별하자.',
   steps:[
    q('We sell our old comics to raise money for the club.','우리에게 들어오는 것은 만화책과 돈 중 무엇인가요?','돈','우리 소유의 헌 만화책을 팔아 기금을 마련한다.'),
    q('I want to buy a comic from the club.','동아리를 주어로 바꿔 같은 거래에서 동아리가 할 행동을 영어 원형으로 쓰세요.','sell','구매자가 I이고 from 뒤의 동아리는 판매자다.'),
   ],
   a:recall('My bike is too small now. I want to ___ it to a neighbor for thirty dollars.','sell','내 자전거를 이웃에게 넘기고 값을 받는 입장이다.'),
   b:recall('We saved our pocket money to ___ two tickets from the theater.','buy','우리가 모은 돈을 내고 극장에서 표를 받는다.'),
   follow:'지난 단원의 대여와 비교해 물건을 돌려줘야 하는 장면과 값을 치르는 장면을 한 개씩 말한다.'},
  {id:19,headwords:['give','receive'],title:'선물의 출발과 도착',goal:'건네는 행동과 받는 행동을 구별한다.',
   teach:'We give a prize to the winner. The winner receives a prize from us. to는 받는 사람을, from은 보낸 사람을 알려 준다.',
   steps:[
    q('The coach will give a medal to Hana.','수여자와 수상자를 차례로 쓰세요.','코치 / 하나','give의 주어가 수여자이고 to 다음에 수상자가 온다.'),
    q('Hana will receive a medal from her coach.','앞 장면과 비교해 메달의 이동 방향이 바뀌었나요?','아니다. 코치 → 하나','주어만 수상자로 바뀌었다. from이 출발점을 나타낸다.'),
   ],
   a:recall('Please ___ this sealed note to the school nurse on your way out.','give','부탁을 받은 사람이 쪽지를 보건교사에게 건네는 쪽이다.'),
   b:recall('After I sign up, I will ___ a welcome email from the library.','receive','from 뒤 도서관이 이메일을 보내고 가입한 내가 받는다.'),
   follow:'돈을 지불하는지, 물건을 돌려줄지, 단순 전달인지를 묻고 앞 두 단원의 동사와 구별한다.'},
  {id:19,headwords:['teach','learn'],title:'기술은 어느 쪽으로 갈까',goal:'정보를 전달하는 쪽과 익히는 쪽을 구분한다.',
   teach:'A chef teaches me how to cook. I learn how to cook from a chef. teach 뒤에는 가르침을 받는 사람이 바로 올 수 있다.',
   steps:[
    q('Our captain will teach us a new dance.','가르치는 사람과 배우는 사람을 찾으세요.','주장 / 우리','will 뒤 동사의 주체는 주장이고 us는 설명을 듣는 사람이다.'),
    q('We learn the steps from our captain.','from 뒤 사람에게서 우리가 익히는 것은 무엇인가요?','춤 동작','the steps가 배우는 내용이다. 주장은 기술의 출처다.'),
   ],
   a:recall('I have never used a compass. I hope to ___ how to use one from my hiking guide.','learn','처음 쓰는 내가 가이드에게서 사용법을 익힌다.'),
   b:recall('I know this card game well. I can ___ my younger cousins how to play it.','teach','이미 아는 내가 어린 사촌들에게 방법을 알려 주는 역할이다.'),
   follow:'둘씩 짝지어 한 명은 규칙을 설명하고 다른 한 명은 따라 해 본다. 역할을 바꾼 뒤 동사를 다시 선택한다.'},
  {id:19,headwords:['invite','accept'],title:'초대와 대답의 순서',goal:'행사를 제안하는 사람과 제안에 동의하는 사람을 찾는다.',
   teach:'I invite Ben to dinner. Ben accepts my invitation. invite의 대상은 초대받는 사람이고 이때 accept의 대상은 초대라는 제안이다.',
   steps:[
    q('Let’s invite our neighbors to the school fair.','누구를 어디로 부르자는 말인가요?','이웃들을 학교 축제로','our neighbors가 초대 대상이고 to 뒤는 행사다.'),
    q('“Yes, we would love to come!” Our neighbors accept the invitation.','이웃이 참석하겠다고 한 직접적인 근거를 영어로 옮기세요.','Yes, we would love to come!','참석 의사를 밝힌 말이다. we would love to come만 인용해도 된다.'),
   ],
   a:recall('Thank you for asking me to speak. I am happy to ___ your invitation.','accept','이미 받은 초대에 기쁘게 응하는 답변이다.'),
   b:recall('Our club is planning a picnic. Who should we ___ to join us?','invite','함께할 사람을 정해 오라고 요청하려는 단계다.'),
   follow:'제안을 받았다는 사실만으로 수락했다고 말할 수 있는지 따져 본다. 수락과 정중한 거절을 번갈아 말한다.'},
  {id:19,headwords:['bring','take'],title:'말하는 곳을 기준으로',goal:'화자가 기준으로 삼은 장소를 따라 이동을 해석한다.',
   teach:'교실 안의 교사가 Bring it here.라고 하면 교실 쪽으로, Take it away.라고 하면 교실 밖으로 옮긴다. 이 단원은 화자의 현재 위치를 기준으로 삼는다. 실제 대화에서는 듣는 사람의 관점도 가능하다.',
   steps:[
    q('I am in the kitchen. Please bring the cups here to me.','컵의 도착지는 어디인가요?','부엌','here와 to me가 화자의 현재 위치를 가리킨다.'),
    q('I am staying in the kitchen. Please take these empty boxes away to the garage.','상자가 화자에게 다가가나요, 멀어지나요?','멀어진다.','화자는 부엌에 남고 상자는 차고로 이동한다. away가 방향을 분명히 한다.'),
   ],
   a:recall('I am waiting inside the gym. Please ___ my shoes here to me.','bring','화자가 기다리는 체육관 안으로 신발이 다가오는 관점이다.'),
   b:recall('I will stay at this desk. Please ___ these dirty dishes away from me and put them in the sink.','take','화자에게서 멀어지는 이동임을 away from me가 직접 나타낸다.'),
   follow:'같은 운동화를 체육관 안에서 기다리는 사람과 밖에서 보내는 사람이 각각 어떻게 말할지 대조한다.'},
  {id:19,headwords:['arrive','leave'],title:'시간표의 어느 끝인가',goal:'출발지와 도착지를 구별해 여정의 순서를 복원한다.',
   teach:'We leave home at eight and arrive at school at nine. 출발하는 장소는 leave 바로 뒤에, 도착한 지점은 흔히 arrive at 뒤에 온다. 두 시각은 이동의 양 끝이다.',
   steps:[
    q('The bus will leave the farm at ten.','10시는 농장에서 출발하는 시각인가요, 도착하는 시각인가요?','출발하는 시각','leave the farm은 농장을 떠나는 행동이다.'),
    q('It will arrive at the lake at half past ten.','앞 버스가 출발한 뒤 몇 분 만에 호수에 닿나요?','30분','10시 출발과 10시 30분 도착의 차이다. at the lake는 장소다.'),
   ],
   a:recall('The train starts in Seoul at noon. It will ___ at its final stop two hours later.','arrive','출발 후 두 시간이 지나 종점에 닿는 순간이다. at its final stop이 도착 지점을 나타낸다.'),
   b:recall('We must ___ the campsite by dawn to reach the village before lunch.','leave','마을에 닿기 위해 먼저 야영장을 떠나야 한다. the campsite가 바로 이어진다.'),
   follow:'하루의 등하교 경로를 화살표로 그린다. 이동 장소를 바꿔도 출발과 도착이 뒤집히지 않는지 확인한다.'},
  {id:19,headwords:['save','spend'],title:'돈을 남길까 쓸까',goal:'금액이 남는지 다른 물건으로 바뀌는지 구별한다.',
   teach:'I save five dollars for a book.은 책을 살 돈을 남겨 두는 일이다. I spend five dollars on a book.은 책에 그 돈을 쓰는 일이다.',
   steps:[
    q('I get ten dollars a week. I save four dollars and spend the rest on lunch.','점심에 쓰는 돈은 얼마인가요?','6달러','열 달러 중 남겨 둔 네 달러를 뺀 금액이다.'),
    q('I spend two dollars on juice. My brother puts two dollars in his coin box.','자기 돈을 남긴 사람을 찾고 그 행동을 영어 동사원형으로 쓰세요.','my brother / save','주스를 산 사람은 돈을 썼다. 저금통에 두는 사람은 my brother다.'),
   ],
   a:recall('I put three coins in a jar each Friday. I want to ___ enough money for a camera.','save','미래의 카메라 구입을 위해 동전을 모으는 중이다.'),
   b:recall('The fair closes tonight. I plan to ___ my last five dollars on a ticket now.','spend','지금 남은 돈을 표에 지불하려는 상황이다. on a ticket도 단서다.'),
   follow:'buy의 목적어와 돈을 쓰는 동사의 목적어를 비교한다. 물건을 산다는 말과 얼마를 지불한다는 말을 모두 써 본다.'},
  {id:19,headwords:['win','beat'],title:'시합과 상대를 구별하기',goal:'경기의 결과와 상대 팀을 목적어로 구별한다.',
   teach:'We won the game. We beat the Tigers. 같은 승리도 대회를 말하면 win, 이긴 상대를 말하면 beat를 쓴다. 여기서는 스포츠 문맥만 다룬다.',
   steps:[
    q('To win the final, we have to beat the Bears.','우승하려는 경기와 이겨야 할 상대를 쓰세요.','결승전 / Bears','final은 경기이고 Bears는 상대 팀이다.'),
    q('The Bears beat us in April.','이번에는 어느 팀이 이겼는지 영어로 쓰세요.','The Bears','목적어 us가 진 쪽이다. beat는 과거형도 같은 모양이다.'),
   ],
   a:recall('Mia trained all winter. She hopes to ___ the gold medal in the spring race.','win','목적어는 상대 선수가 아니라 획득하려는 금메달이다.'),
   b:recall('Our rivals are strong, but we hope to ___ them in the next match.','beat','them은 앞의 경쟁 상대를 받는다. 경기 자체가 목적어인 문장이 아니다.'),
   follow:'시합 이름과 상대 이름을 바꿔 두 문장을 만든다. 지난 단원의 주어와 목적어가 뒤집히는 오류도 함께 확인한다.'},
  {id:19,headwords:['remember','remind'],title:'기억하는 사람과 일깨우는 사람',goal:'기억의 주체와 상대의 기억을 돕는 주체를 구분한다.',
   teach:'I remember to call Dad.은 내가 할 일을 잊지 않는다는 뜻이다. A note reminds me to call Dad.에서는 쪽지가 나에게 그 일을 일깨운다.',
   steps:[
    q('Please remind me to lock the door.','문을 잠가야 하는 사람과 알려 달라는 부탁을 받는 사람은 누구인가요?','문은 화자가 잠그고 듣는 사람이 알려 준다.','me가 할 일의 주체다. 명령문의 생략된 주어는 듣는 사람이다.'),
    q('I always remember to turn off the lights, even without a note.','누군가의 별도 알림이 꼭 필요한가요? 근거도 쓰세요.','아니다. even without a note','쪽지가 없어도 화자가 스스로 기억한다는 뜻이다.'),
   ],
   a:recall('My grandfather forgets our meeting time. Could you ___ him to come at noon?','remind','상대에게 할아버지가 올 시각을 일깨워 달라고 요청한다. him이 알림을 받는 사람이다.'),
   b:recall('I have no alarm on this trip. I must ___ to wake up early on my own.','remember','별도 알림 없이 내가 스스로 잊지 않아야 한다. 동사와 to 사이에 알림을 받을 사람이 없다.'),
   follow:'일주일 뒤 제목과 뜻풀이를 덮고 역할·장소·목적어를 바꾼 새 문장으로 열 쌍을 다시 확인한다. 힌트 사용 여부와 철자 오류를 구별한다.'},
 ]
}
