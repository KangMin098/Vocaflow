import type {Unit} from './types'

type Task=Unit['a']
type Part=[question:string,answer:string,reason:string]

function lesson(text:string,reading:Part,vocabulary:Part,grammar:Part):Task{
 const parts=[reading,vocabulary,grammar]
 const collect=(n:0|1|2)=>parts.map((p,i)=>'①②③'[i]+' '+p[n]).join('\n')
 return {text,prompt:collect(0),answer:collect(1),why:collect(2)}
}
function bridge(title:string,goal:string,model:string,work:[Task,Task,Task,Task],follow:string):Unit{
 return {id:16,title,goal,
   teach:model+' 활동마다 내용과 근거를 모두 맞히면 1점, 문맥에 맞는 우리말 뜻과 새 문장의 빈칸에 각 1점입니다. 내용과 뜻은 같은 의미의 표현도 인정합니다. 근거는 요청한 영어 부분을 옮기되 대소문자와 끝 문장 부호는 채점하지 않습니다.',
   steps:work.slice(0,2),a:work[2],b:work[3],follow}
}

export function bridge09():Unit[]{
 return [
 bridge('9 · 미디어 속 이야기가 달라질 때','매체를 만든 사람의 선택과 그 이유를 찾고, 문맥에 맞는 뜻을 고른 뒤 because와 so로 인과관계를 나타낸다.',
 '사진 한 장만 보고 그날의 날씨를 알 수 있을까요? 사진과 영상은 만든 사람이 고른 장면만 보여 줍니다. 시범 “We went inside because it rained.”에서 because 뒤는 이유입니다. 원인을 먼저 놓으면 “It rained, so we went inside.”처럼 so 뒤에 결과가 옵니다.',[
 lesson(`My class made a video about our school garden. I filmed a bee on a yellow flower and put the scene at the beginning. The bee looked as big as my hand because my camera was very close to it. My little brother saw the video and asked if the garden was safe. I added a second shot from across the path. In that shot, the bee was a tiny dot beside a leaf. My brother laughed when he saw the two pictures together.`,
 ['벌이 손만큼 크게 보인 까닭을 우리말로 쓰고 because 바로 뒤부터 문장 끝까지 옮기세요.','카메라가 벌에 아주 가까이 있었다. / my camera was very close to it','카메라와 벌 사이의 거리를 설명해야 합니다. 실제로 큰 벌이었다는 답은 두 번째 장면과 맞지 않습니다.'],
 ['두 번째 shot은 여기서 무엇을 뜻하나요?','촬영한 장면','길 건너에서 찍어 영상에 추가한 장면입니다. 주사나 슛이라는 뜻으로 쓰이지 않았습니다.'],
 ['원인 뒤에 결과가 오도록 because와 so 중 하나를 쓰세요. The room was dark, ___ I turned on a light.','so','어두운 방이 원인이고 불을 켠 일이 결과입니다. so가 결과를 이끕니다.']),
 lesson(`For our Friday lunch radio show at school, we asked a cook to tell us about her first job. We recorded her story in the school kitchen. A fan was running near the window, so we could hardly hear her voice on the recording. We moved to an empty classroom and tried again. The cook still wanted listeners to hear a little of the kitchen. We kept the sound of a spoon hitting a bowl and played it just before her story began.`,
 ['처음 녹음에서 목소리를 듣기 힘들었던 원인을 우리말로 쓰고 so 앞의 원인 부분을 문장 처음부터 옮기세요.','창가에서 선풍기가 돌아갔다. / A fan was running near the window','창가의 기계 소리가 원인입니다. 숟가락 소리는 나중에 방송에 남긴 별도 소리입니다.'],
 ['fan은 이 상황에서 사람과 기계 중 무엇이며 우리말로 무슨 뜻인가요?','기계인 선풍기 또는 환풍기','창가에서 돌아가며 소리를 내는 기계입니다. 방송을 좋아하는 팬이라는 답은 맞지 않습니다.'],
 ['결과 뒤에 이유를 붙이세요. because와 so 중 하나만 씁니다. We changed seats ___ the sun was in our eyes.','because','자리를 바꾼 이유가 뒤에 나오므로 because가 필요합니다.']),
 lesson(`Yesterday after breakfast at home, I saw a picture of our playground on a class website. The ground was white, and my friend wrote that it was snowing at school. I quickly looked out of my bedroom window. The street was dry. I checked the date under the picture because the trees in it had no leaves. The picture was from last winter. I sent my friend a message with the date and a new picture of the green trees outside our classroom.`,
 ['사진 속 나무의 어떤 모습 때문에 날짜를 확인했나요? 우리말 답과 함께 because 뒤의 절을 옮기세요.','나무에 잎이 없었다. / the trees in it had no leaves','마른 거리도 의심을 일으킬 수 있지만, 문장에서 직접 밝힌 나무의 단서는 잎이 없는 모습입니다.'],
 ['사진 아래에서 확인한 date의 뜻은 무엇인가요?','날짜','지난겨울이라는 촬영 시기를 판단하는 정보입니다. 사람을 만나기로 한 약속을 가리키지 않습니다.'],
 ['두 절 사이에 because 또는 so를 쓰세요. I opened the old album ___ I wanted to see my first school picture.','because','사진을 보고 싶은 마음은 앨범을 연 이유입니다. 뒤에 원인이 왔습니다.']),
 lesson(`Here is a tip from our school news team for young writers and artists. Last week we put a long list of names on the final page of our online magazine. The names were too small to read on a phone, so we divided the list into shorter parts. Each part now has its own page with much larger letters. We did not remove a single name. Before you share your next magazine, try reading it on the smallest screen you can find at home.`,
 ['명단을 나눈 까닭을 우리말로 쓰고 so 앞의 원인 부분을 해당 문장 처음부터 옮기세요.','휴대전화에서 이름 글씨가 너무 작아 읽기 힘들었다. / The names were too small to read on a phone','작은 화면에서 읽기 어려웠다는 점이 필요합니다. 사람 수를 줄인 것은 아닙니다.'],
 ['larger letters에서 letters는 무엇을 뜻하나요?','글자들','이름의 글자 크기를 키웠습니다. 우편으로 보내는 편지가 아닙니다.'],
 ['두 절을 because 또는 so로 연결하세요. My pencil broke, ___ I borrowed one from Mina.','so','연필이 부러진 결과 다른 연필을 빌렸습니다. 뒤에 행동의 결과가 옵니다.'])
 ],'사흘 뒤 처음 보는 사진 설명에서 이유와 결과를 찾아 화살표로 이으세요. 연결어를 틀렸다면 두 절의 순서를 바꾸고, 어휘를 틀렸다면 그 물건이나 행동을 보여 주는 표현을 함께 읽으세요.'),
 bridge('10 · 작은 기술에 담긴 목적','도구를 사용하는 목적을 본문에서 찾아 설명하고, 기술 관련 낱말과 목적을 나타내는 to 뒤 동사원형을 새 상황에 적용한다.',
 '아침에 알람을 맞추는 이유는 무엇인가요? 같은 기계도 쓰는 목적이 다를 수 있습니다. 시범 “I set an alarm to catch the bus.”에서 알람은 수단, 버스 타기는 목적입니다. 목적을 나타내는 to 뒤에는 catches가 아닌 동사원형 catch를 씁니다.',[
 lesson(`At our school fair on Saturday morning, I helped younger children find their way around the building. I drew a map on a tablet and added a red star to show the place where parents could wait. When a child touched the star, a picture of the blue waiting room appeared. Some children knew the room from the picture even before they could read its name. At the end of the day, I showed my map to the teacher at the front desk.`,
 ['빨간 별로 표시하려던 곳을 우리말로 쓰고 to show부터 그 문장 끝까지 옮기세요.','부모님이 기다릴 수 있는 곳 / to show the place where parents could wait','별은 부모님 대기 장소를 표시합니다. 마지막에 지도를 보여 준 안내 데스크와 구별하세요.'],
 ['지도를 그린 tablet은 어떤 물건인가요?','태블릿 컴퓨터','화면을 손으로 누르면 그림이 나타나는 기기입니다. 먹는 알약이라는 뜻이 아닙니다.'],
 ['목적을 나타내도록 괄호 안 동사를 알맞은 형태로 쓰세요. We used a bell to ___ the game. (start)','start','to 뒤에서 시작이라는 행동을 나타내므로 동사원형 start를 씁니다.']),
 lesson(`I share a computer with my older sister in our living room. We both take pictures of our dog, and we often use the same file names. Yesterday I opened a picture called Sunny Day and found her photo of our dog in the park. Mine was a beach photo. To keep our pictures apart, I made a folder for each of us. Now I choose my own folder before I save a picture. We can still enjoy all the photos together after dinner.`,
 ['각자 쓸 폴더를 만든 목적을 우리말로 쓰고 To로 시작하는 문장의 쉼표 앞부분을 옮기세요.','서로의 사진을 구분하려고 / To keep our pictures apart','같은 파일 이름에 따른 혼동을 피하려는 것입니다. 함께 사진을 보는 일을 막으려는 것은 아닙니다.'],
 ['이 글에서 save a picture의 save는 무슨 뜻인가요?','저장하다','컴퓨터에서 폴더를 골라 사진 파일을 넣는 동작입니다. 돈을 절약한다는 뜻과 다릅니다.'],
 ['목적을 나타내는 to 다음에 알맞은 낱말을 고르세요. I wore gloves to ___ my hands. (protect, protects, protected)','protect','앞 문장이 과거여도 목적을 나타내는 to 뒤에는 원형 protect가 옵니다.']),
 lesson(`During a night walk with my family, I wanted to see the stars above the lake. My phone gave off a lot of light each time I checked our map. My father showed me a small button on the screen. I touched it to make the map darker. The roads were still easy to see against the black background. I put my phone in my pocket and looked up again. My sister was already pointing at a bright star above the trees.`,
 ['화면의 단추를 누른 직접적인 목적을 우리말로 쓰고 to make부터 문장 끝까지 옮기세요.','지도를 더 어둡게 만들려고 / to make the map darker','별 보기는 산책 중의 바람입니다. 버튼으로 바꾼 것은 지도 화면의 밝기입니다.'],
 ['black background에서 background는 무엇을 가리키나요?','지도 화면의 배경','검은 부분 위로 도로가 보입니다. 사람의 경력이나 성장 배경을 말하지 않습니다.'],
 ['목적을 나타내도록 빈칸에 두 단어를 쓰세요. I opened the curtains ___ more light in. (let, to 사용)','to let','목적을 나타내는 to 다음에 원형 let을 씁니다. let more light in은 빛이 더 들어오게 한다는 뜻입니다.']),
 lesson(`My grandmother lives in a small town. She likes to hear my school stories while she cooks. She often has flour on her hands and cannot hold a phone. Last Saturday we put a little stand on the kitchen table to hold her phone during our video calls. The first stand was too low. All I could see was a bowl of flour! We put a thick book under the stand. Now I can see her face and watch her make bread while we talk.`,
 ['처음에 받침대를 놓은 목적을 우리말로 쓰고 to hold부터 문장 끝까지 옮기세요.','영상 통화 중 할머니의 전화기를 받치려고 / to hold her phone during our video calls','받침대의 용도는 전화기 고정입니다. 높이를 올린 것은 그다음에 책을 이용한 조치입니다.'],
 ['a little stand의 stand는 어떤 물건인가요?','받침대 또는 거치대','탁자 위에 두고 전화기를 올리는 물건입니다. 일어서다라는 동작이 아닙니다.'],
 ['목적을 나타내는 두 단어를 순서대로 쓰세요. She uses a basket ___ apples. (carry, to 사용)','to carry','주어가 She여도 to 뒤에 오는 형태는 carries가 아니라 carry입니다.'])
 ],'일주일 뒤 다른 도구의 용도를 영어로 한 문장 써 보세요. 목적을 놓쳤다면 무엇을 위해 썼는지 묻고, 형태가 틀렸다면 to 다음의 동사만 다시 원형으로 고치세요.'),
 bridge('11 · 문화를 만나는 두 가지 방법','공연·전시·놀이에서 두 대상을 비교한 근거를 찾고, 짧은 형용사의 비교급과 than을 사용한다.',
 '앞줄과 뒷줄에서 본 무대는 어떻게 달라 보일까요? 비교하려면 무엇과 무엇을 어떤 기준으로 보았는지 알아야 합니다. 시범 “The blue drum is louder than the red drum.”에서 더 큰 것은 소리입니다. loud에 er를 붙이고 비교 대상 앞에 than을 씁니다.',[
 lesson(`Our school invited a dancer to teach us a folk dance. She put a red ribbon on the floor for the first group and a blue one for the second group. The blue ribbon was longer than the red one. More dancers could stand along it without touching each other. I joined the smaller group by the red ribbon. At the end of the lesson, both groups made a big circle and moved slowly around the room to the sound of a drum.`,
 ['더 긴 리본의 색을 쓰고 길이를 직접 비교한 영어 문장 전체를 옮기세요.','파란색 / The blue ribbon was longer than the red one.','파란 리본이 비교급 longer 앞에 옵니다. 빨간 리본 쪽에는 더 작은 모둠이 섰습니다.'],
 ['the red one의 one이 대신하는 물건을 우리말로 쓰세요.','리본','파란 리본과 길이를 비교하는 대상은 빨간 리본입니다. 사람 한 명이나 숫자 일이 아닙니다.'],
 ['비교 문장의 빈칸에 알맞은 형태를 쓰세요. This wall is ___ than that fence. (high)','higher','높이를 비교하므로 high에 er를 붙여 higher로 만듭니다.']),
 lesson(`At a weekend art class, we made small animals from paper. My partner used a sheet from a magazine. I used a page from an old notebook. My paper was thinner than hers, so I could fold it into tiny ears for a rabbit. Her paper held its shape better, and she made a tall bird that stood on one foot. We placed our animals beside a paper tree. The teacher took a picture of our little forest before we went home.`,
 ['더 얇았던 종이의 출처를 쓰고 so 앞에서 두께를 비교한 영어 부분을 해당 문장 처음부터 옮기세요.','오래된 공책 / My paper was thinner than hers','글쓴이가 쓴 것은 공책 종이입니다. hers는 짝이 사용한 잡지 종이를 뜻합니다.'],
 ['sheet가 이 글에서 세는 대상과 단위를 함께 쓰세요.','종이 한 장','동물을 접기 위해 잡지에서 가져온 종이 한 장입니다. 침대 시트가 아닙니다.'],
 ['비교급의 철자를 완성하세요. This bag is ___ than mine. (big)','bigger','짧은 모음 다음의 끝 자음 g를 한 번 더 쓰고 er를 붙입니다.']),
 lesson(`The town museum near our school asked my class last week to pick a picture for its new music poster. One picture showed a busy street band at night. The other showed a girl playing a flute in a sunny garden. The garden picture was brighter than the street picture. We chose it for a dark wall near the stairs. Our teacher liked the street band too. She used that picture on the cover of a song book for our next school concert.`,
 ['두 그림 중 더 밝은 그림의 배경 장소를 쓰고 밝기를 비교한 문장 전체를 옮기세요.','정원 / The garden picture was brighter than the street picture.','비교 문장의 주어가 정원 그림입니다. 계단 근처의 벽은 포스터를 붙일 곳입니다.'],
 ['on the cover에서 cover는 책의 어느 부분인가요?','표지','거리 악단 그림을 노래책 겉에 썼습니다. 무언가를 덮는 행동을 가리키지 않습니다.'],
 ['주어진 두 단어를 활용해 비교 문장의 빈칸에 두 단어를 쓰세요. The pond is ___ the lake. (small, than)','smaller than','small의 비교급 smaller 다음에 비교 대상 the lake를 이끄는 than이 필요합니다.']),
 lesson(`My aunt and I tried two wooden tops at a toy festival in the old market square. Both had colorful stripes, but one had a star in the middle. The top with the star was heavier than the other top. I thought the heavy one would turn for a long time. In my hands, however, it fell over almost at once. My aunt showed me how to pull the string. After some practice I could make both toys turn across the wooden floor.`,
 ['더 무거운 팽이 가운데에 있는 무늬를 쓰고 무게를 비교한 영어 문장 전체를 옮기세요.','별 / The top with the star was heavier than the other top.','두 팽이 모두 줄무늬가 있지만 더 무거운 쪽만 가운데 별이 있습니다.'],
 ['두 장난감을 돌리는 데 쓰는 string의 뜻은 무엇인가요?','팽이를 돌리는 줄 또는 끈','당기는 동작으로 팽이를 돌리므로 글자들의 나열이 아니라 끈을 뜻합니다.'],
 ['두 길의 붐비는 정도를 비교하세요. This road is ___ than that road. (busy)','busier','자음 뒤 y로 끝나는 busy는 y를 i로 바꾼 뒤 er를 붙입니다.'])
 ],'사흘 뒤 주변 물건 두 개를 골라 길이나 무게를 비교하세요. 대상을 바꾸어 읽었다면 than 앞의 주어에 동그라미를 치고, 비교급 철자만 틀렸다면 원형과 비교급을 나란히 쓰세요.'),
 bridge('12 · 환경을 위한 조건과 행동','어떤 조건에서 어떤 행동을 하는지 근거를 짚고, 문맥으로 낱말을 풀고, 미래의 조건을 나타내는 if절에 현재형을 쓴다.',
 '비가 오면 물 주기 계획을 어떻게 바꿀까요? 환경을 위한 활동은 그날의 상황에 따라 달라지기도 합니다. 시범 “If it rains tomorrow, we will stay home.”에서 비가 오는 것은 조건입니다. 내일 일이어도 조건절에는 rains를 쓰고 결과에는 will stay를 씁니다.',[
 lesson(`Our class takes turns looking after a young tree near the school gate beside the bike racks. I am on duty tomorrow. My first job is to touch the soil under the leaves. If the soil feels dry, I will bring water from the rain barrel. If it still feels wet, I will put the watering can away. Our teacher asked us to write down what we do each morning. The next student can read the notes before going outside to check the tree.`,
 ['빗물통에서 물을 가져올 조건을 우리말로 쓰고 해당 If부터 쉼표 앞까지 옮기세요.','흙이 말라 있을 때 / If the soil feels dry','두 조건 중 물을 가져오는 행동은 마른 흙에 연결됩니다. 젖어 있으면 물뿌리개를 치웁니다.'],
 ['watering can 전체를 우리말로 쓰세요.','물뿌리개','물을 주는 도구를 나타내는 명사입니다. 할 수 있다는 가능성을 나타내지 않습니다.'],
 ['미래의 조건을 나타내세요. If the wind ___ tomorrow, we will open the windows. (stop)','stops','조건절의 주어 the wind는 단수이므로 현재형 stops를 씁니다.']),
 lesson(`After school on Fridays, I help at a little shop where people leave old school uniforms for other students. Each Friday I check the pockets and look for small holes. If a shirt needs a button, my uncle will sew one on before the shop opens on Saturday. He keeps spare buttons in glass jars on a shelf. I put the clean shirts in order by size. This makes it easy for students to find a shirt that fits without buying a new one.`,
 ['셔츠에 단추가 필요하면 누가 어떤 일을 하나요? 우리말로 답하고 If 문장에서 쉼표 뒤부터 끝까지 옮기세요.','삼촌이 토요일 개점 전에 단추를 달아 준다. / my uncle will sew one on before the shop opens on Saturday','삼촌과 단추 달기가 핵심입니다. 주머니 검사는 글쓴이가 합니다. 영어 근거에는 시점까지 옮깁니다.'],
 ['spare buttons에서 spare는 어떤 뜻인가요?','예비의 또는 여분의','필요할 때 꺼내 쓰도록 병에 보관한 단추입니다. 시간을 내어 주는 행동이 아닙니다.'],
 ['조건절의 동사를 알맞게 쓰세요. If these shoes ___ me next year, I will wear them again. (fit)','fit','these shoes가 복수이므로 현재형 fit입니다. 주절에 will이 있다고 조건절까지 will을 쓰지 않습니다.']),
 lesson(`Dear neighbors, we are planning a picnic by the river next Sunday near the old wooden bridge. Please bring a cup from home. If you forget your cup, we will lend you a metal one at the food tent. Return it to the blue basket after lunch. The green basket is for empty bottles. Our team will wash the cups at the community center and keep them for the next picnic. We hope to enjoy a meal together without throwing away a pile of paper cups.`,
 ['어떤 경우에 금속 컵을 빌려 주나요? 우리말로 쓰고 해당 If부터 쉼표 앞까지 옮기세요.','자기 컵을 잊고 가져오지 않았을 때 / If you forget your cup','개인 컵을 잊었을 때 빌리는 것입니다. 파란 바구니는 사용한 컵을 반납하는 곳입니다.'],
 ['lend의 뜻을 물건이 이동하는 방향이 드러나게 쓰세요.','빌려주다','행사 팀이 주민에게 컵을 내줍니다. 주민 입장의 빌리다는 반대 방향입니다.'],
 ['내일의 조건을 나타내도록 동사를 바꾸세요. If Jina ___ early tomorrow, we will walk together. (finish)','finishes','조건절 주어 Jina는 한 사람이고 finish는 sh로 끝나므로 es를 붙입니다.']),
 lesson(`On our street, a group of children makes signs from old boxes for a monthly bike ride. We paint the arrows in bright colors and hang them at corners. Our next ride is on Saturday, just after the morning market closes. If the weather is bad, we will move the ride to Sunday. We will take the signs inside before the rain starts. Last month a wet sign broke in half, and we had to make a new one from a large shoe box.`,
 ['토요일 날씨가 나쁘면 자전거 행사를 어느 요일로 옮기나요? 우리말 답과 함께 해당 If 문장 전체를 옮기세요.','일요일 / If the weather is bad, we will move the ride to Sunday.','원래 날짜는 토요일이고 조건이 성립하면 일요일로 변경합니다. 근거에는 조건과 결과가 모두 있어야 합니다.'],
 ['wet sign의 sign은 여기서 무엇인가요?','표지판 또는 안내판','상자에 화살표를 그려 길모퉁이에 매단 물건입니다. 서명이나 몸짓이 아닙니다.'],
 ['미래의 조건에 맞게 be를 바꾸세요. If my friends ___ free this weekend, we will visit the park. (be)','are','복수 주어 my friends에 맞는 현재형은 are입니다. 주절은 will visit으로 미래를 나타냅니다.'])
 ],'일주일 뒤 새로운 환경 안내문에서 조건과 행동을 나누어 표시하세요. 두 부분이 뒤바뀌면 if절부터 읽고, 동사 형태를 틀리면 주어의 수와 동사의 끝 철자를 차례로 확인하세요.')
 ]
}
