import type { Task, Unit } from './types'

// Each item has its own sentence and evidence. The marked span is the only editable part.
type Example = [source: string, evidence: string]
type Lesson = [
  title: string, goal: string, model: string, constraint: string,
  choose: Example, repair: Example, formA: Example, formB: Example, transfer: string
]

const lessons: Lesson[] = [
 [
  '첫소리와 부정관사','처음 등장한 한 대상을 소개하며 a와 an을 구별한다.',
  'I found an old coin. 관사 바로 뒤에서 들리는 첫소리가 모음이므로 an을 쓴다. 반대로 a small island에서는 small의 첫소리가 자음이다.',
  '처음 소개하는 하나의 대상입니다. a와 an 중 알맞은 관사만 사용하세요.',
  ['We saw {a|an} eagle above the river.','eagle의 첫소리는 모음이다.'],
  ['Dad bought {an|a} yellow umbrella.','umbrella보다 먼저 읽는 yellow의 첫소리는 자음이다.'],
  ['Our school needs {a|an} English teacher.','English의 첫소리는 모음이다.'],
  ['Mo wore {an|a} blue apron.','apron이 아니라 바로 뒤의 blue에서 자음 소리가 난다.'],
  '사물 앞에 색깔 낱말을 붙였다 떼며 관사를 다시 정한다. 바뀐 첫소리를 먼저 들려준다.'
 ],
 [
  '처음 나온 물건을 다시 가리키기','앞 문장에서 소개한 바로 그 물건에 정관사를 붙인다.',
  'We rented a boat. The boat was green. 처음에는 특정되지 않은 한 척이지만 둘째 문장에서는 이미 빌린 그 배를 가리킨다.',
  '두 문장에서 같은 물건을 가리킵니다. 둘째 문장의 관사만 고치세요.',
  ['I opened a box. {A|The} box was empty.','방금 연 상자 하나를 다시 가리킨다.'],
  ['We borrowed a tent. {A|The} tent had a hole.','구멍이 난 것은 앞에서 빌린 바로 그 텐트다.'],
  ['Nara ordered a sandwich. {A|The} sandwich came with soup.','수프가 함께 나온 것은 앞서 주문한 샌드위치다.'],
  ['I picked up an envelope. {An|The} envelope had no address.','주소가 없는 봉투는 앞서 집어 든 봉투와 같다.'],
  '물건 한 개를 소개하는 문장과 그 특징을 말하는 문장을 이어 쓰게 한다. 새 물건을 소개할 때와 비교한다.'
 ],
 [
  '모양이 달라지는 복수 명사','둘 이상을 나타내는 수 뒤에 불규칙 복수형을 쓴다.',
  'One tooth fell out. Two teeth fell out. 둘 이상일 때 tooth는 teeth로 바뀐다. 이런 명사는 단수형과 복수형을 짝으로 익힌다.',
  '수를 그대로 두고 주어진 명사의 표준 복수형을 쓰세요.',
  ['Three {childs|children} waited at the crossing.','child의 복수형은 children이다.'],
  ['The farmer counted six {gooses|geese}.','거위 여러 마리를 뜻할 때 goose의 복수형은 geese이다.'],
  ['Two {womans|women} carried the piano bench.','두 명이므로 woman의 복수형 women을 쓴다.'],
  ['Four {mouses|mice} ran out of the barn.','동물인 쥐를 여러 마리 가리키므로 mouse의 복수형은 mice이다.'],
  '그림 속 수를 하나로 바꿔 명사를 단수로 되돌린다. 수와 명사를 한 덩어리로 말한다.'
 ],
 [
  '정보와 물건의 양 묻기','수를 세는 질문과 전체 양을 묻는 질문을 구별한다.',
  'How many chairs do we need? 의자는 하나씩 센다. How much space do we need? 필요한 공간의 양은 단위 없이 many로 세지 않는다.',
  '제시된 명사를 그대로 두고 much와 many 중 하나를 사용하세요.',
  ['How {much|many} postcards did you send?','postcards는 개수를 셀 수 있는 복수 명사다.'],
  ['How {many|much} information did the guide give you?','정보 전체를 나타내는 information은 이 문장에서 셀 수 없는 명사다.'],
  ['How {many|much} homework did the class get today?','숙제의 양을 묻는 homework는 셀 수 없는 명사다.'],
  ['How {much|many} batteries does this toy need?','건전지를 몇 개 쓰는지 물으므로 복수 명사 batteries에 many를 붙인다.'],
  '물의 양과 물병의 개수를 묻는 질문을 각각 쓴다. 물과 용기 중 어느 쪽을 세는지 설명하게 한다.'
 ],
 [
  '거리와 개수를 함께 가리키기','가까움과 멂을 유지하면서 지시어의 수를 맞춘다.',
  'This ticket is mine. These tickets are mine. 가까운 것은 this와 these로, 먼 것은 that과 those로 가리킨다. 각 쌍의 뒤쪽이 복수형이다.',
  'here는 가까운 곳, over there는 먼 곳입니다. 거리와 명사를 그대로 두고 지시어만 고치세요.',
  ['{That|Those} houses over there belong to my cousins.','멀리 있는 여러 채의 집이므로 those가 필요하다.'],
  ['{These|This} cup here is clean.','가까운 컵 하나를 가리키므로 this가 맞다.'],
  ['{This|These} notebooks here are for the guests.','가까운 공책 여러 권을 가리키므로 these를 쓴다.'],
  ['{Those|That} tower over there is a hotel.','멀리 있는 탑 한 개를 가리키므로 that을 쓴다.'],
  '가까운 물건 하나와 멀리 있는 물건 두 개를 짚는다. 거리와 수를 따로 바꾸어 말한다.'
 ],
 [
  '주인만 남은 자리','명사 앞에 오는 소유 표현과 홀로 쓰는 소유대명사를 구별한다.',
  'This is my ruler. That ruler is mine. 소유물의 이름을 바로 뒤에 쓰면 my, 내 것이라는 뜻으로 홀로 쓰면 mine을 고른다.',
  '소유자를 유지하고 명사 앞이나 단독 자리에 맞는 소유 표현을 사용하세요.',
  ['That purple helmet is {our|ours}.','뒤에 명사가 없는 우리 것이라는 뜻이므로 ours를 쓴다.'],
  ['I found {hers|her} scarf in the hall.','scarf 앞에는 소유격 her가 필요하다.'],
  ['The last two seats are {their|theirs}.','좌석의 주인을 그들로 밝히며 명사를 되풀이하지 않으므로 theirs를 쓴다.'],
  ['Please put {yours|your} bag under the desk.','bag을 직접 꾸미는 자리이므로 your를 쓴다.'],
  '친구의 물건을 가리키는 두 문장을 만들고 소유물 명사를 생략한 쪽에 밑줄을 긋는다.'
 ],
 [
  '행동을 받는 대명사','동사나 전치사 뒤에서 사람을 가리키는 목적격을 선택한다.',
  'We waved to them. 인사를 한 쪽은 주격 we, 전치사 to 뒤에서 인사를 받는 쪽은 목적격 them이다.',
  '가리키는 사람과 수를 바꾸지 말고 인칭대명사의 격만 고치세요.',
  ['Mina invited {we|us} to dinner.','초대받은 대상이므로 invited 뒤에는 목적격 us가 온다.'],
  ['The driver stopped for {he|him}.','전치사 for 뒤에는 he의 목적격 him이 온다.'],
  ['My brother called {I|me} after lunch.','전화의 대상은 나이므로 called 뒤에 목적격 me를 쓴다.'],
  ['The coach spoke to {they|them} in private.','전치사 to의 목적어이므로 they의 목적격 them을 쓴다.'],
  '행위자와 상대방이 바뀌는 짧은 대화를 만든다. 같은 사람이 문장 안에서 맡는 역할에 따라 격을 바꾼다.'
 ],
 [
  '거울 속의 나','행동을 하는 사람과 받는 사람이 같을 때 재귀대명사를 맞춘다.',
  'I introduced myself to the group. 소개하는 사람과 소개받는 대상이 모두 나다. 재귀대명사의 인칭과 수를 주어에 맞춘다.',
  '주어가 자기 자신에게 한 행동입니다. 재귀대명사만 바꾸세요.',
  ['We taught {myself|ourselves} a new song.','배운 이와 가르친 이가 모두 우리이므로 ourselves가 맞다.'],
  ['He drew {herself|himself} in a red hat.','자신을 그린 주어가 he이므로 himself가 맞다.'],
  ['She saw {himself|herself} in the mirror.','거울에 비친 주어 자신을 뜻하므로 she에 맞는 형태는 herself다.'],
  ['They introduced {ourselves|themselves} to the new neighbors.','소개하는 이들이 they이고 자기들을 소개하므로 themselves가 필요하다.'],
  '다른 사람을 소개하는 장면과 자신을 소개하는 장면을 그려 목적어가 주어와 같은 사람인지 확인한다.'
 ],
 [
  '어제의 상태 설명하기','과거의 기분이나 위치를 말하면서 was와 were를 구별한다.',
  'I was nervous before the concert. My friends were calm. 과거에 상태를 말할 때 I와 3인칭 단수에는 was, you와 복수 주어에는 were를 쓴다.',
  '표시된 과거 시점과 주어를 유지하고 was와 were 중 하나를 사용하세요.',
  ['My keys {was|were} on the shelf yesterday.','keys는 복수이므로 were가 필요하다.'],
  ['I {were|was} at the dentist’s office last Friday.','지난 금요일의 실제 위치를 말하는 I에는 was를 쓴다.'],
  ['The library {were|was} quiet yesterday afternoon.','도서관 한 곳의 과거 상태이므로 was가 맞다.'],
  ['You {was|were} in the front row last night.','주어 you에는 한 사람을 가리킬 때도 were를 쓴다.'],
  '작년 사진 한 장을 골라 혼자 있던 장소와 여러 사람이 있던 장소를 각각 과거형으로 묘사한다.'
 ],
 [
  '계획을 말하는 세 부분','이미 정한 계획을 be going to와 동사원형으로 표현한다.',
  'We are going to plant beans. 계획하는 주어에 맞춘 be동사, going to, 실행할 행동의 원형 plant 순이다.',
  '계획을 나타내는 be going to는 유지하고 표시된 동사의 형태만 바로잡으세요.',
  ['I am going to {baked|bake} a cake on Sunday.','계획한 행동은 굽는 것이며 going to 다음에 원형 bake를 쓴다.'],
  ['The boys are going to {sells|sell} lemonade tomorrow.','미래 계획을 나타내는 going to 다음에 원형 sell이 필요하다.'],
  ['She is going to {paints|paint} the bench next week.','주어가 단수여도 계획한 동작은 원형 paint로 나타낸다.'],
  ['We are going to {visited|visit} the caves next month.','다음 달의 계획이므로 과거형 visited를 쓰지 않고 going to 뒤에 원형 visit을 둔다.'],
  '이번 주말 계획을 한 가지 적고 주어를 I에서 우리 반 친구들로 바꾼다. 바뀐 be동사와 그대로인 행동 동사를 찾는다.'
 ],
 [
  '하지 말라는 표지판','금지 명령을 만들 때 문두의 부정 표현과 뒤의 동사 형태를 맞춘다.',
  'Do not touch the glass. 상대에게 행동을 금지할 때 Do not 뒤에는 명령할 행동의 원형을 놓는다. 상태를 나타낼 때도 Do not be late처럼 쓴다.',
  '금지의 뜻과 Do not을 유지하고 표시된 동사의 형태만 바로잡으세요.',
  ['Do not {feeds|feed} the ducks.','먹이를 주지 말라는 명령에서 do not 뒤에 원형 feed가 필요하다.'],
  ['Do not {are|be} noisy in the hallway.','시끄럽게 굴지 말라는 명령에는 be동사의 원형 be가 필요하다.'],
  ['Do not {leaving|leave} your seat during the ride.','자리를 떠나지 말라는 금지 명령이므로 원형 leave를 쓴다.'],
  ['Do not {is|be} rude to visitors.','무례하게 굴지 말라는 명령에서 is 대신 원형 be를 쓴다.'],
  '학교 복도의 안내판을 행동 금지 한 문장과 태도에 관한 한 문장으로 나누어 쓴다.'
 ],
 [
  '달력과 시계 읽기','시각·요일·달을 나타내는 말에 맞춰 시간 전치사를 고른다.',
  'The show begins at six on Monday in May. 한 시각은 at, 요일은 on, 달 전체는 in으로 나타낸다.',
  '정해진 시각이나 달력상의 때를 표현합니다. at, on, in 중 하나로 시간 전치사만 고치세요.',
  ['The first bus leaves {in|at} seven thirty.','출발하는 정확한 시각을 말하므로 at을 쓴다.'],
  ['The festival takes place {at|in} September.','날짜를 따로 지정하지 않고 9월이라는 달만 제시했으므로 in을 쓴다.'],
  ['The clinic closes {on|at} noon.','정오라는 시각을 나타내는 표현은 at noon이다.'],
  ['Our class meets {in|on} Wednesdays.','매주 수요일이라는 요일을 나타내므로 on을 쓴다.'],
  '시간표 한 칸을 골라 요일과 시각을 모두 넣는다. 다음 달의 계획으로 바꿔 달 앞의 전치사를 확인한다.'
 ],
 [
  '이동 방향과 출발지','출발지와 목적지를 구분해 경로를 말한다.',
  'We walked from the hotel to the harbor. 이동을 시작한 장소 앞에는 from, 도착할 장소 앞에는 to를 둔다.',
  '먼저 나온 장소에서 뒤에 나온 장소로 이동합니다. from과 to 중 하나를 사용하세요.',
  ['The train runs {to|from} Hill Park to Lake Road.','먼저 제시된 Hill Park가 출발지다.'],
  ['We drove from school {from|to} the stadium.','학교에서 출발해 경기장으로 가는 경로다.'],
  ['I cycled {to|from} the farm to the bakery.','농장에서 출발하므로 첫 장소 앞에는 from이 필요하다.'],
  ['The children walked from the bus stop {from|to} the library.','도서관은 도착지이므로 to를 쓴다.'],
  '지도에서 두 장소를 정해 왕복 경로를 말한다. 장소를 바꾸면 문장의 어느 부분이 달라지는지 확인한다.'
 ],
 [
  '감각으로 알아낸 특징','감각동사 뒤에서 주어의 성질을 나타내는 형용사를 쓴다.',
  'The soup smells wonderful. 수프가 냄새를 맡는 행동을 설명하는 것이 아니라 수프에서 나는 냄새의 성질을 말하므로 형용사를 쓴다.',
  '주어의 특징을 나타내도록 표시된 낱말의 형용사형을 쓰세요.',
  ['The velvet feels {softly|soft}.','천을 만졌을 때의 부드러운 성질을 나타낸다.'],
  ['Your idea sounds {reasonably|reasonable}.','듣기에 타당한 것은 생각 자체이므로 형용사가 알맞다.'],
  ['The peaches taste {sweetly|sweet}.','복숭아 자체의 맛이 달다는 뜻이다.'],
  ['The empty classroom looks {peacefully|peaceful}.','교실이 평온해 보인다는 뜻으로 교실의 상태를 설명한다.'],
  '물건을 보거나 만지고 느낀 특징을 적는다. 설명을 받는 명사와 형용사를 선으로 잇는다.'
 ],
 [
  '행동의 방식 덧붙이기','일반동사가 나타내는 행동의 방식을 부사로 표현한다.',
  'The dancer moved gracefully. 무용수의 움직임이 어떠했는지 설명하므로 형용사 graceful에 -ly를 붙여 부사를 만든다.',
  '행동이 이루어진 방식을 나타내는 표준 문어체 부사로 바꾸세요.',
  ['The scientist measured the sample {careful|carefully}.','측정을 어떻게 했는지 설명하는 부사가 필요하다.'],
  ['The guide explained the route {patient|patiently}.','설명하는 방식을 나타내므로 patiently를 쓴다.'],
  ['The musicians performed the piece {beautiful|beautifully}.','곡 자체의 성질이 아니라 연주한 방식을 나타낸다.'],
  ['The librarian answered my question {polite|politely}.','응답하는 방식이 정중했으므로 politely를 쓴다.'],
  '사람의 특징을 말한 뒤 그 사람이 한 행동의 방식으로 바꾼다. 두 문장에서 설명받는 말을 찾는다.'
 ],
 [
  '같은 정도 비교하기','두 대상의 성질이 같은 정도임을 원급으로 나타낸다.',
  'The lake is as deep as the river. 깊이가 같다는 뜻이므로 두 as 사이에 형용사의 기본형을 넣는다.',
  '두 대상의 정도가 같다는 뜻입니다. 두 as 사이에 있는 형용사의 형태만 고치세요.',
  ['The red rope is as {longer|long} as the blue one.','두 밧줄의 길이가 같으므로 long을 쓴다.'],
  ['My suitcase is as {heavier|heavy} as yours.','무게가 같으므로 원급 heavy가 맞다.'],
  ['The kitchen is as {brighter|bright} as the dining room.','밝기가 같으므로 비교급의 어미를 뺀다.'],
  ['The pond is as {wider|wide} as the pool.','폭이 같다는 뜻에는 원급 wide가 필요하다.'],
  '높이가 똑같은 두 건물을 그려 영어 한 문장으로 표현한 뒤 한쪽이 더 높은 그림과 대조한다.'
 ],
 [
  '여럿 중 맨 앞을 찾기','세 개 이상의 범위에서 가장 두드러진 성질을 최상급으로 표현한다.',
  'Of the six runners, Yuna was the fastest. 여섯 명 중 가장 빠른 한 명을 고르므로 fast에 -est를 붙인다.',
  '범위 안에서 가장 높은 정도를 나타내세요. 표시된 형용사를 한 단어의 최상급으로 고치세요.',
  ['Of all the trees here, this pine is the {taller|tallest}.','전체 나무 중 가장 큰 한 그루이므로 tallest가 맞다.'],
  ['Of the five puppies, Pip is the {small|smallest}.','다섯 마리 중 가장 작다는 뜻을 나타낸다.'],
  ['This is the {older|oldest} bridge in the entire city.','도시 전체에서 가장 오래된 다리를 나타내므로 oldest를 쓴다.'],
  ['Of the four boxes, this one is the {light|lightest}.','네 상자 중 가장 가벼운 하나이므로 lightest를 쓴다.'],
  '길이가 서로 다른 연필 세 자루를 줄 세우고 비교 범위와 가장 짧은 연필을 함께 말한다.'
 ],
 [
  '이유를 덧붙이는 두 방식','이유가 명사구인지 절인지 구별해 연결 표현을 고른다.',
  'We stayed home because it snowed. 이유에 주어와 동사가 있다. We stayed home because of the snow. 명사구만 오면 because of를 쓴다.',
  '이유 부분은 유지하고 because 또는 because of 중 하나만 쓰세요.',
  ['The bus stopped {because|because of} a fallen tree.','원인은 나무를 가리키는 명사구다.'],
  ['I whispered {because of|because} the baby was asleep.','주어 the baby와 동사 was가 있는 절이다.'],
  ['The picnic ended early {because|because of} the strong wind.','뒤에 강풍이라는 명사구만 있다.'],
  ['We lit candles {because of|because} the lights went out.','불이 꺼졌다는 절에 주어와 동사가 모두 있다.'],
  '날씨 때문에 바뀐 일정을 적고 날씨를 명사구와 절 두 가지로 표현한다.'
 ],
 [
  '예상과 다른 결과 연결하기','양보절과 주절을 연결할 때 겹치는 접속사를 지운다.',
  'Although it was cold, we went fishing. 문두의 Although가 예상과 다른 결과를 예고한다. 이 구조에서 주절 앞에 but을 덧붙이지 않는다.',
  '문두의 Although는 유지하세요. 표시한 자리에 불필요한 접속사가 있으면 지우세요. ∅는 빈자리입니다.',
  ['Although I felt tired, {but|∅} I finished the puzzle.','피곤한데도 끝냈다는 양보 관계가 이미 표시되어 있다.'],
  ['Although it rained, {but|∅} we played outside.','비가 왔는데도 놀았다는 뜻은 Although만으로 연결된다.'],
  ['Although the path was steep, {but|∅} the children kept climbing.','양보절이 먼저 나왔으므로 주절은 the children으로 바로 시작한다.'],
  ['Although the shop was crowded, {but|∅} we found a seat.','앞의 Although를 유지하면 주절 앞의 but은 불필요하다.'],
  'Although로 시작한 문장을 두 평서절과 but으로 다시 연결한다. 두 접속사를 동시에 쓰지 않도록 한다.'
 ],
 [
  '누가 했는지 묻기','과거의 행위자를 물을 때 주어 자리에 의문사를 놓는다.',
  'Someone moved the desk. 누군지 물으면 Who moved the desk?가 된다. 강조하지 않는 긍정형 주어 질문에서는 did를 따로 세우지 않는다.',
  '어제 누가 했는지 묻는 중립적인 질문입니다. 강조의 did 없이 표시한 동사를 한 단어의 과거형으로 쓰세요.',
  ['Who {break|broke} the cup yesterday?','누가 깨뜨렸는지 물으므로 break의 과거형 broke가 필요하다.'],
  ['Who {take|took} the last cookie yesterday?','Who가 가져간 사람이며 동사 take가 직접 과거를 나타낸다.'],
  ['Who {send|sent} this message yesterday?','보낸 사람이 주어이므로 동사 send를 과거형 sent로 바꾼다.'],
  ['Who {draw|drew} the picture on the board yesterday?','그린 사람이 의문사 자리에 있으며 draw의 과거형은 drew이다.'],
  '주어가 가려진 과거 사건과 목적어가 가려진 과거 사건을 하나씩 만들고 did가 필요한 쪽을 찾는다.'
 ],
 [
  '질문 속에 담긴 질문','의문사가 이끄는 간접의문문을 주어와 동사의 순서로 쓴다.',
  'Where is the station? 이 질문을 다른 문장 속에 넣으면 I know where the station is.처럼 의문사 뒤에 주어가 먼저 온다.',
  '표시한 부분의 낱말을 모두 사용하고 어순만 고치세요. 바깥 문장은 그대로 두세요.',
  ['Do you know where {is the exit|the exit is}?','안쪽 의문사 where 뒤에서 주어 the exit가 is보다 먼저 온다.'],
  ['I wonder why {are the gates|the gates are} closed.','why 다음에 주어 the gates가 먼저 와야 한다.'],
  ['Please tell me when {is the next bus|the next bus is} due.','when 뒤에서 주어 the next bus가 is 앞에 온다.'],
  ['Can you explain why {are the seats|the seats are} wet?','바깥 문장은 질문이지만 안쪽은 the seats 다음에 are를 쓴다.'],
  '먼저 직접 질문을 쓰고 I wonder로 문장을 시작해 다시 쓴다. 바깥 문장에 맞는 끝 부호를 확인한다.'
 ],
 [
  '확인을 부탁하는 짧은 꼬리','긍정 진술을 확인할 때 줄인 부정형과 대명사를 붙인다.',
  'The bus is late, isn’t it? 사실을 확인하는 반대 극성의 부가의문문이다. 앞의 be동사에 부정 축약형을 쓰고 주어를 대명사로 받는다.',
  '긍정 진술을 확인하는 부정형 부가의문문입니다. 앞 절과 대명사를 유지하고 축약한 be동사만 고치세요.',
  ["The flowers are fresh, {isn't|aren't} they?",'앞 절의 현재 복수형 are에 맞는 부정 축약형이 필요하다.'],
  ["The museum was open, {weren't|wasn't} it?",'박물관 한 곳에 쓰인 과거형 was를 부정형으로 되받는다.'],
  ["Your cousins were here, {wasn't|weren't} they?",'과거 복수형 were에 맞는 꼬리 질문을 쓴다.'],
  ["The water is warm, {aren't|isn't} it?",'앞 절의 동사가 is이므로 부정형은 isn’t가 된다.'],
  '꼬리 질문을 가리고 앞 절에서 시제와 수를 먼저 표시한다. 주어를 대신할 대명사도 말해 본다.'
 ],
 [
  '만들어진 물건 설명하기','과거 수동태에서 행위를 받은 주어와 과거분사를 연결한다.',
  'A local artist made the sign. 표지판을 주어로 내세우면 The sign was made by a local artist.가 된다. 과거 수동태에는 was 또는 were 뒤에 과거분사를 둔다.',
  '행위를 받은 대상이 주어입니다. 과거 수동태가 되도록 표시된 동사만 과거분사로 바꾸세요.',
  ['The poem was {wrote|written} by my sister.','write의 과거형은 wrote이지만 과거분사는 written이다.'],
  ['The photos were {took|taken} by a visitor.','사진은 찍힌 대상이므로 take의 과거분사 taken이 필요하다.'],
  ['The winner was {chose|chosen} by three judges.','선정된 사람이 주어다. choose의 과거분사는 chosen이다.'],
  ['The flags were {hang|hung} by the students.','깃발을 걸다는 뜻의 hang은 과거분사가 hung이다.'],
  'by 뒤의 행위자를 주어로 옮겨 능동문으로 복원한다. 과거형과 과거분사가 다른 동사를 표시한다.'
 ],
 [
  '지금까지의 경험 묻기','경험을 묻는 현재완료 질문에서 과거분사를 쓴다.',
  'Have you ever seen a whale? 과거 어느 한 날짜 대신 지금까지 한 번이라도 본 경험을 묻는다. Have 또는 Has와 주어 뒤에 ever를 놓고 과거분사 seen을 썼다.',
  '지금까지의 경험을 묻는 현재완료입니다. 표시된 동사의 과거분사만 고치세요.',
  ['Have you ever {rode|ridden} a horse?','ride의 과거분사는 ridden이다. 과거형 rode와 구별한다.'],
  ['Has Leo ever {flew|flown} a kite?','fly의 과거분사 flown을 Has와 함께 쓴다.'],
  ['Have your friends ever {swam|swum} in a lake?','현재완료의 have와 짝을 이루는 swim의 과거분사는 swum이다.'],
  ['Has Mina ever {ate|eaten} fresh figs?','eat의 과거형 ate 대신 과거분사 eaten이 필요하다.'],
  '경험 유무를 먼저 묻고 경험이 있다면 언제였는지 과거시제로 한 번 더 질문한다.'
 ],
]

