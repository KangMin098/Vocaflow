import type { Unit } from './types'

const t = (text:string,prompt:string,answer:string,why:string,art?:string,audio?:string) =>
  ({text,prompt,answer,why,...(art?{art}:{}),...(audio?{audio}:{})})

export const early: Unit[] = [
  {
    id:1,title:'두 박자 놀고 얼음!',goal:'구호를 들으며 동작의 종류와 횟수를 바꿉니다.',
    teach:'보호자가 일정한 속도로 Clap, clap, freeze! 하고 두 번 손뼉을 친 뒤 멈춰요. 아이가 앉은 채 따라 하면 한 박자 쉽니다.',
    steps:[
      t('따라 하기','두 번 손뼉을 치고 소리가 끊기면 멈춰요.','손뼉 두 번 뒤 정지','두 번의 clap과 멈춤을 따로 봅니다.','👏 👏 ⏸','Clap, clap, freeze!'),
      t('소리 바꾸기','이번에는 손뼉 대신 들은 대로 무릎을 가볍게 두드려요.','무릎 두 번 뒤 정지','Tap your knees에 맞춰 무릎을 두드렸는지 봅니다.','🦵 🦵 ⏸','Tap your knees. Tap your knees. Freeze!')
    ],
    a:t('혼자 듣기 ①','어른은 손을 가만히 두세요. 들은 순서대로 해 봐요.','손뼉 한 번, 무릎 한 번, 정지','동작 순서와 멈춤을 모두 확인합니다.',undefined,'Clap! Tap your knees! Freeze!'),
    b:t('혼자 듣기 ②','이번에는 무슨 동작부터 나올까요? 소리에 맞춰 움직여요.','무릎 한 번, 손뼉 한 번, 정지','앞 순서를 반복하지 않고 첫 동작을 바꿨는지 봅니다.',undefined,'Tap your knees! Clap! Freeze!'),
    follow:'두 번 연속 동작이 헷갈리면 한 동작씩 다시 들려주세요. 다음 날에는 음원 없이 아이가 구호를 정해 어른에게 시켜 봅니다.'
  },
  {
    id:2,title:'누가 어디로 갔을까?',goal:'두 장면의 변화를 먼저 발견하고 그림이나 말로 답합니다.',
    teach:'어른은 그림 두 칸을 왼쪽부터 보여 주세요. Where is the bird now? 하고 5초 기다린 뒤 아이의 몸짓을 영어로 되말합니다.',
    steps:[
      t('첫 장면과 다음 장면','새 옆에 있던 물건이 무엇으로 바뀌었는지 짚어요.','나무에서 집으로 바뀜','두 번째 칸의 집을 가리켜도 됩니다.','🐦🌳 → 🐦🏠','What is next to the bird now?'),
      t('뒤 장면을 가렸다가 열기','다음에 고양이 옆에 무엇이 보일지 상상해요. 열고 나서 실제 그림을 짚어요.','공','예측은 자유입니다. 그림을 열고 확인한 대상을 따로 봅니다.','🐈📦 → 🐈⚽','What is next to the cat now?')
    ],
    a:t('새로운 친구가 왔어요','마지막 칸에 새로 나타난 동물을 가리키거나 말해요.','개 또는 dog','첫 칸에 없는 개를 찾으면 됩니다.','🧒🌳 → 🧒🌳🐕','Who is new?'),
    b:t('바닷가에서','마지막 칸에 새로 나타난 동물을 가리키거나 말해요.','게 또는 crab','물고기는 두 칸 모두에 있습니다.','🐟🐚 → 🦀🐟🐚','Who just arrived?'),
    follow:'아이의 첫 반응을 기다린 뒤 A dog!처럼 영어로 확장합니다. 다음 읽기에서는 아이가 질문하고 어른이 그림으로 답합니다.'
  },
  {
    id:3,title:'첫소리와 끝 운율','goal':'철자 이름과 첫소리를 구별하고 같은 운율을 찾습니다.',
    teach:'교사는 m의 이름을 말한 뒤 입을 다물고 /m/만 길게 냅니다. mat을 /m/과 /æt/으로 나눠 말하고 다시 붙여 봅니다.',
    steps:[
      t('입을 다물고 시작하는 소리','세 낱말을 들어요. 첫 낱말과 첫소리가 같은 것은 두 번째일까요, 세 번째일까요?','두 번째 man','mat과 man은 /m/, sun은 /s/로 시작합니다.',undefined,'Mat. Man. Sun.'),
      t('끝이 닮은 소리','첫 낱말과 끝 운율이 같은 낱말을 따라 해요.','hat','cat과 hat은 /æt/이 같습니다. cup은 첫소리만 같습니다.',undefined,'Cat. Cup. Hat.')
    ],
    a:t('소리 탐정 ①','첫 낱말과 끝 운율이 같은 말을 고르고 그 말을 첫소리와 나머지로 나눈 뒤 다시 붙여요.','pin → /p/ + /ɪn/ → pin','fin과 pin은 /ɪn/이 같습니다. fan은 첫소리만 같습니다.',undefined,'Fin. Pin. Fan.'),
    b:t('소리 탐정 ②','첫 낱말과 끝 운율이 같은 말을 고르고 그 말을 첫소리와 나머지로 나눈 뒤 다시 붙여요.','rug → /r/ + /ʌɡ/ → rug','bug와 rug는 /ʌɡ/이 같습니다. bag은 모음이 다릅니다.',undefined,'Bug. Bag. Rug.'),
    follow:'정답을 가리켰어도 소리 나누기와 합치기는 따로 확인합니다. 발음 기호는 성인용이며 아이에게 쓰도록 하지 않습니다.'
  },
  {
    id:4,title:'그림에서 글자까지 한 줄','goal':'그림 자리가 바뀌어도 들은 물건을 찾고 첫 글자를 그립니다.',
    teach:'어른은 사과를 짚고 apple의 첫 글자 a를 크게 씁니다. 아이가 굵은 연필로 그림에서 글자까지 선을 잇도록 도와주세요.',
    steps:[
      t('a　　　b','사과와 a를 선으로 잇고 둥근 부분을 손가락으로 그려요.','🍎과 a','apple의 첫 글자는 a입니다. 선이 흔들린 정도는 어휘 점수에 넣지 않습니다.','🍎　　　⚽','Apple.'),
      t('b　　　a','공을 찾아 b에 잇고 긴 세로선을 먼저 내려 그린 뒤 오른쪽에 둥근 배를 붙여요.','⚽와 b','ball의 첫 글자입니다. 점선 위만 따라 한 경우 도움으로 기록합니다.','⚽　　　🍎','Ball.')
    ],
    a:t('b　　　a　　　＿＿＿','들은 그림을 짚고 알맞은 글자에 이어요. 옆 빈칸에도 써 보세요.','왼쪽 개미와 오른쪽 a','ant을 찾는 것과 a를 직접 쓰는 것을 나누어 봅니다.','🐜　　　🚗','Ant.'),
    b:t('a　　　b　　　＿＿＿','들은 그림을 짚고 알맞은 글자에 이어요. 옆 빈칸에도 써 보세요.','왼쪽 곰과 오른쪽 b','bear는 b로 시작합니다. 들은 낱말의 첫 글자만 확인합니다.','🐻　　　🍊','Bear.'),
    follow:'그림만 맞히면 글자를 크게 다시 그려 줍니다. 글자만 맞히면 그림을 뒤섞어 다시 들어요. 손에 힘이 들어가면 쉬세요.'
  },
  {
    id:5,title:'내가 본 것을 말해요','goal':'새 사물의 이름을 넣어 한 문장을 스스로 말합니다.',
    teach:'교사는 컵을 들고 I see a cup.이라고 말합니다. 손가락 세 개로 I / see / a cup 세 덩어리의 순서를 짚어 주세요.',
    steps:[
      t('첫 번째 물건','I see 다음에 그림에 맞는 말을 붙여요.','I see a book.','book이나 storybook을 허용합니다. 관사와 낱말을 함께 확인합니다.','📕','I see...'),
      t('어순 놀이','선생님이 섞어 말한 덩어리를 내가 본 것이라는 뜻으로 다시 말해요.','I see a bell.','말하는 사람 I, 동사 see, 보이는 물건 a bell의 순서입니다.','🔔','A bell. I. See.')
    ],
    a:t('창밖의 친구','무엇이 보이나요? I로 시작해 see를 넣어 한 문장으로 말해요.','I see a bird.','그림에 맞는 새 이름도 허용합니다. 명사만 대답하면 문장 완성은 따로 도와줍니다.','🐦'),
    b:t('가게 앞에서','무엇이 보이나요? I로 시작해 see를 넣어 한 문장으로 말해요.','I see a bike.','bicycle도 허용합니다. 주어와 동사, 물건을 가리키는 말이 있어야 합니다.','🚲'),
    follow:'교사는 혼자 말함, 첫 부분을 들은 뒤 말함, 따라 말함을 구별합니다. 다음에는 아이가 직접 고른 사물로 역할을 바꿉니다.'
  },
  {
    id:6,title:'짧은 a로 읽는 이야기','goal':'배운 소리만으로 익숙하지 않은 세 글자 낱말과 문장을 읽습니다.',
    teach:'짧은 a와 m, s, t, p, n, d, h, c(/k/)를 익힌 뒤 진행합니다. 어른이 /m/ /æ/ /t/을 이어 mat으로 읽어 보입니다. 이름의 대문자도 같은 소리입니다.',
    steps:[
      t('Sam sat.','왼쪽부터 붙여 읽어요. 두 번째 낱말의 끝소리는 무엇인가요?','sat의 /t/','Sam은 /m/, sat은 /t/로 끝납니다.','🧒'),
      t('Sam had ham.','이어 읽고 Sam이 가진 것을 영어로 말해요.','ham','had는 가졌다는 말이고 ham은 음식입니다.','🍖')
    ],
    a:t('Dan had caps.','그림 없이 읽고 마지막 낱말을 소리로 나누어 말해요.','caps → /k/ /æ/ /p/ /s/','마지막 s까지 읽는지 확인합니다. 자음 뒤에 모음을 붙이지 않습니다.'),
    b:t('Pat had mats.','그림 없이 읽고 마지막 낱말을 소리로 나누어 말해요.','mats → /m/ /æ/ /t/ /s/','끝의 /t/와 /s/를 빠뜨리지 않았는지 봅니다.'),
    follow:'마지막 두 자음이 어려우면 cap과 caps, mat과 mats를 번갈아 읽습니다. 새 글의 첫 읽기와 재독을 구분해 기록합니다.'
  },
  {
    id:7,title:'보고 가리고 받아쓰기','goal':'눈으로 익힌 고빈도어와 소리로 적은 낱말을 구분합니다.',
    teach:'I, see, a를 카드로 보여 준 뒤 뒤집습니다. 교사는 I see a cat.을 읽고 앞 세 낱말은 기억해 쓰고 cat은 소리를 나눠 쓰는 모습을 보여 줍니다.',
    steps:[
      t('see　·　sea　·　sit','‘보다’라는 뜻으로 익힌 카드를 고르고 가린 다음 써 보세요.','see','sea는 바다로 뜻이 다릅니다. 소리만으로 두 낱말을 구별하지 않습니다.'),
      t('＿＿　＿＿　＿＿　＿＿','한 문장을 듣고 네 낱말을 차례대로 쓰세요.','I see a dog.','I see a의 순서와 dog의 첫소리·끝소리 표기를 따로 봅니다.',undefined,'I see a dog.')
    ],
    a:t('새 문장 ①　＿＿　＿＿　＿＿　＿＿','한 번 듣고 네 낱말을 쓰세요.','I see a pen.','문장 속 동사는 see입니다. pen의 p와 끝 n을 확인합니다. 대문자와 마침표는 별도 표시합니다.',undefined,'I see a pen.'),
    b:t('새 문장 ②　＿＿　＿＿　＿＿　＿＿','한 번 듣고 네 낱말을 쓰세요.','I see a pig.','고빈도어 3개와 pig의 짧은 i, 끝 g를 구분해 기록합니다. 대문자와 마침표는 별도 표시합니다.',undefined,'I see a pig.'),
    follow:'어제 틀린 카드와 오늘 맞힌 카드를 섞어 다음 날 한 번 더 가려 씁니다. 받아쓰기와 보고 베껴 쓰기는 따로 기록합니다.'
  },
  {
    id:8,title:'무엇이 먼저였지?','goal':'짧은 이야기에서 세 사건이 일어난 차례를 복원합니다.',
    teach:'어른은 첫 장면의 그림을 보며 아는 것을 말하고, 그림에 없는 행동은 글을 읽어 확인하는 과정을 보여 줍니다.',
    steps:[
      t('Mia found a seed. She put it in a pot.','읽고 들어 보세요. 씨앗을 어디에 넣었나요?','화분','그림에는 씨앗만 있습니다. 장소는 in a pot에서 확인합니다.','🌰','Mia found a seed. She put it in a pot.'),
      t('Mia watered the seed. A green shoot appeared.','이번에는 먼저 혼자 읽고 마지막 장면을 말해요. 그 뒤 음원으로 확인해요.','초록색 싹이 나왔어요.','물을 주는 일은 싹이 나기 전입니다.','🌱','Mia watered the seed. A green shoot appeared.')
    ],
    a:t('Ben saw a box. He opened it. A toy fell out.','읽거나 한 번 듣고 글을 가려요. 장난감이 떨어짐, 상자 발견, 상자 열기를 순서대로 말해요.','상자 발견 → 상자 열기 → 장난감이 떨어짐','saw, opened, fell out의 순서입니다. 들은 조건과 읽은 조건을 구별합니다.',undefined,'Ben saw a box. He opened it. A toy fell out.'),
    b:t('Sue found a shell. She washed it. She put it on her desk.','읽거나 한 번 듣고 글을 가려요. 씻기, 책상에 놓기, 조개껍데기 발견을 순서대로 말해요.','조개껍데기 발견 → 씻기 → 책상에 놓기','it은 발견한 조개껍데기를 가리킵니다. 먼저 씻고 나중에 책상에 놓습니다.',undefined,'Sue found a shell. She washed it. She put it on her desk.'),
    follow:'첫 장면만 떠오르면 중간 장면을 몸짓으로 표현합니다. 다음 날에는 그림을 덮고 시작과 끝을 연결해 말합니다.'
  },
  {
    id:9,title:'가게에서 역할 바꾸기','goal':'손님이 원하는 물건과 수량이 달라지면 응답도 바꿉니다.',
    teach:'점원은 One pear? 하고 되묻고 손님은 Yes, please.로 답합니다. 교사가 배 한 개를 건네며 Here you are.라고 말해 보입니다.',
    steps:[
      t('과일 가게 · 손님 차례','그림만큼의 사과를 영어로 부탁하세요.','Two apples, please.','수량 two와 사과를 뜻하는 apples가 필요합니다. 같은 뜻의 공손한 요청도 됩니다.','🍎🍎'),
      t('점원 차례','손님의 말을 듣고 알맞은 물건을 짚은 뒤 영어로 건네는 말을 하세요.','배 한 개를 짚으며 Here you are.','사과가 아닌 배 한 개를 고르고 물건을 건네는 자연스러운 표현을 말합니다.','🍎　🍐','One pear, please.')
    ],
    a:t('가게 놀이 ①','손님이 주문을 바꿉니다. 마지막 주문을 영어로 되물으며 해당 그림을 가리켜요.','Two bananas? 오른쪽 묶음','두 번째 요청이 최종 주문입니다. 개수와 과일을 모두 확인합니다.','🍌　|　🍌🍌','One banana, please. Sorry, two bananas, please.'),
    b:t('가게 놀이 ②','마지막 주문을 영어로 되물으며 해당 그림을 가리켜요.','One orange? 왼쪽 묶음','처음 들린 two가 아니라 정정한 one을 확인해야 합니다.','🍊　|　🍊🍊','Two oranges, please. Sorry, one orange, please.'),
    follow:'역할을 바꿔 손님이 새 주문을 만듭니다. 점원이 앞의 주문을 그대로 반복하면 마지막 말만 다시 들려줍니다.'
  },
  {
    id:10,title:'옆자리의 같은 물건','goal':'교실 지시에서 물건과 위치를 함께 들어 정확히 짚습니다.',
    teach:'화면을 보는 아이 기준 왼쪽과 오른쪽을 정합니다. 교사는 Touch the book on the left.라고 말하며 두 책 중 왼쪽 책을 짚습니다.',
    steps:[
      t('책상 위 가로 한 줄','들리는 물건을 한 번 짚어요.','오른쪽 책','책 두 권 가운데 on the right가 위치를 정합니다.','📕　✏️　📕','Touch the book on the right.'),
      t('책상 위 세 물건','가운데 물건을 기준으로 들은 쪽을 짚어요.','왼쪽 연필','to the left of the book은 책 왼쪽입니다.','✏️　📕　✏️','Point to the pencil to the left of the book.')
    ],
    a:t('교실 선반 ①','대화를 한 번 듣고 마지막 지시와 맞는 물건을 짚으세요.','맨 오른쪽 가방','상자 오른쪽에 있는 가방입니다. 가운데 상자를 짚으면 기준물과 대상이 바뀐 것입니다.','🎒　📦　🎒','Which bag? The one to the right of the box. Point to it.'),
    b:t('교실 선반 ②','대화를 한 번 듣고 가리킬 물건을 고르세요.','맨 왼쪽 공','가방 왼쪽의 공입니다. 같은 물건의 위치를 바꿔 들어야 합니다.','⚽　🎒　⚽','Which ball? The one to the left of the bag. Point to it.'),
    follow:'위치를 놓치면 기준물을 먼저 짚게 합니다. 독립 확인은 같은 음량으로 한 번씩 진행하고 다른 화자를 확보하지 못하면 화자 전이로 집계하지 않습니다.'
  },
  {
    id:11,title:'그림 사전에서 두 가지 뜻 찾기','goal':'같은 철자의 낱말도 주제와 이웃말에 따라 뜻을 구별합니다.',
    teach:'사전의 두 갈래를 펼칩니다. 동물 쪽 bat은 박쥐, 운동 쪽 bat은 방망이입니다. fly와 hit을 그림 아래에 나누어 적습니다.',
    steps:[
      t('동물 │ A bat flies at night.','그림을 짚고 bat의 뜻을 말하세요.','박쥐','flies at night가 동물의 움직임을 나타냅니다.','🦇　⚾'),
      t('운동 │ I hit the ball with a bat.','이번에는 어떤 bat을 썼나요?','방망이','hit the ball with는 공을 치는 도구를 가리킵니다.','🏏　🦇')
    ],
    a:t('A bat hung upside down in the cave.','bat은 박쥐와 방망이 중 무엇인가요? 단서도 하나 말하세요.','박쥐, hung upside down 또는 cave','동굴에서 거꾸로 매달리는 동물로 읽는 것이 자연스럽습니다.'),
    b:t('The player held a bat in both hands and swung it at the baseball.','bat의 뜻과 판단에 쓴 표현을 하나 쓰세요.','방망이, swung it at the baseball','공을 향해 두 손으로 휘두른 운동 도구입니다.'),
    follow:'다음 날 두 낱말 뜻을 덮고 그림을 보며 a bat flies와 swing a bat을 떠올립니다. 뜻과 어울리는 동사를 따로 확인합니다.'
  },
  {
    id:12,title:'한 줄 일기에서 두 줄 일기로','goal':'주어에 맞춰 일반동사의 형태를 바꾸고 하루의 행동을 씁니다.',
    teach:'I read after dinner.에서 주어를 Mina로 바꾸면 Mina reads after dinner.가 됩니다. 주어와 바뀐 동사에 각각 밑줄을 그으세요.',
    steps:[
      t('after school / I / play soccer','I로 시작하는 한 문장으로 배열하세요.','I play soccer after school.','I 뒤의 동사는 play입니다. 시간 표현은 끝에 놓습니다.'),
      t('My diary · I walk home.','나도 매일 하는 일을 영어로 한 줄 쓰고, 주어를 He로 바꿔 한 줄 더 쓰세요.','I draw. He draws.','예시 외의 일상 행동도 됩니다. 두 문장의 뜻이 이어지고 3인칭 단수 현재형이 맞는지 확인합니다.')
    ],
    a:t('I feed my dog every day.','주어를 Hana로 바꾸고, 강아지도 Hana의 강아지가 되도록 문장 전체를 쓰세요. Hana를 가리키는 말은 her로 씁니다.','Hana feeds her dog every day.','feeds와 her를 따로 확인합니다. 원문의 every day도 보존합니다.'),
    b:t('I clean my desk every day.','주어를 Jun으로 바꾸고, 책상도 Jun의 책상이 되도록 쓰세요. Jun을 가리키는 말은 his로 씁니다.','Jun cleans his desk every day.','cleans와 his가 각각 필요합니다. 앞 단어만 바꾼 응답은 동사 형태를 다시 보세요.'),
    follow:'다음 날 실제로 한 일을 새로 씁니다. 자유 일기는 내용 전달을 먼저 보고, 주어에 따른 형태 변화는 따로 표시합니다.'
  },
  {
    id:13,title:'과학 관찰표를 영어로 채우기','goal':'물에 넣은 물건과 관찰 결과를 두 칸으로 나눕니다.',
    teach:'object는 관찰한 물건, result는 관찰 결과입니다. We put ice in water. It melted.에서 ice와 melted를 다른 칸에 씁니다.',
    steps:[
      t('We put a paper towel in water. The towel became wet.','물에 넣은 물건의 이름을 글에서 영어로 찾아 쓰세요. 관사와 재료는 생략해도 됩니다.','a paper towel','We put 다음의 paper towel이 물건입니다. a paper towel, paper towel, a towel, towel 모두 인정합니다. water는 물건을 넣은 곳입니다.'),
      t('We put a stone in a bowl of water. It sank.','물건의 이름과 결과 동사를 글에서 영어로 찾아 각 칸에 쓰세요. 관사는 생략해도 됩니다.','a stone | sank','It은 돌을 가리킵니다. sank는 가라앉았다는 관찰입니다. a stone과 stone 모두 인정합니다. 결과는 sank입니다.','물건 ______ │ 결과 ______')
    ],
    a:t('A student put a cork in water. It floated.','글에 나온 영어로 물건과 결과 동사를 차례로 쓰세요.','a cork | floated','물에 넣은 물건은 코르크이고 떠 있었습니다. 관사 없이 cork | floated도 인정합니다.','물건 ______ │ 결과 ______'),
    b:t('A student put a steel key in water. It sank.','글에 나온 영어로 물건 이름과 결과 동사를 차례로 쓰세요. 재료 이름은 생략해도 됩니다.','a steel key | sank','It은 열쇠를 가리킵니다. key | sank도 정답입니다. 관사 a와 재료 steel은 선택 사항입니다.','물건 ______ │ 결과 ______'),
    follow:'결과를 우리말로는 알지만 영어로 못 찾으면 동사만 다시 읽습니다. 이 관찰 하나로 같은 재료의 모든 물체를 일반화하지 않습니다.'
  },
  {
    id:14,title:'운동장 소식을 또박또박','goal':'의미 단위로 이어 읽고 장소가 바뀐 이유를 찾습니다.',
    teach:'The field was wet / so we trained inside.에서 사선 앞은 원인, 뒤는 결과입니다. 어려운 단어를 먼저 읽고 문장 전체를 연결합니다.',
    steps:[
      t('track · train · trip','세 낱말의 첫 두 자음을 붙여 읽으세요.','track, train, trip','tr 뒤에 모음을 따로 끼워 넣지 않습니다. 말투보다 낱말을 알아들을 수 있는지 확인합니다.'),
      t('The track was wet, so the team ran inside.','두 번 읽고 실내에서 달린 까닭을 말하세요.','트랙이 젖어 있었기 때문','첫 읽기와 둘째 읽기의 초와 잘못 읽은 낱말 수를 따로 적습니다.')
    ],
    a:t('The pool was closed, so we met in the gym.','처음부터 끝까지 한 번 읽고 체육관에서 만난 이유를 말하세요.','수영장이 닫혀 있었기 때문','10개 낱말의 누락·대치와 시간을 기록합니다. 장소만 말하면 이유는 미확인입니다.'),
    b:t('The hall was full, so we met in the park.','소리 내어 한 번 읽고 공원에서 만난 이유를 말하세요.','강당이 꽉 찼기 때문','10개 낱말의 누락·대치와 시간을 기록합니다. full과 closed를 구별합니다.'),
    follow:'같은 10개 낱말 분량이라도 난도가 같다고 가정하지 않습니다. 빨라졌지만 이유를 놓치면 원인 부분을 다시 묶어 읽습니다.'
  },
  {
    id:15,title:'주인공이 계획을 바꾼 이유','goal':'두 장면을 연결해 문제와 해결을 한 문장으로 요약합니다.',
    teach:'한 장을 읽을 때마다 인물과 문제를 메모합니다. 다음 장의 행동을 붙여 “무엇 때문에 누가 어떻게 했다”로 다시 말합니다.',
    steps:[
      t('Chapter 1 · Mira wanted to fly a kite. There was no wind.','계획을 방해한 것은 무엇인가요?','바람이 없었어요.','연을 날리려는 것은 목표이고 바람이 없는 것이 문제입니다.'),
      t('Chapter 2 · Mira put the kite away and drew a picture of it instead.','앞 장의 문제와 이어 한 문장으로 요약하세요.','바람이 없어 Mira는 연을 날리는 대신 연 그림을 그렸다.','연을 넣어 두는 동작보다 계획이 그림으로 바뀐 점이 중요합니다.')
    ],
    a:t('1 · Leo wanted to make soup. The pot had a hole.\n2 · Leo put the pot away and made a salad instead.','두 장을 읽고 덮은 뒤 인물·원인·새 계획을 한 문장으로 말해요.','냄비에 구멍이 나서 Leo는 수프 대신 샐러드를 만들었다.','문제와 대안이 모두 있어야 합니다. 음식을 만들었다는 말만으로는 변화가 드러나지 않습니다.'),
    b:t('1 · Tia wanted to ride her bike. A tire was flat.\n2 · Tia left the bike at home and walked to town instead.','책을 덮고 인물·원인·새 계획을 한 문장으로 말해요.','타이어에 바람이 빠져 Tia는 자전거를 두고 마을까지 걸었다.','원래 계획과 걷기로 바뀐 이유를 연결합니다.'),
    follow:'사흘 뒤 책을 보지 않고 같은 이야기를 다시 말합니다. 두 이야기에서 이유와 대안을 혼자 복원하면 장면을 하나 늘려 보세요.'
  },
  {
    id:16,title:'한 글을 여는 세 가지 열쇠','goal':'원인 파악, 문맥 어휘, 과거형을 따로 확인합니다.',
    teach:'It rained, so we stayed inside.에서 so 앞을 이유로, stayed를 과거 행동으로 표시합니다. inside는 밖과 반대인 장소입니다.',
    steps:[
      t('The wind was strong, so we closed the gate.','왜 문을 닫았나요?','바람이 강해서','so 앞은 원인입니다. 문을 닫은 일은 결과입니다.'),
      t('The wind was strong, so we closed the gate.','strong은 ‘강한, 약한’ 중 무엇인가요? closed의 기본형도 쓰세요.','강한 | close','strong은 강한 바람을 꾸며 주고, closed는 close의 과거형입니다.')
    ],
    a:t('The soup was cold, so Mina heated it.','왜 데웠나요? cold는 차가운 것과 뜨거운 것 중 어느 쪽인가요? heated의 기본형은?', '수프가 차가워서 | 차가운 | heat','원인, 형용사 의미, 과거형에서 기본형으로 돌아가기 세 칸을 따로 봅니다.'),
    b:t('The bag was heavy, so Joon carried it for me.','왜 대신 들어 주었나요? heavy는 무거운 것과 가벼운 것 중 어느 쪽인가요? carried의 기본형은?','가방이 무거워서 | 무거운 | carry','원인과 낱말 뜻, carried에서 y가 복원되는 형태를 각각 확인합니다.'),
    follow:'틀린 영역만 새 소재로 다시 연습합니다. 원인을 맞혔어도 기본형 오류를 지우지 않습니다.'
  },
  {
    id:17,title:'그림 앞에서 짧은 인터뷰','goal':'그림을 듣고 찾은 뒤 새로운 질문에 영어로 답합니다.',
    teach:'교사가 그림을 짚으며 I can see two stars.라고 말합니다. 아이가 개수와 사물 이름을 함께 말할 수 있도록 충분히 기다립니다.',
    steps:[
      t('두 그림 중 하나','문장을 듣고 맞는 쪽을 짚으세요.','오른쪽','별 두 개를 고릅니다. 이 단계에서는 말하기를 평가하지 않습니다.','⭐　|　⭐⭐','I can see two stars.'),
      t('면접 연습','교사가 읽는 질문에 그림을 보고 영어 한 문장으로 답하세요.','I can see three apples.','There are three apples.도 됩니다. three와 apples가 모두 들려야 합니다.','🍎🍎🍎','How many apples can you see?')
    ],
    a:t('새 그림 ①','질문을 듣고 그림에 맞게 영어 한 문장으로 대답하세요.','I can see two fish.','두 마리와 물고기를 모두 언급한 문장을 허용합니다. 수량만 말한 경우는 별도 표시합니다.','🐟🐟','How many fish can you see?'),
    b:t('새 그림 ②','그림을 보며 면접 질문에 영어 한 문장으로 답하세요.','I can see three cars.','There are three cars. 등 정확한 수량과 사물을 담은 문장을 허용합니다.','🚗🚗🚗','How many cars can you see?'),
    follow:'듣기, 그림 파악, 문장 발화를 따로 기록합니다. 교사가 사물 이름을 먼저 알려 준 응답은 도움을 받은 것으로 적습니다. 공식 시험 점수로 환산하지 않습니다.'
  },
  {
    id:18,title:'읽는 사람을 생각하는 이메일','goal':'받는 사람에게 목적과 필요한 정보를 담아 짧은 영어 이메일을 씁니다.',
    teach:'Hi Mina, / Can we meet at four? / Thanks, Jun.을 보고 인사, 부탁, 마무리를 구별합니다. 친구와 선생님에게 쓰는 표현을 비교합니다.',
    steps:[
      t('친구에게 보낼 문장 조각 · Thanks, Sol. / Hi Ann, / Can I borrow your ruler?','읽기 좋은 순서로 다시 배열하세요.','Hi Ann, / Can I borrow your ruler? / Thanks, Sol.','받는 사람을 부르고 부탁을 한 다음 보낸 사람 이름으로 끝냅니다.'),
      t('받는 사람은 선생님 Ms. Kim입니다.','연필을 빌릴 수 있는지 공손하게 묻는 영어 한 문장을 쓰세요.','May I borrow a pencil, Ms. Kim?','Could I borrow a pencil, please? 등 같은 요청을 담은 공손한 문장도 가능합니다.')
    ],
    a:t('보낸 사람 Yuna · 친구 Max · 토요일 오후 2시 · 도서관','친구와 만나자고 제안하는 영어 이메일을 쓰세요. 인사와 서명도 넣습니다.','Hi Max,\nCan we meet at the library at 2 p.m. on Saturday?\nSee you, Yuna','친구 이름, 만나자는 제안, 요일·시각·장소, 마무리와 서명을 봅니다. 다른 자연스러운 표현도 됩니다.'),
    b:t('보낸 사람 Leo · 선생님 Mr. Park · 월요일 오후 3시 · 음악실','그 시간에 음악실을 쓸 수 있는지 공손히 허락을 구하는 영어 이메일을 쓰세요. 인사와 서명도 넣습니다.','Dear Mr. Park,\nMay I use the music room at 3 p.m. on Monday?\nThank you, Leo','선생님께 인사하고 시간과 장소가 담긴 허가 요청을 한 뒤 감사와 이름으로 마칩니다. 같은 기능의 표현도 허용합니다.'),
    follow:'두 평가자가 받는 사람, 목적, 정보, 마무리를 먼저 표시한 뒤 표현상 오류를 따로 기록합니다. 빠진 정보를 한 가지 골라 다시 씁니다.'
  }
]
