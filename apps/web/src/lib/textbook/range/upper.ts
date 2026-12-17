import type { Unit } from './types'

const q = (text:string, prompt:string, answer:string, why:string, extra:{audio?:string;art?:string}={}) =>
  ({text,prompt,answer,why,...extra})

export const upper:Unit[] = [
{
  id:33,title:'Apex · 마감 전에 잡을 단서',goal:'시간 안에 변경 전후를 구별하고 놓친 단서를 기록한다.',
  teach:'자체 모의 발췌 단원. “Once free, the tour now costs $4.”에서 once는 과거, now는 현재다. 현재 비용을 물으면 $4다. 제한이 끝나면 첫 답을 고치지 말고 두 번째 칸에 다시 풀자.',
  steps:[
    q('The lab once opened at nine. It now opens at ten.','현재 개방 시각과 근거 한 단어를 적으세요.','10시, now','once가 이끄는 9시는 과거다. 시각과 전환어를 모두 확인한다.'),
    q('The debate was set for Tuesday. It has been moved to Thursday.','15초 뒤 첫 답을 남기고 시간 제한 없이 다시 푸세요. 토론은 무슨 요일입니까?','목요일','moved to 뒤가 새 일정이다. 두 답이 다르면 Tuesday에서 읽기를 멈췄는지 확인한다.'),
  ],
  a:q('The ferry used to leave at 8:10. Starting today, it leaves at 8:40. Boarding closes at 8:35.','20초 안에 오늘 출항 시각을 적고, 제한 없이 다시 풀어 변경 표현을 인용하세요.','8:40, Starting today','8:10은 예전 출항, 8:35는 탑승 마감이다. 두 시도와 근거를 따로 기록한다.'),
  b:q('The clinic used to open at 9:15. From today onward, it opens at 9:45. Staff arrive at 9:30.','20초 안에 오늘 개원 시각을 적고, 제한 없이 다시 풀어 변경 표현을 인용하세요.','9:45, From today onward','9:15는 예전 개원, 9:30은 직원 도착이다. 두 시도와 근거를 따로 기록한다.'),
  follow:'첫 시도 무응답, 두 시도 모두 오답, 두 번째에만 정답을 구분한다. 다음 회차에는 처음 보는 안내문으로 확인한다.',
},
{
  id:34,title:'Sprint · 두 문항으로 익히는 실전 배분',goal:'목적과 세부 조건을 구분하고 제한 시간 안에 두 판단을 마친다.',
  teach:'자체 모의 발췌 단원. “Please bring a pen. We have no spare pens.”의 목적은 준비물 요청, 이유는 여분 부족이다. 첫 20초는 목적, 다음 20초는 조건, 마지막 5초는 번호 확인에 쓴다.',
  steps:[
    q('Please send your song requests by noon so we can prepare the playlist.','목적은 곡 신청 요청과 공연 취소 중 무엇입니까?','곡 신청 요청','Please send가 요구하는 행동을 찾는다. 준비 이유를 취소로 읽지 않는다.'),
    q('Email one photo by Friday. Printed copies will not be accepted.','목요일에 인쇄 사진을 보내면 접수됩니까? 이유도 쓰세요.','아니요. 이메일로 보내야 합니다.','기한을 지켜도 인쇄본은 제외된다. 방법까지 맞아야 한다.'),
  ],
  a:q('To reserve a workshop seat, please complete our online form by Wednesday. Phone reservations are no longer available. The workshop opens on Saturday.','45초. 1 글의 목적은 예약 절차 안내와 행사 연기 중 무엇입니까? 2 화요일에 전화로 예약할 수 있습니까? 근거도 적으세요.','1 예약 절차 안내. 2 불가. Phone reservations are no longer available.','온라인 양식 제출을 안내한다. 화요일은 기한 안이지만 전화는 불가하다. 각 1점, 2번은 이유 필수.'),
  b:q('To join our field trip, please submit a signed paper form by Thursday. Email applications are no longer accepted. The trip begins on Sunday.','45초. 1 글의 목적은 일정 취소와 참가 절차 안내 중 무엇입니까? 2 수요일에 이메일로 신청할 수 있습니까? 근거도 적으세요.','1 참가 절차 안내. 2 불가. Email applications are no longer accepted.','서명한 종이 양식을 요구한다. 수요일은 기한 안이지만 이메일은 불가하다. 각 1점, 2번은 이유 필수.'),
  follow:'첫 답안에서 목적과 조건별 점수, 무응답 수를 기록한다. 두 회차의 점수 차이를 곧바로 난도 차이로 해석하지 않는다.',
},
{
  id:35,title:'Sprint Peak · 빠진 대상을 복원하는 추론',goal:'빈칸과 문장 연결에서 관찰되지 않은 집단을 찾아 결론의 한계를 밝힌다.',
  teach:'자체 모의 발췌 단원. “Only winners were interviewed.”에서 인터뷰 결과를 참가자 전체로 넓히면 탈락자가 빠진다. 결론보다 먼저 표본의 경계를 표시한다.',
  steps:[
    q('Only passengers on the last train were surveyed. The results concern ___. A. those respondents   B. every commuter','빈칸을 고르고 더 넓은 결론에 필요한 자료를 제시하세요.','A. 다른 시간대와 다른 교통수단 이용자의 응답도 필요하다.','Only가 조사 범위를 제한한다. 마지막 열차 이용자만으로 전체 통근자를 대표한다고 단정할 수 없다.'),
    q('P. These replies came only from active members. Q. A club emailed a poll and received fifty replies. R. This restriction makes it hard to infer why former members left.','Q 뒤에 P와 R을 어떤 순서로 넣습니까? 지시어 두 개를 연결하세요.','Q → P → R. These replies는 fifty replies, This restriction은 현 회원만 답했다는 한계다.','R을 먼저 넣으면 응답자 범위가 아직 밝혀지지 않아 restriction이 가리키는 제약이 설명되지 않는다.'),
  ],
  a:q('A publisher asked only subscribers who renewed why they valued its journal. Most cited the editorials. The survey therefore tells us little about ___. A. the reasons readers cancelled   B. what most respondents valued','빈칸의 기호와 근거를 쓰고 다른 선택지를 반박하세요.','A. 갱신한 사람만 조사해 해지 이유를 알기 어렵다.','only subscribers who renewed가 해지자를 제외한다. B는 Most cited the editorials가 이미 알려 준다. 근거와 반박을 모두 요구한다.'),
  b:q('A city questioned only cyclists still using a riverside path after a redesign. Most praised the lighting. The responses shed little light on ___. A. what most respondents praised   B. why others abandoned the path','빈칸의 기호와 근거를 쓰고 다른 선택지를 반박하세요.','B. 계속 이용하는 사람만 조사해 그만둔 사람의 사유를 알기 어렵다.','only cyclists still using이 제외 집단을 드러낸다. A는 Most praised the lighting에서 확인된다. 근거와 반박을 모두 요구한다.'),
  follow:'답을 맞혀도 제외 집단이나 다른 선택지의 반증이 없으면 근거 과제로 돌아간다.',
},
{
  id:36,title:'두 열을 함께 읽는 도표와 안내문',goal:'할인 조건과 단위를 함께 적용해 합계를 검산한다.',
  teach:'자체 모의 발췌 단원. Adult $8, child $5는 1인 요금이다. 성인 2명과 아동 1명은 8 × 2 + 5 = 21달러다. per person과 per group을 먼저 표시한다.',
  steps:[
    q('Museum · per visitor\nAdult $12 | Student $7','학생 3명과 성인 1명의 합계는 얼마입니까?','33달러','7 × 3 + 12이다. 인원 대신 요금 종류만 더하면 19달러가 된다.'),
    q('Workshop · $9 per student\nMaterials · $4 per group','학생 2명이 한 팀이면 재료비까지 얼마입니까?','22달러','9 × 2 + 4이다. 재료비를 두 번 붙인 26달러는 팀 단위를 놓친 답이다.'),
  ],
  a:q('Boat tour · prices in dollars\nAdult 14 | Child 8 | Booking fee 3 per group\nEach child gets $2 off on Mondays.','월요일 성인 1명과 아동 2명이 한 팀으로 낼 총액을 식과 함께 적으세요.','14 + (8 − 2) × 2 + 3 = 29달러','할인은 아동 두 명 각각, 예약비는 팀에 한 번 적용한다. 할인 한 번만 적용한 31달러는 틀린다.'),
  b:q('Art class · prices in dollars\nAdult 16 | Child 9 | Supply fee 4 per group\nEach child gets $3 off on Fridays.','금요일 성인 1명과 아동 2명이 한 팀으로 낼 총액을 식과 함께 적으세요.','16 + (9 − 3) × 2 + 4 = 32달러','할인은 아동 두 명 각각, 재료비는 팀당 한 번이다. 재료비를 세 번 더한 40달러는 틀린다.'),
  follow:'인원, 1인 할인, 팀당 비용을 각기 다른 줄에 쓰고 할인 전 금액에서 총 할인액을 빼는 방법으로 대조한다.',
},
{
  id:37,title:'방송을 듣고 바뀐 위치 찾기',goal:'한 번 듣고 최종 장소와 시각을 그림 배치에 연결한다.',
  teach:'자체 모의 발췌 단원. “Not the hall but the gym at two.”를 들으면 hall을 지우고 gym과 two를 한 쌍으로 적는다. 문항마다 보기 5초, 한 번 재생, 기록 10초로 진행한다.',
  steps:[
    q('Map · A Library / B Gym','방송에서 최종 장소의 기호를 적으세요.','B','instead가 앞의 도서관을 체육관으로 바꾼다.',{audio:'We planned to meet at the library. We will meet at the gym instead.'}),
    q('Schedule · A 2:15 / B 2:50','오후 출발 시각의 기호를 쓰세요.','A','fifteen은 15분이다. fifty와 끝소리를 구별한다.',{audio:'Our bus leaves at two fifteen this afternoon. Please be ready.'}),
  ],
  a:q('Hall map · A Stage / B Ticket desk / C East door','최종 만남 장소의 기호와 오후 시각을 적으세요.','C, 오후 3시 20분','매표소는 혼잡해 제외된다. 동문과 three twenty를 모두 맞혀야 한다.',{audio:'The ticket desk is too busy. Meet me at the east door instead, at three twenty this afternoon.',art:'왼쪽 A · 무대 | 중앙 B · 매표소 | 오른쪽 C · 동문'}),
  b:q('Park map · A Fountain / B West gate / C Café','최종 만남 장소의 기호와 오후 시각을 적으세요.','A, 오후 4시 10분','카페는 문을 닫았다. 분수와 four ten을 모두 맞혀야 한다.',{audio:'The café is closed. Meet me at the fountain instead, at four ten this afternoon.',art:'왼쪽 A · 분수 | 중앙 B · 서문 | 오른쪽 C · 카페'}),
  follow:'장소와 시각을 나누어 채점한다. 재생이 끊긴 문항은 듣기 결과에서 빼고 새 방송으로 다시 확인한다.',
},
{
  id:38,title:'자료의 출처와 변형의 경계',goal:'자체 원문과 변형문을 대조해 의미 보존 여부를 확인한다.',
  teach:'기출 분석법을 위한 자체 모의 발췌 단원. 실제 기출·연계 원문을 사용하지 않았다. “Some birds migrate.”를 “All birds migrate.”로 바꾸면 일부를 전체로 확대한다. 자료 코드와 판본을 먼저 맞춘다.',
  steps:[
    q('Own text S1 v1 · Some paths are closed.\nAdaptation S1 v2 · Every path is closed.','원문이 변형문의 주장을 반드시 보장합니까? 바뀐 표현을 인용하세요.','아니요. Some → Every','일부 폐쇄만으로 모든 길의 폐쇄를 확정할 수 없다. 실제로 모두 열렸다는 뜻도 아니다.'),
    q('Own text S2 v1 · Entry is free on Fridays.\nAdaptation S2 v2 · Visitors pay nothing to enter on Fridays.','요일과 입장료 조건을 각각 비교하세요.','같다. 두 문장 모두 금요일 입장료가 없다.','pay nothing to enter가 free와 대응한다. 다른 요일의 요금은 추측하지 않는다.'),
  ],
  a:q('Own text A7 v1 · The guide may cancel the walk in heavy rain.\nAdaptation A7 v2 · The guide always cancels the walk in heavy rain.','원문이 변형을 보장하는지 밝히고 변형의 행동 부분을 원문 의미에 맞게 영어로 고치세요.','보장하지 않는다. The guide may cancel the walk in heavy rain.','may는 가능성, always는 예외 없는 행동이다. 가능성과 폭우 조건을 모두 보존한 동등 표현도 허용한다.'),
  b:q('Own text B9 v1 · The ferry might stop running in thick fog.\nAdaptation B9 v2 · The ferry invariably stops running in thick fog.','원문이 변형을 보장하는지 밝히고 변형의 행동 부분을 원문 의미에 맞게 영어로 고치세요.','보장하지 않는다. The ferry might stop running in thick fog.','might의 가능성이 invariably로 확정됐다. 짙은 안개 조건과 가능성을 살린 동등 표현도 허용한다.'),
  follow:'원문과 수정문을 나란히 보존한다. 새 글에서는 수량·시간·확실성 가운데 달라진 요소를 먼저 분류한다.',
},
{
  id:39,title:'두 근거 사이에서 입장 세우기',goal:'서로 다른 지표를 통합하고 반론에 답하는 영어 발언을 구성한다.',
  teach:'대학 면접·논술용 자체 모의 발췌 단원. 특정 대학의 실제 전형이 아니다. “More visits do not necessarily mean more visitors.”처럼 지표가 증명하지 못하는 내용을 먼저 가린다.',
  steps:[
    q('A. The library recorded 80 visits. B. Some students returned several times.','방문 학생이 정확히 80명이었다고 결론지을 수 없는 이유를 쓰세요.','한 학생의 여러 방문이 별도로 집계될 수 있다.','visits는 횟수다. B에 반복 방문이 있으므로 고유 인원과 같다고 볼 수 없다.'),
    q('A. A new desk costs $40. B. Repairing the old desk costs $15 but takes a week.','수리를 권하되 단점도 인정하는 영어 한 문장을 말하세요.','Repair costs less, although it takes a week.','새 책상보다 낮은 비용과 대기 기간을 모두 반영한다. 수리비가 더 크다는 답은 제외한다.'),
  ],
  a:q('A. A covered bike rack costs $900 and holds 30 bikes. B. An open rack costs $600 and holds 40 bikes. Only the covered rack keeps bikes dry.','한 시설을 권하는 영어 두 문장을 쓰세요. 상대 대안의 장점 한 가지와 자료의 정확한 수치 한 가지를 넣으세요. 수치는 두 시설 중 어느 쪽을 설명할 때 써도 됩니다.','I recommend the open rack because it holds 40 bikes. The covered rack, however, keeps bikes dry.','권고, 수치, 상대 대안의 장점을 각 1점으로 본다. 수치는 어느 시설을 설명하든 대상과 단위가 맞으면 인정한다. 같은 문장에서 수치와 장점 점수를 모두 받을 수 있다. 반대 입장도 허용하되 두 시설의 용량을 바꾸면 수치 점수를 주지 않는다.'),
  b:q('A. A quiet study room costs $700 to equip and seats 12. B. A shared hall costs $500 to equip and seats 20. Only the study room blocks outside noise.','한 시설을 권하는 영어 두 문장을 쓰세요. 상대 대안의 장점 한 가지와 자료의 정확한 수치 한 가지를 넣으세요. 수치는 두 시설 중 어느 쪽을 설명할 때 써도 됩니다.','I recommend the quiet room because it blocks outside noise. The shared hall, however, seats 20 people.','권고, 수치, 상대 대안의 장점을 각 1점으로 본다. 수치는 어느 시설을 설명하든 대상과 단위가 맞으면 인정한다. 같은 문장에서 수치와 장점 점수를 모두 받을 수 있다. 어느 입장도 허용하며 홀에 방음 기능을 부여하면 해당 근거를 인정하지 않는다.'),
  follow:'교사 두 명이 독립 채점하고, 점수가 다르면 근거 문구를 대조한다. 다음 구두 답변에서는 반론부터 말해 본다.',
},
{
  id:40,title:'진단 기록지 · 순서가 바뀌어도',goal:'사건의 순서를 나타내는 말을 읽고 첫 시도와 도움 후 수행을 구분한다.',
  teach:'초등 고학년 이상 예시. “Wash your hands before lunch.”에서 먼저 하는 일은 손 씻기다. 먼저 답을 기록하고 나서 교사가 before를 짚어 준 뒤의 변화를 다른 칸에 남긴다.',
  steps:[
    q('Put on your shoes before you go outside.','먼저 할 일과 순서 단어를 찾으세요.','신발 신기, before','외출보다 신발을 신는 일이 앞선다. 문장 끝의 행동부터 고르지 않는다.'),
    q('After we draw the map, we color it.','먼저 하는 행동을 영어로 옮겨 적으세요.','draw the map','after가 이끄는 일이 먼저 일어난다. color it은 그다음이다.'),
  ],
  a:q('Before she opens the gate, Hana checks the lock.','어떤 행동이 먼저입니까? 영어 표현과 순서 단어를 쓰세요.','checks the lock, Before','문장 첫 부분에 나온 opens가 나중이다. 행동과 단어를 따로 표시하고 도움을 받은 답은 독립 답으로 세지 않는다.'),
  b:q('Before he starts the engine, Leo closes the door.','어떤 행동이 먼저입니까? 영어 표현과 순서 단어를 쓰세요.','closes the door, Before','엔진을 켜기 전에 문을 닫는다. starts는 나중이다. 순서 단어와 행동을 별도로 표시한다.'),
  follow:'A는 최초 확인, B는 별도 재검사로 한 번씩만 쓴다. 두 문항으로 학년이나 숙달을 확정하지 않는다.',
},
{
  id:41,title:'짧은 집중 교정 · 말한 사람 바꾸기',goal:'bring과 take를 말하는 사람의 위치에 따라 구별한다.',
  teach:'영어 기초 학습용. 화자가 지금 있는 곳으로 오면 bring, 그곳에서 다른 곳으로 보내면 take가 기본이다. 이 활동에서는 화자가 이동하지 않고 현재 위치를 기준으로 말한다.',
  steps:[
    q('I am in Room 2. Please come here and ___ your notebook with you.','bring과 take 중 화자 쪽 이동에 맞는 말을 고르세요.','bring','come here가 화자에게 오는 방향을 알려 준다. take는 여기서 밖으로 보내는 방향에 맞는다.'),
    q('We are at the desk. Please ___ this note from here to the office down the hall.','화자에게서 멀어지는 방향입니다. bring과 take 중 고르세요.','take','from here가 출발점이고 복도 끝 사무실이 목적지다. 화자 쪽으로 오는 bring과 구분한다.'),
  ],
  a:q('I am waiting at the picnic table. Please come over here and ___ the blanket with you.','화자의 현재 위치가 기준입니다. bring과 take 중 고르고 방향 단서를 인용하세요.','bring, come over here','담요가 화자가 있는 식탁으로 온다. 화자의 위치를 출발점으로 읽으면 방향이 뒤집힌다.'),
  b:q('I am staying at the tent. Please ___ these empty bottles away from here to the recycling bin.','화자의 현재 위치가 기준입니다. bring과 take 중 고르고 방향 단서를 인용하세요.','take, away from here','병이 텐트에서 멀어진다. 화자가 있는 곳으로 오는 이동이 아니다.'),
  follow:'틀렸다면 화자와 목적지를 두 점으로 그리고 화살표로 연결한다. 다음 날 처음 보는 장면에서 방향 오류가 되풀이되는지 확인한다.',
},
{
  id:42,title:'교사용 10분 수업 · 같은 질문, 두 분반',goal:'수량 표현의 오해를 발견하고 근거를 말하도록 돕는다.',
  teach:'도입 2분, 짝 활동 4분, 개별 확인 3분, 기록 1분. 교사가 “Does some mean all?”이라고 물으면 학생은 “Not necessarily.”라고 답하고 예를 든다. 기초반은 수를 표시하고 심화반은 반례를 설명한다.',
  steps:[
    q('Some cups are red. One cup is blue. No cup has two colors.','모든 컵이 빨갛습니까? 짝에게 근거를 알려 주세요.','아니다. 파란 컵 하나는 빨갛지 않다.','두 색인 컵이 없으므로 파란 컵은 반례다. some 자체만으로 전체가 아니라고 단정하지 않는다.'),
    q('Four of the six desks have lamps.','기초반은 램프가 없는 책상 수를, 심화반은 모든 책상에 램프가 있다는 말을 영어로 반박하세요.','2개. Two desks have no lamps.','전체 6개에서 4개를 뺀다. 4개를 없는 수로 바꾸지 않는다. 같은 뜻의 영어도 인정한다.'),
  ],
  a:q('Exactly seven of the ten players wore caps.','모두 모자를 썼다는 주장을 반박하세요. 쓰지 않은 인원과 영어 한 문장을 적으세요.','3명. Three players did not wear caps.','10에서 7을 뺀 수와 부정 표현에 각각 1점을 준다. Seven players did not wear caps는 수가 틀렸다.'),
  b:q('Exactly five of the nine hikers carried maps.','모두 지도를 가지고 다녔다는 주장을 반박하세요. 지도가 없던 인원과 영어 한 문장을 적으세요.','4명. Four hikers did not carry maps.','9에서 5를 뺀 수와 부정 표현에 각각 1점을 준다. 숫자 오류와 부정 누락을 구분한다.'),
  follow:'한 반에 A와 B를 번갈아 배부한다. 수 계산과 영어 부정 오류를 따로 기록한 뒤 다음 수업의 짝을 정한다.',
},
{
  id:43,title:'가정 활동지 · 큰 글씨로 읽는 위치',goal:'영어 위치 표현으로 물건을 놓고 보호자의 도움 여부를 기록한다.',
  teach:'보호자와 하는 기초 활동. “The toy is on the box.”를 읽고 장난감을 상자 위에 올린다. 글자를 확대하거나 문장만 대독해도 된다. 몸짓으로 위치를 알려 준 경우 따로 적는다.',
  steps:[
    q('Put the pencil in the box.','연필을 놓거나 ‘안’과 ‘위’ 중 하나를 말하세요.','안','in은 상자 안이다. 상자 뚜껑 위에 두면 on에 해당한다.'),
    q('Put the card under the book.','카드를 놓거나 ‘위’와 ‘아래’ 중 하나를 입력하세요.','아래','under는 책 아래다. 손으로 놓기 어려우면 음성이나 키보드 응답도 같은 기준으로 본다.'),
  ],
  a:q('The key is on the bag.','문장을 읽거나 들어 보세요. 열쇠는 가방의 ‘위’와 ‘아래’ 중 어디에 있습니까?','위','on은 가방의 겉면 위에 놓인 위치다. 아래는 under에 해당한다. 응답 방식은 점수에 반영하지 않는다.'),
  b:q('The coin is under the cup.','문장을 읽거나 들어 보세요. 동전은 컵의 ‘위’와 ‘아래’ 중 어디에 있습니까?','아래','under는 컵 아래를 가리킨다. 위는 on에 해당한다. 응답 방식은 점수에 반영하지 않는다.'),
  follow:'보호자는 첫 답을 기다린 후 대독, 확대, 정답 단서 제공을 구분해 기록한다. 단서를 준 답은 독립 수행으로 집계하지 않는다.',
},
{
  id:44,title:'해외 캠퍼스 영어 · 신청 조건 확인',goal:'영어 안내문에서 예외와 필수 조건을 찾아 정중한 확인 메일을 쓴다.',
  teach:'유학 준비용 자체 모의 발췌 단원. 공인시험의 공식 문항이나 점수 환산표가 아니다. “A permit is required unless you live on campus.”에서 교내 거주자는 예외다. “Could you confirm whether I need a permit?”으로 확인한다.',
  steps:[
    q('Students must register online unless they already have a library card.','도서관 카드를 이미 가진 학생도 이 규정에 따라 온라인 등록을 해야 합니까?','아니요. 기존 카드 소지자는 예외입니다.','unless 뒤가 예외 조건이다. 모든 학생에게 등록을 요구한다고 해석하지 않는다.'),
    q('The office accepts applications only through its website.','이메일 제출이 가능한지 정중하게 묻는 영어 문장을 쓰세요.','Could you confirm whether applications by email are accepted?','이메일 접수 가능 여부와 정중한 질문 형식을 확인한다. 안내문상 실제 접수 경로는 웹사이트뿐이다.'),
  ],
  a:q('All workshop participants must upload a photo by May 6. Students with a current campus ID are exempt from this photo requirement. You have a current campus ID.','사진 제출 의무를 판단하고 자신의 조건을 밝혀 영어 두 문장으로 담당자에게 확인하세요.','제출 면제. I have a current campus ID. Could you confirm that I am exempt from uploading a photo?','유효한 학생증과 사진 면제의 연결, 정중한 질문을 확인한다. 워크숍 전체 등록까지 면제된다고 확대하지 않는다.'),
  b:q('All field trip participants must submit a health form by June 4. Students with a valid sports clearance are exempt from this form requirement. You have a valid sports clearance.','건강 양식 제출 의무를 판단하고 자신의 조건을 밝혀 영어 두 문장으로 담당자에게 확인하세요.','제출 면제. I have a valid sports clearance. Could you confirm that I am exempt from submitting the health form?','유효한 운동 허가와 해당 양식 면제의 연결, 정중한 질문을 확인한다. 현장 학습 참가비 등은 언급되지 않았다.'),
  follow:'다른 응답도 예외 조건, 적용 대상, 정중한 확인의 세 요소로 판단한다. 공인 점수 예측에는 사용하지 않는다.',
},
]
