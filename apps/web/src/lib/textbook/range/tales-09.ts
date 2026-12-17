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

export function tales09():Unit[]{
 return [
 lesson('작은 탐정 · 흔적을 따라가요','사라지거나 바뀐 물건의 행방을 행동과 결과로 요약하고 결정적인 단서를 짚는다.',
 '단서가 처음 생각과 맞는지 확인해요. “The floor was wet. I looked up and saw a hole in the roof.” 시범으로 젖은 바닥 때문에 위를 살펴 지붕 구멍을 찾았다고 줄여 봅니다. 문제와 대응 및 결말을 한 문장에 담고, 세부 답에는 단서를 넣어요. 두 답 모두 같은 뜻의 우리말을 인정해요.',[
 activity('Mina needed the silver button for her little brother’s bear. She had just put it on the kitchen table. Now it was gone. “Did you eat it?” she asked the bear. His one silver eye looked very sorry. Mina got down on her knees. There was nothing under the table but a dry pea and a pencil. Then she saw a thin line in the flour on the table.\n\nThe line went right to the edge above an open drawer. Mina pulled the drawer out a little more. She shook each spoon and checked every cup. At last a tiny silver face looked up at her from inside a tall egg cup. That evening her brother got his bear back. For the first time in a week, the bear could see with both eyes.',
 ['미나가 단추를 잃어버린 뒤 무엇을 따라 어떤 결과를 얻었는지 한 문장으로 요약하세요.','서랍을 살펴보게 한 선은 어디에 있었고 어디까지 이어졌나요?'],
 ['미나는 사라진 단추를 찾으려고 밀가루에 난 선을 따라 서랍을 뒤져 달걀 받침 안에서 찾아냈다.','탁자 위 밀가루에 난 선이 열린 서랍 바로 위의 탁자 끝까지 이어졌어요.'],
 ['곰의 눈으로 쓸 단추가 없어져 흔적을 좇아 되찾은 과정이에요.','바닥의 콩과 연필보다 선이 끝나는 곳이 서랍과 직접 연결돼요.']),
 activity('Every morning a yellow paper boat waited on the steps of our shop. Every afternoon it was gone. I wanted to thank the person who made the boats, but I had never seen anyone leave one. On Friday the wind turned a boat over. On the bottom I saw part of a picture. It was a purple cow with a green hat.\n\n“Where have I seen that cow?” I wondered. Across the street, the baker was putting up a new sign. The same cow smiled down at me. I took the boat over. “My daughter makes them from our old signs,” he explained. “She brings them back here after school.” On Monday I left a tiny paper sailor on the steps. At lunch he was sitting in a bright yellow boat.',
 ['화자가 배를 만드는 사람을 알고 싶어 어떤 행동을 했고 무엇을 알았는지 한 문장으로 쓰세요.','화자가 빵집을 찾아간 근거가 된 그림의 공통점 두 가지는 무엇인가요?'],
 ['나는 종이배를 만든 사람을 찾으려고 같은 그림이 있는 빵집에 가서 제빵사의 딸이 접었다는 사실을 알았다.','소가 보라색이고 초록 모자를 썼어요.'],
 ['빵집 주인이 낡은 간판을 딸이 이용한다고 알려 줘요.','배 밑의 그림과 새 간판을 잇는 단서는 소의 색과 모자예요.']),
 activity('On the morning of the school play, Jo found two crowns in the same bag. One was for the king. The other was for his dog. They looked just alike, and both were made of gold paper. “Which is mine?” asked the boy playing the king. Jo had made a mark inside each crown, but the rain had washed the marks away.\n\nShe put the crowns side by side. Even the sizes were the same. Then she remembered how the dog had lost his crown during practice. She had added a soft band to keep it on his head. Jo felt inside both crowns and handed the one without a band to the boy. That night the dog took a deep bow. His crown stayed on. The king lost his.',
 ['조가 왕관을 구별하기 어려웠던 이유와 해결 방법 및 결과를 한 문장으로 요약하세요.','조가 연습 때 부드러운 띠를 달았던 이유와 공연에서 확인된 효과는 무엇인가요?'],
 ['표시가 비에 지워지자 조는 안쪽의 띠를 만져 보고 띠가 없는 왕관을 왕 역 소년에게 주었다.','개가 연습 때 왕관을 떨어뜨려 달았고 공연에서 깊이 인사해도 개의 왕관이 떨어지지 않았어요.'],
 ['금색 종이와 크기가 같아서 띠의 유무가 주인을 가려 줘요.','마지막에 왕관을 떨어뜨린 쪽은 왕이에요. 개의 왕관은 그대로였어요.']),
 activity('Arun was ready to send Grandma a birthday card. He opened his schoolbag and found a card with a big red heart. Inside, someone had written, “Get well soon, Coach!” At art club everyone had used the same red stamp. Arun needed his own card before the last bus left. He ran back to the art room. Nobody was there.\n\nA little white feather was stuck to the back of the card. Arun knew only one child who put feathers on every card. He rushed to the bus stop. “Ella, what does your card say?” Ella read the first line and laughed. “Dear Grandma! I hope my coach likes flowers.” They traded cards just as the bus came around the corner. A week later Grandma called. “Your roses are still fresh,” she said.',
 ['아룬이 카드를 잘못 가져온 것을 알고 어떻게 문제를 풀었는지 한 문장으로 쓰세요.','붉은 하트보다 흰 깃털이 상대를 찾는 데 도움이 된 이유를 두 단서의 차이로 설명하세요.'],
 ['아룬은 카드가 바뀌자 깃털을 보고 엘라를 떠올려 정류장에서 카드를 맞바꾸었다.','빨간 도장은 모두 썼지만 카드마다 깃털을 붙이는 아이는 아룬이 아는 한 엘라뿐이었어요.'],
 ['엘라가 읽은 할머니께 드리는 인사말이 두 카드가 바뀌었음을 확인해 줘요.','모두가 쓴 도장과 한 사람의 꾸미는 습관을 비교해야 해요.'])
 ],'이틀 뒤 책을 덮고 물건 하나를 떠올리며 사건을 한 문장으로 말해요. 추측과 확인한 사실이 섞이면 주인공이 직접 본 흔적에만 밑줄을 그으세요.'),
 lesson('길 위의 모험 · 다른 방법을 찾아요','여행의 목적과 장애물을 연결하고 주인공이 선택한 방법의 효과를 설명한다.',
 '길이 막히면 무엇부터 확인할까요? “The gate was locked. We used the side door and caught the train.” 시범으로 문이 잠겨 옆문을 이용한 덕에 기차를 탔다고 정리합니다. 한 문장에 장애물과 해결 과정, 결과를 넣고 두 번째 답은 글 속 행동으로 뒷받침하세요. 뜻이 같은 표현도 좋아요.',[
 activity('The mountain train stopped at a tiny station. Lila and Dad got off to visit the castle on the hill. A sign said the walk took an hour. Dad looked at his watch. “We have only forty minutes before the last train home.” Lila could almost see a flag above the trees. She had come all this way to draw the castle for her cousin.\n\nA man selling milk pointed to a path behind the station. “Five minutes to the lake,” he said. “Take your pencils.” Lila followed him with Dad. At the water she saw a perfect castle hanging upside down in the blue lake. A little duck swam across the water. She drew both the castle and the duck. Back on the train she turned the paper around. Now the castle stood tall, and a little duck flew across the sky.',
 ['릴라가 성까지 갈 시간이 부족해 택한 방법과 결과를 한 문장으로 쓰세요.','종이를 돌렸을 때 하늘을 나는 것처럼 보인 동물은 무엇이며 원래 어디에 있었을까요?'],
 ['시간이 부족한 릴라는 아빠와 호수로 가서 물에 비친 성을 그렸다.','작은 오리가 호수 위에서 헤엄치고 있었어요.'],
 ['한 시간 거리의 성 대신 5분 거리의 호수에서 그림을 완성해요.','거꾸로 비친 성이 똑바로 서도록 종이를 돌리면서 수면의 오리는 위쪽으로 가요.']),
 activity('Our boat was the smallest in the park race. My sister May and I had to take a red ribbon from a floating box and bring it back to the beach. We reached the box first. I lifted the lid. A gust of wind sent our ribbon sailing away like a bright little snake. “There goes our prize!” I cried.\n\nMay stopped rowing. The ribbon was moving toward a wooden bridge. “Look at the leaves,” she said. Every leaf near the bridge was turning in a slow circle. We took a short path across the water and waited beside the circle. Soon the ribbon came around to us. May caught it with her hat. Two boats beat us home, but we had our ribbon. We tied it around the hat.',
 ['두 아이가 날아간 리본을 되찾기 위해 한 일과 그 결과를 한 문장으로 요약하세요.','메이가 다리 근처를 고른 단서는 무엇이며 그 단서로 무엇을 예상했을까요?'],
 ['두 아이는 리본이 날아가자 다리 근처의 물이 도는 곳에서 기다려 모자로 건졌다.','나뭇잎들이 원을 그리며 돌아서 리본도 그곳을 돌며 가까이 올 거라고 보았어요.'],
 ['리본을 회수했지만 두 배가 먼저 도착했으므로 우승한 것은 아니에요.','다리로 향하는 리본과 그 주변에서 빙빙 도는 잎을 연결해요.']),
 activity('Toni had promised to carry the soup to the winter picnic. The pot was warm and heavy. Her friends had already gone ahead with the bread. At the foot of the hill Toni stopped. Snow covered the path, and the pot was getting heavier with every step. “I wish my lunch could walk,” she told her uncle.\n\nHe pointed to an old sled beside the house. Toni set the pot in a basket and packed towels around it. Her uncle tied the basket to the sled. Together they pulled it slowly up the white hill. At the top her friends were making a snow table. Toni lifted the lid. A cloud of steam rose into the cold air. “Here comes lunch,” she said. “It learned to ride.”',
 ['토니가 언덕에서 겪은 어려움과 수프를 배달한 방법을 한 문장으로 쓰세요.','수프가 식지 않았음을 보여 주는 마지막 장면의 눈에 보이는 단서는 무엇인가요?'],
 ['눈길에 냄비가 무거워서 토니는 삼촌과 바구니를 썰매에 묶어 수프를 언덕 위까지 끌고 갔다.','뚜껑을 열자 김이 구름처럼 피어올랐어요.'],
 ['수건으로 냄비를 받치고 바구니를 썰매에 묶어 손으로 들던 짐을 끌 수 있게 돼요.','출발할 때 따뜻했던 냄비보다 도착한 뒤의 김이 질문에 맞는 증거예요.']),
 activity('“Find the blue tent before the music ends!” called our camp leader. My team hurried into the garden maze. We turned left at a stone bird and right at a fountain. Soon we passed the same bird again. A drum began to beat faster. My friends wanted to run, but I asked them to stop and listen.\n\nFrom somewhere beyond the green walls came a tiny bell. I remembered the bell above the door of the blue tent. Each time a team went inside, it rang. We tried the narrow path beside the bird. The bell grew louder. At the next corner we could hear children laughing behind a wall of roses. One more turn and we were inside the tent. I reached up and rang the bell for the team behind us.',
 ['화자가 미로에서 같은 곳을 맴돌다 어떻게 목표를 이뤘는지 한 문장으로 정리하세요.','마지막에 화자가 종을 울린 행동은 누구를 위한 것이며 어떤 도움을 주려는 것이었나요?'],
 ['같은 돌새를 다시 만난 화자는 종소리가 커지는 길을 따라 팀과 파란 천막에 도착했다.','뒤에 오는 팀이 소리로 천막의 방향을 찾도록 도우려는 행동이에요.'],
 ['돌새가 다시 보이자 달리는 대신 천막 입구의 종소리에 귀를 기울여요.','자기 팀이 길을 찾은 방식을 뒤 팀도 쓸 수 있게 해 줘요.'])
 ],'이틀 뒤 한 이야기의 출발점과 도착점을 그리고 그 사이에 위기를 적으세요. 결말이 기억나지 않으면 위기 직후 주인공이 고른 방법을 먼저 떠올려요.'),
 lesson('밤의 미스터리 · 소리의 주인을 찾아요','소리에 대한 첫 생각과 밝혀진 원인을 구별하고 확인에 쓰인 증거를 설명한다.',
 '“A lion in my room? My little cat was asleep on the radio button.” 사자라고 짐작한 뒤 라디오 단추 위 고양이를 발견한 장면이에요. 시범으로 사자 소리가 나서 살펴보니 고양이가 라디오를 켠 것 같았다고 말합니다. 한 문장 요약에 확인한 원인을 넣고 세부 답에는 관찰한 일을 써요. 비슷한 뜻도 인정해요.',[
 activity('Every night at nine, somebody knocked three times on the wall behind Rosa’s bed. The room next door was empty. Rosa tried knocking back. No answer came. She wanted to sleep without pulling the blanket over her head, so she asked her father to sit with her that night. At nine they heard three soft knocks.\n\nDad opened the empty room. A wooden bird on a long string was swinging against the wall. Just below it, a small fan was running. Dad turned the fan off. The bird came to rest. “Grandma set the fan to start at nine last summer,” he remembered. Rosa moved the bird to her desk. The next evening she waited until nine and gave the quiet little bird three soft knocks on its head.',
 ['로사가 밤마다 들린 소리 때문에 무엇을 확인하고 어떻게 해결했는지 한 문장으로 쓰세요.','선풍기와 소리의 관계를 보여 주는 작동 시각과 끈 뒤의 변화를 적으세요.'],
 ['로사는 밤의 노크 소리 때문에 아빠와 옆방을 살펴 선풍기 바람에 벽을 치던 나무 새를 책상으로 옮겼다.','밤 9시에 선풍기가 켜지도록 되어 있었고 끄자 새가 멈췄어요.'],
 ['빈방의 나무 새가 흔들려 벽을 두드렸으므로 그 새를 옮기면 소리가 멎어요.','소리가 나는 시각이 작동 시각과 같고 바람을 없애자 움직임도 사라져요.']),
 activity('A voice under the stage kept calling for help. Finn heard it while he was putting away the lights after the evening show. He called the teacher, and together they looked under the stage. Only a row of boxes looked back at them. “Help me!” cried the voice again. Then came a loud sneeze.\n\nFinn knew that sneeze. He had heard it six times that week in the school play. He opened the box marked Sea Animals. A toy whale lay on a small black player. Its tail was pressing the play button. Finn lifted the whale, stopped the player and played the sound again. A sailor called for help and sneezed just as before. “Poor man,” said the teacher. “A whole week at sea with a cold!”',
 ['핀이 구조 요청을 듣고 어떻게 목소리의 정체를 밝혔는지 한 문장으로 요약하세요.','핀이 들은 소리 중 어떤 것이 공연을 떠올리게 했고 다시 틀자 어떤 순서로 들렸나요?'],
 ['핀이 구조 요청을 듣고 무대 밑 상자를 열어 재생기를 다시 틀어 보니 공연 속 선원의 녹음이었다.','익숙한 재채기 소리였고 다시 틀자 선원이 살려 달라고 외친 뒤 재채기했어요.'],
 ['장난감 고래 꼬리가 재생 버튼을 눌러 상자 속에서 녹음이 흘러나왔어요.','일주일 동안 여섯 번 들은 재채기가 같은 순서로 반복되면서 녹음임을 확인해요.']),
 activity('Nari was counting stars on the roof garden with her aunt when a long sad song rose from the flowers. It sounded like a wolf far away. “No wolves up here,” said Aunt June. Nari wanted to know who was singing. She moved slowly along the pots. Beside the tallest sunflower the song was so loud that she jumped.\n\nThe flower stood next to three empty glass bottles. A cool wind blew across their open tops. Nari covered one bottle with her hand. The song lost its lowest note. She covered another, and only a thin high sound was left. Her aunt covered the last one. Silence filled the garden. Then they lifted their hands together. Under a sky full of stars, three hungry wolves began to sing again.',
 ['나리가 노랫소리의 원인을 찾기 위해 한 실험과 알아낸 점을 한 문장으로 쓰세요.','마지막 문장의 늑대 세 마리가 실제로 가리키는 것과 다시 노래한 이유는 무엇인가요?'],
 ['나리는 이모와 빈 병 입구를 하나씩 막아 보며 바람이 병 위를 지나면서 소리가 난다는 것을 알아냈다.','유리병 세 개이며 두 사람이 손을 떼자 입구에 바람이 다시 지나갔기 때문이에요.'],
 ['입구를 가릴 때마다 소리가 하나씩 줄고 마지막 병까지 막자 조용해져요. 이모 대신 고모라고 해도 돼요.','늑대는 처음 들은 소리의 느낌을 살린 표현이에요. 손을 든 순간 세 병이 다시 울려요.']),
 activity('It was the last night of our visit to Grandpa’s farm. I was writing in my diary when I heard bells running across the yard. Our sheep were in the barn. Had they got out? I woke Grandpa, and we counted every sheep together. All twelve were there. The bells ran past the window again.\n\n“That sheep has very short legs,” Grandpa said with a smile. In the light from the kitchen I saw a brown shape pulling a long piece of cloth. It was Pip, our little dog. He had found the belt from my dance dress. A row of tiny bells hung along one edge. I gave Pip his ball in exchange for the belt. In my diary I drew a sheep with a very long tail.',
 ['화자가 양들이 나갔다고 걱정한 뒤 어떤 사실을 확인하고 어떻게 물건을 되찾았는지 한 문장으로 쓰세요.','할아버지가 짧은 다리의 양이라고 농담한 대상은 누구이고 무엇 때문에 방울 소리가 났나요?'],
 ['양이 나간 줄 알았던 나는 양들이 모두 있음을 확인하고 강아지에게 공을 주어 방울 달린 허리띠를 돌려받았다.','강아지 핍이 춤옷의 허리띠를 끌고 다녀서 가장자리의 작은 방울들이 울렸어요.'],
 ['양 열두 마리를 다 센 뒤에도 소리가 나서 다른 동물을 발견해요.','갈색 동물이 끌고 간 천과 그 가장자리 방울이 소리의 정체를 밝혀 줘요.'])
 ],'이틀 뒤 처음 짐작한 소리의 주인과 실제 원인을 두 칸에 적으세요. 두 칸이 같으면 들은 순간과 직접 확인한 순간을 나누어 다시 읽어요.'),
 lesson('마음의 비밀 · 말보다 먼저 보이는 행동','상대의 행동을 새롭게 이해한 이유와 그 뒤의 변화를 요약하고 숨은 마음을 추론한다.',
 '“Jay gave me his seat. My heavy bag was on my back.” 시범으로 제이는 무거운 가방을 멘 나를 보고 쉬게 해 주려고 자리를 양보한 듯하다고 말해요. 관찰한 행동과 짐작한 마음을 구별하세요. 요약에는 계기와 결과를, 세부 답에는 행동의 근거를 넣고 같은 뜻으로 바꾸어 써도 됩니다.',[
 activity('Every Saturday, Leo came to my lemonade stand and asked for an empty cup. He never bought a drink. This week I had only five cups left, and I needed money for a new football. “What do you do with all my cups?” I asked. Leo waved at me to follow him around the corner.\n\nOn the sunny side of his house stood a row of paper cups. A little green plant grew in each one. “Your street has no flowers,” he said. “These will be ready for your stand next week.” I looked at the brown earth on his hands. Then I ran home for the empty milk cartons in our kitchen. We filled them with soil together. By summer my customers had to walk through a little garden to get a drink.',
 ['화자가 컵을 달라는 레오를 따라간 뒤 무엇을 알고 어떻게 도왔는지 한 문장으로 쓰세요.','레오가 화자의 가판대를 위해 어떤 준비를 했는지 장소와 재료를 넣어 설명하세요.'],
 ['나는 레오가 가판대를 꽃으로 꾸미려는 것을 알고 빈 우유 상자를 가져와 함께 흙을 채웠다.','자기 집의 햇볕 드는 쪽에 가져온 종이컵들을 놓고 식물을 길렀어요.'],
 ['컵이 얼마 남지 않아 쓰임을 물었다가 가판대에 가져다줄 식물을 보고 돕게 돼요.','화자의 거리에 꽃이 없다는 말과 다음 주 가판대에 가져갈 식물이 이어져요.']),
 activity('Hana had a small part in the class play. She had to open a door and say one line. Her friend Will kept asking her to practice with him at lunch. “I know my line,” she said on Thursday. “Even my baby sister knows it.” Will looked down at his shoes and went away.\n\nThat afternoon Hana passed the music room. Through the window she saw Will alone with a thick book. He tried to speak, stopped and began again. His hands shook. Suddenly she understood why he wanted company. She opened the door and said her line. “Is the doctor here?” Will looked up. This time his long answer came out without a break. On Friday Hana brought two sandwiches to the music room. “The doctor needs lunch,” she said.',
 ['하나가 윌의 연습 부탁을 다시 이해하게 된 계기와 그 뒤 행동을 한 문장으로 정리하세요.','윌에게 함께 연습할 사람이 필요했음을 짐작하게 하는 혼자 연습할 때의 모습 두 가지는 무엇인가요?'],
 ['하나는 혼자 대사를 힘겹게 연습하는 윌을 보고 윌에게 도움이 필요함을 알아차려 상대 대사를 해 주었다.','말을 하다 멈추고 다시 시작했으며 손이 떨렸어요.'],
 ['처음에는 자기 대사를 이미 안다고 거절했지만 윌을 본 뒤 맞춰 주자 윌이 긴 대답을 한 번에 해내요.','두꺼운 책만으로는 긴장을 알기 어려워요. 말이 끊기는 모습과 손의 움직임이 근거예요.']),
 activity('Someone kept taking the last page of my comic from the kitchen wall. I drew a new ending every evening, and by breakfast the last page was gone again. I wanted Dad to see how my space frog got home. He worked at night and slept while I was at school. “Has my frog run away?” I asked Mum.\n\nShe gave me a lunch bag with Dad’s name on it. Inside were all my endings, each with a date at the top. Beneath the last one Dad had drawn a little moon with a wide smile. “He takes one to work every night,” Mum said. “He reads it during his break.” That night I put a fresh page in his bag myself. On the back I left a space for the moon to write back.',
 ['화자가 만화 마지막 장이 사라지는 이유를 알고 나서 어떻게 행동을 바꾸었는지 한 문장으로 쓰세요.','화자가 달이 답할 자리를 남긴 것은 아빠의 어떤 행동을 보고 무엇을 기대했기 때문일까요?'],
 ['나는 아빠가 쉬는 시간에 읽으려고 만화를 가져간다는 것을 알고 새 그림을 직접 아빠 가방에 넣었다.','아빠가 웃는 달을 그려 놓은 것을 보고 이번에도 달을 통해 답을 남겨 주기를 기대했어요.'],
 ['원래 벽에 붙이던 마지막 장을 아빠의 점심 가방에 바로 넣게 돼요.','마지막 장 아래의 달 그림과 새 장 뒷면의 빈자리를 연결하면 그림으로 대화를 이어 가려는 뜻을 알 수 있어요.']),
 activity('During the kite festival, a boy in a green coat kept walking in front of Sal. Each time she lifted her camera, his coat filled the picture. Sal needed a photo of the great white kite for the school paper. “Please move!” she called. The boy pointed at her feet, but the drums were too loud for her to hear him.\n\nSal looked down. A line of tiny yellow ducks was crossing the grass just behind her shoes. One more step back and she might have hurt one. The boy stood still until the last duck reached the pond. “Thanks for stopping me,” Sal said. She took a picture of the white kite reflected in the water beside the ducks. In the school paper the photo had a name. It was called Flying Lessons.',
 ['샐이 사진을 가린 소년에게 고마워하게 된 이유와 마침내 찍은 장면을 한 문장으로 요약하세요.','소년이 오리들을 지키려 했다고 볼 수 있는 손짓과 기다린 시점을 쓰세요.'],
 ['샐은 소년 덕에 뒤의 오리를 밟지 않게 되어 고마워했고 물에 비친 흰 연과 오리들을 함께 찍었다.','샐의 발 쪽을 가리키고 마지막 오리가 연못에 닿을 때까지 서 있었어요.'],
 ['사진을 방해하는 줄 알았던 행동 덕에 발뒤의 오리를 보고 연못에서 새로운 구도를 찾아요.','손짓의 방향이 오리가 있는 곳과 맞고 마지막 오리가 지나갈 때까지 움직이지 않았어요.'])
 ],'이틀 뒤 인물 한 명의 마음을 짧은 편지로 대신 써 보세요. 짐작한 이유가 글에 맞는지 확인하려면 그 마음이 보이는 행동 하나를 찾아 편지 옆에 적으세요.'),
 ]
}
