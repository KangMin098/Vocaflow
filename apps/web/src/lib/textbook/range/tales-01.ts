import type {Unit} from './types'
type Task=Unit['a']
type Pair=[string,string]
function activity(text:string,prompt:Pair,answer:Pair,why:Pair):Task{
 const lines=([a,b]:Pair)=>'① '+a+'\n② '+b
 return {text,prompt:lines(prompt),answer:lines(answer),why:lines(why)}
}
function lesson(title:string,goal:string,teach:string,items:[Task,Task,Task,Task],follow:string):Unit{
 return {id:15,title,goal,teach,steps:items.slice(0,2),a:items[2],b:items[3],follow}
}

export function tales01():Unit[]{
 return [
 lesson('하루의 작은 소동 · 막힌 일을 풀어요','주인공의 계획이 어긋난 까닭과 해결 행동을 한 문장으로 잇고 결말의 단서를 찾는다.',
 '나가기 직전에 준비물이 사라진 적이 있나요? “A gust blew my hat away. I caught it with my net.” 바람에 모자가 날아가서 뜰채로 잡았다고 한 문장으로 말해요. 무엇으로 잡았는지 묻는다면 net이 근거입니다. 요약은 문제와 해결을 연결하면 2점, 한쪽만 맞히면 1점입니다. 두 번째 질문은 이야기 속 단서에 맞으면 1점입니다. 뜻이 같은 말도 좋아요.',[
 activity(`Nina had ten minutes to get ready for the school play. She put on her black tail and her little pink nose. But where were her cat ears? “I can't be a cat with no ears!” she cried.\n\nA paper bag sat on the desk. Nina cut two triangles from it and drew pink lines inside them. She fixed them to her hair band with tape. “Meow!” she said at the door. Even the big dog in the play jumped back.`,
 ['니나가 새 귀를 만든 까닭과 만든 방법을 한 문장으로 말하세요.','마지막에 니나의 고양이 소리에 누가 어떻게 반응했나요?'],
 ['연극에 쓸 고양이 귀가 보이지 않아 종이봉투를 잘라 머리띠에 붙였다.','연극 속 큰 개가 뒤로 펄쩍 뛰었다.'],
 ['귀를 찾지 못한 문제와 종이로 귀를 만든 해결을 잇습니다. 종이 세모를 머리띠에 달았다고 해도 됩니다.','the big dog와 jumped back이 단서입니다. 개 역할을 맡은 아이가 놀라 뒤로 뛰었다는 말도 맞습니다.']),
 activity(`Ben wanted to take a picture of his first snowman before lunch. He ran inside for his camera. When he came back, a brown rabbit was eating the long carrot nose. “Hey! I need that!” Ben called.\n\nThe rabbit ran off with the last bite. Ben looked down at his boots. A round red stone lay between them. He pushed it into the snow and took his picture. His snowman looked just like a happy clown with a cold nose.`,
 ['벤이 눈사람에 빨간 돌을 끼운 까닭과 그 결과를 한 문장으로 요약하세요.','벤이 돌을 발견한 정확한 위치는 어디인가요?'],
 ['토끼가 당근 코를 먹어 버려 빨간 돌로 새 코를 달고 사진을 찍었다.','자기 장화 두 짝 사이'],
 ['당근을 잃은 일과 대체한 뒤 사진을 찍거나 광대 같은 얼굴이 된 일을 연결합니다.','between them의 them은 앞에 나온 boots입니다. 두 발 사이도 인정합니다.']),
 activity(`On the way to music class, Rosa heard a funny song. It came from her lunch bag. Every step made a loud little ding. “Please be quiet,” she told the bag. The class was about to begin.\n\nInside, her spoon was hitting a metal cup. Rosa took off her clean scarf and wrapped it around the spoon. She shook the bag. Nothing! At lunch she took the scarf off again. “Your turn to sing,” she told the spoon.`,
 ['로사가 소리의 원인을 알아내고 어떻게 조용하게 만들었는지 한 문장으로 말하세요.','수업 전에 소리가 멈췄는지 확인하려고 로사가 한 행동은 무엇인가요?'],
 ['숟가락이 금속 컵에 부딪혀 소리가 나서 목도리로 숟가락을 감쌌다.','가방을 흔들어 보았다.'],
 ['숟가락과 컵의 충돌이 원인이고 숟가락을 천으로 싼 것이 해결입니다.','She shook the bag이 단서입니다. 마지막에 목도리를 푼 것은 점심때입니다.']),
 activity(`Kai was all set for a game of marbles. He opened his little tin box on the front steps. Out went the marbles, down the steps and into the tall grass! “How will I find them all?” he said.\n\nThen the sun came out. Something blue flashed under a leaf. Kai got down low and looked for more little lights. One by one, he filled the box again. This time he opened it on a flat rug indoors.`,
 ['카이가 잃어버린 구슬을 어떻게 다시 모았는지 문제와 해결을 한 문장으로 쓰세요.','같은 일을 피하려고 마지막에 어디에서 상자를 열었나요?'],
 ['구슬이 풀 속으로 굴러가자 카이는 햇빛에 반짝이는 곳을 찾아 다시 모았다.','집 안의 평평한 깔개 위'],
 ['풀 속에 흩어진 상황과 빛을 단서로 찾은 행동이 필요합니다. 반짝임을 따라 찾았다는 표현도 맞습니다.','a flat rug indoors를 확인합니다. 실내의 평평한 매트도 인정합니다.'])
 ],'이틀 뒤 귀, 돌, 목도리, 구슬 중 하나만 보고 처음의 문제와 마지막 장면을 말하세요. 물건 이름만 떠오르면 그 물건을 쓰기 직전에 무슨 일이 있었는지부터 다시 읽어요.'),
 lesson('가족 · 서로 다른 바람을 들어요','가족이 서로 원하는 것을 찾고 두 사람에게 맞는 해결과 그 결과를 설명한다.',
 '한 사람은 불을 켜고 한 사람은 끄고 싶다면 왜 그럴까요? “I wanted to read. Dad needed sleep. I took my book to the kitchen.” 아빠가 자야 해서 부엌으로 책을 가져갔다고 말하면 둘의 바람이 함께 보입니다. 문제와 해결을 이은 한 문장은 2점, 한 요소만 맞으면 1점입니다. 행동을 보여 주는 세부 답은 1점이며 같은 뜻도 인정합니다.',[
 activity(`“I need a long box for my train,” said Leo. He held up the last long box in the house. “But my bear needs a bed,” said his little sister. She took the other end of the box. Neither child let go.\n\nLeo looked at the bear in her arms. “Does he like night trains?” he asked. They put a pillow inside the box and drew wheels on the sides. Soon the bear was asleep on his first long trip.`,
 ['두 아이가 상자를 서로 원한 이유와 함께 만든 것을 한 문장으로 말하세요.','레오가 동생의 곰에게 밤 기차를 제안한 까닭은 무엇일까요?'],
 ['레오는 기차를, 동생은 곰 침대를 원해서 곰이 자며 여행할 기차를 함께 만들었다.','기차 놀이를 하면서 곰도 재울 수 있기 때문이다.'],
 ['기차와 침대가 한 상자에서 합쳐진 점을 봅니다. 잠자는 기차를 만들었다는 말도 맥락이 같으면 됩니다.','베개를 넣고 바퀴를 그린 행동이 두 놀이를 함께 하려는 생각을 보여 줍니다.']),
 activity(`Mia was trying to learn a new song on her drum. Her baby brother was trying to sleep. Each time she hit the drum, his little eyes opened wide. “Just one more song?” Mia asked. Mom shook her head.\n\nMia carried her sticks to the sofa. She played the whole song on a soft pillow. Her brother slept through it all. When he woke up, Mom put him on her knee. “Ready for the big show?” she asked.`,
 ['미아가 북 대신 베개를 두드린 이유와 결과를 한 문장으로 말하세요.','엄마가 처음에는 고개를 저었는데 마지막에는 공연을 제안한 이유는 무엇인가요?'],
 ['북소리에 아기가 잠을 못 자서 미아가 베개로 연습하자 아기가 푹 잤다.','아기가 잠에서 깨어 더는 잠을 방해할 걱정이 없어서다.'],
 ['동생의 잠을 지키면서도 연습을 끝낸 점을 설명해도 맞습니다.','When he woke up이 전환점입니다. 연주가 더 좋아졌다는 말은 본문에 없습니다.']),
 activity(`Dad liked his soup hot with lots of black pepper in it. June liked hers without any pepper at all. On Sunday it was June's turn to cook. She was reaching for the pepper when Dad came in. “How much will you put in?” he asked.\n\n“None,” said June. Dad's smile went away. Then she set a tiny dish of pepper beside his bowl. Dad added a big spoonful to his own soup. “Just right,” they both said at once.`,
 ['준과 아빠의 입맛이 어떻게 달라서 준이 어떤 방법을 썼는지 한 문장으로 쓰세요.','준이 후추를 넣지 않겠다고 하자 아빠의 얼굴이 어떻게 달라졌나요?'],
 ['아빠만 후추를 좋아해서 준은 수프에 넣지 않고 아빠 그릇 옆에 후추를 따로 뒀다.','아빠 얼굴에서 미소가 사라졌다.'],
 ['한 냄비에 넣는 대신 원하는 사람이 자기 그릇에 넣도록 한 점을 인정합니다.','웃음을 멈췄다 또는 실망한 표정이 됐다는 답도 맞습니다. 마지막에는 둘 다 만족합니다.']),
 activity(`Sam wanted to walk fast to the park. Grandpa stopped at every tree to look for birds. “We'll never get to the swings!” Sam said. Grandpa pointed to a bench by the swings. “Can we watch from there?”\n\nSam ran ahead and saved him a seat. Up went the swing. Down came a little bird onto the empty seat next to Grandpa. “Look, Sam!” he called. Sam laughed. “I think that bird wants a turn on the swing, too!”`,
 ['샘과 할아버지가 하려던 일이 달라서 어디에서 두 활동을 함께 했는지 한 문장으로 쓰세요.','마지막에 샘이 새도 그네를 타고 싶다고 농담한 계기는 무엇인가요?'],
 ['샘은 그네를 타고 할아버지는 새를 보고 싶어서 그네 곁 벤치를 새 관찰 장소로 정했다.','새가 그네 옆에 앉은 할아버지 바로 곁의 빈자리에 내려왔다.'],
 ['두 활동을 같은 장소에서 할 수 있게 한 해결을 확인합니다.','새가 그네 근처 벤치에 날아와 앉았다는 답을 인정합니다. 새가 실제 그네를 탄 것은 아닙니다.'])
 ],'이틀 뒤 가족 두 사람의 바람을 말풍선 하나씩에 적고 두 말풍선을 모두 살리는 마지막 행동을 떠올리세요. 한 사람만 즐거웠다고 답했다면 다른 사람이 마지막에 무엇을 했는지 다시 찾아보세요.'),
 lesson('친구 · 오해를 풀어 주는 단서','친구의 행동을 처음에 어떻게 이해했는지와 나중에 알게 된 사실을 연결하고 오해를 푼 단서를 찾는다.',
 '친구가 내 말을 듣지 못하면 어떤 기분일까요? “I called. Jo kept walking. Then I saw her earphones.” 이어폰을 보고 일부러 무시한 것이 아닐 수 있다고 생각합니다. 처음 생각과 새로 알게 된 사실을 연결하면 2점, 하나만 말하면 1점입니다. 생각을 바꾼 단서까지 찾으면 1점입니다. 같은 뜻도 인정합니다.',[
 activity(`Ella made a paper crown for her friend May. At lunch she saw it in the wastebasket by May's desk. “You threw it away!” Ella said. May looked up from her book. “My crown? Look inside my bag.”\n\nThere was the crown, safe in a box. May pulled the paper out of the basket. It was a strip with holes where Ella had cut out the stars. “Oh,” said Ella. “I'm sorry. Shall we make a crown for your doll, too?”`,
 ['엘라가 왜 화가 났다가 사과했는지 한 문장으로 설명하세요.','휴지통에서 왕관처럼 보인 종이는 실제로 무엇이었나요?'],
 ['메이가 왕관을 버렸다고 오해했지만 가방 안에서 진짜 왕관을 보고 사과했다.','별을 오리고 남은 구멍 난 종이 조각'],
 ['버렸다고 생각한 까닭과 무사한 왕관을 확인한 사실을 잇습니다.','a strip with holes가 근거입니다. 별 모양을 잘라 낸 뒤의 자투리 종이도 맞습니다.']),
 activity(`Max waved at Finn across the pool. Finn looked right at him and walked away. Max felt hurt. They always swam together on Fridays. He sat down on the steps and kicked the water.\n\n“Has anyone seen my glasses?” Finn asked a boy near the door. Max found them under a towel. He took them over to Finn. “There you are!” Finn cried as he put them on. Max smiled and waved again. This time two hands waved back.`,
 ['맥스가 무시당했다고 느꼈다가 다시 웃게 된 까닭을 한 문장으로 쓰세요.','마지막에 핀이 맥스의 인사에 답한 방식은 무엇인가요?'],
 ['핀이 그냥 지나가 서운했지만 안경 없이 알아보지 못했다는 것을 알고 오해가 풀렸다.','두 손을 흔들어 답했다.'],
 ['안경을 쓴 뒤에야 알아본 반응으로 처음 상황을 설명합니다. 핀이 잘 못 봤다고 표현해도 됩니다.','two hands가 핵심입니다. 말로만 인사했다는 답은 마지막 동작을 놓칩니다.']),
 activity(`A picture of a green frog was on the class wall. It looked just like the frog in Lily's notebook. “You saw my drawing and made the same one,” she told Mark. He took her to the school pond.\n\n“Sit here,” he said. A frog with a yellow spot on its nose sat on a rock. Lily knew that spot. “We drew the same frog!” she said. The next day they sat by the pond together and drew its little black feet.`,
 ['릴리가 처음에 마크를 의심했다가 생각을 바꾼 까닭을 한 문장으로 쓰세요.','연못에서 릴리가 알아본 개구리의 특별한 표시는 어디에 있는 무슨 색 점인가요?'],
 ['자기 그림과 비슷해 마크가 따라 그렸다고 생각했지만 같은 개구리를 보고 그렸음을 알았다.','코에 있는 노란 점'],
 ['그림이 닮은 원인이 모방에서 같은 대상을 관찰한 것으로 바뀌어야 합니다.','yellow spot on its nose를 확인합니다. 검은색은 다음 날 그린 발의 색입니다.']),
 activity(`Noah and Grace used a special knock for their tree house. On Saturday Noah heard it while he was reading inside. He opened the little door. Nobody was there. It happened again. “Stop hiding, Grace!” he shouted.\n\nJust then Grace came up the hill with both hands full of books. They heard the knock together. A stick was hitting the roof in the wind. “Come in, Mr. Stick,” Noah said. Grace pulled up a tiny chair for their new guest.`,
 ['노아가 그레이스의 장난이라고 생각한 일의 진짜 원인을 한 문장으로 설명하세요.','그레이스가 일부러 두드린 것이 아님을 둘이 함께 확인한 순간은 언제인가요?'],
 ['비밀 노크가 들려 그레이스가 숨은 줄 알았지만 바람에 나뭇가지가 지붕을 치는 소리였다.','둘이 함께 노크 소리를 듣고 나뭇가지가 지붕을 치는 것을 확인했을 때'],
 ['친구의 장난이라는 오해와 바람에 움직인 나뭇가지라는 원인을 모두 담습니다.','함께 소리를 들었을 때라고 해도 됩니다. 문만 처음 열어 봤을 때는 원인을 몰랐습니다.'])
 ],'이틀 뒤 단서가 나온 장면을 가리고 처음 장면만 읽으세요. 내가 주인공이라면 무엇을 확인할지 말한 뒤 결말과 비교합니다. 처음 생각을 사실로 썼다면 생각했다와 알게 됐다를 이어 다시 요약하세요.'),
 lesson('함께하는 선택 · 친구의 자리를 만들어요','함께하려는 마음이 행동으로 드러나는 장면을 찾고 그 선택이 결말에 준 영향을 말한다.',
 '놀이에 끼기 어려웠던 친구에게 어떻게 손을 내밀까요? “Bo had no skates. We made snow dogs together.” 보에게 스케이트가 없어 함께 눈으로 강아지를 만들었다고 요약합니다. 놀이를 바꾼 행동에서 함께하고 싶은 마음을 읽을 수 있어요. 문제와 해결 각 1점, 이야기 속 근거가 맞는 세부 답 1점입니다. 같은 뜻으로 바꿔 말해도 됩니다.',[
 activity(`At the class picnic by the river, Ruby asked everyone to sing a funny song. The others knew all the words. Dan was new at school. He tried to join in, but his mouth was always one word behind.\n\nRuby stopped and picked up two wooden spoons. “Can you play these?” she asked. Dan tapped the spoons together. Soon everyone was singing to his beat. At the end Ruby waited for Dan to give the song one last loud tap.`,
 ['댄이 노래에 바로 참여하기 어려웠던 이유와 루비가 도운 방법을 한 문장으로 쓰세요.','루비가 노래 끝에서 댄을 기다린 이유는 무엇인가요?'],
 ['새로 온 댄이 가사를 따라가지 못해 루비가 나무 숟가락으로 박자를 맞추게 했다.','댄이 마지막 박자를 크게 치며 노래를 끝내게 하려고'],
 ['가사를 몰랐다는 표현도 됩니다. 노래를 부르는 대신 박자를 맡아 참여한 점을 담습니다.','one last loud tap이 단서입니다. 댄에게 마무리를 맡기려 했다고 해도 맞습니다.']),
 activity(`“Let's race to the big oak tree!” said Zack. His friend Ivy looked at the thick bandage around her left foot. “I can walk now, but I can't run yet.” She turned to go home.\n\nZack picked up a leaf. “Let's see who can walk to the tree with a leaf on their head.” Ivy put a leaf on her hair. Zack took one fast step. His leaf fell straight into his mouth. Ivy laughed so hard that her leaf fell, too.`,
 ['잭이 달리기 시합을 다른 놀이로 바꾼 까닭과 새 놀이 방법을 한 문장으로 말하세요.','아이비의 나뭇잎이 떨어진 직접적인 이유는 무엇인가요?'],
 ['아이비가 아직 달릴 수 없어 머리에 잎을 얹고 나무까지 걷기로 했다.','잭의 잎이 입에 들어간 것을 보고 크게 웃어서'],
 ['걸을 수는 있다는 조건에 맞춰 머리에 잎을 올리고 걷는 놀이로 바꿨습니다.','아이비가 너무 세게 웃었다는 답도 인정합니다. 빠른 걸음으로 잎이 떨어진 사람은 잭입니다.']),
 activity(`The school bus was late. Ava and her friends began to play a card game at the bus stop. There were only enough cards for three players. When Jay came along, he stood behind Ava and watched.\n\nAva spread her cards on her bag. “Be on my team, Jay. You pick a card and I'll put it down.” Jay pointed to a red kite. It matched the kite on the ground. “A point for us!” they shouted as the bus came around the corner.`,
 ['제이가 구경만 해야 했던 이유와 에이바가 함께하게 한 방법을 한 문장으로 쓰세요.','두 사람이 한 팀이 된 뒤 카드를 고르는 역할과 내려놓는 역할을 각각 누가 맡았나요?'],
 ['카드가 세 명분뿐이라 제이가 구경하자 에이바가 자기와 한 팀을 이루자고 했다.','고르는 사람은 제이, 내려놓는 사람은 에이바'],
 ['카드 부족과 한 자리를 같이 쓰는 해결을 연결합니다. 둘이 역할을 나눴다는 말도 됩니다.','You pick은 제이에게 한 부탁이고 뒤의 I는 에이바입니다. 두 역할이 모두 맞아야 합니다.']),
 activity(`The children on our street wanted to put on a puppet show. Tess made a fox and a mouse. Her friend Will wanted to help, but he was afraid to speak in front of people. “I can make rain,” he said softly.\n\nTess gave him a place behind the curtain. Will shook a box of dry peas as the fox opened an umbrella. A little girl in the front row put up her hood. Will smiled. His rain sounded real!`,
 ['윌이 말하는 역할 대신 어떤 일을 맡게 됐는지 그 까닭과 함께 한 문장으로 쓰세요.','관객의 어떤 행동을 보고 윌이 만든 빗소리가 실감 났다고 짐작할 수 있나요?'],
 ['사람들 앞에서 말하기가 두려워 커튼 뒤에서 마른 완두콩 상자를 흔들어 빗소리를 냈다.','앞줄의 여자아이가 옷에 달린 모자를 올려 썼다.'],
 ['사람들 앞에서 말하는 부담과 뒤에서 소리를 만드는 역할을 연결합니다. 빗소리 담당이 됐다는 답도 됩니다.','put up her hood가 단서입니다. 여우가 우산을 편 것은 관객이 아니라 인형의 행동입니다.'])
 ],'이틀 뒤 인물 이름 두 개를 골라 한 사람이 어려워한 일과 다른 사람이 양보하거나 바꾼 일을 말해 보세요. 역할이 뒤바뀌면 대화 앞뒤의 행동을 짚고 마지막 장면을 두 사람의 말로 다시 만들어 봅니다.')
 ]
}
