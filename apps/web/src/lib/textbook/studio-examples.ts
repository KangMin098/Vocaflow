import type { Lesson, LessonItem } from './studio-lessons'

function item(id:string, passage:string, stem:string, choices:string[], answer:string, explanation:string, extra:Partial<LessonItem>={}):LessonItem {
  return { id, passage, stem, choices, answer, explanation, ...extra }
}
function book(kind:number,title:string,goal:string,...items:LessonItem[]):Lesson { return {kind,title,goal,items} }

const park='On Monday, children planted flowers by the school gate. On Friday, parents painted the garden fence. Both groups wanted to make the school garden more welcoming.'
const time='Only some of the runners stopped for water. Every runner crossed the bridge exactly once, before noon.'
const mist='The glass was clear at first. A minute later, I could no longer read a single word through it. Tiny drops now covered the entire glass surface.'
const scope='A. Only Leo carried the bag.\nB. Leo carried only the bag.'
const ages='School survey · 24 students · one choice each\nGarden 15 / Reading room 9'
const essays='A · Our outdoor class garden has twelve seats. It has space for group discussions.\nB · Our indoor reading room has eight seats. Students must work quietly there.'
const options=['borrow','lend','keep']
const pictures=['cat','ball','sun']
const open='정원이 6표 앞선다는 두 정보를 영어로 설명하면 됩니다. 전체 학교로 일반화하거나 단위를 혼동하면 미충족입니다.'
function picture(id:string,voice:'A'|'B',scene:number,object:string,order:string[]) {
  const names:Record<string,string>={cat:'고양이',ball:'공',sun:'해'}
  return item(id,'Touch the '+object+'.','들은 말과 맞는 그림을 하나 짚어요.',order,String(order.indexOf(object)+1),
    'Touch는 손으로 짚어 보라는 뜻이고 '+object+'의 뜻은 ‘'+names[object]+'’입니다. 같은 그림을 다시 짚는지보다 들은 말에 맞춰 고르는지 봅니다.',{voice,scene})
}
export const examples:Lesson[]=[
  book(1,'같은 자전거, 다른 주인공','물건의 주인과 쓰는 사람을 구별하고 새 장면에서 동사를 떠올립니다.',
    item('owner','Jin owns a bike. Ara needs it for one afternoon. Jin says, “I can ___ you my bike.”','Jin이 할 행동을 고르세요.',options,'2','Jin은 자기 자전거를 Ara에게 빌려줍니다. borrow는 받는 쪽의 동사이고 keep은 계속 갖는다는 뜻입니다.'),
    item('rider','Ara says to Jin, “May I ___ your bike for the afternoon? I will give it back tonight.”','화자가 Ara로 바뀌었습니다. 알맞은 동사를 고르세요.',options,'1','your bike와 give it back을 연결하세요. 남의 물건을 받아 쓰는 Ara가 주어입니다.'),
    item('new','I own this drum. I can ___ it to Mina for a week. She will give it back on Friday.','앞에서 배운 동사 중 문맥에 맞는 네 글자 낱말을 소문자로 쓰세요.',[],'lend','북을 내주는 쪽이 주어이고 to Mina는 받는 사람을 나타냅니다.'))
  ,book(2,'어디까지 설명하는 제목일까','일부만 설명하는 제목과 범위를 지나치게 넓힌 제목을 구별합니다.',
    item('garden',park,'두 활동과 공동 목적을 모두 담은 제목은?', ['Painting a Fence on Friday','How Every School Wins a Garden Prize','Parents and Children Make the School Garden More Welcoming'],'3','울타리만 다루면 월요일 활동이 빠집니다. 모든 학교나 수상에 관한 근거는 없습니다.'),
    item('radio','Mina recorded interviews for our school radio show. Luis added music between the interviews. Both jobs helped turn raw recordings into a finished program.','두 역할을 함께 담으면서 글의 범위를 넘지 않는 제목은?', ['Two Jobs Behind Our School Radio Show','Music Between Interviews','Why All Students Should Study Broadcasting'],'1','인터뷰 녹음과 음악 편집은 한 프로그램을 위한 두 가지 일입니다. 음악만 고르면 좁고 모든 학생에게 권하면 넓습니다.'))
  ,book(3,'딱 한 단어의 차이','수량과 시점이 다른 진술을 가려내고 근거를 선택합니다.',
    item('quantity',time,'원문과 일치하는 문장은?', ['All runners stopped for water.','Some runners stopped for water.'],'2','Only some은 전체 중 일부입니다. Every는 다리를 건넌 사람을 가리킵니다.'),
    item('condition',time,'Every runner crossed the bridge after noon. 원문과 일치하도록 시간 표현 after noon을 바꾸세요.', ['at noon','before noon','well after noon'],'2','모두가 정오 전에 한 번씩 건넜습니다. at noon은 정각, well after noon은 정오가 한참 지난 뒤입니다.'),
    item('clue',time,'물을 마시려고 멈춘 사람의 범위를 제한하는 표현을 고르세요.', ['Only some','Every runner','before noon'],'1','Only some이 멈춘 사람의 범위를 제한합니다. before noon은 시간입니다.'))
  ,book(4,'답을 맞힌 이유까지','관찰 결과에 맞는 결론을 고르고, 직접 뒷받침하는 근거를 찾습니다.',
    item('effect',mist,'The words became ___ to read through the glass.', ['easier','impossible','safer'],'2','처음엔 투명했지만 1분 뒤 글을 읽을 수 없게 됐으므로 impossible이 정확합니다. no longer read a single word는 한 단어도 읽지 못했다는 뜻입니다.'),
    item('proof',mist,'글자를 읽을 수 없었다는 사실을 직접 말한 문장은?',mist.split('. ').map((s,i)=>s+(i===2?'':'.')),'2','두 번째 문장의 could no longer read a single word가 직접 근거입니다. 물방울은 상태에 대한 관찰이고 그 자체가 읽기 불가능을 뜻하지는 않습니다.'))
  ,book(5,'only를 옮겨 보자','같은 단어의 위치가 달라졌을 때 제한되는 대상을 짚습니다.',
    item('actor',scope,'A에서 가방을 든 사람에 관해 알 수 있는 사실은?', ['Leo만 들었다.','Leo는 들지 않았다.','Leo와 친구가 함께 들었다.'],'1','Only Leo는 행위자를 한정합니다. 다른 물건까지 들었는지는 알 수 없습니다.'),
    item('object',scope,'B에서 Leo가 든 물건에 관한 설명은?', ['가방과 상자를 들었다.','가방은 들지 않았다.','가방만 들었다.'],'3','only the bag은 물건을 제한합니다. 다른 사람이 가방을 들었는지는 알 수 없습니다.'),
    item('fresh','Only Nora opened the window.','문장이 제한하는 대상은?', ['열린 물건의 수','창문을 연 사람','창문을 연 시각'],'2','Only Nora가 주어를 한정하므로 창문을 연 사람은 Nora뿐입니다.'))
  ,book(6,'처음 보는 글로 두 번','같은 인과 관계를 다른 소재에서 확인합니다. 제시 이력을 확인할 수 없으면 연습으로만 사용하세요.',
    item('now','The pool closed because a pipe broke. The team practiced in the gym instead.','수영장이 문을 닫은 원인은?', ['A broken pipe','A gym practice','A new team'],'1','because 뒤에 고장 난 배관이 원인으로 나옵니다. 체육관 연습은 결과입니다.',{family:'pool-pipe',day:0}),
    item('later','A storm blocked the mountain road, so the bus took a longer route.','버스가 더 긴 길을 택한 직접 원인은?', ['An early start','A shorter trip','A blocked road'],'3','so 앞에서 폭풍이 길을 막았다는 사실이 제시됩니다. 일찍 출발했다는 말은 없습니다.',{family:'mountain-storm',day:7}))
  ,book(7,'듣고 짚는 그림 세 개','보호자가 진행합니다. 들은 대상만 짚도록 하고, 어른이 답을 유도하면 해당 시도를 제외합니다.',
    picture('start','A',1,'cat',pictures),picture('voice','B',1,'ball',pictures),
    picture('art','A',2,'sun',['sun','cat','ball']),picture('both','B',2,'cat',['sun','cat','ball']))
  ,book(8,'Sam과 작은 매트','아이와 어른의 읽을 부분을 나눕니다. 아동용 철자 범위는 a, m, s, t, p, i, n, c이며 c는 /k/로 읽습니다.',
    item('mat','Sam sat.','아이 차례를 먼저 소리 내어 읽고 누가 앉았는지 말해 보세요.',[],'Sam','Sam은 이름이고 sat은 앉았다는 말입니다.',{adult:'Look at the little mat.',scene:1,rubric:'Sam과 sat을 스스로 해독했는지, 누가 앉았는지 말했는지를 따로 표시합니다.'}),
    item('cat','A cat sat.','이제 누가 앉았나요? 아이 차례 문장을 읽고 답하세요.',[],'A cat','cat은 고양이입니다. sat은 앞 장면과 같은 행동입니다.',{adult:'Now look!',scene:2,rubric:'cat과 sat을 스스로 읽었는지, 앉은 대상이 고양이라고 답했는지 따로 확인합니다. 관사 A는 어른이 읽어 주어도 됩니다.'}))
  ,book(9,'한 조사, 두 가지 설명','같은 조사 자료를 서로 다른 길이의 글로 읽고 짝에게 근거를 설명합니다.',
    item('brief',ages+'\nEach student picked one place. Compare the two vote counts.','더 많은 학생이 고른 곳과 그 표수를 영어로 말하세요.',[],'The garden got fifteen votes.','15는 9보다 큽니다. 두 장소의 표수를 뒤바꾸지 않습니다.',{rubric:'정원과 15표를 영어로 전달하면 통과합니다. 완전한 문장이나 특정 동사는 필수가 아닙니다.'}),
    item('expanded',ages+'\nOf the 24 students surveyed, 15 preferred the garden and the remaining nine chose the reading room.','두 곳의 표 차이와 어느 쪽이 앞섰는지를 짝에게 영어로 설명하세요.',[],'The garden led by six votes.','15에서 9를 빼면 여섯 표 차이입니다. 학교 전체의 선호도까지 알 수는 없습니다.',{rubric:open}))
  ,book(10,'숫자 한 칸이 바뀌면','자료 판본을 비교하고 수정된 수치로 결론을 다시 선택합니다.',
    chart('first','1',12,9),chart('update','2',12,15))
  ,book(11,'반례를 받아 고쳐 쓰기','자료 두 개에서 근거를 찾고 반례를 반영해 주장의 범위를 조절합니다.',
    item('draft',essays,'조용히 읽고 싶은 학생에게 방과 후 공간을 추천하세요. 영어 두 문장으로 씁니다. 첫 문장에는 정원(A)의 이용 특성을, 둘째 문장에는 열람실(B)의 이용 특성과 추천 이유를 반드시 넣으세요.',[],'The garden has space for group discussions. I recommend the reading room for silent study because everyone must work quietly there.','열람실은 조용히 공부하는 데 적합하고 정원은 모둠 토론에 적합합니다. 좌석 수는 실제 이용자 수를 뜻하지 않습니다.',{rubric:'첫 문장에 A의 특성, 둘째 문장에 B의 특성과 조용한 독서에 맞는 추천 이유를 영어로 쓰면 통과합니다. 한 자료만 인용하거나 좌석 수를 방문자 수로 오해하면 미충족입니다.'}),
    item('revise',essays+'\nC · On rainy days the garden closes. On sunny days the reading room sometimes fills up, but the garden has a quiet corner for reading.','앞에서 열람실을 추천했다고 가정하세요. C에서 맑은 날 열람실 이용을 제한하는 조건과 그때의 대안을 찾아 영어 두 문장으로 추천을 고쳐 쓰세요.',[],'I recommend the reading room when seats are available. On sunny days when it is full, try the quiet corner of the garden.','반례 때문에 어떤 조건에서 결론을 달리해야 하는지 밝히세요.',{rubric:'맑은 날 열람실에 빈자리가 없다는 조건과 정원의 조용한 구석이라는 대안을 영어 두 문장으로 제시합니다. 둘 중 하나라도 빠지면 미충족입니다.'}))
  ,book(12,'시간을 풀어 다시 풀기','제한 시간과 무제한 조건을 비교합니다. 속도만으로 원인을 판정하지 않습니다.',
    item('timed','Although the sun was out, the path was still wet. We took the paved road to avoid slipping.','35초 안에 푸세요. 포장된 길을 택한 직접 목적은?', ['To see the sun','To avoid slipping','To shorten the walk'],'2','to avoid slipping이 행동의 목적을 밝힙니다. 해가 난 것은 배경입니다.',{seconds:35}),
    item('untimed','Although the hall was bright, the letters were tiny. I moved closer to read the notice.','시간 제한 없이 푸세요. 더 가까이 간 직접 목적은?', ['To read the notice','To turn on a light','To find the hall'],'1','to read the notice가 목적입니다. 조명은 이미 밝았습니다.',{seconds:0}))
]

export function chart(id:string, revision:string, monday:number, tuesday:number):LessonItem {
  const up=tuesday>monday
  return item(id,'Library visits · v'+revision+'\nMonday: '+monday+' · Tuesday: '+tuesday,
    '화요일 방문 횟수는 월요일에 비해 어떻게 달라졌나요?', ['증가했다','감소했다','같다'],up?'1':tuesday===monday?'3':'2',
    '화요일 '+tuesday+'회와 월요일 '+monday+'회의 차이는 '+Math.abs(tuesday-monday)+'회입니다. '+(up?'늘었습니다.':tuesday===monday?'같습니다.':'줄었습니다.'),{revision,values:[monday,tuesday]})
}
