import type {Unit} from './types'

type Part=[question:string,answer:string,basis:string]
function activity(text:string,meaning:Part,word:Part,transfer:Part):Unit['a']{
 const parts=[meaning,word,transfer]
 const column=(key:0|1|2)=>parts.map((p,i)=>'①②③'[i]+' '+p[key]).join('\n')
 return {text,prompt:column(0),answer:column(1),why:column(2)}
}
function chapter(title:string,goal:string,teach:string,follow:string,...tasks:[Unit['a'],Unit['a'],Unit['a'],Unit['a']]):Unit{
 const [x,y,a,b]=tasks
 return {id:16,title,goal,teach,follow,steps:[x,y],a,b}
}

export function bridge05():Unit[]{
 return [
 chapter('05 · 작품을 만든 사람의 선택','재료나 행동의 목적을 글에서 찾고 문맥에 맞는 뜻을 골라 새 문장에서 목적을 나타내는 to를 쓴다.',
 '그림을 멀리서 보여 주려면 무엇을 바꾸겠어요? 작품을 만드는 사람은 보는 이가 무엇을 느낄지 생각하며 재료를 고릅니다. “I used thick lines to show the path.” 길을 잘 보이게 하려고 굵은 선을 썼습니다. thick은 선이 굵다는 뜻입니다. 같은 방식으로 사진을 보호하려는 행동은 I used a box to protect the photos.로 표현합니다.',
 '이틀 뒤 다른 재료 하나를 정해 고른 이유를 to 뒤에 붙입니다. 행동과 목적을 뒤바꾸면 실제로 한 일에 동그라미를 먼저 치고 왜 그랬을지 다시 묻습니다. 일주일 뒤 사물과 목적을 모두 바꿔 한 문장을 씁니다.',
 activity("I wanted to draw our street at night, but my yellow pencil hardly showed on white paper. My brother gave me a sheet of dark blue paper. I used it to make the lights stand out. Now the little windows looked bright, and I could even draw the light from a bike. I left most of the street empty. When my mother saw the picture, she pointed to the bike light first and asked who was riding home.",
 ['화자가 짙은 파란색 종이를 쓴 목적을 한국어로 쓰고 그 목적이 담긴 문장을 영어로 인용하세요.','불빛이 눈에 띄게 하려고. / I used it to make the lights stand out.','it은 앞 문장에 나온 짙은 파란색 종이를 가리킨다. 종이를 받은 사실만 쓰지 말고 불빛에 주려던 효과와 해당 문장을 함께 제시한다.'],
 ['stand out은 여기서 무엇을 뜻하나요? 그림을 본 어머니의 행동과 연결해 한국어로 답하세요.','눈에 띄다. 어머니가 자전거 불빛을 먼저 가리켰다.','밖에 서 있다는 장소의 뜻이 아니다. 불빛이 먼저 시선을 끌었다는 설명을 인정한다.'],
 ['“별을 보여 주려고 검은 천을 썼다”가 되도록 I used black cloth ___ the stars.의 빈칸에 show와 to를 배열하고 문장 전체를 쓰세요.','I used black cloth to show the stars.','목적은 to show로 표현한다. showed처럼 과거형을 쓰지 않으며 주어진 재료와 대상을 유지한다.']),
 activity("Our art class made a paper bird with wings that could move. At first we joined the wings to the body with glue. They stayed flat against the body, even when we pulled the string. So we took the wings off and made small holes in them. We put pins through the holes to let the wings turn. This time the bird lifted both wings when we pulled the string. We painted the pins the same color as the paper feathers.",
 ['날개가 돌아가게 하려고 구멍에 무엇을 넣었나요? 한국어로 답하고 행동과 목적이 함께 나오는 영어 문장을 옮기세요.','핀. / We put pins through the holes to let the wings turn.','처음에는 풀로 붙여 날개가 고정되었다. 두 번째 방법의 도구와 그 목적을 보여 주는 문장이 필요하다.'],
 ['joined는 여기서 “가입했다”와 “연결했다” 중 어느 뜻인가요? 연결되는 두 부분도 쓰세요.','연결했다. 날개와 몸통.','풀을 이용해 날개를 몸통에 붙였다. 사람의 모임에 들어가는 상황이 아니다.'],
 ['“사진을 벽에 붙이려고 테이프를 샀다”를 완성하세요. We bought tape ___ the photo on the wall.에 stick을 to와 함께 넣어 전체 문장을 쓰세요.','We bought tape to stick the photo on the wall.','테이프를 산 목적이므로 to 다음에는 stick의 원형을 쓴다. bought는 과거형 그대로 둔다.']),
 activity("At the end of our concert, we wanted the audience to hear a train moving away. Nobody had a recording of a train. We tried playing the same short tune on our drums again and again. The sound stayed in one place. Then we carried the drums down the hall to make the music grow softer. My little cousin closed his eyes during the song. Later he told me that he could almost see the last car leaving the station.",
 ['연주자들이 복도를 따라 북을 들고 간 목적을 한국어로 쓰고 해당 영어 문장을 인용하세요.','음악 소리가 점점 작아지게 하려고. / Then we carried the drums down the hall to make the music grow softer.','기차가 멀어지는 장면을 소리로 만들려 했다. 이동 자체와 음량 변화가 함께 있는 문장을 고른다.'],
 ['last car의 car는 어떤 교통수단의 한 부분인가요? 앞부분에 나온 영어 낱말 하나를 근거로 쓰세요.','기차의 한 칸. / train','역을 떠나는 마지막 칸을 가리킨다. 도로 위 승용차로 해석하면 처음 설정한 소리와 맞지 않는다.'],
 ['“목소리를 녹음하려고 전화기를 사용했다”가 되도록 I used my phone ___ my voice.에 record와 to를 넣어 전체 문장을 쓰세요.','I used my phone to record my voice.','행동을 나타내는 used 다음에 목적은 to record로 표현한다. recording만 넣으면 요구한 구조가 아니다.']),
 activity("For a picture of a winter tree, I cut long strips from an old newspaper. The black letters on the strips looked like little marks on a tree. I made the thick trunk first. I tore the ends of the strips to make thin branches. A few pieces fell across the white paper, and they looked like leaves on snow. I liked that part so much that I left the pieces where they fell and added a little glue.",
 ['종이 띠 끝을 찢은 까닭을 한국어로 쓰고 그 행동의 목적을 밝힌 영어 한 문장을 옮기세요.','가는 나뭇가지를 만들려고. / I tore the ends of the strips to make thin branches.','나뭇잎처럼 보인 조각은 우연히 떨어졌다. 의도한 결과인 가는 가지와 해당 문장을 함께 확인한다.'],
 ['trunk가 여기서 큰 가방인지 나무 몸통인지 고르고 판단에 도움을 준 그림 속 다른 나무 부분 하나를 적으세요.','나무 몸통. 나뭇가지 또는 잎.','겨울나무를 표현하며 가지와 잎도 만들었다. 나무의 일부라는 맥락을 제시하면 된다.'],
 ['“꽃을 만들려고 종이를 접었다”가 되도록 I folded paper ___ flowers.의 빈칸에 to와 make를 넣고 전체 문장을 쓰세요.','I folded paper to make flowers.','종이를 접은 목적이 to make flowers다. made는 to 다음에 올 수 없다.'])),
 chapter('06 · 여행의 순서 읽기','여행 중 두 사건의 순서를 확인하고 장소에 따라 달라지는 낱말의 뜻을 파악해 before와 after로 같은 순서를 표현한다.',
 '기차를 타기 전과 탄 뒤에 하는 일은 어떻게 다를까요? 여행 기록은 나중에 한 일을 먼저 적기도 합니다. “After I crossed the bridge, I took a photo.” 먼저 다리를 건넜습니다. 여기서 crossed는 건넜다는 뜻입니다. 순서를 지키면 I crossed the bridge before I took a photo.로 바꿀 수 있습니다.',
 '사흘 뒤 교통수단을 하나 바꿔 두 행동을 시간선에 표시합니다. 접속사 뒤 사건을 늘 먼저 놓는다면 before 뒤 사건은 나중임을 화살표로 보입니다. 다음 주에는 두 문장을 서로 바꿔 설명합니다.',
 activity("Our boat reached the island just as the sun came out. Before we left the boat, a sailor gave each of us a small map. A green line on it led from the beach to a quiet village. My sister and I followed the line and found a shop selling warm bread. At the shop we met the sailor again. He asked us to turn the map over. On the back was a drawing of his family making bread together.",
 ['배에서 내리기 전에 받은 물건은 무엇인가요? 한국어로 쓰고 선후 관계를 보여 주는 영어 문장을 인용하세요.','작은 지도. / Before we left the boat, a sailor gave each of us a small map.','지도를 먼저 받은 뒤 하선했다. 섬에 도착한 때와 배에서 내린 때를 구별한다.'],
 ['back은 여기서 누구의 등인가요, 물건의 뒷면인가요? 어느 대상인지까지 쓰세요.','지도의 뒷면.','선원이 지도를 뒤집으라고 했다. 사람의 신체 부위로 읽으면 뒤집으라는 지시와 맞지 않는다.'],
 ['표를 산 뒤 배에 탔습니다. I bought a ticket. I got on the boat.를 After I로 시작하는 영어 한 문장으로 합치세요.','After I bought a ticket, I got on the boat.','After 뒤에는 먼저 한 표 구매를 둔다. 두 과거형을 모두 유지한다.']),
 activity("The hill above our hotel looked close enough for a short walk. We started up the path after we filled our water bottles. At the first bend, the path turned away from the hill and went deep into the woods. My father checked the hotel guide and found a note about a longer but easier way to the top. We were on that route. By the time we reached the top, we had finished every drop of water.",
 ['물을 담는 일과 길을 오르는 일 중 무엇이 먼저였나요? 한국어로 답하고 해당 영어 문장을 옮기세요.','물병에 물을 담는 일. / We started up the path after we filled our water bottles.','문장에 뒤늦게 나오는 after절의 사건이 시간상 먼저다. 물을 다 마신 때와 구분한다.'],
 ['bend는 길의 어떤 부분인가요? 바로 뒤에 나오는 길의 변화도 한국어로 쓰세요.','길이 굽은 곳. 길이 언덕에서 멀어지는 쪽으로 돌아 숲으로 들어갔다.','길이 방향을 바꾸는 지점이다. 몸을 구부리는 행동으로 해석하지 않는다.'],
 ['짐을 싼 뒤 택시를 불렀습니다. We packed our bags. We called a taxi.를 We packed로 시작해 before로 이으세요.','We packed our bags before we called a taxi.','before 뒤에 나중 사건인 택시를 부른 일을 둔다. 사건과 동사 형태를 유지한다.']),
 activity("On our last morning in the city, the train station was full of people. I watched our bags while Dad looked for the right platform. He came back with a smile and a paper cup of tea. We checked the number on the board before we went downstairs. The train was already there, but we still had time to visit a book stand. Dad chose a travel book about our next stop, and I picked a comic for the ride.",
 ['아래층으로 내려가기 직전에 무엇을 확인했나요? 한국어로 답하고 순서를 보여 주는 영어 문장을 옮기세요.','안내판의 번호. / We checked the number on the board before we went downstairs.','번호를 확인하고 아래층으로 내려갔다. 서점에 들른 것은 그보다 뒤다.'],
 ['watched는 가방을 구경했다는 뜻인가요, 지켰다는 뜻인가요? 아빠의 행동을 근거로 쓰세요.','지켰다. 아빠가 승강장을 찾으러 갔다.','아빠가 자리를 비운 동안 짐을 맡아 보았다는 상황이다.'],
 ['먼저 방을 찾고 그 뒤 문을 열었습니다. We found the room. We opened the door.를 We opened로 시작해 after로 이으세요.','We opened the door after we found the room.','먼저 방을 찾았으므로 그 사건을 after 뒤에 둔다. 앞에 나온 사건이 더 늦다.']),
 activity("I wanted a picture of the old tower before dark. My aunt knew a place across the river where we could see the whole tower. After we crossed the river, we climbed a short set of stone steps. The view from the top was lovely, but a tall tree covered part of the tower. I moved a little to the left. Now I could see the whole building between two branches. My aunt held my bag while I took the picture.",
 ['돌계단을 오르기 전에 건넌 곳은 어디인가요? 한국어로 쓰고 해당 사건 두 가지가 담긴 문장을 영어로 인용하세요.','강. / After we crossed the river, we climbed a short set of stone steps.','강을 먼저 건너고 계단을 올랐다. 나무를 피해 옆으로 움직인 일은 나중이다.'],
 ['view는 여기서 의견과 경치 중 어느 뜻인가요? 어디에서 본 것인지도 적으세요.','경치. 돌계단 위에서 보았다.','높은 곳에서 탑과 나무가 보이는 장면이다. 사람의 의견을 전하는 내용이 아니다.'],
 ['우리는 사진을 찍고 공원을 떠났습니다. We took pictures. We left the park.를 Before we로 시작하는 한 문장으로 합치세요.','Before we left the park, we took pictures.','Before 뒤에는 나중에 한 행동인 공원 떠나기를 놓고 찍었다는 동작은 주절에 둔다.'])),
 chapter('07 · 동네를 움직이는 사람들','누가 어떤 도움을 주는지 근거로 확인하고 문맥 속 역할을 파악해 사람을 설명하는 주격 관계대명사 who를 사용한다.',
 '동네에서 길을 잃었을 때 누구에게 물어보겠어요? 하는 일을 덧붙이면 필요한 사람을 찾기 쉽습니다. “A man who wears a badge can help.” 표지를 단 사람이 도와줄 수 있습니다. wears는 여기서 몸에 단다는 뜻입니다. A girl sings. She lives next door.에서 같은 사람을 연결하면 A girl who lives next door sings.가 됩니다.',
 '이틀 뒤 사람의 이름을 가리고 역할만 읽어 봅니다. who 뒤에 he나 they를 되풀이하면 두 문장에서 같은 사람을 표시하고 두 번째 주어 자리를 who가 맡는지 확인합니다. 다음 주에는 설명하는 사람이 여러 명인 문장으로 바꿉니다.',
 activity("Our street has a little library inside an old school bus. The driver who used to take us to school now reads stories there on Friday afternoons. Children sit on the front seats, and parents wait near the back door. Last week the driver read a story about a bus that wanted to fly. When he got to the part about the clouds, he asked us to look up. Someone had painted a blue sky on the ceiling.",
 ['금요일 오후에 이야기를 읽어 주는 사람의 예전 일은 무엇인가요? 한국어로 쓰고 두 역할을 담은 영어 문장을 인용하세요.','아이들을 학교로 데려다주는 운전기사였다. / The driver who used to take us to school now reads stories there on Friday afternoons.','지금 이야기를 읽는 일과 과거 통학 운전을 모두 담은 문장을 고른다. 천장에 그림을 그린 사람은 밝혀지지 않았다.'],
 ['part는 여기서 버스 부품과 이야기의 대목 중 무엇인가요? 그 부분의 소재도 쓰세요.','이야기의 대목. 구름이 나오는 부분이다.','낭독 도중 구름에 관한 내용에 이르렀다. 버스 부품을 고치는 상황은 없다.'],
 ['The baker knows my name. He sells bread here.를 The baker who로 시작하는 한 문장으로 합치세요. 첫 문장의 동사를 주절에 두세요.','The baker who sells bread here knows my name.','who가 He를 대신한다. 한 사람을 설명하므로 sells와 knows 모두 단수형이다.']),
 activity("On rainy days, the steps outside our town hall can be hard to see. A group of students asked people who visit the building often for ideas. An old woman suggested a bright line along the edge of each step. A painter from our street offered to do the work for free. The students cleaned the steps and the painter added yellow lines. On the next wet morning, the woman smiled and said she could see every step clearly.",
 ['계단 가장자리에 밝은 선을 넣자고 제안한 사람은 누구인가요? 한국어로 쓰고 제안이 담긴 문장을 인용하세요.','나이 든 여성. / An old woman suggested a bright line along the edge of each step.','아이디어를 낸 사람과 실제로 선을 칠한 사람을 구분한다. 선을 칠한 사람은 화가 또는 페인트공이다.'],
 ['for free는 무슨 뜻인가요? 누가 어떤 일을 그렇게 하겠다고 했는지도 쓰세요.','무료로. 동네의 페인트공이 선을 칠해 주겠다고 했다.','작업에 대한 돈을 받지 않는다는 뜻이다. 시간이 남는다는 뜻으로 해석하지 않는다.'],
 ['We thanked the students. They cleaned the yard.를 We thanked로 시작하고 who를 써서 한 문장으로 합치세요.','We thanked the students who cleaned the yard.','students 뒤의 who가 They를 대신한다. 감사한 쪽은 우리이고 청소한 쪽은 학생들이다.']),
 activity("A new family moved into the flat above ours in June. The twins who live there love soccer, but they did not know where to play. I drew a map of the fields near our home. My friend put a ball next to each field where children could play without paying. We gave the map to the twins at dinner. On Saturday they invited us to join them at a field beside the river. We played until lunch.",
 ['지도에 공 표시를 더한 사람은 누구인가요? 한국어로 답하고 표시의 의미까지 담긴 영어 문장을 옮기세요.','화자의 친구. / My friend put a ball next to each field where children could play without paying.','화자는 지도를 그렸고 친구가 무료로 놀 수 있는 곳을 표시했다. 두 역할을 혼동하지 않는다.'],
 ['flat은 평평하다는 뜻인가요, 주거 공간인가요? 어느 가족이 그곳에 살게 되었나요?','주거 공간인 아파트 한 집. 쌍둥이가 있는 새 가족이다.','위층에 이사 왔다는 말과 그곳에 사는 쌍둥이라는 표현으로 알 수 있다.'],
 ['The boys play tennis. They live upstairs.를 The boys who로 시작하는 한 문장으로 합치고 운동을 주절에 두세요.','The boys who live upstairs play tennis.','who 뒤에 They를 또 쓰지 않는다. boys가 복수이므로 live와 play에 s를 붙이지 않는다.']),
 activity("The woman who runs the corner store keeps a small shelf near the door. Neighbors leave clean jars there instead of throwing them away. Anyone can take a jar home without buying anything. I took a tall one for my brushes last month. Yesterday I noticed that the shelf was empty. I washed three jam jars at home and carried them over. A boy picked one up right away and told me he needed a home for his marbles.",
 ['남자아이가 병을 가져간 목적은 무엇인가요? 한국어로 쓰고 그 이유가 드러나는 영어 문장을 옮기세요.','구슬을 담아 두려고. / A boy picked one up right away and told me he needed a home for his marbles.','붓을 담은 사람은 화자다. 아이가 말한 구슬 보관 용도와 마지막 문장을 함께 제시한다.'],
 ['runs는 달린다는 뜻인가요, 운영한다는 뜻인가요? 이 동작의 대상을 영어로 쓰세요.','운영한다. / the corner store','가게가 목적어이므로 가게를 맡아 꾸려 간다는 뜻이다.'],
 ['I met a woman. She runs a farm.을 I met으로 시작해 who를 넣은 한 문장으로 합치세요.','I met a woman who runs a farm.','who가 한 여성을 받으므로 runs를 유지한다. 만난 것은 과거지만 농장 운영은 현재라는 점도 보존한다.'])),
 chapter('08 · 운동에서 달라진 한 가지','연습 조건을 바꾼 뒤의 차이를 근거로 읽고 문맥 어휘를 풀이하며 두 대상을 비교급과 than으로 비교한다.',
 '운동을 연습할 때 어떤 점이 지난번보다 나아졌나요? “My second jump was longer than my first jump.” 두 번째 점프의 거리가 더 길었습니다. jump는 여기서 한 번의 뛰기를 뜻합니다. 두 줄의 길이를 비교할 때는 The blue rope is shorter than the red rope.처럼 비교급 다음에 than과 기준 대상을 붙입니다.',
 '사흘 뒤 바뀐 점과 그대로인 점을 각각 한 칸에 적습니다. 비교 방향을 틀리면 어느 쪽이 더 큰지 손가락으로 짚고 그 대상을 주어로 옮깁니다. 일주일 뒤 비교 기준을 바꿔 반대 뜻의 형용사로 다시 씁니다.',
 activity("I took two balls to the park to practice throwing. The first ball was heavier than the second one. I tried to hit a paper star on the wall with each ball. The heavy ball fell short of the wall, but the light one flew past the star. My sister told me to use less power with the light ball. On my next try it hit the star in the middle. I drew a smile on the star.",
 ['처음에 벽까지 닿지 못한 공은 무거운 공과 가벼운 공 중 어느 쪽인가요? 한국어로 답하고 두 공의 결과를 보여 주는 문장을 인용하세요.','무거운 공. / The heavy ball fell short of the wall, but the light one flew past the star.','처음 던진 결과와 다음 시도의 성공을 나눈다. 첫 결과 두 가지가 모두 들어간 문장을 찾는다.'],
 ['fell short of the wall은 공이 어디까지 갔다는 뜻인가요? 한국어로 쓰세요.','벽에 못 미쳐 떨어졌다.','공이 벽을 맞고 떨어진 것이 아니라 필요한 거리에 이르지 못한 것이다.'],
 ['“내 가방은 네 가방보다 무겁다”가 되도록 My bag is ___ yours.에 heavy의 비교급과 than을 넣고 전체 문장을 쓰세요.','My bag is heavier than yours.','heavy의 y를 i로 바꾼 뒤 er를 붙인다. 내 가방이 비교급 앞의 주어다.']),
 activity("At the ice rink I spent most of my first lesson holding the wall. My feet moved apart every time I tried to turn. My coach drew a small circle on the ice and asked me to follow it slowly. A wide turn was easier than a sharp turn for me. Soon I could skate around a bigger circle without touching the wall. I still needed help to stop, so we saved that skill for the next lesson.",
 ['화자가 다음 수업으로 미룬 기술은 무엇인가요? 한국어로 쓰고 이유를 담은 영어 문장을 옮기세요.','멈추기. / I still needed help to stop, so we saved that skill for the next lesson.','벽 없이 돌 수 있게 되었어도 멈추는 데는 도움이 필요했다. 멈추기가 뒤로 미뤄졌다.'],
 ['sharp는 여기서 날카로운 물건을 뜻하나요, 방향을 급하게 바꾸는 것을 뜻하나요? 대조되는 형용사를 영어로 쓰세요.','급하게 방향을 바꾸는 것. / wide','큰 곡선을 그리는 회전과 급하게 꺾는 회전을 비교한다. 스케이트 날의 상태가 아니다.'],
 ['“걷기는 달리기보다 쉽다”가 되도록 Walking is ___ running.에 easy의 비교급과 than을 넣어 문장 전체를 쓰세요.','Walking is easier than running.','easy의 끝을 ier로 바꾸고 than 뒤에는 비교 기준인 running을 둔다.']),
 activity("Our coach set up a row of orange cones for our morning bike practice. We rode between them without putting our feet down. The first gap was wider than the last one. I touched the last cone with my shoe on every ride. Then I stopped looking down at my feet and looked ahead at the path instead. This time I passed the last cone without touching it. My friend asked me to show her where I was looking.",
 ['마지막 시도에서 화자는 발 대신 어디를 보았나요? 한국어로 답하고 시선의 변화가 나온 문장을 인용하세요.','앞쪽 길. / Then I stopped looking down at my feet and looked ahead at the path instead.','마지막 원뿔을 건드리지 않았다는 결과보다 시선이 어떻게 바뀌었는지를 직접 보여 주는 문장을 쓴다.'],
 ['gap은 이 연습에서 어떤 두 물체 사이의 공간을 뜻하나요? 한국어로 쓰세요.','서로 이웃한 두 원뿔 사이의 간격.','원뿔 사이로 자전거를 타는 활동이다. 두 사람의 실력 차이를 말하지 않는다.'],
 ['“이 길은 저 길보다 넓다”가 되도록 This road is ___ that road.에 wide의 비교급과 than을 넣어 문장 전체를 쓰세요.','This road is wider than that road.','wide는 e로 끝나므로 r만 덧붙여 wider가 된다. 넓은 쪽이 this road다.']),
 activity("We tried two ways to pass a ball in our team game. First we stood in a straight line and turned to pass it to the next player. Then we stood in a circle and faced the center. The second way was faster than the first. In the circle I could see the ball coming and get my hands ready. We agreed to use the circle again on Friday, but this time we would pass the ball the other way around.",
 ['어떤 대형에서 공을 미리 보고 손을 준비할 수 있었나요? 한국어로 답하고 근거 문장을 영어로 옮기세요.','원형 대형. / In the circle I could see the ball coming and get my hands ready.','두 번째 방법이 빠르다는 문장만으로는 손을 준비한 이유가 드러나지 않는다. 원 안에서 공을 본 문장이 근거다.'],
 ['the other way around는 다음번에 대형과 공을 돌리는 방향 중 무엇을 어떻게 바꾼다는 뜻인가요?','원형은 유지하고 공을 반대 방향으로 돌린다.','원을 다시 쓰기로 했으므로 일렬로 돌아가는 뜻이 아니다. 공을 전달하는 방향만 바뀐다.'],
 ['“우리 팀은 작년보다 더 빠르다”가 되도록 Our team is ___ it was last year.에 fast의 비교급과 than을 넣고 전체 문장을 쓰세요.','Our team is faster than it was last year.','fast에 er를 붙이고 than 뒤에 작년의 상태를 나타내는 절을 둔다. more faster는 인정하지 않는다.']))
 ]
}