function exercise([source, evidence]: Example, constraint: string, stage: number, index:number): Task {
 const split = /^(.*)\{([^|{}]+)\|([^|{}]+)\}(.*)$/.exec(source)
 if (!split) throw new Error('grammar_extra_span')
 const [,left,wrong,right,tail]=split
 const pair = index%2===0 ? [right,wrong] : [wrong,right]
 const chosen = stage===0
 const text = left + (chosen ? '('+pair.join(' / ')+')' : '['+wrong+']') + tail
 const corrected = (left + (right==='∅' ? '' : right) + tail).replace(/ +/g,' ')
 const explain = stage<2
 const prompt = chosen
   ? '괄호에서 알맞은 표현을 골라 문장 전체를 쓰고 그 이유를 한국어로 설명하세요.'+(right==='∅'?' ∅는 아무 말도 넣지 않는다는 뜻입니다.':'')+(index===1?' 두 문장에서 같은 물건을 가리킵니다.':'')
   : constraint+' 대괄호 밖의 내용은 유지하고 기호 없이 영어 문장 전체를 쓰세요.'+(explain?' 수정 이유도 한국어로 설명하세요.':'')
 return {text,prompt,answer:corrected+(explain?' / '+evidence:''),why:
   (right==='∅'?'중복된 접속사를 삭제한다.':'교정할 부분은 ['+wrong+'] → ['+right+']이다.')+' '+evidence+
   (explain?' 바른 문장과 이유를 모두 확인하고 의미가 같은 한국어 설명도 인정한다.':' 지정한 부분 이외의 내용과 문장 유형을 보존해야 한다.')}
}

export function grammarExtra():Unit[]{
 return lessons.map(([name,goal,teach,condition,x,y,a,b,follow],i)=>({
  id:21,title:(i<6?'기본':i<12?'대조':i<18?'적용':'누적')+' · '+name,goal,teach,
  steps:[exercise(x,condition,0,i),exercise(y,condition,1,i)],
  a:exercise(a,condition,2,i),b:exercise(b,condition,3,i),follow
 }))
}
