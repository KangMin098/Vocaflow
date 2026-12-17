import type {Unit} from './types'

type Item=Unit['a']
type Point=[string,string,string]
function read(text:string,summary:string,why:string,[question,answer,reason]:Point,scope='이 이야기'):Item{
 return {text,
  prompt:'① '+scope+'에서 생긴 문제와 그에 따른 행동을 한 문장으로 요약하세요.\n② '+question,
  answer:'① '+summary+'\n② '+answer,
  why:'① '+why+' 같은 뜻의 다른 표현도 인정해요.\n② '+reason}
}
function novel(title:string,goal:string,teach:string,items:[Item,Item,Item,Item],follow:string):Unit{
 return {id:15,title,goal,teach,steps:items.slice(0,2),a:items[2],b:items[3],follow}
}
export function tales13():Unit[]{
 return [
 novel('The Last Sound · 마지막 소리','처음 방법의 문제점을 찾고 바꾼 방법이 어떤 결과를 냈는지 설명해요.',
 '두 장에 걸쳐 한 작품을 읽어요. 예를 들어 우산을 잃어버린 아이가 분실물 상자를 뒤진다면, 이유는 분실이고 시도는 상자 찾기예요. 첫 장의 시도와 다음 장의 변화를 줄로 이어요.',[
 read(`On the last Saturday in May, Nell carried an empty shoe box into the old market. Her grandfather was rolling up the green cloth above his flower stand for the very last time. Next week he would move to a small shop near the station. He was glad to have a roof at last, but there was one thing he would miss.

"At six in the morning," he told Nell, "I can tell who is here without opening my eyes."

Nell wanted to give him a box of market sounds. Inside the box she put her little red recorder. She asked each of the sellers for permission to record a sound. Then she walked slowly from one end of the market to the other.

At the bread stand, two metal trays came together with a bang. At the fish stand, ice fell into a blue bucket. A bicycle bell rang twice as Mr Park brought the morning papers. Nell recorded all three sounds.

Only one sound was missing. Every morning Mrs Lee pulled a little wooden cart full of apples over the stones. One wheel made a funny high noise like a bird asking a question.

But the apple stand was empty. A sign said that Mrs Lee was visiting her sister until Monday. On Monday the market would be gone.

Nell ran to the back gate. There stood the cart under a yellow cover. Mrs Lee had left the key with Grandfather. With his help and permission from Mrs Lee by phone, Nell pulled the empty cart across the stones. The wheels turned without a sound.`,
 '사과 장수가 없어 수레 소리를 녹음하지 못한 넬은 허락을 받고 빈 수레를 끌었다.','기억에 남는 소리를 선물하려고 수레를 직접 움직였지만 소리가 나지 않았어요.',
 ['평소 수레 소리는 어떤 동물이 무엇을 하는 소리 같았나요?','새가 질문하는 소리 같았다.','like a bird asking a question이 소리의 느낌을 나타내요.'],'첫 장'),
 read(`"Maybe the bird has gone away too," said Grandfather. He bent down to look at the wheels. Nell sat on a stone beside him and played the sounds she had collected. When the ice fell into the bucket, she remembered something.

"The bucket jumps when it is empty," she said. "But when it is full, it hardly moves. What if the cart needs something in it?"

Grandfather had six boxes of old flower pots to take to his new shop. They put the first box in the cart and tried again. Nothing. They added another box. This time a very small bird seemed to wake up under the cart. With the third box the wheel sang its usual loud question.

Nell pressed the red button. Grandfather laughed so loudly that she nearly stopped the recorder. Then she decided to let it run.

On the first morning in the new shop, Grandfather found the shoe box on a shelf. A paper flower covered a small hole in the lid. The note on the flower said, "Push here and close your eyes."

He pushed. He named the baker, the fish seller and Mr Park. At the sound of the wheel he called out, "Good morning, Mrs Lee!"

Then he heard a laugh.

"Now that is someone I know," he said, opening his eyes.

Nell was standing in the doorway with a pot of yellow flowers. "Who is it?"

"The happiest flower seller in town."

He moved the shoe box to the front of the shop. Every morning after that, the market opened there at six.`,
 '빈 수레가 조용하자 넬과 할아버지는 화분 상자를 실어 바퀴 소리를 녹음하고 그 소리를 새 가게에서 들었다.','평소와 달랐던 짐의 무게를 바꾸자 녹음을 마칠 수 있었어요.',
 ['녹음 끝에 들린 웃음의 주인은 누구이며 언제 웃었나요?','할아버지가 바퀴 소리가 돌아와 넬이 녹음할 때 웃었다.','녹음 중에 크게 웃은 사람과 마지막에 가장 행복한 꽃 장수라고 한 사람이 같아요.'],'두 장을 합친 이야기'),
 read(`Every year the class made a birthday card for the school cook. This year Mina wanted to put a kitchen sound inside the card. She had a tiny button that could record ten seconds of sound. What would make the cook smile?

The big fan made a low noise all day. The oven made a sharp sound when the bread was ready. Mina tried both sounds, but her friends thought the fan sounded like a bus and the oven sounded like a phone.

At lunch the cook came out with a bowl of soup. A hundred spoons hit the tables as the children clapped for him. The cook put one hand over his heart.

Mina asked everyone to clap again after lunch. This time she held the button high. The following morning, the cook opened his card. He heard a room full of happy children and put his hand over his heart once more.`,
 '친구들이 부엌 소리를 다른 소리로 착각하자 미나는 요리사를 위해 아이들의 박수를 녹음했다.','두 기계 소리 대신 요리사가 실제로 반응한 소리를 골랐어요.',
 ['요리사가 두 번 한 같은 몸짓은 무엇인가요?','가슴에 손을 얹었다.','점심시간 박수를 들을 때와 카드를 열었을 때 같은 행동을 해요.']),
 read(`Finn wanted to make a map of his street for his cousin. His cousin would arrive after dark, when the painted signs were hard to see. Finn drew a star next to every shop that kept a light on at night.

He took his map outside at nine. The first star was a problem. Two shops stood side by side, and only one had a light on. On the little map the star covered both shops. The same thing happened at the next corner.

Finn went home and cut a long strip of paper from an old paper bag. He drew the whole street again, leaving a space between each pair of shops. Now even a big star could sit above a single door.

His cousin found the house easily. “I saw the star above the bakery on your map,” she said. “That told me exactly where to turn left.”`,
 '작은 지도에서는 별이 두 가게를 가려서 핀은 긴 종이에 가게 사이를 띄워 다시 그렸다.','별 하나가 가게 하나만 가리키도록 지도를 바꿨어요.',
 ['지도에서 별은 어떤 가게를 뜻했나요?','밤에 불을 켜 두는 가게.','밤에도 보이는 불빛을 길 찾기의 기준으로 삼았어요.'])
 ],'이틀 뒤 각 글의 첫 시도와 바꾼 방법을 말해요. 결과만 기억하면 녹음이나 지도에서 처음 겪은 문제를 짚고 해결 과정을 다시 설명해요.'),
 novel('The Missing Spoon · 사라진 숟가락','곤란한 상황에서 인물이 무엇을 보고 어떻게 문제를 풀었는지 찾아요.',
 '예를 들어 길이 어두워진 뒤 친구가 가방에 단 반짝이를 보고 따라갔다면, 반짝이는 길을 알려 준 단서예요. 문제를 해결할 때 인물이 주변에서 활용한 것을 찾아보세요.',[
 read(`On Wednesday a yellow notice went up outside the corner shop. The neighborhood was holding an invention contest. The rule was simple. Make something that helps someone on your street.

Rita knew just the person. Every Friday her uncle cooked dinner with a group of children at the community kitchen. He loved making soup. He hated the long hunt for missing things after dinner.

Last week he found a wooden spoon in a bag of onions. Once he took a clean towel home and found a little fork inside it.

"How do you know when everything is back?" Rita asked.

"I count," Uncle Joe said. "Then I forget what I counted and start again."

Rita spent Thursday afternoon in the kitchen. She laid all the clean cooking tools with holes in their handles on a large board. With a thick black pen, she drew a line around each one. Uncle Joe helped her put a hook at the top of each shape. They hung the board on the wall.

On Friday the children washed and dried the tools and hung them over the drawings. An empty shape meant a tool was still missing. Nobody had to count.

"One spoon to go!" cried Rita.

The children looked in the onion bag first. No spoon. Under the table? No spoon. The soup pot was empty too.

Just then a small boy in a paper hat came in from the garden. He had a wooden spoon in his hand and a little brown seed on it.

"Who gave you that?" Rita asked.

"I did," said Uncle Joe. "I forgot all about it."`,
 '삼촌이 요리 도구를 세며 자꾸 헷갈리자 리타는 도구 모양을 그리고 고리를 단 판을 만들어 빈자리로 빠진 도구를 찾게 했다.','처음 문제는 도구를 거듭 세어야 했던 일이에요. 모양에 맞게 걸어 빠진 도구를 알아본다는 뜻을 담아요. 숟가락이 어디 있는지까지 알려 주는 장치는 아직 아니에요.',
 ['아이들이 숟가락을 찾을 때 양파 자루를 먼저 살핀 까닭을 지난주 일과 연결해 쓰세요.','지난주에 삼촌이 양파 자루에서 나무 숟가락을 발견했기 때문이다.','Last week로 시작하는 부분에서 전에 발견한 곳을 확인해요. 이번에는 자루에 없었어요.'],'첫 장'),
 read(`On Saturday morning Rita took the board to the contest in the school yard. There were bright flags above the tables and a little train that carried cups of tea. Rita hardly looked at it. She was thinking about the boy with the spoon.

Her board could tell Uncle Joe what was missing. It could not tell him who had it.

The boy was at the next table. His paper hat was gone, but Rita knew his smile. He was making name cards for the people in the contest.

"Could you make me a card with a hole in one end?" she asked.

He made her a green one. Rita wrote her name on it. She took the spoon off its hook and put the card there instead. The drawing of the spoon showed below her name.

"Now you know who has the spoon!" said the boy.

They made a card for every child in the kitchen group. Then Uncle Joe came to try the board. He took a fork and put his card on its hook. When he brought the fork back, he picked up his card and hung up the fork.

"Even I can remember that," he said.

The little train won the prize. Rita got a green card from the boy. His name was on the front. On the back he had written, "Can I borrow your pen?"

She drew a line around the pen on a piece of paper. Then she handed him the pen and laid his card across the empty shape.

"Just in case," she said. They both laughed.`,
 '빈자리만으로는 누가 도구를 가져갔는지 알 수 없어 리타는 도구를 빌릴 때 그 고리에 이름표를 걸도록 했다.','빠진 도구의 종류와 빌린 사람의 이름을 구별해요. 이름표로 사람까지 알게 됐다는 뜻이면 맞아요.',
 ['삼촌이 포크를 돌려줄 때 고리에 있던 물건과 그 자리에 다시 건 물건을 순서대로 쓰세요.','삼촌의 이름표, 포크','삼촌은 자기 카드를 회수하고 포크를 다시 걸었어요. 빌릴 때와 돌려줄 때의 순서를 바꾸지 않아요.'],'둘째 장'),
 read(`A week before the school fair, Luis made a little red boat for the duck pond. He gave it a white sail and wrote his name on the side. At the fair he put it on the water. A puff of wind sent it straight across the pond.

"Come back!" Luis called. The boat sat under a bush on the far side. There was no path around the pond.

A girl beside him was blowing soap bubbles. Luis watched a bubble fly out over the water. Then the wind changed. The next bubble came back and broke on his nose.

Luis left his shoes on and waited. He watched the leaves of the bush turn over in the wind. Slowly the white sail came out from under the branches. The boat sailed right into his hands.

"How did you call it back?" asked a little boy.

Luis wiped the soap off his nose. "I had a little help from a bubble."`,
 '배가 길이 없는 연못 건너편으로 가자 루이스는 비눗방울을 보고 바람이 바뀐 걸 알아차려 배가 돌아올 때까지 기다렸다.','배를 직접 가지러 갈 길이 없었고 바람의 방향을 보고 기다리기로 했어요. 비눗방울이 배를 직접 밀었다고 하면 맞지 않아요.',
 ['바람이 바뀌었음을 알려 준 두 번째 비눗방울은 어디로 가서 어떻게 되었나요?','루이스 쪽으로 돌아와 코에서 터졌다.','첫 방울은 물 위로 날아갔고 다음 방울은 돌아왔어요. 코에 닿아 터졌다는 표현도 맞아요.']),
 read(`The children on Rose Street had a tiny library inside an old blue bus. Every Friday, Kim picked a story to read to the youngest children. This week she chose a story about a bear with a very long scarf.

Kim opened the book. A whole page was gone. On one page the bear stood alone in the snow. On the next, six little birds were asleep in his scarf.

"What happened in the middle?" asked a child.

Kim passed her own scarf around the bus. "Show me," she said.

One child held up the ends like two tall trees. Another made a small bird with her hands and flew between them. Soon everyone wanted to tell a different part of the story.

At the end Kim looked down at her scarf. Six little hands were resting in it.

"These birds need a nap," she said. Six very sleepy voices began to sing.`,
 '곰 이야기의 한 쪽이 없어지자 킴은 자기 목도리를 돌려 주며 아이들이 빠진 장면을 직접 만들어 보게 했다.','책의 비어 있는 부분을 아이들이 행동이나 이야기로 상상해 채웠다는 뜻을 담아요. 잃어버린 종이를 찾아냈다고 하면 안 돼요.',
 ['마지막에 킴이 새들이 낮잠을 자야겠다고 말했을 때 실제로 목도리에 놓여 있던 것은 무엇이었나요?','아이들의 작은 손 여섯 개','Six little hands에서 확인해요. 책 속 목도리에는 새가 있었지만 버스 안 목도리에는 손이 있었어요.'])
 ],'이틀 뒤 각 이야기에서 곤란했던 일과 도움이 된 물건을 짝지어 말해 보세요. 물건만 떠오르면 그것을 어떻게 썼는지 행동으로 보여 주세요.'),
 novel('The Borrowed Sea · 빌려 온 바다','마법이 일어나는 규칙을 찾고 인물이 그 규칙을 어떻게 이용했는지 설명해요.',
 '“The gate opened when I sang. It shut when I stopped.” 노래하는 동안만 열리는 문이라면 친구가 지나갈 때까지 어떻게 해야 할까요? 이야기마다 마법이 일어나는 조건을 찾고 행동의 이유와 연결하세요.',[
 read(`The library on Bell Street had a room where you could borrow a place. I found it on a wet afternoon when my little brother Kit was ill in bed. He had missed our school trip to the sea. I wanted to bring him something better than a picture.

"How much of the sea would you like?" asked the woman at the desk.

"Just enough for two feet," I said.

She found a blue book no bigger than my hand. "Open this book and read the first line aloud. The sea will come out. Read the last line aloud and it will go back in. Try it here first."

I put the book on the floor and read, "Good morning, sea."

A little wave ran over my shoes. A shell rolled under the desk. I turned to the last page and read, "Good night, sea." The water ran back into the book, taking the shell with it.

At home I spread a towel at the foot of Kit's bed. He sat up and put his bare feet on it. His toes danced with joy. I opened the book and said the first line.

Kit laughed as the water ran between his toes. Then he pointed at a small boat on the water. A girl in a yellow hat was waving both arms.

"Wait!" she called. "My dog is still on the beach!"

I could see no beach. The water was already running under the bed. I put my finger on the last line but kept my mouth shut.`,
 '배에 탄 소녀가 해변에 개를 두고 왔다고 외치자 나는 바다를 돌려보내는 마지막 줄을 읽지 않았다.','마지막 줄을 소리 내면 바다가 사라져요. 기다려 달라는 소녀의 말을 듣고 읽기를 멈춘 까닭을 연결해요.',
 ['도서관에서 마지막 문장을 시험 삼아 읽었을 때 물과 함께 책으로 돌아간 물건은 무엇인가요?','책상 밑으로 굴러간 조개껍데기다.','taking the shell with it에서 물이 함께 데려간 물건을 찾아요.'],'첫 장 끝에 배에 탄 소녀가 외치는 장면'),
 read(`"Did you borrow the beach too?" Kit asked.

I shook my head. "I never thought a little bit of sea would need a beach." Then I saw a number on the back of the book. It was the library phone number. I called the woman at the desk.

"Look inside the front cover," she said. "We always put a little map there. What do you see?"

"A blue square and a long strip of yellow paper."

"Pull out the yellow part. Slowly, please. There may be people on it."

Kit held the book while I pulled. A line of warm sand grew across the towel. At one end a small white dog sat beside a red ball. At the other end stood a man selling ice cream. He looked very surprised to see us.

The girl brought her boat up to the sand. Her dog jumped in, but the ball rolled away. Kit caught it between his big toes and dropped it into the boat.

"Everyone ready?" I asked. The girl and the man both nodded. The dog gave a short bark.

"Good night, sea."

The boat, the water and the beach slipped back into the little book. Even the wet spots under the bed were gone.

That evening Kit drew a picture for his class. It showed two pink hills with a red ball between them. On the water below, a little girl looked up at the hills.

"Those are my toes," Kit told me. "I wanted to show the other children what our trip looked like from the boat."`,
 '바다만 빌려 해변의 개를 찾지 못하자 나는 지도의 노란 부분을 당겨 개가 배에 타게 한 뒤 마지막 줄을 읽어 모두 책으로 돌려보냈다.','해변을 펼쳐 문제를 먼저 해결하고 나서야 처음에 배운 마지막 문장의 마법을 썼어요.',
 ['키트의 그림에서 분홍 언덕 두 개는 실제로 무엇이며 누구의 눈으로 본 모습인가요?','키트의 엄지발가락 두 개이며 배에 탄 소녀의 눈으로 본 모습이다.','공을 잡은 두 발가락이 작은 배에서 올려다보면 언덕처럼 보여요. 배에서 본 모습이라는 표현도 맞아요.'],'두 장을 합친 이야기'),
 read(`In the school library, a pencil with silver stars could draw a door to any room in the school. The door stayed open only while the pencil touched the paper.

One afternoon May heard a kitten crying in the locked music room. The teacher was on her way with the key, but the kitten sounded very scared. May drew a door to the music room. Through it she saw a little black nose under the piano.

May lifted the pencil to wave at the kitten. The door disappeared. How could she hold the pencil and use both hands to pick up the kitten?

Her friend Tom had an idea. May drew the door again. Tom took hold of the pencil without lifting it. May reached through and gently picked up the kitten.

When the teacher arrived, she found two children and a kitten reading a book about dogs. The kitten was asleep on the biggest dog.`,
 '연필을 떼면 문이 사라져 메이는 톰에게 연필을 종이에 댄 채 잡게 하고 두 손으로 새끼 고양이를 데려왔다.','마법의 문을 열어 두려면 종이에 연필이 닿아 있어야 해서 두 사람이 일을 나누었어요.',
 ['메이가 처음 문을 사라지게 한 행동과 그 행동을 한 까닭은 무엇인가요?','고양이에게 손을 흔들려고 연필을 들어 올렸다.','손을 흔들려 한 목적과 연필을 뗀 동작을 모두 찾아요.']),
 read(`A little dragon worked at a library in the clouds. Every time he sneezed, the words in the nearest open book flew out like bees. They would land only on a page that smelled of honey.

One spring day the dragon opened a book of flower pictures. A bit of yellow dust went up his nose. Out flew the names of all the flowers!

The dragon found a jar of honey in the kitchen. He was about to put honey on every page when he stopped. How would the words know which flower was which?

He looked up the flowers in another book. Then he rubbed a little honey on the page with a rose and held a cup over all the flying names except one. The word rose landed under the right picture.

He did the same for each flower. By sunset every flower had its name again. The dragon shut the book. From inside came a small voice. "Any more honey?"`,
 '재채기로 꽃 이름들이 날아가자 용은 꿀을 묻힌 꽃 그림 쪽에 맞는 이름만 하나씩 내려앉게 했다.','꿀 냄새가 나는 쪽으로 글자가 오지만 어떤 이름이 올지는 용이 따로 정해야 했어요.',
 ['장미 이름만 그림 아래에 내려앉도록 용은 나머지 이름들을 어떻게 했나요?','나머지 이름은 컵으로 덮어 두었다.','한 이름을 빼고 모두 컵으로 가려 장미 이름만 자유롭게 날 수 있었어요.'])],
 '이틀 뒤 각 글의 마법이 작동하는 조건을 떠올려요. 인물이 그 조건을 어떻게 알아냈고, 무엇을 했는지 차례로 말해요.'),
 novel('A Rabbit in the Clouds · 구름 속 토끼','공연장에서 벌어진 뜻밖의 일과 원인을 밝힌 단서를 연결해요.',
 '관객과 무대 뒤 사람은 서로 다른 단서를 볼 수 있어요. “A tall man stood on the wall. I turned around and saw my little brother by the lamp.”를 읽고 벽의 큰 사람이 동생의 그림자인지 짐작해요. 처음 본 것과 나중에 알게 된 사실을 나눠 말해요.',[
 read(`On Friday evening the Little Lantern Players had a very large visitor. He had two long ears, a round head and no ticket.

Kit saw him first. She was sitting in the back row of the theater with a notebook on her knee. Her job was to watch the last practice and write down anything that went wrong.

Behind the actors hung a thin white sheet. Blue clouds were painted across the top. When the queen opened her window to sing, a great black rabbit rose among the clouds. One ear shook a little. Then the rabbit went down again.

Kit put down her pencil. Her father had written the play. She knew every word of it, and there was no rabbit in the story.

"Did anyone else see that?" she asked.

The queen had been looking out at the seats. The other actors had been changing their clothes. Nobody had seen a thing.

Kit asked the queen to sing again. This time she watched the sheet from the front row. At the first high note, two ears came up. At the last low note, they went away.

"Perhaps it likes my singing," said the queen.

Kit walked around the end of the sheet. A bright lamp stood on the floor behind it. Farther back, two boys were folding a long piece of blue cloth. They made the waves for the next part of the play.

"Any animals back here?" Kit asked.

"Just us," said one of the boys.

Kit held her notebook between the lamp and the sheet. A black shape covered half the sky. Somewhere back here, she thought, there must be a very small rabbit.`,
 '극에 없는 토끼가 나타나자 킷은 노래를 다시 부탁하고 무대 뒤에서 수첩으로 그림자를 만들어 보았다.','앞에서는 나타나는 때를 확인하고 뒤에서는 작은 물건으로도 큰 그림자가 생기는지 시험했어요.',
 ['두 번째 노래에서 귀가 올라온 때와 사라진 때를 소리의 높이와 함께 쓰세요.','첫 높은 음에서 올라오고 마지막 낮은 음에서 사라졌다.','first high note와 last low note가 그림자의 움직임을 알려 줘요.'],'첫 장'),
 read(`Kit checked the floor, the boxes and even the pockets of a long black coat. She found a button and three old sweets. Nothing had ears.

"Can I watch you make the waves?" she asked the boys.

"We only get ready during the song," said Dan. "We wait for the first high note. Then we pick up the sea. At the last low note we carry it away from the lamp to the stage."

The queen began again. Dan took one end of the blue cloth. At the first high note, his friend held up the other end close to the lamp. Kit looked at the sheet. There was the rabbit, as big as ever.

"Stop right there!"

She looked along the edge of the cloth. A brown wool hat sat on top of a short wooden stick. Two fingers of an old glove stuck out of a hole in the hat.

"We put soft things over the ends of the sticks," Dan explained. "Last week a stick made a hole in the sea."

Kit pushed the two fingers inside the hat. The ears were gone, but a round hill still rose into the sky. She asked the boys to get ready beside the lamp instead of in front of it. The queen sang once more under a sky of blue clouds.

On opening night Kit found a small brown rabbit in the seat beside her. It had two button eyes and a familiar pair of wool ears. A note from the boys was tied around its neck.

"Thank you for finding him a better seat."

Kit tore her ticket in half and gave one piece to the rabbit.`,
 '킷은 극에 없는 토끼가 나타나자 노래에 맞춰 소품을 드는 모습을 살펴 원인을 찾고 두 소년이 준비하는 자리를 바꾸게 했다.','첫 장의 노랫소리 단서를 따라가니 소년들이 막대를 드는 때와 일치했어요. 불빛을 가리지 않는 자리로 옮겨 해결해요.',
 ['토끼의 귀처럼 보인 것은 무엇이며 그것만 숨긴 뒤에도 왜 자리를 바꿨나요?','모자 밖으로 나온 헌 장갑의 두 손가락 부분이고 귀를 넣어도 둥근 언덕 같은 그림자가 남았기 때문이다.','장갑 부분을 넣자 귀는 사라지지만 모자를 씌운 막대 끝이 여전히 빛을 가려요.'],'두 장을 합친 이야기'),
 read(`A trail of white footprints crossed the black stage. They began at the kitchen door and ended at a wooden tree. Bea had washed the stage only an hour ago. Now the first families were coming into the hall.

"Someone has been in the flour," she said. But the kitchen in the play had no real food. Even the eggs were made of wood.

Bea looked closely at the prints. Every one was a left foot. She tried hopping along the trail. By the third hop she was laughing too hard to go on.

Behind the tree she found a paint tray and a long pole with an old left shoe tied to it. Her brother was painting giant tracks for tomorrow's play. He had followed the instructions for the wrong day in his workbook.

Together they cleaned the floor before anyone came in to take a seat. Bea put a paper sign on the pole. "Giant, please come back tomorrow."`,
 '청소한 무대에 흰 발자국이 생겨 비는 자국을 따라가 동생의 착오를 알아내고 함께 무대를 다시 닦았다.','다음 날 공연용 자국을 미리 그린 사실을 확인한 뒤 공연 전에 지워요. 동생 대신 오빠라고 해도 맞아요.',
 ['비가 한 발로 뛰어 본 것은 어떤 특징 때문이며 그 특징은 어떻게 생겼나요?','모두 왼발 자국이었고 막대에 왼쪽 신발 하나만 묶어 자국을 찍었기 때문이다.','같은 쪽 발자국만 이어져 있었고 나무 뒤에서 찾은 도구가 그 까닭을 설명해요.']),
 read(`When the curtain opened, the little wooden king was wearing a beautiful blue coat. Ten minutes later he came back in a green one. From her seat in the puppet theater, June heard a child whisper, "How did he change so fast?"

June wanted to learn the trick for her own puppet show. After the play she asked the woman who moved the king. The woman held up a single puppet in a blue coat. "He never took it off," she said.

"Did you use two kings?" June asked. The woman handed her the puppet. June looked at its face. A little black spot sat beside the king's nose. In the second scene she had seen that spot on the other side.

June turned the puppet around. Another smiling face looked up at her. On this side the coat was green. Even the shoes had toes at both ends!

At home June drew a sleepy dragon on one side of a card and a hungry dragon on the other.`,
 '왕의 옷 색이 달라진 비결이 궁금한 준은 인형을 받아 뒤집어 보고 앞뒤에 서로 다른 색의 옷이 있음을 알아냈다.','옷을 벗지 않았다는 말에 인형이 두 개인지 물은 뒤 한 인형의 양쪽 모습을 확인해요.',
 ['준이 손에 든 인형의 얼굴과 두 번째 장면에서 본 얼굴은 어떻게 달랐나요? 인형을 뒤집고 발견한 신발의 특징도 쓰세요.','두 번째 장면에서는 코 옆의 점이 반대쪽에 있었고 신발은 양쪽 끝에 모두 앞코가 있었다.','점의 위치가 달라진 기억이 단서가 되고 양쪽에 앞코가 있는 신발은 뒤집어도 앞을 보는 인형처럼 보이게 해요.'])
 ],'이틀 뒤 낯선 광경의 원인을 떠올려 보세요. 결말만 생각나면 인물이 처음 본 것부터 확인한 순서대로 다시 말해요.'),
 ]
}
