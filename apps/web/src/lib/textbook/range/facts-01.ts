import type {Unit} from './types'
type Task=Unit['a']
type Pair=[string,string]
function activity(text:string,prompt:Pair,answer:Pair,why:Pair):Task{
 const lines=([a,b]:Pair)=>'① '+a+'\n② '+b
 return {text,prompt:lines(prompt),answer:lines(answer),why:lines(why)}
}
function lesson(title:string,goal:string,teach:string,items:[Task,Task,Task,Task],follow:string):Unit{
 return {id:13,title,goal,teach,steps:items.slice(0,2),a:items[2],b:items[3],follow}
}

export function facts01():Unit[]{
 return [
 lesson('수학 · 묶음으로 보는 수','같은 수씩 묶거나 나눈 상황에서 수와 그 수가 가리키는 대상을 연결하고 수학 낱말을 풀이한다.',
 '연필을 모두 세는 대신 몇 자루씩 묶어 본 적이 있나요? “Two cups hold three pens each.” 예시 표에 컵 수 2, 한 컵의 펜 3자루를 넣습니다. each는 각각이라는 뜻이므로 펜은 모두 3+3=6자루입니다. 모든 표는 이름이 붙은 칸마다 1점, 어휘는 1점입니다. 같은 뜻의 우리말과 숫자 표기를 인정합니다.',[
 activity('It can take a long time to count a box of buttons one by one. Try making groups of ten. Put ten buttons in a small paper bag. Close the bag and start a new one. Now look at a box with two full bags and six loose buttons. The bags hold twenty buttons in all. Add the six outside the bags. There are twenty-six buttons in the box. You can see the tens and the ones without opening a bag.',
 ['수 모형표의 세 칸을 채우세요. 가득 찬 봉지 수 / 봉지 밖 단추 수 / 전체 단추 수','이 글에서 loose buttons는 어떤 단추인가요?'],
 ['2봉지 / 6개 / 26개','봉지에 넣지 않은 낱개 단추'],
 ['한 봉지에 10개씩 두 봉지가 20개입니다. 밖에 있는 6개를 더합니다.','outside the bags가 단서입니다. 단추가 옷에서 헐거워졌다는 뜻이 아닙니다.']),
 activity('A pair of socks has two socks. Lay seven socks on a table. Take two socks and put them together. Make another pair. Keep going until you cannot make any more pairs. You now have three pairs and one sock on its own. Seven is an odd number. When you make pairs with an odd number of things, one thing is left over. Add one more sock to the seven. Now you can make four pairs with no sock left over.',
 ['짝짓기 표에서 양말이 7개일 때와 8개일 때의 빈칸을 채우세요. 7개의 짝 수 / 7개에서 남는 낱개 수 / 8개의 짝 수','odd number는 짝수와 홀수 중 무엇인가요?'],
 ['3쌍 / 1개 / 4쌍','홀수'],
 ['두 개씩 세 번 묶으면 6개를 쓰고 하나가 남습니다. 하나를 더하면 네 쌍이 됩니다.','둘씩 묶을 때 하나가 남는 수입니다. 이상한 수라는 뜻으로 읽지 않습니다.']),
 activity('Four children want to share twelve strawberries. How can they all get the same number? Set out a clean plate for each child on the kitchen table. Put one strawberry on every plate. Go around again with four more strawberries. There are still four in the bowl. Give one more to each child. The bowl is empty now. Each plate has three strawberries. To check your work, count the four groups of three. You get the twelve strawberries you had at the start.',
 ['나눔 도식에 넣을 수를 쓰세요. 접시 수 → 두 바퀴 뒤 그릇에 남은 딸기 수 → 마지막에 한 접시에 놓인 딸기 수','share는 여기서 딸기를 어떻게 한다는 뜻인가요?'],
 ['4개 → 4개 → 3개','딸기를 나누어 갖는다.'],
 ['한 바퀴에 4개씩 두 번 나누면 8개를 씁니다. 남은 4개를 한 번 더 나누면 접시마다 3개입니다.','아이들이 각자 몫을 받는 행동입니다. 접시 개수만 말해서는 동작이 드러나지 않습니다.']),
 activity('Rows of seats can help us count a crowd. Imagine three rows of chairs in a small hall. Each row has five chairs. There is a child on every chair. Look from the side of the hall. You can also see five lines of three children. Did the number of children change when you moved? No. Three groups of five and five groups of three both give you fifteen. The children stay in their seats. Only your view of the same group changes.',
 ['앞에서 본 배열표를 채우세요. 가로줄 수 / 한 가로줄의 의자 수 / 모두 앉은 어린이 수','옆에서 본 five lines of three는 한 줄에 몇 명씩 몇 줄이라는 뜻인가요?'],
 ['3줄 / 5개 / 15명','한 줄에 3명씩 5줄'],
 ['3줄에 각 5개이고 빈자리가 없어 15명이 앉았습니다.','five는 줄 수, three는 한 줄에 보이는 사람 수입니다. 보는 방향만 달라집니다.'])
 ],'이틀 뒤 동전으로 세 묶음을 만들어 묶음 수와 한 묶음의 개수를 표에 쓰세요. 두 수를 바꿔 썼다면 묶음 전체를 손으로 둘러 보고 동전 하나를 따로 짚어 보세요.'),
 lesson('도형 · 선과 모서리 살피기','모양을 돌리거나 자르고 펼칠 때 달라지는 부분을 표에 정리하고 도형 어휘를 실제 모양과 연결한다.',
 '책 표지를 돌리면 모서리 개수가 바뀔까요? “This card has four straight sides.” 예시 표에는 변 4개, 변의 모양 곧은 선을 씁니다. straight는 곧은이라는 뜻입니다. 평평한 모양은 손가락으로 둘레를 따라가고, 상자는 면과 면이 만나는 곳을 짚어 봅니다. 정리한 항목마다 1점, 어휘 1점입니다.',[
 activity('Can a triangle stand on a point? Draw a triangle on a card and turn the card around. One point can face down, up or to the side. The shape is still a triangle. Follow its edge with your finger. You travel along three straight sides and turn at three corners. The sides do not have to be the same length. A tall thin triangle and a short wide triangle can look very different, but both have these same numbers of sides and corners.',
 ['카드를 돌린 뒤의 관찰표를 쓰세요. 도형 이름 / 변 수 / 꼭짓점 수','corners는 이 도형에서 손가락이 무엇을 하는 지점인가요?'],
 ['삼각형 / 3개 / 3개','손가락이 방향을 바꾸는 지점인 꼭짓점'],
 ['아래를 향한 꼭짓점이 있어도 곧은 변 세 개와 꼭짓점 세 개는 유지됩니다.','turn at three corners에서 두 변이 만나는 곳에서 꺾는다는 것을 알 수 있습니다.']),
 activity('Start with a square piece of paper and a sharp pencil. Draw a line from one corner to the corner across from it. The line runs through the middle of the square. Cut along this line. You have two triangles now. Put one triangle on top of the other. Turn it until all the edges meet. The two pieces cover each other exactly. Each piece is half of the square. You can put the two long sides together to make the square again.',
 ['변화 도식을 완성하세요. 처음 모양 → 자른 뒤 조각 한 개의 모양 → 그 조각이 원래 넓이에서 차지하는 몫','across from it은 여기서 바로 옆 꼭짓점과 마주 보는 꼭짓점 중 어느 쪽인가요?'],
 ['정사각형 → 삼각형 → 절반','마주 보는 꼭짓점'],
 ['두 조각을 포개면 정확히 겹치므로 한 조각은 원래 넓이의 절반입니다.','정사각형 가운데를 지나는 선이므로 이웃한 점으로 가는 변이 아니라 맞은편까지 가는 선입니다.']),
 activity('Think of a cube with a red top and a blue bottom. The four faces around it are white. Put the cube on a desk with the blue face down. You cannot see that face now, but it is still part of the cube. Count the top, the bottom and the four white faces. There are six faces in all. Roll the cube onto a white face. A different color touches the desk, but the number of faces stays the same.',
 ['정육면체의 면을 기록하세요. 흰 면 수 / 전체 면 수 / 굴린 뒤 책상에 닿는 면의 색','face가 정육면체에서 가리키는 것은 무엇인가요?'],
 ['4개 / 6개 / 흰색','평평한 면 하나'],
 ['흰 면 4개와 위아래 두 면이 있습니다. 가려진 면도 포함하며 마지막에는 흰 면으로 굴렸습니다.','색을 칠하고 책상에 댈 수 있는 평평한 부분입니다. 꼭짓점이나 모서리와 구별합니다.']),
 activity('A rectangle can have many small squares inside it. Draw one that is four squares long and two squares wide on square paper. Count the little squares inside. There are eight. Now trace the outside of your rectangle. The long sides each take four small steps. The short sides each take two. It takes twelve steps to go all the way around. Each step is as long as one side of a little square. Counting the inside and counting the outside tell us different things.',
 ['네모 칸 활동표를 완성하세요. 안쪽 작은 정사각형 수 / 긴 변 하나의 걸음 수 / 바깥 한 바퀴의 걸음 수','trace the outside는 손으로 무엇을 하라는 말인가요?'],
 ['8개 / 4걸음 / 12걸음','바깥 테두리를 따라 그리거나 짚는다.'],
 ['안은 4개씩 두 줄이고 바깥은 4+2+4+2걸음입니다. 긴 변 하나와 두 긴 변의 합을 구별합니다.','go all the way around가 단서입니다. 안쪽을 전부 색칠하는 일과 다릅니다.'])
 ],'다음 날 작은 상자와 종이를 두고 면 하나와 종이의 테두리를 각각 가리키세요. 안쪽 칸과 둘레가 헷갈리면 안은 색칠하고 바깥은 다른 색으로 따라 그린 뒤 다시 셉니다.'),
 lesson('측정 · 눈금과 단위 읽기','길이와 양, 무게, 시간을 비교할 때 기준을 찾아 수에 맞는 단위를 붙이고 측정 표현을 적용한다.',
 '손이 큰 사람과 작은 사람이 같은 책상을 손뼘으로 재면 몇 뼘인지 다를 수 있습니다. “The ribbon is five blocks long.” 같은 블록을 빈틈없이 나란히 놓은 예입니다. 측정표에 기준은 블록 한 개, 길이는 블록 5개로 적습니다. long은 길이를 나타냅니다. 칸마다 1점이며 단위까지 쓰세요. 어휘도 1점입니다.',[
 activity('The end of a ruler can break. Can you still use it? Look for two marks that you can read. Place one end of a pencil at the mark for two centimeters. The other end reaches the mark for nine centimeters. Count the spaces between the marks. There are seven spaces of one centimeter each. The pencil is seven centimeters long. Nine is the number at the far end. It is not the length of the pencil because you did not start at zero.',
 ['연필 측정표의 세 칸에 단위를 붙여 쓰세요. 시작 눈금 / 끝 눈금 / 연필 길이','spaces는 이 자에서 무엇과 무엇 사이의 칸을 뜻하나요?'],
 ['2cm / 9cm / 7cm','이웃한 눈금과 눈금 사이의 간격'],
 ['시작점이 0이 아니므로 끝 눈금 9에서 시작 눈금 2를 뺍니다. cm 대신 센티미터도 됩니다.','한 칸의 길이가 1cm입니다. 두 끝의 눈금까지 점으로 세는 방식과 구분합니다.']),
 activity('A tall jar may look big. A short jar may look small. But how much water can each jar hold? Here is a way to find out. Use the same little cup each time. Fill it to the top and pour the water into an empty jar. In our example, three full cups fill the tall jar. Four full cups fill the short wide jar. The short jar holds one cup more. Height alone cannot tell you how much water fits inside.',
 ['같은 컵으로 잰 물의 양을 표로 적으세요. 긴 병 / 낮고 넓은 병 / 두 병의 차이','holds one cup more는 이 예에서 어떤 뜻인가요?'],
 ['3컵 / 4컵 / 1컵','낮고 넓은 병에 물이 한 컵 더 들어간다.'],
 ['같은 컵으로 가득 채운 횟수가 각각 3번과 4번이므로 차이는 1컵입니다.','hold는 여기서 물을 담을 수 있다는 뜻입니다. 낮은 병이 더 많이 담는다는 방향도 맞아야 합니다.']),
 activity('On a small scale, a bowl and some apples together weigh eight hundred grams. How much do the apples weigh without the bowl? Take the apples out and put the empty bowl back on the scale. It weighs three hundred grams. The bowl is part of the first number, so take its weight away. Five hundred grams are left. That is the weight of the apples alone. A heavy bowl can add a lot to the number you see on a scale.',
 ['무게 기록표에 단위를 붙여 쓰세요. 그릇과 사과 전체 / 빈 그릇 / 사과만의 무게','scale은 무엇을 재는 도구인가요?'],
 ['800g / 300g / 500g','무게를 재는 저울'],
 ['전체 800g에는 빈 그릇 300g이 포함됩니다. 뺄셈을 하면 사과는 500g입니다. g 대신 그램도 됩니다.','weigh와 grams가 단서입니다. 지도에서 거리를 줄여 나타내는 축척이라는 뜻이 아닙니다.']),
 activity('A clock can help you find out how long a trip takes. A bus leaves the school at nine forty in the morning. It gets to the farm at ten fifteen that morning. First count the minutes from nine forty to ten. That part takes twenty minutes. Then count from ten to ten fifteen. Add these fifteen minutes to the first twenty minutes. The whole trip takes thirty-five minutes. The hour changes on the way, but you can still count in minutes.',
 ['시간 띠의 세 부분을 분으로 적으세요. 출발부터 10시까지 / 10시부터 도착까지 / 전체 이동 시간','how long은 이 질문에서 거리와 걸린 시간 중 무엇을 묻나요?'],
 ['20분 / 15분 / 35분','걸린 시간'],
 ['9시 40분에서 10시까지 20분이고 10시 15분까지 15분을 더 갑니다.','시계와 minutes가 나옵니다. how long이 이동에 걸린 시간을 묻습니다.'])
 ],'이틀 뒤 자의 3cm에서 시작해 8cm에서 끝나는 선을 그려 길이를 구하세요. 8cm라고 답하면 사이의 다섯 칸을 짚습니다. 시간도 시작부터 다음 정각까지와 그 뒤를 나누어 다시 셉니다.'),
 lesson('지도 · 기호에서 거리까지','지도의 약속을 먼저 읽고 기호, 방향, 칸의 위치와 거리를 실제 예에 적용한다.',
 '공원 안내 그림에 작은 별이 있다면 무슨 뜻일까요? “On this map, a star means a gate.” 이 지도에서만 별은 출입구라는 약속입니다. 기호표에는 별과 출입구를 짝지어 씁니다. means는 뜻한다는 말입니다. 다른 지도에서는 약속을 다시 확인하세요. 표와 길 안내의 각 항목에 1점씩, 어휘에 1점을 줍니다.',[
 activity('A map has little pictures that stand for real places. A small box called a key tells you what the pictures mean. Look at a map of a park in this example. In the key, a blue drop means a place to get water. A green leaf means a garden. A black cup means a cafe. If you want to fill your bottle with water, look for the blue drop on the map. The key helps you choose the right picture before you start walking.',
 ['이 공원 지도의 기호표를 완성하세요. 파란 물방울 / 초록 잎 / 검은 컵이 뜻하는 장소를 순서대로 쓰세요.','여기서 key는 지도에서 무엇을 알려 주는 칸인가요?'],
 ['물을 받을 수 있는 곳 / 정원 / 카페','기호가 뜻하는 장소를 설명하는 칸인 범례'],
 ['색과 모양을 짝지어 읽습니다. 물병을 채울 곳은 검은 컵이 아니라 파란 물방울입니다.','작은 그림의 의미를 알려 주는 칸입니다. 문을 여는 열쇠가 아닙니다.']),
 activity('On our town map, north is at the top. South is at the bottom. East is on the right, and west is on the left. Find the school in the middle. A pool is just above the school. A shop is just to the right of the school. A bus stop is just below the school. Start at the school each time you give a direction. The pool is north of the school, but the school is south of the pool.',
 ['학교를 기준으로 방향표를 채우세요. 수영장 방향 / 가게 방향 / 버스 정류장 방향','가게에서 학교를 바라본 지도상 방향을 east와 west 중 영어 한 단어로 쓰세요.'],
 ['북쪽 / 동쪽 / 남쪽','west'],
 ['학교 위, 오른쪽, 아래를 각각 북쪽, 동쪽, 남쪽으로 읽습니다.','가게가 학교의 오른쪽이므로 가게에서 학교는 왼쪽입니다. 이 지도에서 왼쪽은 west입니다.']),
 activity('Draw a map with three rows of boxes. Put three boxes in each row. Write the letters A, B and C across the top from left to right. Write one, two and three down the side from top to bottom. Each box has a name. The letter comes first and the number comes next. A tree in box B two is in the middle of the map. A tent in box C two is just to the right of the tree. Box C three is right below the tent.',
 ['나무와 텐트의 위치표를 완성하세요. 나무의 칸 / 텐트의 칸 / 텐트 바로 아래 칸을 기호로 쓰세요.','이 지도에서 B two의 two는 위에서 몇 번째 row를 뜻하나요?'],
 ['B2 / C2 / C3','두 번째 가로줄'],
 ['먼저 가로 위치를 나타내는 글자를 적고 그다음 위에서부터 센 줄 번호를 적습니다. B two 같은 영어 표기도 됩니다.','row는 가로줄입니다. two는 위에서 둘째 줄을 나타냅니다.']),
 activity('A short line on a small map can stand for a very long road. The map in this example has a scale. One centimeter on the map stands for one hundred meters on the ground. The road from the lake to the bridge is two centimeters long on the map. From the bridge to the farm the road measures three centimeters on the map. Together these two parts make five centimeters. The walk along the whole road is five hundred meters long.',
 ['실제 거리표를 미터로 채우세요. 호수에서 다리 / 다리에서 농장 / 다리를 거치는 전체 거리','이 지도에서 scale이 알려 주는 약속을 지도 길이와 실제 거리로 쓰세요.'],
 ['200m / 300m / 500m','지도 1cm가 실제 100m를 나타낸다.'],
 ['각 구간의 지도 길이에 100m씩을 대응시킵니다. 실제 전체 거리는 200m와 300m를 더한 값입니다. 미터로 써도 됩니다.','scale은 지도와 실제 거리 사이의 비율인 축척입니다. 두 길이의 단위도 맞혀야 합니다.'])
 ],'사흘 뒤 자기 방의 간단한 지도를 그리고 북쪽 표시와 기호표를 붙입니다. 방향이 반대였다면 출발점에 손을 놓고 다시 읽습니다. 거리를 틀렸다면 지도 위 길이와 실제 거리를 다른 줄에 쓰세요.'),
 ]
}
