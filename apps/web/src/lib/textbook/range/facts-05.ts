import type {Unit} from './types'

type Pair=[question:string,answer:string,reason:string]
function page(text:string,chart:Pair,word:Pair):Unit['a']{
 const part=(i:0|1|2)=>'① '+chart[i]+'\n② '+word[i]
 return {text,prompt:part(0),answer:part(1),why:part(2)}
}
function lesson(title:string,goal:string,teach:string,follow:string,x:Unit['a'],y:Unit['a'],a:Unit['a'],b:Unit['a']):Unit{
 return {id:13,title,goal,teach,follow,steps:[x,y],a,b}
}

export function facts05():Unit[]{
 return [
 lesson('05 · 빛은 어디에서 올까','물체를 볼 때 빛이 나오는 곳과 빛이 닿는 곳을 구분하고 물질에 따른 차이를 정리한다.',
 '불이 모두 꺼진 방에서 인형의 색을 알 수 있을까요? 물체에서 온 빛이 눈에 들어와야 볼 수 있어요. “Light from a lamp hits a doll. Some light goes to my eyes.” 빛의 길을 전등 → 인형 → 눈으로 그려 보세요. 화살표는 빛이 가는 방향이에요.',
 '화살표를 눈에서 시작했다면 물체에 닿기 전 빛이 어디서 왔는지 다시 물어보세요. 이틀 뒤에는 책상 위 연필이 보이는 길을 그리고 일주일 뒤에는 창문에 커튼을 치면 무엇이 달라질지 설명해요.',
 page("Here is a small box with a lid. A red toy car is inside. It sits on the bottom. There is a little lamp in the box too. You can look into the box through a small hole. The room is dark. No light comes in from the room. With the lamp off, you cannot see the car. Turn the lamp on. Light hits the car. Some light goes from the car to your eyes. Now you can see the red car. The car was there all the time. Only the light changed.",
 ['램프 상태에 따라 관찰표 두 칸을 채우세요. 꺼졌을 때 보이는 자동차 / 켰을 때 보이는 자동차','꺼졌을 때 보이지 않음 / 켰을 때 빨간 자동차가 보임','바깥빛은 들어오지 않는다. 차는 계속 상자 안에 있고 램프를 켰을 때만 차에서 오는 빛이 눈에 닿는다.'],
 ['글에서 light는 가벼운 정도와 빛 중 무엇을 뜻하나요?','빛','램프에서 나와 차에 닿고 눈으로 들어가는 것이므로 무게를 말하지 않는다.']),
 page("A window can let light into a room. Look at a tree through a clean, clear window. You can see the leaves on the tree. You can see the branches too. Now think of a thick wooden door with no holes in it. Close the door and stand in front of it. You cannot see the tree through the wood. Light from the tree can pass through the glass. It cannot pass through the thick wood. This is why a small glass window in a door can be useful.",
 ['재료 비교표를 채우세요. 맑은 유리를 통해 볼 수 있는 나무의 부분 두 가지 / 두꺼운 나무판을 통해 그 두 부분이 보이는지','나뭇잎과 나뭇가지 / 둘 다 보이지 않음','leaves와 branches가 모두 필요하다. 깨끗한 유리는 나무에서 오는 빛을 통과시킨다. 구멍 없는 두꺼운 나무판은 그 빛을 막는다.'],
 ['pass through는 빛이 재료를 어떻게 한다는 뜻인가요?','통과하다','빛이 재료의 한쪽에서 다른 쪽으로 지나간다는 뜻이다. 유리의 경우가 이에 해당한다.']),
 page("Is a mirror a little lamp? It can look very bright. But where does that light come from? Put a small mirror on a desk in a dark room. Shine a flashlight on the mirror at an angle. You can make a bright spot on a white wall. Turn the mirror a little. The spot moves to a new place. Turn off the flashlight and the spot is gone. The mirror does not make its own light. It sends the light from the flashlight in a new direction.",
 ['관찰 기록 두 칸에 벽의 밝은 점이 어떻게 되는지 쓰세요. 거울을 조금 돌릴 때 / 손전등을 끌 때','점의 위치가 바뀜 / 점이 사라짐','거울이 빛을 보내는 방향이 바뀌면 점이 움직인다. 손전등을 끄면 보낼 빛이 없어져 점도 사라진다.'],
 ['direction은 여기서 빛의 밝기와 나아가는 방향 중 무엇인가요?','나아가는 방향','거울을 돌렸더니 점의 위치가 바뀐 것이 단서다. 밝기의 크기를 비교하지 않는다.']),
 page("On a sunny day, you can read a book near a window. Where does the light come from? The sun makes light. The book does not make light. Light comes through the window and falls on the open book. The white paper sends some of this light to your eyes. You can see the dark letters on the page. At night you can use a desk lamp to read the same book. The source of light is different. The paper still sends some light to your eyes.",
 ['독서할 때의 빛의 출발점 두 칸을 쓰세요. 본문의 맑은 낮 / 밤에 켜는 기구','태양 / 책상용 전등','낮에는 햇빛이 창문을 지나고 밤에는 책상 전등이 빛을 낸다. 종이는 두 경우 모두 빛의 일부를 눈 쪽으로 보낸다.'],
 ['source of light의 뜻을 쓰고 본문에서 종이가 여기에 해당하는지 답하세요.','빛을 내는 것인 광원 / 종이는 해당하지 않음','빛을 스스로 만드는 것과 받은 빛을 보내는 것을 구분한다. 종이는 받은 빛을 보낸다.'])),
 lesson('06 · 그림자의 모양과 자리','빛을 가리는 물건의 위치와 모양을 바꾸었을 때 그림자가 어떻게 달라지는지 비교한다.',
 '손그림자 놀이에서 벽과 손전등 사이에는 무엇이 있을까요? “A ball blocks the light. A dark shape is on the wall.” 공이 빛을 막아 벽에 어두운 모양이 나타나요. 위치표에는 손전등 → 공 → 벽이라고 씁니다.',
 '그림자가 광원 쪽에 있다고 답하면 빛이 벽까지 가는 길을 손가락으로 따라가게 하세요. 사흘 뒤에는 같은 물건으로 거리만 바꾸고, 일주일 뒤에는 거리 대신 물건의 방향만 바꿔 예상 그림을 그려요.',
 page("Make a rabbit with your hand in front of a wall. Hold up two fingers for its long ears. Keep the other fingers down. A friend can shine a small light at the wall with your hand in the way. The hand stops some of the light. On the wall you see a dark shape with two long ears. This is a shadow. Put one finger down. The rabbit on the wall now has just one long ear. Your hand has changed its shape, and the shadow has changed too.",
 ['손 모양과 벽의 그림자를 짝지어 두 칸을 채우세요. 손가락 두 개를 들 때 귀 수 / 그중 하나를 내릴 때 귀 수','두 개 / 한 개','빛을 막는 손가락이 두 개에서 한 개로 줄어 벽에 보이는 긴 귀 모양도 하나만 남는다.'],
 ['shadow를 우리말로 쓰고 이 글에서 어디에 생겼는지 적으세요.','그림자 / 벽','손이 빛의 일부를 막아 벽에 생긴 어두운 모양이다.']),
 page("A little paper boat with a tall sail stands between a small lamp and a white screen. The boat is made of thick black paper. Its shadow looks like a boat on the screen. Leave the lamp and the screen in place. Move the boat closer to the lamp. Its shadow gets bigger. Now move the boat close to the screen. The shadow is now smaller than it was near the lamp. The paper boat itself is still the same size. Only the size of its shadow has changed.",
 ['빛을 막는 종이배만 옮겼을 때의 변화표를 쓰세요. 처음보다 전등 가까이 옮겼을 때의 그림자 크기 변화 / 전등 곁에서 화면 가까이 옮겼을 때의 그림자 크기 변화','처음보다 커짐 / 전등 가까이에 있을 때보다 작아짐','전등과 화면은 고정했다. 전등 가까이에서는 더 넓은 부분의 빛을 가려 그림자가 커진다. 배 자체의 크기는 같다.'],
 ['screen은 여기서 종이배를 만드는 재료인가요, 그림자가 맺히는 물건인가요? 색도 적으세요.','그림자가 맺히는 물건 / 흰색','검은 종이는 배의 재료이고 흰 화면에 배 모양이 나타난다.']),
 page("Stand a toy bear on a large sheet of white paper. Leave space on both sides of the bear. Put a small lamp on the left of the bear. The lamp is a little higher than the bear. Look for the shadow on the paper. It falls to the right of the bear. Now put the lamp on the right at the same height. The shadow falls to the left. The bear stays in one place. Its shadow is on the side away from the lamp each time.",
 ['곰을 기준으로 방향표를 채우세요. 전등이 왼쪽일 때 그림자 방향 / 전등이 오른쪽일 때 그림자 방향','오른쪽 / 왼쪽','곰이 전등에서 온 빛을 가린다. 두 경우 모두 그림자는 전등이 있는 쪽의 반대편에 생긴다.'],
 ['height는 무엇의 높이를 뜻하나요? 전등을 옮길 때 그 높이는 달라졌나요?','전등의 높이 / 그대로였다.','같은 높이에서 전등의 좌우 위치만 바꿨다. 곰의 위치도 고정했다.']),
 page("Here are two round cards. One has a small star drawn on it in black ink. The other has a hole in the shape of a star. Both cards are made of thick paper. Hold each card upright and parallel to a white wall. Shine a small light on it from the front. Look at the wall behind each card. The first shadow is a dark circle. You cannot see the ink star in it. In the second shadow there is a bright star. Light can go through the hole.",
 ['둥근 그림자 안쪽을 비교하세요. 잉크로 별을 그린 카드 / 별 모양 구멍을 낸 카드','별이 보이지 않음 / 밝은 별 모양이 보임','첫 카드는 잉크 부분과 나머지 종이가 모두 빛을 막는다. 두 번째는 구멍으로 빛이 지나간다.'],
 ['hole은 어떤 뜻인가요? 두 번째 카드에서 그 모양을 영어 한 단어로 쓰세요.','구멍 / star','빛이 지나가는 빈 부분을 뜻한다. 카드 전체는 원이지만 구멍은 별 모양이다.'])),
 lesson('07 · 떨림으로 만나는 소리','소리가 날 때의 움직임을 관찰하고 소리의 크기와 높이, 소리가 전해지는 길을 구별한다.',
 '목소리를 낼 때 목에 손끝을 가볍게 대면 어떤 느낌일까요? “I hum. My throat moves a little.” 가만히 콧노래를 부르면 목에서 작은 떨림이 느껴져요. 관찰표에 행동은 콧노래 부르기, 느낌은 떨림으로 나누어 씁니다.',
 '높은 소리를 큰 소리로 해석하면 한 음을 유지하며 작게 불렀다가 크게 불러 봅니다. 이틀 뒤에는 소리의 크기와 높이를 두 열로 나누고 일주일 뒤에는 다른 악기에서 떨리는 부분을 찾아봅니다.',
 page("Look at the top of a drum. It has a thin skin. Put a few small bits of paper on the skin. The paper is still. Now tap the drum near the edge. You can hear a sound and see the paper jump. What makes it jump? The skin of the drum moves up and down very fast. We call this movement a vibration. The moving skin lifts the paper. When the skin stops moving, the paper comes to rest and the sound of the drum ends.",
 ['북 윗면의 움직임에 따라 종잇조각의 상태를 쓰세요. 두드리기 전 / 북 윗면이 빠르게 움직일 때','가만히 있음 / 튀어 오름','북 윗면이 빠르게 오르내리면서 종이를 밀어 올린다. 눈에 잘 보이지 않는 떨림을 종이로 확인한다.'],
 ['vibration은 무슨 뜻인가요? 이 글에서 직접 그 움직임을 일으키는 북의 부분은 어디인가요?','진동 또는 떨림 / 북 윗면의 얇은 막','종이는 막의 움직임을 보여 준다. 막이 위아래로 빠르게 움직이는 것이 진동이다.']),
 page("A ruler can make a sound on a desk. Hold one end down and let the other end hang over the edge. Pull the free end down a little and let it go. Listen to the soft sound. Keep the ruler in the same place. This time pull the end down a little more and let it go. The sound is louder. The end of the ruler moves up and down a greater distance. Bigger movements can make a louder sound. You still have the same ruler.",
 ['자의 위치는 그대로입니다. 처음보다 더 당겼을 때 끝이 움직이는 거리 / 들리는 소리의 크기를 비교해 쓰세요.','움직이는 거리가 더 커짐 / 소리가 더 커짐','같은 자에서 움직임의 폭을 바꿨다. 더 크게 떨릴 때 더 큰 소리가 난다는 관찰이다.'],
 ['soft는 여기서 자의 감촉인가요, 소리의 크기인가요? 그 뜻을 쓰세요.','소리의 크기 / 소리가 작은','처음의 소리와 나중의 더 큰 소리를 비교한다. 자가 부드럽다는 뜻이 아니다.']),
 page("A guitar has strings. A string moves back and forth when you play it. You can change the sound of one string with a finger. First play the open string. Then press it down near the middle and play the part between your finger and the bridge. The bridge is a small part on the body of the guitar. Now a shorter part of the string moves. It moves back and forth faster. You hear a higher note. This change in the high or low sound is a change in pitch.",
 ['같은 기타 줄을 가운데 근처에서 누른 뒤의 변화를 두 칸에 쓰세요. 떨리는 부분의 길이 / 음의 높이','짧아짐 / 높아짐','손가락과 줄을 받치는 부분 사이만 떨린다. 떨리는 부분이 더 짧아지면 더 빠르게 떨려 높은 음이 난다.'],
 ['pitch는 소리가 얼마나 큰지와 얼마나 높은지 중 무엇을 나타내나요?','소리의 높낮이','빠르거나 느린 떨림과 연결되는 음의 높낮이를 말한다. 음량은 묻지 않는다.']),
 page("Two friends have a phone made of two paper cups and a long string. The string joins the bottoms of the cups. One child speaks into a cup. The other holds the second cup to her ear. They walk apart until the string is tight. The first cup shakes a little when the child speaks. The string carries these small movements to the other cup. That cup shakes too. The girl can hear her friend. A loose string does not carry the movements as well as a tight one.",
 ['소리가 전해지는 도식의 빈칸을 채우세요. 말하는 쪽 종이컵 → 첫째 칸 → 둘째 칸 → 듣는 아이의 귀','팽팽한 실 → 듣는 쪽 종이컵','첫 컵 바닥의 떨림을 실이 전달해 반대쪽 컵도 떨린다. 여기서는 실전화기를 따라 전달되는 순서를 적는다.'],
 ['tight는 실이 어떤 상태라는 뜻인가요? 글에 나온 반대말을 영어로 쓰세요.','팽팽한 / loose','두 아이가 멀어지며 실을 팽팽하게 했다. 늘어진 상태의 실은 떨림을 잘 전하지 못한다.'])),
 lesson('08 · 모양이 달라지는 물','고체와 액체의 모양을 비교하고 물의 상태가 변하기 전과 뒤를 생활 속 관찰로 구별한다.',
 '물을 그릇에서 병으로 옮기면 모양은 어떻게 될까요? “Milk flows into a bowl. A spoon keeps its shape.” 우유는 그릇 모양에 맞춰 흐르고 숟가락은 모양을 유지합니다. 물질을 담는 그릇과 안에 든 물질을 구분해요.',
 '무엇이 달라졌는지 모르면 처음 모습과 나중 모습을 따로 그리게 합니다. 사흘 뒤 변화 화살표를 가리고 방향을 다시 쓰고, 일주일 뒤에는 물이 공기 중으로 가는 경우와 공기에서 물방울이 되는 경우를 대조합니다.',
 page("Put a small stone in a wide bowl. Then move the stone to a tall cup. The stone still has the same shape. Now take the stone out. Pour some water into the bowl. The water spreads out along the bottom. Pour all that water into the narrow cup. It comes up higher in the cup. The water changes shape to fit each container. The stone is a solid. Water in the cup is a liquid. The cup holds the same amount of water you had in the bowl.",
 ['넓은 그릇에서 좁은 컵으로 옮긴 뒤의 모양을 비교하세요. 돌의 모양 / 물의 모양','돌은 그대로임 / 물은 컵에 맞게 바뀜','돌은 담는 곳을 바꿔도 모양이 같다. 물의 높이가 올라가도 물을 더 넣은 것은 아니다.'],
 ['liquid는 무엇을 뜻하나요? 그릇과 물 중 글에서 이에 해당하는 것을 쓰세요.','액체 / 물','흐르면서 담은 곳의 모양에 맞게 변하는 물질을 말한다. 그릇은 물을 담는 도구다.']),
 page("A small ice cube sits on a plate in a warm room. At first you can see its corners. Soon the corners look round, and a little water appears on the plate. The cube gets smaller as the water around it grows into a little pool. In time there is no ice left. The ice takes in heat from the room and turns into liquid water. This change is called melting. The plate now holds water that was once part of the hard ice cube.",
 ['시간에 따른 모습을 적으세요. 처음 접시 위 물질과 상태 / 얼음이 모두 녹은 뒤 물질과 상태','얼음인 고체 / 물인 액체','방에서 열을 받은 얼음이 녹아 액체가 되었다. 모서리가 둥글게 되는 중간 단계와 마지막 상태를 구분한다.'],
 ['melting의 뜻을 쓰고 얼음이 되는 변화와 같은 방향인지 답하세요.','녹는 것 / 반대 방향','고체에서 액체로 변하는 것이 녹는 것이다. 물이 얼음이 되는 것은 액체에서 고체로 가는 변화다.']),
 page("After a game in the rain, a wet shirt hangs on a line in the yard. At first a few drops fall to the ground. Soon the drops stop, but the shirt is still wet. Later the shirt feels dry. Where did the rest of the water go? Water can leave a wet shirt and go into the air as a gas. We call this gas water vapor. You cannot see it. The change from liquid water to water vapor is called evaporation. It can happen without boiling the water.",
 ['물의 이동 경로를 두 칸에 적으세요. 처음에 물방울이 떨어진 곳 / 나중에 수증기가 들어간 곳','땅 / 공기 중','물방울이 멈춘 뒤에도 옷은 젖어 있었다. 남은 물은 기체로 바뀌어 공기 중으로 이동한다.'],
 ['evaporation은 물이 어떤 상태에서 어떤 상태로 변하는 것인가요?','증발로, 액체에서 기체로 변함','액체인 물이 보이지 않는 수증기가 된다. 물을 끓이지 않아도 일어날 수 있다.']),
 page("A cold can of juice stands on a table in a warm room. There is water in the air, but you cannot see it as a gas. The outside of the can is dry at first. Soon little drops of water form on it. The can is still closed. The drops come from water vapor in the air near the cold can. As the vapor cools, some of it turns into liquid water. This change is called condensation. The sweet juice is still inside the can.",
 ['캔 바깥 물방울의 변화를 도식으로 적으세요. 물방울이 되기 전 어디에 있던 무엇인지 / 식은 뒤 맺힌 물질과 위치','공기 중의 수증기 / 캔 바깥쪽의 액체 물','닫힌 캔 안의 주스가 새어 나온 것이 아니다. 차가운 캔 가까이에서 공기 중 수증기 일부가 식어 겉면에 물로 맺혔다.'],
 ['condensation은 수증기가 물방울로 변하는 것과 물방울이 수증기로 변하는 것 중 어느 쪽인가요?','수증기가 물방울로 변하는 것인 응결','기체가 식어 액체로 바뀌는 방향이다. 액체에서 기체로 가는 변화와 구분한다.']))
 ]
}
