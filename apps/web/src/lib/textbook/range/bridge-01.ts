import type {Unit} from './types'
type Task=Unit['a']
type Part=[string,string,string]
const compose=(parts:Part[],i:number)=>parts.map((p,k)=>'①②③'[k]+' '+p[i]).join('\n')
function task(text:string,reading:Part,vocab:Part,grammar:Part):Task{
 const parts=[reading,vocab,grammar]
 return {text,prompt:compose(parts,0),answer:compose(parts,1),why:compose(parts,2)}
}
function lesson(title:string,goal:string,teach:string,items:[Task,Task,Task,Task],follow:string):Unit{
 return {id:16,title,goal,teach,steps:items.slice(0,2),a:items[2],b:items[3],follow}
}
export function bridge01():Unit[]{
 return [
 lesson('학교 · 달라진 하루','학교에서 생긴 문제와 해결 방법을 연결하고, 문맥 속 낱말을 풀이한 뒤 새 문장을 과거형으로 바꾼다.',
 '학교에서 평소와 다른 일이 생기면 무엇부터 확인하나요? usually는 평소, yesterday는 지난 일을 가리킵니다. “I usually take the stairs. Yesterday I took the lift. My leg hurt.” 다리가 아파 이동 방법을 바꿨습니다. stairs와 대비되는 lift는 승강기입니다. take가 took으로 바뀌듯 새 문장 I go home.도 어제 일로 쓰면 I went home yesterday.입니다. 매 과제는 내용과 근거 각 1점, 문맥 뜻 1점, 새 문장의 정확한 변환 1점입니다. 뜻이 같은 우리말은 인정합니다.',[
 task('The big clock above our classroom door stopped during lunch yesterday. We had a short quiz after lunch, and nobody knew how much time was left. Amy took a small timer out of her pencil case. The teacher put it on a tall box so everyone could see it. When the timer rang, we all put down our pencils. The clock on the wall still showed twelve, but we finished the quiz on time.',
 ['선생님은 타이머를 어디에 놓았나요? 그 목적을 나타내는 영어 구절도 쓰세요.','높은 상자 위 / so everyone could see it','높은 상자 위라는 위치와 모두가 볼 수 있게 했다는 구절을 각각 확인합니다. 필통은 처음 꺼낸 곳입니다.'],
 ['글에서 left는 퀴즈 시간에 관해 어떤 뜻인가요?','남아 있는','how much time과 함께 남은 시간을 묻습니다. 방향을 뜻하는 왼쪽은 맞지 않습니다.'],
 ['Amy takes a book to school.을 Yesterday로 시작하는 과거 문장으로 바꾸세요.','Yesterday Amy took a book to school.','takes를 took으로 바꾸고 나머지 정보를 유지합니다. taked는 불규칙 변화를 놓친 형태입니다.']),
 task('On the day of the school concert in early spring, a strong wind blew our welcome sign off the gate. We found it under a tree with a long tear down the middle. There was no time to paint another sign. Our art teacher brought some wide tape, and we fixed the back of the sign with it. From the front, the words looked fine. We hung it inside the glass doors this time.',
 ['새 표지판을 만들지 않은 이유를 쓰고, 실제로 수리에 쓴 물건을 본문에서 영어로 찾으세요.','새로 그릴 시간이 없어서 / wide tape','시간 부족과 폭이 넓은 테이프가 모두 필요합니다. 바람은 표지판이 떨어진 원인입니다.'],
 ['tear는 여기서 표지판에 생긴 어떤 흔적인가요?','찢어진 자국','가운데가 길게 갈라져 뒤에 테이프를 붙였습니다. 눈물이라는 뜻은 어울리지 않습니다.'],
 ['We find a seat near the door.를 find만 바꾸어 지난 일로 쓰세요.','We found a seat near the door.','find의 과거형은 found입니다. near the door는 장소 정보이므로 그대로 남깁니다.']),
 task('I carried a heavy blue bag of library books to school on Tuesday. At the library door, I saw a note saying the room was closed for a meeting. The books were due that day. Then I noticed a narrow opening in the wall beside the door. A picture above it showed a hand dropping a book inside. I slipped my books through the opening and went to class with an empty bag.',
 ['글쓴이는 닫힌 도서관에 어떻게 책을 돌려줬나요? 방법을 알려 준 그림의 내용을 덧붙이세요.','벽의 틈으로 책을 넣었다. / 손이 책을 안으로 떨어뜨리는 그림','반납 행동과 그림 속 손의 동작을 각각 확인합니다. 문에 붙은 안내문은 회의로 닫았다는 내용입니다.'],
 ['due가 가리키는 그날의 약속은 무엇인가요?','책을 반납해야 하는 날이었다.','빌린 책을 그날 돌려줘야 했다는 기한의 뜻입니다. 책을 빌린 날과 다릅니다.'],
 ['I see a bird outside.를 동사만 과거형으로 바꾸어 다시 쓰세요.','I saw a bird outside.','see를 saw로 바꾸고 목적어와 장소를 남겨야 합니다. seen만 쓰면 문장이 완성되지 않습니다.']),
 task('The new student in our class wanted to try the science club. On Friday he went to the science room, but the club was not there. I checked the notice on the board near our classroom door. The group had a special meeting in the garden to look for insects. I drew a quick map on the back of his notebook. He followed the path on my map and reached the group before the meeting began.',
 ['금요일에 동아리가 모인 곳과 그곳에서 하려던 일을 쓰세요.','정원 / 곤충 찾기','특별 모임의 장소 in the garden과 목적 to look for insects가 근거입니다. 과학실은 처음 찾아간 곳입니다.'],
 ['board는 이 글에서 어떤 용도로 쓰는 물건인가요?','안내문을 붙이는 게시판','notice를 확인하는 장소입니다. 지도는 게시판이 아니라 공책에 그렸습니다.'],
 ['He goes to the gym after lunch.를 동사만 바꾸어 과거 문장으로 쓰세요.','He went to the gym after lunch.','goes의 과거형은 went입니다. 주어가 한 명이어도 went에 s를 붙이지 않습니다.'])
 ],'이틀 뒤 글을 가리고 각 이야기의 처음 문제와 마지막 행동을 연결하세요. 근거가 틀렸다면 위치와 목적을 따로 표시하고, 동사만 틀렸다면 원형과 과거형을 짝지어 새 문장을 만드세요.'),
 lesson('자연 · 관찰한 까닭 말하기','자연 관찰에서 행동의 까닭을 찾고 주변 단서로 낱말 뜻을 짚은 뒤 because로 이유를 연결한다.',
 '산책 도중 멈춰 선 적이 있나요? “We stopped. A frog was on the path.” 개구리가 길 위에 있어서 멈췄습니다. on과 stopped를 보면 path는 지나는 길입니다. 두 사실을 We stopped because a frog was on the path.로 잇습니다. 결과를 먼저 쓰고 because 뒤에 이유의 주어와 동사를 둡니다. 내용과 근거 각 1점, 어휘 1점, 두 절을 올바르게 연결하면 1점입니다.',[
 task('A small brown bird flew past our window with a piece of grass in its mouth. My little brother wanted to follow it into the bushes. I asked him to stay on the porch because I did not want to scare the bird. We sat behind a flower pot and waited. Soon the bird came back with another piece of grass. This time we could see the start of a nest between two branches.',
 ['글쓴이가 남동생에게 덤불로 가지 말고 어디에 머물라고 했나요? 이유가 드러난 영어 절을 because부터 쓰세요.','현관 앞 공간 / because I did not want to scare the bird','porch라는 위치와 새를 놀라게 하지 않으려는 이유를 나눠 확인합니다.'],
 ['branches는 둥지가 자리 잡은 무엇을 뜻하나요?','나뭇가지들','덤불에서 새가 둥지를 만드는 문맥이므로 가게의 지점이라는 뜻은 맞지 않습니다.'],
 ['We waited. The deer was near us.를 We waited because로 시작하는 한 문장으로 이으세요.','We waited because the deer was near us.','기다린 행동 뒤에 사슴이 가까웠다는 원인을 둡니다. because 뒤의 was도 필요합니다.']),
 task('A row of young plants grew beside the white wall outside our kitchen. The ones near the corner were taller than the rest. I thought they got more water, but my mother gave every plant the same amount. One afternoon I watched the shadow of the house move across the garden. The corner stayed bright long after the other plants were in the shade. I began to wonder if sunlight made the difference.',
 ['글쓴이가 처음 생각한 원인과 그 생각을 다시 검토하게 한 물주기 정보를 쓰세요.','모퉁이 식물이 물을 더 받았다고 생각했다. / 실제로는 모두 같은 양을 받았다.','처음 가설은 물의 양입니다. 햇빛은 나중에 생각한 가능성이며 확정된 원인은 아닙니다.'],
 ['shade는 bright와 비교할 때 어떤 곳을 뜻하나요?','햇빛이 가려진 그늘','집의 그림자가 이동해 빛이 직접 닿지 않는 곳을 뜻합니다.'],
 ['The soil stayed wet. The sun never reached it.을 The soil stayed wet because로 시작해 이으세요.','The soil stayed wet because the sun never reached it.','흙이 젖어 있던 이유를 설명합니다. never를 빠뜨리면 반대의 원인이 됩니다.']),
 task('The beach looked empty when our class arrived at noon on a sunny Friday. I almost stepped on a tiny crab that was the same color as the sand. After that, I walked slowly and watched for movement instead of looking for bright colors. A pair of eyes rose above the sand near my shoe. Then a little claw came out. By standing still, I finally saw several more crabs moving around my feet.',
 ['글쓴이가 색깔 대신 무엇을 살폈나요? 처음 만난 게의 특징을 근거로 이유를 설명하세요.','움직임 / 게가 모래와 같은 색이라서','watched for movement와 the same color as the sand를 함께 이해해야 합니다. 해변에 게가 없었던 것은 아닙니다.'],
 ['claw는 게의 어떤 신체 부위인가요?','집게발','눈이 나온 뒤 모래 위로 내민 게의 집게를 말합니다. 발 전체가 아니라 물체를 집는 부분입니다.'],
 ['두 문장을 because로 이으세요. I missed the moth. Its wings matched the wall. 결과부터 쓰세요.','I missed the moth because its wings matched the wall.','나방을 놓친 결과 뒤에 날개가 벽 색과 비슷했다는 원인을 연결합니다. its는 날개의 주인을 나타냅니다.']),
 task('We planned to count stars from the hill behind our town on a clear night in July. At the top, a bright lamp near a picnic table made it hard to see the sky clearly. My friend held a large book above her eyes to block the light. I moved behind a tree for the same reason. From there I could see a line of faint stars that I had missed a few minutes earlier.',
 ['친구와 글쓴이가 각각 한 행동을 쓰고 두 행동의 공통 목적을 밝히세요.','친구는 책을 눈 위로 들고 글쓴이는 나무 뒤로 갔다. / 밝은 등불을 가리려고','두 행동을 모두 맞히면 내용 1점, block the light로 확인되는 목적을 맞히면 근거 1점입니다.'],
 ['faint는 별의 밝기를 어떻게 묘사하나요?','희미한','밝은 등 뒤에서 잘 보이지 않던 약한 빛입니다. 별이 사라졌다는 뜻은 아닙니다.'],
 ['We chose a dark field. The street lights were too bright.를 We chose로 시작하고 because를 넣어 연결하세요.','We chose a dark field because the street lights were too bright.','어두운 곳을 택한 것이 결과입니다. 이유를 나타내는 절에서 lights와 were를 함께 유지합니다.'])
 ],'다음 날 관찰한 행동과 이유를 서로 다른 쪽지에 써서 짝지으세요. 이유를 잘못 연결했다면 because 뒤만 다시 읽고, 어휘를 놓쳤다면 그 말과 대비되는 장면을 그려 보세요.'),
 lesson('취미 · 두 선택 비교하기','두 도구나 방법의 차이를 근거와 함께 읽고, 낱말의 문맥 뜻을 풀이한 뒤 비교급으로 새로운 차이를 표현한다.',
 '같은 일을 할 때 도구를 바꿔 본 적이 있나요? “My old brush left thick lines. The new brush is thinner than the old one.” 선을 그리는 brush는 붓입니다. thin은 끝의 n을 한 번 더 쓰고 er을 붙입니다. 무겁다는 heavy는 y를 i로 바꿔 heavier가 됩니다. 내용과 비교 근거에 각 1점, 어휘에 1점, 비교 대상과 형태가 모두 정확한 새 문장에 1점을 줍니다.',[
 task('For my first kite I used a long stick from the back of our yard. The paper looked beautiful, but the kite stayed on the ground even in a good wind. I kept the paper and replaced the stick with a thin piece of bamboo. The new frame was much lighter than the old one. On my next trip to the park, the kite rose above my head as soon as I started running.',
 ['연에서 그대로 둔 재료와 새 틀의 무게가 어떻게 달라졌는지 쓰세요.','종이는 그대로 썼다. / 새 틀이 더 가벼웠다.','kept the paper와 much lighter가 근거입니다. 새로 가져온 대나무를 그대로 둔 재료로 쓰면 안 됩니다.'],
 ['frame은 연의 어느 부분을 가리키나요?','종이를 받치는 뼈대','막대를 바꾸자 달라진 부분입니다. 그림을 넣는 액자와 구분합니다.'],
 ['두 번째 줄이 첫 번째 줄보다 더 길다는 뜻으로 The second string is ___ than the first one.의 빈칸에 long을 바꿔 넣으세요.','longer','long 뒤에 er을 붙입니다. than은 이미 주어졌으므로 빈칸에는 비교급 한 단어만 씁니다.']),
 task('My cousin and I like making music with things we find in the kitchen at home. We filled two glass bottles of the same size with different amounts of water. I blew across the top of each bottle. The one with more water made a higher sound than the other one. My cousin marked the water level on the glass with tape so we could make the same sounds again at our family concert.',
 ['두 병 중 더 높은 소리가 난 병은 어느 것인가요? 다음에 같은 소리를 내기 위해 사촌이 한 일도 적으세요.','물이 더 많은 병 / 병에 테이프로 물 높이를 표시했다.','두 병의 크기는 같습니다. 물의 양에 따른 소리 차이와 이를 다시 만들기 위한 표시를 구분합니다.'],
 ['level은 여기서 물의 어떤 상태를 나타내나요?','수면의 높이','테이프로 유리에 표시할 수 있는 물의 높이입니다. 연주 실력의 단계가 아닙니다.'],
 ['두 소리 중 북소리가 더 크다고 할 때 The drum is ___ than the bell.에 loud의 비교급을 쓰세요.','louder','loud에 er을 붙입니다. 높낮이인 higher 대신 소리의 크기를 나타내야 합니다.']),
 task('I used to carry a large wooden box of paints on every bike ride. When I stopped to draw, I spent a long time looking for the right colors. Last Sunday I took a small set with just a few colors. It was easier to find what I needed, and I had more time to paint the sunset. I even mixed red and yellow to get the orange I wanted for the clouds.',
 ['작은 물감 세트를 쓰자 그림을 그릴 시간이 늘어난 이유를 쓰고, 주황색을 만든 두 색을 적으세요.','필요한 색을 더 쉽게 찾았다. / 빨강과 노랑','색을 찾는 시간이 줄었다는 이유와 실제 섞은 두 색을 확인합니다. 주황색 물감이 처음부터 있었다는 답은 맞지 않습니다.'],
 ['set은 여기서 어떤 물건들의 묶음을 뜻하나요?','물감 한 묶음','들고 다니던 물감 상자를 대신한 여러 색 물감을 가리킵니다.'],
 ['첫 번째 곡이 두 번째 곡보다 쉽다는 뜻으로 The first song is ___ than the second one.에 easy를 바꾸어 넣으세요.','easier','자음 뒤의 y를 i로 바꾸고 er을 붙입니다. easyer는 인정하지 않습니다.']),
 task('Two of my favorite photos from last summer show a dog catching a ball. For the first picture I stood on the steps and held the camera near my face. For the second I sat on the grass with the camera close to the ground. The dog looked bigger in the second picture, and I could see the sky behind its ears. My sister picked that shot for the cover of our little photo book.',
 ['화자의 가족이 표지로 고른 사진에서 개가 어떻게 보였나요? 그 사진을 찍을 때 카메라를 어디에 뒀나요?','개가 더 크게 보였다. / 땅 가까이에 뒀다.','두 번째 사진의 bigger와 close to the ground가 근거입니다. 계단과 얼굴 앞은 첫 사진의 조건입니다.'],
 ['shot은 이 글에서 무엇을 가리키나요?','두 번째 사진','사진책 표지로 고른 촬영 결과물입니다. 공을 던지는 동작이라는 뜻은 문맥에 맞지 않습니다.'],
 ['빨간 공이 파란 공보다 크다는 영어 문장을 The red ball로 시작해 쓰세요. big과 than, the blue ball을 사용하세요.','The red ball is bigger than the blue ball.','big은 g를 한 번 더 쓰고 er을 붙입니다. 비교 순서와 is까지 갖춰야 합니다.'])
 ],'사흘 뒤 도구 두 가지를 그려 더 가볍거나 큰 것을 영어로 비교하세요. 대상을 거꾸로 썼다면 than 앞뒤를 바꾸어 읽고, 철자를 틀리면 long, easy, big의 끝 글자를 다시 살핍니다.'),
 lesson('음식 · 조리 순서와 주의 사항','조리 중 필요한 행동과 그 이유를 근거로 설명하고 조리 어휘의 뜻을 짚은 뒤 새 지시를 긍정 또는 부정 명령문으로 쓴다.',
 '음식을 만들 때 하지 말아야 할 일을 어떻게 알려 줄까요? “Cut the bread. Do not cut the plate under it.” cut은 칼로 자르는 동작입니다. 지시할 때 동사원형으로 시작하고 금지할 때는 Do not을 앞에 붙입니다. You wash the cup.을 지시문으로 바꾸면 Wash the cup.입니다. 행동과 이유 각 1점, 어휘 1점, 목적어와 조건을 유지한 명령문 1점입니다.',[
 task('Our cooking club tried to make round rice balls for the spring picnic in the city park. On my first try, most of the rice stuck to my fingers. My partner gave me a small bowl of water and showed me how to wet my hands before I picked up the rice. This time the rice came off my hands easily. Soon we had a plate of little white balls ready for the picnic.',
 ['밥을 집기 전에 무엇을 해야 했나요? 첫 시도에서 생긴 문제를 근거로 쓰세요.','손에 물을 묻힌다. / 밥이 손가락에 달라붙었다.','물을 적시는 동작과 처음 밥이 들러붙은 일을 구별합니다. 밥에 물을 부었다는 답은 다릅니다.'],
 ['stuck은 밥과 손가락 사이에 어떤 일이 생겼다는 뜻인가요?','달라붙었다','나중에는 밥이 쉽게 손에서 떨어진 것과 반대되는 상태입니다.'],
 ['You mix the rice in a bowl.에서 주어를 빼고 그대로 하라는 영어 명령문을 쓰세요.','Mix the rice in a bowl.','동사원형 Mix로 시작하고 섞을 재료와 장소를 보존합니다.']),
 task('Dad and I made a cake for my aunt on her birthday. I wanted to put the cream on top as soon as the cake came out of the oven. Dad asked me to wait. He put a little cream on a warm piece of cake to show me why. It quickly became thin and ran down the side. We let the cake cool before we covered it with the rest of the cream.',
 ['남은 크림을 바르기 전에 한 일과 아빠가 보여 준 실험의 결과를 쓰세요.','케이크를 식혔다. / 따뜻한 조각 위의 크림이 묽어져 옆으로 흘렀다.','크림을 바른 시점과 따뜻할 때 모양이 유지되지 않았다는 근거를 따로 확인합니다.'],
 ['ran은 여기서 크림이 어떻게 움직였다는 뜻인가요?','옆면을 타고 흘러내렸다','묽어진 크림이 아래로 흐른 것입니다. 사람이 달리는 뜻과 다릅니다.'],
 ['Open the box now.를 지금 열지 말라는 뜻으로 바꾸세요. Do not으로 시작하세요.','Do not open the box now.','Do not 다음에는 원형 open을 씁니다. now를 빼면 금지하는 시점이 달라집니다.']),
 task('I took some grapes out of the fridge to make a cold fruit drink for my friends. Grandma asked me to wash them and put them in the freezer for a few hours. Later we dropped the frozen grapes into apple juice instead of ice. They kept the drink cold without adding water as the ice would. After I finished the juice, I ate the sweet grapes at the bottom of the glass.',
 ['포도를 씻은 뒤 몇 시간 동안 어디에 뒀나요? 얼음 대신 포도를 쓴 장점을 음료의 변화와 관련해 적으세요.','냉동실 / 물이 더해지지 않으면서 음료가 차갑게 유지됐다.','처음 꺼낸 냉장고와 나중에 넣은 냉동실을 구분합니다. 얼음이 녹을 때처럼 물이 섞이지 않는 점이 핵심입니다.'],
 ['bottom은 잔의 어느 부분인가요?','맨 아래 바닥','주스를 다 마신 뒤 포도가 남아 있던 잔의 아래쪽입니다.'],
 ['You put the berries in the freezer.를 그대로 하라는 명령문으로 바꾸세요.','Put the berries in the freezer.','You를 생략하고 Put으로 시작합니다. berries와 freezer를 모두 남깁니다.']),
 task('At our school fair, my job at the food table was to fill little paper bags with popcorn. I closed the first bag while the popcorn was still hot. When I opened it later, the popcorn was soft. I saw tiny drops of water inside the bag. For the next batch I spread the popcorn on a large tray and waited until it was cool. This time it stayed crisp in the closed bags.',
 ['두 번째로 만든 팝콘은 봉지에 넣기 전에 어떻게 했나요? 처음과 달리 어떤 식감이 유지됐나요?','넓은 쟁반에 펼쳐 식혔다. / 바삭함이 유지됐다.','쟁반에서 식힌 행동과 crisp라는 결과를 각각 봅니다. 첫 봉지 안에 맺힌 물방울은 첫 시도의 관찰입니다.'],
 ['batch는 여기서 어떤 팝콘 묶음을 뜻하나요?','한 번에 만들어 낸 팝콘 한 분량','조리한 차례에 따라 나눈 분량입니다. 팝콘을 담은 종이봉지 자체는 아닙니다.'],
 ['Close the lid while the soup is hot.을 수프가 뜨거울 때 뚜껑을 닫지 말라는 뜻으로 바꾸세요. Do not을 사용하세요.','Do not close the lid while the soup is hot.','close 앞에 Do not을 붙이고 while절은 유지합니다. is를 부정하면 수프가 뜨겁지 않을 때로 의미가 바뀝니다.'])
 ],'이틀 뒤 같은 재료로 할 일과 하지 말아야 할 일을 한 문장씩 말하세요. 순서를 틀렸다면 before와 after가 있는 부분을 다시 읽고, 금지 표현을 틀렸다면 Do not 뒤의 동사를 원형으로 고칩니다.'),
 ]
}
