import type {Unit} from './types'

type Item=Unit['a']
type Check=[question:string,answer:string,reason:string]
function activity(text:string,organize:Check,word:Check):Item{
 const parts=(i:0|1|2)=>'① '+organize[i]+'\n② '+word[i]
 return {text,prompt:parts(0),answer:parts(1),why:parts(2)}
}
function topic(title:string,goal:string,teach:string,items:[Item,Item,Item,Item],follow:string):Unit{
 return {id:13,title,goal,teach:teach+' 답은 우리말로 씁니다. 표나 도식은 칸별로, 낱말은 문맥에 맞는 뜻이나 적용을 따로 확인합니다. 같은 뜻의 답도 맞습니다.',
   steps:items.slice(0,2),a:items[2],b:items[3],follow}
}
export function facts09():Unit[]{
 return [
 topic('9 · 우리 생활과 돈','돈을 쓰고 모으는 방법과 물건이나 일을 주고받는 관계를 표로 정리한다.',
 '가게에서 내가 내는 것과 받는 것은 무엇일까요? 물건에 붙은 가격과 내가 실제로 낸 돈은 다를 수 있어요. 시범 “A pen costs two dollars. I pay with five dollars.” 가격 칸에는 2달러, 건넨 돈 칸에는 5달러를 씁니다. 두 수의 차이는 거스름돈이에요.',[
 activity(`A budget is a plan for your money. You can make one before you go to a shop. Think of a child with ten dollars. She needs four dollars for a notebook and two dollars for a pencil case. She also wants a ball. The ball costs five dollars. Can she buy all three things today? She adds the prices and gets eleven dollars. That is one dollar too much. She puts the ball back. Now she can buy the two school things and still have some money for another day.`,
 ['계획표의 세 칸을 채우세요. 가진 돈 / 학용품 두 가지의 값 합계 / 학용품만 사고 남는 돈','10달러 / 6달러 / 4달러','공책 4달러와 필통 2달러를 더한 뒤 가진 돈에서 빼요. 공 값은 지출에 넣지 않아요.'],
 ['budget은 돈을 쓰기 전에 세우는 무엇인가요?','예산 또는 돈을 쓸 계획','처음에 돈을 어떻게 쓸지 미리 정하는 계획이라고 설명했어요.']),
 activity(`Some people sell things you can take home. Other people do a job for you. We call this work a service. Look at a bike shop. You can buy a new bell there. You can put it in a bag and take it home. You can also pay a worker to put the bell on your bike. The bell is a thing you buy. The work is a service. A shop can sell both. At a shoe shop, you can buy shoes or pay someone to fix an old pair.`,
 ['자전거 가게와 신발 가게의 표를 만드세요. 각 가게에 대해 살 수 있는 물건 / 돈을 내고 부탁할 일을 한 가지씩 쓰세요.','자전거 가게는 새 종 / 종 달기, 신발 가게는 신발 / 헌 신발 고치기','집에 가져갈 물건과 사람이 해 주는 일을 구분해요. 가게마다 두 칸씩 맞아야 해요.'],
 ['빵 사기와 머리 자르는 일을 맡기기 중 service에 해당하는 쪽은 무엇인가요?','머리 자르는 일을 맡기기','미용사가 해 주는 일에 돈을 내는 경우예요. 빵은 사서 가져가는 물건이에요.']),
 activity(`A price tag tells you how much to pay. It can show the price of one thing or a whole box. At a fruit shop, one orange is two dollars. A box of four oranges is six dollars. Let us find the cost of four oranges in two ways. Four single oranges cost eight dollars. The box costs less for the same number of oranges. But what if you want only one orange? You can spend just two dollars on one. A box does not always mean a smaller bill.`,
 ['오렌지 네 개를 살 때의 비교표를 채우세요. 낱개 네 개의 값 / 한 상자의 값 / 한 상자를 사면 아끼는 돈','8달러 / 6달러 / 2달러','같은 네 개를 기준으로 낱개 값 8달러와 상자 값 6달러의 차이를 구해요.'],
 ['이 글에서 price tag가 알려 주는 정보는 무엇인가요?','사려는 물건의 가격','낱개나 한 상자를 사려면 얼마나 내야 하는지 알려 주는 가격표예요.']),
 activity(`You can save money for something you want later. First, find out how much it costs. Next, look at the money you already have. Here is an example. A small drum costs twelve dollars. Ben has three dollars in a jar. He needs nine more dollars for the drum. Every Saturday he puts three more dollars in the jar. He takes no money out. After the first Saturday he has six dollars. After the next one he has nine. On the third Saturday he has enough to buy the drum.`,
 ['저축 도식의 빈칸을 채우세요. 목표 금액 / 처음에 든 돈 / 목표를 채우는 데 필요한 토요일 횟수','12달러 / 3달러 / 세 번','처음 3달러에서 토요일마다 3달러씩 더하면 6달러, 9달러, 12달러가 돼요.'],
 ['save money는 나중에 쓸 돈을 어떻게 하는 것인가요?','돈을 모아 두다 또는 저축하다','병에 돈을 넣고 꺼내지 않는 행동이 그 뜻을 보여 줘요.'])
 ],'사흘 뒤 새 가격표를 보고 살 것과 남을 돈을 적으세요. 합계가 맞지 않으면 사지 않은 물건을 지우고, 물건과 일이 헷갈리면 누가 어떤 일을 해 주는지 말해 보세요.'),
 topic('10 · 함께 사는 마을','공동체의 약속과 역할을 읽고, 필요한 정보와 실제로 할 일을 연결한다.',
 '다 같이 쓰는 장소에 어떤 약속이 있나요? 같은 장소라도 사람마다 할 일이 달라요. 시범 “A child borrows a ball. A helper writes down the name.” 역할표에서 아이는 공 빌리기, 도우미는 이름 적기와 이어요.',[
 activity(`A simple map can show a whole town on one page. There is no room to draw every tree or building. A small sign can stand for a place. A box on the map tells you what each sign means. We call this box a key. On our class map, a green circle means a park. A blue square means a pool. Two blue squares show two pools. On a different map, a blue square may mean a school. Always look at the key on the map you are using.`,
 ['우리 반 지도 기호표를 완성하세요. 초록색 원 한 개가 나타내는 장소 / 파란색 네모 두 개가 나타내는 장소와 수','공원 / 수영장 두 곳','우리 반 지도에 적힌 뜻으로 읽어요. 학교는 다른 지도에서 가능한 예예요.'],
 ['지도에서 key란 무엇을 알려 주는 부분인가요?','지도 기호의 뜻을 알려 주는 부분 또는 범례','작은 기호가 어떤 장소를 대신하는지 설명하는 칸이에요.']),
 activity(`People can share a space by using it at different times. Take a small hall near a school. On Monday morning, a group of parents meets there. They move the chairs into a circle to talk. In the afternoon, children use the hall for dance practice. They need an open floor. The parents put the chairs by the wall before they leave. After practice the children clean the floor. A list by the door shows who can use the hall next. Everyone can check the list before making a plan.`,
 ['월요일 사용표를 채우세요. 오전 학부모가 떠나기 전에 하는 일 / 오후 어린이가 연습 후에 하는 일','의자를 벽 옆에 놓기 / 바닥 청소하기','학부모가 처음 의자를 원으로 놓는 행동과 떠날 때 벽으로 옮기는 행동을 구별해요.'],
 ['share a space는 장소를 어떻게 쓰는 것인가요?','여러 사람이 한 장소를 함께 사용하다','같은 시간에 있어야만 하는 것은 아니에요. 이 글에서는 시간을 나눠 사용해요.']),
 activity(`How can a class pick a game for a free hour? One way is to vote. Each child picks just one game. The teacher makes a mark beside its name. In this class, the game with the most marks wins. Seven children want a word game. Five want a ball game. Four want a card game. The word game wins. Does this mean that every child likes it best? No. The other children made different choices. The marks help us see those choices even after the class picks a game.`,
 ['투표 결과표를 채우세요. 뽑힌 놀이 / 그 놀이의 표 수 / 다른 두 놀이의 표 수 합계','낱말 놀이 / 7표 / 9표','각 놀이 중 7표가 가장 많아요. 나머지는 5표와 4표를 합쳐 9표예요.'],
 ['이 글에서 vote는 어떤 행동인가요?','원하는 놀이 하나를 골라 표를 던지다','각자 선택을 한 번씩 표시하는 행동이에요. 뽑힌 놀이를 모두 좋아한다는 뜻은 아니에요.']),
 activity(`A town can have a place for lost things. A worker there asks two kinds of questions. Where did you find the thing? What does it look like? Imagine that a boy finds a red cap under a park bench. He takes it to the office. The worker writes down the place and the color. Later a girl comes in for her cap. She says it has a picture of a little fish inside. The worker looks inside the red cap and sees the picture. This detail helps the worker check her story.`,
 ['분실물 기록표를 채우세요. 물건을 발견한 위치 / 물건의 색 / 찾으러 온 아이가 말한 안쪽 그림','공원 벤치 아래 / 빨간색 / 작은 물고기 그림','사무실은 맡긴 곳이에요. 발견 장소는 공원 벤치 아래이고 안쪽의 물고기 그림은 찾으러 온 아이의 설명과 맞아요.'],
 ['마지막 문장의 detail은 이 상황에서 어떤 구체적인 특징을 뜻하나요?','모자 안쪽의 작은 물고기 그림','아이에게 들은 뒤 실제로 모자 안을 살펴 확인한 특징이에요.'])
 ],'일주일 뒤 집 근처 지도나 이용 안내에서 기호와 뜻 또는 사람과 할 일을 두 칸에 나누세요. 표가 뒤섞였으면 장소나 시각부터 표시하고 같은 줄의 행동만 다시 읽으세요.'),

 topic('11 · 눈과 귀로 찾는 예술의 원리','그리기와 음악에서 달라지는 요소와 그대로인 요소를 구별하고 표현 방법을 설명한다.',
 '그림의 느낌을 바꾸려면 무엇을 바꿀까요? 같은 재료도 쓰는 방법에 따라 다른 모습이나 소리가 나요. 시범 “I draw one thick line and one thin line with the same pen.” 바꾼 것은 선의 굵기, 그대로인 것은 펜입니다.',[
 activity(`How can a picture show a long road on a small page? Try this drawing game with a pencil. Draw a road from the bottom of your page to a hill at the top. Put a tall tree beside the road near the bottom. Draw a much smaller tree near the hill. Imagine that both trees are the same size in real life. Which one looks far away in your picture? The small tree does. A change in size on the page can help us see how far away something is.`,
 ['그림 계획표에 두 나무의 위치와 그릴 크기를 짝지으세요. 종이 아래쪽 / 언덕 근처 / 실제 두 나무의 크기 관계','키 큰 나무 / 훨씬 작은 나무 / 실제 크기는 같음','아래쪽 나무는 크게, 언덕 쪽 나무는 작게 그려요. 실제 크기가 같아도 그림에서 크기를 달리하면 거리를 나타낼 수 있어요.'],
 ['far away는 그림 속 나무가 어떻게 보인다는 뜻인가요?','멀리 떨어져 보인다.','언덕 근처의 나무를 작게 그린 효과로, 나무의 실제 키보다 보는 사람과의 거리를 말해요.']),
 activity(`Listen to a song with a strong beat and tap your foot like a clock. Each tap can show one beat. Keep the time between taps the same. Now try a little game with a friend. Tap your foot four times. Your friend can clap once on the first beat and once on the last beat. Start again. This time your friend can clap once on each beat. Your foot still makes four taps each time. The sound of the hands changes, but the beat under the music can stay the same.`,
 ['소리 기록표에 횟수를 쓰세요. 첫 놀이의 손뼉 / 두 번째 놀이의 손뼉 / 놀이 한 번당 발 구르기','2번 / 4번 / 4번','처음에는 첫 박과 마지막 박에만, 다음에는 모든 박에 손뼉을 쳐요. 발은 두 놀이 모두 네 번씩 움직여요.'],
 ['beat가 뜻하는 음악의 기본 단위를 우리말로 쓰세요.','박 또는 박자','발을 같은 시간 간격으로 움직여 짚는 한 번 한 번이 박이에요. 손뼉 수가 바뀌어도 박은 일정할 수 있어요.']),
 activity(`A border is a design along the edge of something like a page. You can make a border for a card with just two shapes. Draw a star, a star and a moon in a row. Then start the same group again. Draw two stars and one moon. Keep going along the top of the card. This is a pattern. The little group of three shapes comes back again and again. Try a new color for all the stars. The colors change, but the shapes still come in the same order.`,
 ['카드 꾸미기 표를 완성하세요. 꾸미는 위치 / 한 묶음의 모양 순서 / 새 색을 칠할 대상','카드 위쪽 가장자리 / 별, 별, 달 / 모든 별','카드 위쪽에 별 두 개와 달 하나씩 이어 그려요. 별의 색만 바꾸므로 모양 순서는 그대로예요.'],
 ['같은 pattern으로 달 바로 뒤에 올 두 모양을 순서대로 쓰세요.','별, 별','달에서 한 묶음이 끝나면 별 두 개로 다음 묶음을 시작해요. 서로 다른 모양의 가짓수와 한 묶음의 길이를 구분해요.']),
 activity(`A print is a picture you can make by pressing one thing onto another. Here is a way to make a leaf print at home. Find a fallen leaf with lines you can feel on the back. Brush a little paint over that side. Put the leaf on paper with the paint facing down. Cover it with another sheet of paper. Press gently with your hand. Lift the top sheet and take the leaf away. Look for the shape of the leaf and its lines on the bottom sheet of paper.`,
 ['잎 찍기 과정도에 채우세요. 물감을 칠할 면 / 종이에 닿는 면 / 아래 종이에서 살펴볼 두 가지','선이 만져지는 잎 뒷면 / 물감을 칠한 면 / 잎 모양과 선','물감을 바른 잎 뒷면이 아래 종이와 닿아야 모양과 선을 옮길 수 있어요. 위 종이는 손으로 누를 때 덮는 종이예요.'],
 ['첫 문장의 print는 이 활동에서 어떤 방법으로 만든 그림인가요?','잎을 종이에 눌러 찍은 그림','물감을 바른 잎을 눌렀다가 떼면 종이에 자국이 남아요. 잎 자체를 붙이는 활동과 달라요.'])
 ],'다음 주에 종이 가장자리에 반복 무늬를 그리고 한 묶음을 선으로 묶으세요. 순서가 헷갈렸다면 먼저 손으로 짚으며 읽고, 색만 바꾼 뒤에도 같은 순서인지 확인해 보세요.'),
 topic('12 · 자료가 들려주는 이야기','기호의 값과 세는 대상을 먼저 확인하고 자료에서 합계나 차이를 구한다.',
 '표에 적힌 수는 무엇을 센 수일까요? 사람이 몇 명인지, 물건이 몇 개인지에 따라 단위가 달라져요. 시범 “Two boys carry three bags each.” 사람 칸은 2명, 가방 칸은 3개씩 두 묶음이므로 6개입니다.',[
 activity(`A picture chart uses small pictures to show numbers. Look at the key before you count the pictures. In a chart about a garden, one flower picture stands for two real flowers. The row for red flowers has four pictures. The row for yellow flowers has three pictures. Count by twos to find the number of real flowers in each row. There are eight red flowers and six yellow flowers. The first row has just one more picture than the second row. In the garden, that means two more red flowers.`,
 ['그림표를 실제 꽃 수로 바꾸세요. 빨간 꽃 / 노란 꽃 / 빨간 꽃이 더 많은 개수','8송이 / 6송이 / 2송이','그림 하나는 꽃 두 송이예요. 그림 네 개와 세 개는 각각 8송이와 6송이이고 차이는 2송이예요.'],
 ['이 그림표의 key를 적용하면 그림 다섯 개는 실제 꽃 몇 송이인가요?','10송이','기호의 값을 알려 주는 key에 따라 2송이씩 다섯 묶음을 세어요.']),
 activity(`When you count things that move, it helps to make a mark for each one. Imagine you are watching bikes go past a shop. Make a short line on your paper for every bike. After four lines, draw the next line across them. Now you have a group of five marks. Start a new group for the next bike. At the end you see two full groups and three more lines. You can count the groups first and then add the three lines. This gives you thirteen bikes in all.`,
 ['기록표를 수로 바꾸세요. 완성된 한 묶음의 값 / 두 묶음 밖의 낱개 수 / 지나간 자전거 수','5 / 3 / 13대','가로지르는 선도 한 대를 뜻해서 한 묶음이 5예요. 두 묶음 10에 낱개 3을 더해요.'],
 ['본문처럼 한 대마다 mark를 남긴다면 자전거 두 대가 함께 지나갈 때 표시를 몇 번 해야 하나요?','2번','세는 대상은 지나간 무리의 수가 아니라 자전거 한 대 한 대예요.']),
 activity(`A line on a chart can show how something changes over time. Think of a bean plant in a pot by a window. Each Friday you find its height and put a dot on the chart. On the first Friday the plant is six centimeters tall. On the second Friday it is ten centimeters tall. On the third Friday it is eleven centimeters tall. Join the dots in time order. The line goes up each week. But the plant grows more in the first week between dots than in the next week.`,
 ['자란 길이 표를 채우세요. 첫째 금요일부터 둘째까지 / 둘째 금요일부터 셋째까지 / 더 많이 자란 구간','4센티미터 / 1센티미터 / 첫째 금요일부터 둘째 금요일까지','10에서 6을 빼면 4이고 11에서 10을 빼면 1이에요. 마지막 날 키가 가장 커도 늘어난 길이는 앞 구간이 더 커요.'],
 ['여기서 height가 뜻하는 것은 무엇인가요?','콩 식물의 키 또는 높이','각 금요일에 식물이 얼마나 큰지 센티미터로 재서 점을 찍어요. 한 주 동안 늘어난 길이는 두 높이의 차이예요.']),
 activity(`Can a class of ten children give more than ten answers to one question? Ask each child to name one or two fruits they like. In this example, eight children name apples and six name pears. No one names any other fruit. The teacher writes each fruit name in a list and puts a mark beside it for each answer. Four children name both fruits. Each of these children counts once in each group. So the list has fourteen marks, but only ten children took part. Always check how many answers each person could give.`,
 ['과일 조사표에 쓰세요. 참여한 어린이 수 / 두 과일을 모두 말한 어린이 수 / 전체 응답 수','10명 / 4명 / 14건','사과 8건과 배 6건을 더하면 14건이에요. 두 과일을 고른 4명이 각각 두 번씩 집계되어 참여 인원보다 4건 많아요.'],
 ['both가 가리키는 과일을 빠짐없이 쓰세요.','사과와 배','언급된 과일은 사과와 배뿐이에요. both는 이 둘을 다 포함해요.'])
 ],'이틀 뒤 가족이나 친구 두 명에게 좋아하는 색을 두 가지씩 물었다고 가정하고 조사 인원과 응답 수를 각각 쓰세요. 수가 같게 나왔다면 사람 한 명 옆에 표시를 두 개씩 그려 다시 세세요.'),
 ]
}
