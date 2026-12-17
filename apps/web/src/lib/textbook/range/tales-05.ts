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

export function tales05():Unit[]{
 return [
 lesson("서로 다른 재주가 만날 때","혼자 풀지 못한 문제를 서로 다른 재주로 해결한 과정을 요약하고 각 인물의 몫을 구분한다.","큰 동물이 언제나 작은 동물을 도울까요? “A bear lifted the log. A mouse found the key under it.” 곰이 통나무를 들어 주어 쥐가 열쇠를 찾았다고 줄여 봅니다. 누가 무엇을 했는지 바꾸지 마세요. 요약은 원인과 결과를 담은 자연스러운 한 문장이면 표현이 달라도 됩니다.",[
  activity("Pip the squirrel wanted to give his grandmother a birthday picnic. He put a cake, some nuts and a little pot of tea in a basket. Then he tried to carry it up her tree. The basket was too wide for the hole between the branches. “Perhaps we can eat the cake first,” said his friend Goose.\n\nPip shook his head. “Can you fly over that branch with a string?” Goose took one end in her mouth. Pip tied the other end to the basket. Together they pulled it up outside the tree. Grandmother looked out. “What a lovely way to get my lunch!”",
   ["바구니를 올릴 때 부딪힌 문제와 두 친구의 해결 방법을 한 문장으로 요약하세요.","거위가 처음 제안한 방법은 무엇이고 다람쥐는 어떻게 반응했나요?"],
   ["바구니가 가지 사이로 들어가지 않아 거위가 줄을 날라 주고 둘이 나무 바깥으로 끌어 올렸다.","케이크부터 먹자고 하자 다람쥐가 고개를 저었다."],
   ["크기가 문제였고 줄로 바깥에서 올린 것이 해결책입니다. 두 친구가 힘을 모았다고 써도 됩니다.","처음의 농담과 실제로 한 일을 구분합니다. 고개를 저었다는 말 대신 동의하지 않았다고 해도 됩니다."]),
  activity("Bess the bat had a fine voice, and she was ready to sing at the night fair. But the song was new. She needed to see the words on a large leaf. A strong wind blew out every candle on the stage. Bess could hear the crowd waiting in the dark.\n\n“Can I sit on your song?” asked a small voice. It was a firefly. He sat beside the first word and began to shine. As Bess sang, he walked along each line. At the end, Bess took a bow. Then she held up the glowing leaf so her little helper could take one too.",
   ["노랫말을 볼 수 없던 까닭과 공연을 끝낼 수 있었던 방법을 한 문장으로 쓰세요.","박쥐가 마지막에 잎을 높이 든 까닭은 무엇인가요?"],
   ["바람에 촛불이 꺼졌지만 반딧불이가 노랫말을 따라 빛을 비춰 주어 박쥐가 노래를 마쳤다.","도와준 반딧불이도 관객에게 인사할 수 있게 하려고."],
   ["바람이 불었다는 배경과 빛으로 노래를 도운 행동이 필요합니다. 불이 나갔다는 표현도 인정합니다.","마지막의 one은 앞에 나온 인사입니다. 친구도 무대 인사를 하게 해 주었다고 써도 됩니다."]),
  activity("A heavy rain washed away the path to the pond. Dot the duck knew the way across the water, but she could not find the path through the tall grass. Her ducklings were hungry. They wanted to get home for supper. From a branch high above them, a crow called, “I can see your pond!”\n\n“Then show us the way,” Dot called back. The crow flew ahead and dropped a red berry at each turn. Dot followed the bright little signs with her family. At the pond she found one last berry. A duckling ate it. “I think that sign said dinner,” he told his mother.",
   ["오리 가족이 길을 잃은 원인과 집에 돌아온 방법을 한 문장으로 요약하세요.","까마귀가 오리와 달리 연못을 볼 수 있었던 위치는 어디인가요?"],
   ["비에 길이 사라져 헤매던 오리 가족은 까마귀가 굽이마다 떨어뜨린 열매를 따라 연못에 돌아왔다.","높은 나뭇가지 위."],
   ["빗물로 길이 씻겨 나간 일과 빨간 열매가 길잡이가 된 일을 연결합니다. 먹은 장면은 생략해도 됩니다.","높은 곳에서 내려다보았다고 해도 됩니다. 긴 풀 사이에 있던 쪽은 오리입니다."]),
  activity("A young wolf found a tiny door in the ice on his way to a winter party. Under the ice, a fish was waving a silver spoon. “The king needs this for his soup!” she cried. The spoon was too long to fit through the round door when she held it across her mouth.\n\n“Give me the end,” said Wolf. Fish turned the spoon and pushed the handle up through the hole. Wolf caught it in his teeth and pulled. At the party the king gave Wolf a bowl of soup. Wolf took a second bowl to the little door. A silver tail waved hello.",
   ["숟가락이 문을 통과하지 못하자 두 동물이 어떻게 꺼냈는지 한 문장으로 쓰세요.","늑대가 두 번째 수프 그릇을 가져간 곳과 그곳에서 반긴 친구는 누구인가요?"],
   ["숟가락이 가로로는 걸리자 물고기가 손잡이부터 밀고 늑대가 이로 물어 당겨 꺼냈다.","얼음의 작은 문으로 가져갔고 물고기가 반겼다."],
   ["숟가락 방향을 바꾸고 양쪽에서 밀고 당긴 과정을 확인합니다. 손잡이를 먼저 내밀었다고 해도 됩니다.","은빛 꼬리가 흔들린 장면이 단서입니다. 얼음 구멍과 물고기를 모두 쓰면 됩니다."])
 ],"이틀 뒤 두 동물의 행동을 그림 한 장씩으로 떠올립니다. 역할이 뒤바뀌면 물건을 직접 움직인 쪽과 도움을 받은 쪽을 다른 색으로 표시한 뒤 두 그림을 한 문장으로 이어요."),
 lesson("작은 약속을 지키는 방법","약속을 어렵게 만든 사건과 인물이 선택한 대응을 연결하고 말이나 행동에서 마음을 읽는다.","“I promised to wait. My feet hurt, so I sat by the gate.” 발이 아파서 떠난 것이 아니라 앉아서 기다린 거예요. 문제 뒤에 이어진 선택이 처음의 약속과 맞는지 봅니다. 답은 근거에 맞으면 다른 표현도 좋아요.",[
  activity("Fox told Mouse he would keep her little shop open until she came back. The shop sold hats for mice. Fox tried to sit behind the desk, but his tail filled the room. A customer opened the door and saw nothing but red hair. “Is this a shop for brushes now?” she asked.\n\nFox had an idea. He put his tail outside through the back window. Then he sat down and sold the customer a lovely green hat. When Mouse came home, she saw a line of birds on the tail. They were waiting for the shop to start selling hats for birds.",
   ["여우가 가게를 맡았을 때 어떤 문제를 어떻게 풀어 손님에게 모자를 팔았는지 한 문장으로 쓰세요.","손님이 솔을 파는 가게냐고 물은 이유를 본문에서 찾으세요."],
   ["꼬리가 가게를 가득 채우자 여우가 창밖으로 꼬리를 빼서 모자를 팔 수 있었다.","문을 열었을 때 붉은 털만 보였기 때문이다."],
   ["손님을 막은 꼬리와 창문으로 빼낸 행동을 연결합니다. 가게에 자리를 만들었다고 해도 됩니다.","여우의 털이 솔처럼 보였다는 뜻도 됩니다. 가게가 정말 파는 물건은 모자입니다."]),
  activity("The moon asked a small cloud to carry a dream to a child on a hill. “Keep it dry,” said the moon. “It is a dream about flying.” The cloud promised to take good care of it. Near the hill, however, the cloud felt a cold drop on his nose. He was about to rain!\n\nHe looked down and saw a kite. “Please hold this for me!” He put the dream under the kite and let the rain fall. When the sky was clear, he took the dry dream to the child. That night the child flew over the hill on a bright yellow kite.",
   ["구름이 비를 내리게 되자 어떤 방법으로 달과의 약속을 지켰는지 한 문장으로 쓰세요.","아이가 받은 꿈에서 어디 위를 무엇을 타고 날았나요?"],
   ["비가 내리려 하자 구름은 연 아래에 꿈을 두었다가 비가 그친 뒤 젖지 않은 꿈을 아이에게 가져다주었다.","언덕 위를 노란 연을 타고 날았다."],
   ["꿈을 마르게 지켜야 했습니다. 비가 오는 동안 연이 꿈을 가려 주었다는 내용이면 됩니다.","날아간 곳과 탄 물건을 구분합니다. 색을 쓰지 않아도 언덕과 연이 맞으면 됩니다."]),
  activity("Owl promised to wake the forest band before the sun came up. She could stay awake all night, but a cold had taken her voice away. She opened her mouth to call the band. Only a tiny cough came out. Even the mouse sleeping on her foot did not move.\n\nThen Owl remembered the bag of bells in the music room. She tied a bell to each wing and flew over the tents. Soon sleepy heads came out. “What a pretty morning song!” said the bear. Owl smiled. She could not say a word, but she had just played her first song for the band.",
   ["부엉이가 목소리를 잃고도 악단을 깨울 수 있었던 까닭을 한 문장으로 쓰세요.","작은 기침 소리로는 부족했음을 보여 주는 생쥐의 행동은 무엇인가요?"],
   ["목소리가 나오지 않아 부엉이는 양 날개에 방울을 달고 천막 위를 날아 악단을 깨웠다.","부엉이 발 위에서 자던 생쥐가 움직이지 않았다."],
   ["외치는 대신 방울 소리를 낸 방법과 악단이 깬 결과를 확인합니다. 종을 울렸다고 해도 됩니다.","발 위처럼 가까운 곳에서도 깨지 않고 잤다는 점이 단서입니다. 계속 잤다고 해도 됩니다."]),
  activity("At the spring fair, Hare promised his little sister the first ride in his new cart. Just before the gate opened, a wheel came off. The other children ran to the swings. His sister stayed beside the cart in her best dress. “I can wait,” she said, but her ears fell flat.\n\nHare could not fix the wheel. He took the three other wheels off the cart and carried the box to the grassy hill. “Ready for a ride?” he asked. They sat in the box and went down the soft grass together. At the bottom, two long ears stood straight up again.",
   ["토끼가 바퀴 고장에도 동생에게 첫 탑승 약속을 지킨 방법을 한 문장으로 쓰세요.","동생의 귀는 언덕을 내려온 뒤 어떻게 바뀌었고 어떤 마음을 보여 주나요?"],
   ["바퀴가 빠지자 토끼는 바퀴를 모두 떼고 동생과 수레 몸통을 타고 잔디 언덕을 내려왔다.","처졌던 귀가 다시 섰고 동생이 신이 났음을 보여 준다."],
   ["고장 난 바퀴를 수리한 것이 아니라 몸통을 썰매처럼 이용했습니다. 같은 뜻으로 요약해도 됩니다.","귀가 다시 선 모습에 즐거움이나 기분이 풀렸다는 해석을 연결하면 됩니다."])
 ],"이틀 뒤 약속을 한 친구에게 편지를 한 줄 써 봅니다. 마지막 장면만 기억나면 첫 문단에서 누구를 위해 무엇을 하려 했는지 찾아 문제와 해결을 한 문장으로 다시 말합니다."),
 lesson("잘못 짐작한 일의 진실","처음 생각이 틀렸음을 보여 주는 장면을 찾고 생각이 바뀐 이유를 요약한다.","“I heard a growl. Then I saw my brother holding his empty lunch box.” 무서운 동물 소리라고 짐작했어도 다른 단서가 나오면 다시 생각해야 합니다. 예를 들어 배에서 난 소리일 수도 있어요. 글이 알려 준 사실과 내 추측을 따로 말해 보세요.",[
  activity("Badger grew the biggest pumpkin in the garden. He wanted to enter it in the village show. One morning he found a long line of little holes in the ground around it. “Someone is digging up my pumpkin!” he cried. He hid behind a tree to catch the thief.\n\nAt sunset a family of mice came out with tiny drums. They walked around the pumpkin and played a happy tune. Each time they took a step, their tall boots left little holes in the soft ground. “May we play at the show?” they asked. Badger laughed and gave the band a ride on his pumpkin.",
   ["오소리가 도둑을 의심했다가 웃게 된 까닭을 구멍의 정체와 연결해 한 문장으로 쓰세요.","오소리가 처음에 나무 뒤에 숨은 목적은 무엇이었나요?"],
   ["호박을 파내는 도둑이 있다고 여겼지만 구멍은 생쥐 악단의 장화 자국임을 알아 웃었다.","호박을 훔치려 한다고 의심한 도둑을 잡으려고."],
   ["처음에는 땅을 판 흔적이라 보았습니다. 생쥐들이 걸으며 남긴 발자국이라는 설명도 됩니다.","오소리는 처음부터 음악을 들으려 한 것이 아닙니다. 누가 구멍을 내는지 잡아 보려 했다는 뜻이면 됩니다."]),
  activity("A little star wanted to see her face in the lake. Every night she looked down and saw a long line of broken lights. “My face is in pieces!” she told the moon. She tried to hold the pieces together with both hands, but they danced away from her.\n\n“Watch the little boat,” said the moon. A man in the boat was pulling two long sticks through the water. He stopped to eat an apple. Slowly the water grew still, and a bright star smiled up from the lake. “Oh,” said the star, “it was the water that was moving. My face is fine!”",
   ["별이 자기 얼굴은 괜찮다고 알게 된 과정을 물의 변화와 연결해 한 문장으로 요약하세요.","배에 탄 사람이 막대기를 움직이다 멈춘 이유는 무엇인가요?"],
   ["남자가 물 젓기를 멈추자 호수가 잔잔해져 온전한 별이 비쳤고 별은 얼굴에 문제가 없음을 알았다.","사과를 먹으려고."],
   ["물결 때문에 여러 조각처럼 보였을 뿐입니다. 물이 잔잔해지자 얼굴이 온전히 보였다고 쓰면 됩니다.","멈춘 목적은 사과를 먹는 것입니다. 별을 도우려 했다고 직접 밝히지는 않았습니다."]),
  activity("Tara the tiger had a new neighbor. Each morning a loud voice outside her cave called, “Go away!” Tara wanted to make friends, but that voice made her turn back. On the third morning she put a basket of oranges by the cave and waited behind a rock.\n\nA green bird flew down. “Go away!” it called. Then a young deer ran over. “There you are! You still say the words I taught you to keep the cats out of my garden!” Tara came out slowly. “Do you like oranges?” she asked the deer. By lunch the bird could say something new. “Come in!”",
   ["호랑이가 이웃에게 말을 걸기를 망설이다가 먼저 말을 건 이유를 한 문장으로 쓰세요.","새가 처음 하던 말을 누가 무슨 목적으로 가르쳤나요?"],
   ["자신을 쫓는 말인 줄 알았지만 새가 배운 말을 되풀이했을 뿐임을 알고 호랑이가 사슴에게 말을 걸었다.","어린 사슴이 정원에 고양이가 들어오지 못하게 하려고 가르쳤다."],
   ["사슴이 직접 호랑이를 내쫓은 것이 아닙니다. 말의 주인과 사연을 알아 오해를 풀었다고 해도 됩니다.","가르친 주체와 막으려던 동물을 함께 확인합니다. 새가 고양이를 쫓도록 했다는 설명도 됩니다."]),
  activity("In the town of tiny houses, a giant came to buy a birthday gift for his mother. The moment he bent down to look in a shop window, the whole shop suddenly went dark. “They must be afraid of me,” he thought. He took a sad step back. The shop was bright again.\n\nA girl ran outside with a mirror. “Look up there!” she said. The mirror showed a row of holes in the roof. The sun was the only light in the shop. The giant was blocking it! He lay flat on the road to look inside. This time he saw a perfect little silver bell.",
   ["거인이 물러서자 가게가 다시 밝아진 이유를 한 문장으로 설명하세요.","거인이 마지막에 길에 납작 엎드린 목적을 처음의 문제와 연결해 쓰세요."],
   ["거인이 지붕 구멍으로 들어오는 햇빛을 막고 있다가 뒤로 비켜서 가게가 다시 밝아졌다.","햇빛을 가리지 않으면서 가게 안을 보려고."],
   ["사람들이 불을 다시 켠 것이 아닙니다. 거인이 햇빛의 길에서 벗어났다는 설명을 인정합니다.","선물을 찾는다는 목적에 더해 빛을 막지 않는 자세라는 점이 드러나야 합니다."])
 ],"이틀 뒤 종이를 접어 왼쪽에는 처음 생각을, 오른쪽에는 새로 안 사실을 그립니다. 답이 처음 생각에서 멈추면 주인공이 직접 보고 들은 마지막 단서를 찾아 그제야 알게 된 일을 덧붙여요."),
 lesson("작은 친절이 돌아오는 길","처음 베푼 친절이 나중에 어떤 도움으로 돌아왔는지 한 문장으로 잇고 물건이나 말에 담긴 뜻을 짚는다.","“I gave a bee some water. Later she led me to a flower.” 물을 준 일과 꽃을 찾은 일을 이어 주는 인물은 벌입니다. 먼저 도운 사람과 나중에 도움을 준 친구가 누구인지 차례로 손가락으로 짚어 보세요.",[
  activity("A snail was on his way to a race. He did not plan to run. He had a very important job at the finish line. On the road he saw an ant trying to get across a deep puddle. “Climb on my shell,” said Snail. He went around the puddle with the ant on his back.\n\nAt the field Snail found that he had left his flag at home. How could he show the runners where to stop? The ant called her friends. Up they climbed onto a stick, all in their red coats. Snail held up the first living flag in the forest.",
   ["달팽이가 개미에게 베푼 친절과 그 덕에 깃발 문제를 해결한 방법을 한 문장으로 요약하세요.","개미들이 입은 옷과 올라간 물건은 각각 무엇이었나요?"],
   ["달팽이가 개미를 등에 태워 물웅덩이를 돌아가 주자 개미가 친구들을 불러 함께 깃발이 되어 주었다.","빨간 겉옷을 입고 막대기에 올라갔다."],
   ["달팽이는 깃발을 두고 왔습니다. 태워 준 개미가 친구들과 대신 깃발 역할을 했다고 써도 됩니다.","빨간색 옷과 막대기를 함께 쓰면 됩니다. 껍데기는 처음에 개미가 타고 간 곳입니다."]),
  activity("Nina made beds for the dolls in her toy shop. One snowy evening a knock came from a box of wooden shoes. Inside sat a tiny winter fairy in a wet blue dress. “May I sleep here?” she asked. Nina gave her the best bed and a warm pink sock for a blanket.\n\nIn the morning the fairy was gone. Nina opened the door and saw snow all the way up to her nose. No one could visit the shop! Then she saw a tunnel through the snow. A small blue dress hung by the door. Outside, the fairy was wearing the pink sock like a dress as she dug the tunnel.",
   ["니나가 요정에게 해 준 일과 요정이 눈 오는 날 가게를 도운 방법을 한 문장으로 쓰세요.","요정이 아침에 어떤 옷차림으로 일했고 원래 입던 옷은 어디에 있었나요?"],
   ["니나가 잠자리를 내어 주자 요정은 손님들이 올 수 있도록 눈 속에 길을 뚫어 주었다.","분홍 양말을 입고 일했고 파란 드레스는 문 옆에 걸려 있었다."],
   ["요정은 눈을 모두 없애지 않고 통로를 만들었습니다. 재워 준 보답으로 눈길을 냈다고 해도 됩니다.","담요로 받은 양말을 입었다는 점과 드레스가 걸린 곳을 확인합니다. 문가라는 표현도 맞습니다."]),
  activity("Every night a little whale sang to the stars. One night he heard a thin cry between two lines of his song. A baby seal was alone on a rock. “I lost my mother in the dark,” she said. Whale stayed and sang until the mother heard his deep voice and found her baby.\n\nThe next night Whale had a sore throat. He opened his mouth, but his song was gone. Then two heads came up beside him. “Your turn to listen,” said the mother. The seals sang a soft, slow song together. For once, Whale fell asleep before the last star came out.",
   ["고래의 노래가 물범 가족을 어떻게 도왔고 물범들은 어떻게 보답했는지 한 문장으로 쓰세요.","엄마 물범이 이제 고래가 들을 차례라고 한 날 고래가 노래하지 못한 까닭은 무엇인가요?"],
   ["고래가 노래해 엄마 물범이 아기를 찾도록 도와주자 두 물범이 목이 아픈 고래에게 노래를 불러 주었다.","목이 아파 노랫소리가 나오지 않았다."],
   ["엄마가 고래 소리를 듣고 찾아왔습니다. 가족을 만나게 한 노래에 노래로 보답했다는 뜻이면 됩니다.","목이 아팠다는 이유를 씁니다. 잠이 든 것은 노래를 듣고 난 뒤입니다."]),
  activity("At the edge of a paper town lived a boy who made paper birds. One windy day a bird came back with a broken wing. The boy had only one piece of paper left. It was his ticket to the moon fair. He folded it into a new wing. “Go and see the fair for me,” he said.\n\nJust after dark, a hundred paper birds landed in his yard. Each bird held the end of a string. The other ends were tied to a big paper chair. “One seat to the moon!” called the bird with the ticket. The boy jumped in, and off they flew to the moon.",
   ["소년이 표를 포기하고 새를 도운 일과 그 뒤 달로 떠날 수 있게 된 까닭을 한 문장으로 쓰세요.","새들이 어떻게 의자를 함께 나를 수 있었는지 끈의 두 끝을 설명하세요."],
   ["소년이 달 축제 표로 새의 날개를 고쳐 주자 새들이 소년을 종이 의자에 태워 달로 데려갔다.","끈의 한쪽 끝은 새들이 하나씩 쥐었고 다른 끝은 종이 의자에 묶여 있었다."],
   ["표를 날개로 쓴 행동과 새들의 보답을 잇습니다. 새들이 소년을 태우고 달로 출발했다고 해도 됩니다.","새와 의자가 끈으로 연결된 방식을 묻습니다. 새들이 의자에 매인 끈을 잡았다고 써도 됩니다."])
 ],"이틀 뒤 이야기 끝의 선물이나 도움을 떠올리고 그 까닭을 거꾸로 찾아갑니다. 도움의 방향이 헷갈리면 두 인물 사이에 화살표를 반대로 하나씩 그린 뒤 처음부터 한 문장으로 말해요.")
 ]
}
