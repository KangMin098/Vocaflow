import type { Unit } from './types'

type Item = Unit['a']
const q = (text: string, prompt: string, answer: string, why: string, audio?: string): Item =>
  ({ text, prompt, answer, why, ...(audio ? { audio } : {}) })
const direction = '빈칸에 ‘빌리다’ 또는 ‘빌려주다’에 해당하는 영어 동사원형 한 단어를 쓰고 물건의 이동 방향을 A → B로 나타내세요.'
const pair = '①과 ②에 공통으로 들어갈 기본 동사를 문맥에 맞는 과거형으로 한 번 쓰고, 두 표현의 뜻을 각각 적으세요.'
const ifFix = '조건절에서 잘못된 동사 형태를 고쳐 문장 전체를 쓰세요. 이어서 두 절의 순서를 바꾸되 의미를 유지하세요.'
const main = '제목 A와 B 중 글 전체를 설명하는 것을 고르고, 일이 달라지기 전과 후를 보여 주는 문장 번호를 하나씩 쓰세요.'
const listen = '첫 청취 후 최종 장소와 시각을 쓰세요. 다시 듣고 세 번째 발화를 영어로 받아쓴 뒤, 같은 리듬으로 따라 말하세요.'
const compare = '①~③ 중 새 문장이 들어갈 곳을 찾고, 앞뒤 단서 하나씩으로 설명하세요.'
const debate = '두 자료를 모두 써서 영어로 3~4문장의 제안문을 쓰세요. 한 안을 추천하고 상대 주장의 장점을 인정한 뒤 대응책을 제시하세요.'
const voice = '주절에서 행동한 쪽과 영향을 받은 쪽을 쓰고, 수식절과 시제를 그대로 살려 주절을 능동형으로 바꾸세요.'
const parse = '주절의 주어와 동사를 짚고 의미 단위로 /를 넣어 한국어로 옮기세요. 이어서 수식절만 빼고 영어 핵심 문장을 쓰세요.'
const order = '도입 뒤의 세 단락을 배열하고 마지막 빈칸에 맞는 결론을 고르세요. 순서를 결정한 연결 단서 두 가지도 밝히세요.'
const mix = '시험 범위는 T의 원인과 W의 수치입니다. 두 출처를 표시해 영어 한 문장으로 연결하고, 넣지 않을 자료와 이유를 밝히세요.'
const derive = '괄호 속 어근에서 파생된 한 단어를 쓰세요. 단서에 맞는 뜻과 빈칸의 품사, 접사의 역할을 설명하세요.'
const briefing = '세 자료를 대조해 영어 세 문장으로 발표하세요. 잘못된 주장을 바로잡고 수치의 단위와 시점, 아직 판단할 수 없는 점을 밝히세요.'

export const middle: Unit[] = [
  {
    id:19,title:'같은 물건, 바뀌는 주어',goal:'물건을 쓰는 쪽과 내주는 쪽을 구별해 동사를 떠올린다.',
    teach:'I borrow a map from Bo. = Bo lends me a map. 지도가 Bo에게서 나에게 온다. 주어가 받는 쪽이면 borrow, 주는 쪽이면 lend다.',
    steps:[
      q('Eli owns a tent. He will lend it to Ji for one night.','텐트의 이동 방향과 it이 가리키는 말을 쓰세요.','Eli → Ji, a tent','소유자인 Eli가 내주고 Ji가 잠시 쓴다. 다음 날 돌려주는 방향은 묻지 않았다.'),
      q('Ji asks Eli for the tent. “May I ___ your tent?”','Ji 입장에서 borrow와 lend 중 고르세요.','borrow','I가 잠시 쓸 사람이다. lend라면 Ji가 내주는 쪽이 된다.'),
    ],
    a:q('Rin needs a ruler for a minute. She asks Max, “Could I ___ your ruler?”',direction,'borrow · Max → Rin','I는 Rin이고 your는 Max의 소유를 나타낸다. 방향과 철자를 따로 확인한다.'),
    b:q('Bo forgot his helmet. Sol tells Bo, “I can ___ you mine for the ride.”',direction,'lend · Sol → Bo','mine은 Sol의 헬멧이다. Sol이 내주므로 borrow는 방향이 반대다. 철자는 별도 확인한다.'),
    follow:'방향이 틀리면 화자를 맞바꿔 말한다. 철자만 틀리면 단어를 가리고 다시 쓴다. 일주일 뒤에는 뜻 단서도 빼고 새 장면에서 확인한다.',
  },
  {
    id:20,title:'동사 하나가 만드는 여러 뜻',goal:'결합어를 보고 다의어의 뜻을 가려 과거형으로 쓴다.',
    teach:'take a break는 쉬다, take off a coat는 외투를 벗다. 어제 일이라면 두 표현 모두 take가 took으로 바뀐다.',
    steps:[
      q('The plane took off at six. Ada took off her scarf.','두 took off의 의미를 순서대로 쓰세요.','이륙했다 / 벗었다','비행기는 스스로 떠오른다. 두 번째 문장에서는 벗는 물건이 뒤따른다.'),
      q('We took off our shoes.','our shoes를 them으로 바꿔 문장 전체를 쓰세요.','We took them off.','분리되는 구동사의 목적어가 대명사이면 동사와 부사 사이에 넣는다. took off them은 안 된다.'),
    ],
    a:q('① Yesterday we ___ a mistake in the report. ② We soon ___ up for it by fixing every copy. (make / take)',pair,'made · 실수했다 / 실수를 만회했다','make a mistake와 make up for를 쓴다. up for 뒤의 it은 잘못을 가리킨다. take는 두 결합에 맞지 않는다.'),
    b:q('① Yesterday I ___ a cold. ② On the way home I ___ up with my sister by walking faster. (hold / catch)',pair,'caught · 감기에 걸렸다 / 따라잡았다','catch a cold는 질병에 걸리다, catch up with는 앞선 사람을 따라잡다. 두 곳 모두 caught가 필요하다. 두 번째 뜻은 ‘따라잡았다’가 핵심이다. my sister를 번역하지 않아도 되며 언니·누나·여동생·동생 모두 허용한다.'),
    follow:'동사별로 결합어·뜻·과거형을 나란히 적고 한 칸씩 가려 복습한다. 새 결합은 예문에서 의미를 확인한다.',
  },
  {
    id:21,title:'내일 일인데 현재형을 쓸 때',goal:'미래의 단순 조건과 그 결과를 구별해 문장을 고쳐 쓴다.',
    teach:'If it rains tomorrow, I will stay home. 내일 비가 오는 조건에는 현재형을 쓰고, 예상 결과에는 will을 쓴다. 조건을 뒤로 옮기면 보통 쉼표를 뺀다.',
    steps:[
      q('If the shop (opens / will open) early, we will go in.','단순한 미래 조건을 나타내는 형태를 고르세요.','opens','가게가 열리는 것은 결과가 성립하는 조건이다. 단수 주어에 맞춰 -s를 쓴다.'),
      q('We will walk home. The bus is late.','두 번째 일이 조건이 되도록 if로 두 문장을 이으세요.','We will walk home if the bus is late.','If the bus is late, we will walk home.도 허용한다. 늦는 일과 걷는 일을 뒤집으면 뜻이 달라진다.'),
    ],
    a:q('If the ice will melt tonight, the path will be wet.',ifFix,'If the ice melts tonight, the path will be wet. / The path will be wet if the ice melts tonight.','조건은 얼음이 녹는 일이다. melts와 결과절의 will be를 유지하면 축약형도 허용한다.'),
    b:q('We will move indoors if the lights will go out tonight.',ifFix,'We will move indoors if the lights go out tonight. / If the lights go out tonight, we will move indoors.','복수 주어 lights에는 go를 쓴다. 결과절의 will move는 유지하며 축약형도 허용한다.'),
    follow:'내일의 계획에 조건 하나를 붙여 친구에게 말하고, 친구가 이해한 조건과 결과가 맞는지 확인한다.',
  },
  {
    id:22,title:'앞뒤가 다 들어가는 제목',goal:'변화 전후를 잇는 제목과 그 근거 두 곳을 함께 고른다.',
    teach:'A room was noisy. A rug made it quieter. 제목을 A New Rug로만 잡으면 결과가 빠진다. How a Rug Reduced Noise는 방법과 결과를 담는다.',
    steps:[
      q('① The queue was long. ② A second desk opened. ③ The wait fell to two minutes.','문제와 결과에 해당하는 번호를 고르세요.','①, ③','②는 해결 방법으로, 대기 시간이 어떻게 바뀌었는지를 직접 말하지 않는다.'),
      q('① Our plants were dry. ② We added a water timer. ③ The soil stayed moist.','A. Watering on Time Helped / B. A History of Clocks 중 제목을 골라 이유를 쓰세요.','A · 타이머를 쓴 뒤 흙이 촉촉해졌다.','①과 ③의 대조가 근거다. 시계의 역사는 다루지 않는다.'),
    ],
    a:q('① Visitors often got lost in the museum. ② Staff painted arrows on the floor. ③ Visitors then found the exit without help. ④ The arrows were blue.\nA. A Guide to Blue Paint   B. Arrows Made Navigation Easier',main,'B · ①과 ③','길을 잃다가 도움 없이 출구를 찾게 됐다. ④는 색만 설명한다. 제목과 두 근거가 모두 맞아야 한다.'),
    b:q('① Players kept losing their keys at practice. ② The coach gave each player a numbered hook. ③ The hooks cost very little. ④ After that, every player could find their keys.\nA. How Hooks Solved a Key Problem   B. The Price of Hooks',main,'A · ①과 ④','열쇠를 잃어버리던 상황과 찾게 된 결과를 연결한다. ③의 가격만으로는 해결을 설명할 수 없다.'),
    follow:'제목만 맞혔다면 결과가 담긴 문장에 밑줄을 긋는다. 다음 글에서는 제목을 먼저 직접 써 보고 근거를 고른다.',
  },
  {
    id:23,title:'약속이 바뀌는 순간',goal:'대화 속 처음 제안과 최종 결정을 구별하고 수정 발화를 재현한다.',
    teach:'“At two?” “No, at three.”라면 2는 처음 제안이고 3이 수정 시각이다. 교사가 두 역할을 나눠 보통 속도로 읽고, 다시 들을 때 수정 발화만 한 번 끊어 준다.',
    steps:[
      q('대화 1 · 첫 번째 사람과 두 번째 사람의 차례를 구분해 들으세요.','처음 제안한 날과 바꾼 날은 언제인가요?','월요일 → 화요일','두 번째 화자가 instead로 다른 날을 제시한다.','Can we meet on Monday?\nNo, let’s meet on Tuesday instead.'),
      q('대화 2 · 세 번째 발화가 끝날 때 잠시 멈추세요.','마지막으로 정한 장소를 쓰고 세 번째 발화를 따라 말하세요.','도서관 · The library is quieter.','카페는 첫 제안이다. 마지막 사람이 도서관에 동의한다.','Shall we study at the café?\nIt’s noisy there.\nThe library is quieter.\nGood idea. Let’s study there.'),
    ],
    a:q('대화 A · 미술 동아리의 만남',listen,'공원, 4시 · Let’s meet at the park at four.','학교와 3시는 처음 제안이다. 최종 장소·시각과 받아쓰기를 따로 확인한다. 대소문자·문장부호·4 표기는 허용한다.','Shall we meet at school at three?\nI have a class until half past three.\nLet’s meet at the park at four.\nGreat. See you there.'),
    b:q('대화 B · 합창단의 만남',listen,'역, 6시 · Let’s meet at the station at six.','시장과 5시는 처음 제안이다. 최종 결정과 받아쓰기는 별도 확인한다. 대소문자·문장부호·6 표기는 허용한다.','Can we meet at the market at five?\nI work until half past five.\nLet’s meet at the station at six.\nSure. See you there.'),
    follow:'줄이 바뀔 때마다 두 사람이 번갈아 읽는다. 처음에는 대본을 가리고 듣고 나중에 수정 발화의 장소와 시각에 강세를 넣어 따라 한다.',
  },
  {
    id:24,title:'학교 축제 안내문 바꿔 쓰기',goal:'자체 모의 교과서의 단원 범위 안에서 의무와 금지를 구별한다.',
    teach:'everyEN 편집팀 자체 모의 교과서 M1판 2학기 4단원이다. M1-4-R1은 자체 기준이다. 실제 학교 교과서와 무관하다. Bring a pen.은 You must bring a pen.으로, Do not run.은 You must not run.으로 바꾼다.',
    steps:[
      q('자체 모의 교과서 · everyEN 편집팀 M1판 2학기 4단원 p.4 · 기준 M1-4-R1(안내문의 의무·금지 구별)\nFestival guide: Show your pass at the entrance. Do not feed the animals.','M1-4-R1 확인. 안내문에서 의무 한 가지와 금지 한 가지를 우리말로 구분해 쓰세요.','의무는 입구에서 출입증 보여 주기, 금지는 동물에게 먹이 주기.','Show는 해야 하는 일이고 Do not feed는 금지입니다. 같은 뜻의 표현을 인정합니다.'),
      q('M1판 2학기 4단원 p.4 · 변형 M1-4-R1-V1\n원문 Do not feed the animals. → 변형 You do not have to feed the animals.','변형이 원문의 금지 의미를 유지하는지 판단하고, 원문과 같은 의미가 되도록 You must로 시작하는 문장을 쓰세요.','유지하지 않는다. You must not feed the animals.','의무가 없다는 말은 금지가 아닙니다. 금지 표현 must not 또는 mustn’t와 feed the animals를 포함하고 판단이 맞아야 합니다.'),
      q('M1 4단원 · Wear your name tag.','You로 시작하고 must를 써서 바꾸세요.','You must wear your name tag.','착용하라는 의무이므로 not을 넣지 않는다. must 뒤에는 원형을 쓴다.'),
      q('M1 4단원 · Do not touch the models.','must를 써서 금지 내용을 다시 쓰세요.','You must not touch the models.','mustn’t도 허용한다. don’t have to는 의무가 없다는 뜻이라 금지와 다르다.'),
    ],
    a:q('M1 4단원 · Art room: Wash your hands. Do not use glue.','두 규칙을 순서대로 You must로 시작하는 두 문장으로 쓰세요.','You must wash your hands. You must not use glue.','손 씻기는 의무, 풀 사용은 금지다. mustn’t도 허용하며 방 이름은 생략할 수 있다.'),
    b:q('M1 4단원 · Music room: Do not eat snacks. Close the door.','두 규칙을 순서대로 You must로 시작하는 두 문장으로 쓰세요.','You must not eat snacks. You must close the door.','간식은 금지, 문 닫기는 의무다. mustn’t도 허용한다. 다른 교실 규칙을 더하지 않는다.'),
    follow:'학교·판본·단원과 허용 범위를 기록한다. 개인 수업 자료는 이 자체 모의 단원의 공용 원고에 합치지 않는다.',
  },
  {
    id:25,title:'앞 문장과 뒷 문장이 모두 필요한 자리',goal:'지시어가 가리키는 대상과 다음 문장의 전제를 맞춰 삽입 위치를 설명한다.',
    teach:'A box arrived. It held a lamp. The lamp was broken. 가운데 문장은 앞의 box를 받아 뒤의 lamp를 소개한다. 두 연결이 모두 살아야 한다.',
    steps:[
      q('We found a note. It described a path. The path ended at a gate.','It이 가리키는 것과 두 번째 문장이 새로 소개한 것을 쓰세요.','a note / a path','첫 문장의 메모를 받아 길을 소개한다. gate는 마지막에 등장한다.'),
      q('① A truck stopped. ② The driver waved. ③\n새 문장: A driver stepped out of it.','삽입 위치와 이유를 쓰세요.','② · it은 트럭, a driver는 다음 문장의 The driver다.','①에서는 it이 가리킬 대상이 없고 ③에서는 이미 언급된 운전자를 다시 처음 소개하게 된다.'),
    ],
    a:q('① A package arrived at the lab. ② The two samples were immediately frozen. ③\n새 문장: Inside it were two blood samples.',compare,'② · it은 package, two blood samples는 The two samples로 이어진다.','①에는 포장물이 없다. ③이면 두 표본을 소개하기 전에 이미 특정해 냉동한 셈이다.'),
    b:q('The team entered a bare room. ① A metal cabinet stood in the corner. ② The three folders contained maps. ③\n새 문장: Inside this cabinet were three folders.',compare,'② · this cabinet은 앞의 금속장, three folders는 다음의 The three folders다.','①에는 해당 장이 없고 ③에서는 특정한 폴더를 먼저 설명한 뒤에야 처음 소개한다.'),
    follow:'삽입 문장을 한 칸 앞뒤로 옮겨 어떤 표현의 연결이 끊기는지 각각 말한다.',
  },
  {
    id:26,title:'상대 의견을 받아 제안 고치기',goal:'비교 자료 두 개를 근거로 반론과 대응책이 있는 짧은 제안문을 쓴다.',
    teach:'첫 문장에 선택과 근거를 쓴다. 다음 문장에서 다른 안의 장점을 인정하고 마지막에 대응책을 덧붙인다. 자료와 제안은 구별한다.',
    steps:[
      q('A: The hall seats 60. B: The studio seats 30. Our club has 45 members.','초고로 장소를 고르고 근거를 영어 한 문장으로 쓰세요.','I suggest the hall because it seats all 45 members.','45명이 함께 앉아야 한다면 30석은 부족하다. 60석을 정확히 인용한 다른 표현도 허용한다.'),
      q('Feedback: The studio has a better sound system. The hall has no speakers.','앞의 초고에 반론을 인정하는 말과 대응책을 영어로 덧붙여 말하세요.','The studio has better sound, but we could rent speakers for the hall.','음향의 장점을 인정하고 실행 가능한 제안을 하면 된다. 이미 대여했다고 단정하지 않는다.'),
    ],
    a:q('Class trip for 32 students. A: The bus has 40 seats and costs $80. B: The van has 16 seats and costs $50. A friend wants the cheaper vehicle.',debate,'I suggest the bus because its 40 seats fit our class. The van costs only $50, but it seats just 16. We could ask the school to help pay the $80 bus fee.','양쪽의 사실, 선택, 반론 인정, 대응책을 확인한다. 두 대나 두 번 운행을 조건으로 한 대안도 허용한다. 한 대의 가격과 전체 비용을 혼동하면 근거 미충족이다. 문법은 별도 피드백한다.'),
    b:q('Book fair for 36 guests. A: The yard has 50 seats but no roof. B: The hall has a roof and 24 seats. A friend wants shelter from rain.',debate,'I prefer the yard because it has 50 seats. The hall offers shelter but seats only 24. We could put up tents in the yard if it rains.','두 자료에 근거한 선택과 상대 장점, 대응책이 필요하다. 실내 두 회차 운영도 허용한다. 가정한 시설을 이미 있다고 쓰면 근거 미충족이다. 표현 오류는 별도로 다룬다.'),
    follow:'초고와 친구의 실제 반론을 따로 보관하고 수정한 부분에 밑줄을 긋는다. 다음 주제에서는 예문을 덮고 쓴다.',
  },
  {
    id:27,title:'수식어를 건너 사건을 찾기',goal:'수동문의 주절에서 실제 행위자와 대상을 복원한다.',
    teach:'The bike near the trees was fixed by Su.에서 near the trees는 자전거를 꾸민다. Su fixed the bike near the trees.처럼 행위자를 주어로 옮기고 과거를 유지한다.',
    steps:[
      q('The photos on the desk were taken by Kai.','사진을 찍은 사람과 위치를 설명하는 어구를 쓰세요.','Kai / on the desk','by는 행위자, on the desk는 사진의 위치를 나타낸다.'),
      q('The box that fell was opened.','주절과 수식절에서 각각 어떤 일이 일어났으며 누가 열었는지 알 수 있나요?','상자가 열렸다 / 상자가 떨어졌다 / 연 사람은 알 수 없다.','that fell은 box를 꾸민다. 수동문에 행위자가 없으므로 추측한 이름을 넣지 않는다.'),
    ],
    a:q('The mural that faced the river was painted by local artists.',voice,'local artists → the mural / Local artists painted the mural that faced the river.','강을 향한 것은 벽화다. artists가 painted의 주어이며 현재형 paint는 시제가 다르다.'),
    b:q('The letters that arrived yesterday were sorted by two volunteers.',voice,'two volunteers → the letters / Two volunteers sorted the letters that arrived yesterday.','어제 도착한 것은 편지다. 분류한 사람은 두 자원봉사자다. that절과 과거형 sorted를 보존한다.'),
    follow:'by 이하를 가렸을 때도 알 수 있는 사실과 더는 확정할 수 없는 사실을 구분한다.',
  },
  {
    id:28,title:'긴 주어를 줄였다가 복원하기',goal:'관계절과 주절을 분리하고 주절 동사의 수를 결정한다.',
    teach:'The key / that opens both doors / is missing.은 두 문을 여는 열쇠가 사라졌다는 뜻이다. doors가 가까워도 주어는 key라서 is를 쓴다.',
    steps:[
      q('The pages / that contain the map / (is, are) missing.','형태를 고르고 기준이 된 명사를 쓰세요.','are · pages','map은 관계절의 목적어다. 주절 주어 pages는 복수다.'),
      q('The artist who painted the boats lives nearby.','관계절을 괄호로 묶고 자연스럽게 옮기세요.','The artist (who painted the boats) lives nearby. / 그 배들을 그린 화가는 근처에 산다.','그림을 그린 사람과 근처 사는 사람이 같아야 한다. 어순이 달라도 같은 뜻이면 된다.'),
    ],
    a:q('The lamp that lights the stairs needs a new bulb.',parse,'lamp / needs · The lamp / that lights the stairs / needs a new bulb. 계단을 비추는 등에는 새 전구가 필요하다. The lamp needs a new bulb.','stairs는 lights의 목적어다. 주절의 단수 일치와 수식 대상을 유지하면 다른 끊기와 번역도 가능하다.'),
    b:q('The buses that serve the village stop here.',parse,'buses / stop · The buses / that serve the village / stop here. 마을을 운행하는 버스들은 여기에 선다. The buses stop here.','village는 serve의 목적어다. 주절의 복수 일치와 마을을 오가는 의미를 유지하면 다른 끊기와 번역도 인정한다.'),
    follow:'핵심 문장에 관계절을 다시 넣고 범위가 달라지는지 설명한다. 핵심만 남겼을 때 대상이 더 넓어질 수 있다.',
  },
  {
    id:29,title:'기록을 다시 읽으면 결론이 바뀐다',goal:'여러 단락에서 측정 과정과 반례를 추적해 순서와 결론을 정한다.',
    teach:'관찰한 숫자와 알고 싶은 사실을 나눈다. 대출 권수가 늘어도 한 사람이 여러 권을 빌렸다면 이용자 수 증가를 단정할 수 없다.',
    steps:[
      q('A counter recorded 90 entries. A visitor could enter twice.','방문자가 정확히 90명이었다고 말할 수 없는 이유를 쓰세요.','한 사람이 여러 번 입장할 수 있다.','입장 횟수와 사람 수를 구분해야 한다. 정확히 몇 명인지도 이 정보만으로 알 수 없다.'),
      q('We gave each guest one ticket. ___ We counted the tickets instead of door movements.','빈칸에 A. Each ticket was collected only once. / B. The doors were blue. 중 넣을 문장을 고르고 이유를 쓰세요.','A · 한 번만 회수해 중복 집계를 피한다.','표 한 장과 한 사람의 대응이 중요하다. 문 색깔은 집계 방법의 근거가 되지 않는다.'),
    ],
    a:q('A town opened a free bike station. In May, the staff recorded 180 rides. In June, the figure rose to 240. A volunteer argued that more people had started cycling. The manager wanted to check this before ordering more bikes.\n[P] Using those codes, she counted 60 different riders in May and just 48 in June. To understand the surprising result, she calculated rides per rider.\n[Q] The averages she calculated were three rides in May and five in June. The extra trips came from a smaller group riding more often.\n[R] First, she checked how the station recorded trips. It gave each person a single code that stayed the same across both months.\nSo the rise in rides showed ___. A. greater use per rider   B. more individual riders',order,'R → P → Q · A','R에서 처음 소개한 code를 P가 받는다. P의 계산을 Q가 제시한다. 180÷60=3, 240÷48=5로 평균은 늘지만 인원은 줄었다.'),
    b:q('A library offers free online courses. In March, its learning page recorded 120 visits. In April, it recorded only 100. One teacher thought the courses were losing students. Before canceling a class, the librarian decided to test that idea.\n[P] She began by finding the records for both months. Each student used a personal account, and no one shared accounts or had more than one.\n[Q] The two averages were four visits per student in March and two in April. Students visited less often, even though more students used the page.\n[R] By counting those accounts, she found 30 users in March and 50 in April. She then worked out the average number of visits per user for each month.\nSo the fall in visits showed ___. A. fewer individual users   B. fewer visits per user',order,'P → R → Q · B','P의 accounts를 R이 받는다. R의 월별 평균을 Q가 제시한다. 120÷30=4, 100÷50=2로 평균은 줄어도 인원은 늘었다.'),
    follow:'먼저 연결 표현을 가리고 수치 관계로 순서를 재구성한다. 독립 과제에서는 시간과 사용한 근거를 기록한다.',
  },
  {
    id:30,title:'서로 다른 자료의 시험 범위 합치기',goal:'출처와 단원 범위를 유지하며 원인과 결과 수치를 결합한다.',
    teach:'자체 모의 교과서 T 1판, 부교재 W 1판, 모의고사 M 1판만 사용한다. 실제 학교 자료가 아니다. T의 원인과 W의 결과를 because로 잇고 출처 기호를 남긴다.',
    steps:[
      q('자체 모의 범위표 · T 1판 2단원 T-2a / W 1판 2단원 W-2b / M 1판 2단원 M-2c\nT-2a: A storm delayed the outdoor concert. W-2b: The concert began an hour late. M-2c: A storm delayed the outdoor concert.','T-2a 변형 1. delayed를 replaced와 postponed 중 문맥상 가까운 영어 단어로 바꾸고, T-2a와 글자까지 같은 모의고사 지문 ID를 적으세요.','postponed, M-2c','늦게 시작했다는 W의 정보는 연기를 뒷받침합니다. replaced는 대체했다는 뜻입니다. M-2c는 T-2a의 중복이므로 새 지문으로 세지 않습니다.'),
      q('T-2a 원문: A storm delayed the outdoor concert. W-2b 원문: The concert began an hour late.\n변형 2: The outdoor concert (was / were) delayed ___ an hour because of a storm.','수동태의 동사를 고르고, 지연된 시간의 양을 나타내는 빈칸에 by와 at 중 하나를 넣으세요. 두 답의 근거를 각각 적으세요.','was, by. 주어가 단수이고 한 시간은 시각이 아니라 지연된 시간의 양이다.','concert가 단수여서 was를 씁니다. by an hour는 지연된 양을, at 뒤의 특정 시각은 시점을 나타냅니다. 같은 뜻의 설명도 허용합니다.'),
      q('T 2단원 [경기 G2]: Heavy rain delayed the game. W 2단원 [경기 G2]: The game was delayed by 20 minutes. M 3단원: A concert ended late.','2단원의 같은 사건을 다룬 자료 두 개를 고르세요.','T와 W','M은 단원과 사건이 모두 다르다. 늦어졌다는 공통점만으로 합치지 않는다.'),
      q('T 2단원 [항공편 F2]: Fog delayed a flight. W 2단원 [항공편 F2]: The flight was delayed by 40 minutes. M 3단원 [항공편 F2]: Fog delayed a flight.','T와 W의 정보를 because 또는 because of로 결합하고 중복 자료를 짚으세요.','The flight was delayed by 40 minutes because of fog. / M은 T와 중복','Because it was foggy, the flight was delayed by 40 minutes.도 인정한다. 중복은 별도 사건으로 세지 않는다.'),
    ],
    a:q('자체 모의 단원 4 · T: A broken pipe closed the pool. W: The pool was closed for three days. M 단원 5: The gym closed for a week.',mix,'The pool was closed for three days [W] because a pipe broke [T]. / M은 5단원의 체육관이다.','수영장, 사흘, 배관 파손을 정확히 연결한다. 어순은 자유다. 일주일은 다른 시설의 수치다.'),
    b:q('자체 모의 단원 6 · T: A power cut stopped the train. W: The train stood still for 12 minutes. M 단원 7: A bus stopped for 25 minutes.',mix,'The train stopped for 12 minutes [W] because of a power cut [T]. / M은 7단원의 버스다.','열차, 12분, 정전을 보존한다. 출처 표시가 바뀌거나 25분을 쓰면 근거가 틀린다.'),
    follow:'단원별로 사용한 원문과 변형 문장을 연결한다. 새 자료는 출처와 허용 범위를 확인하기 전까지 추가하지 않는다.',
  },
  {
    id:31,title:'접사가 바꾸는 주장 강도',goal:'학술 문장에서 접사와 품사 자리를 근거로 처음 보는 파생어를 해석한다.',
    teach:'read → readable은 읽을 수 있다는 뜻의 형용사다. unreadable은 un-이 가능성을 부정한다. 끝에 -ity를 붙인 readability는 읽기 쉬운 정도를 가리키는 명사다.',
    steps:[
      q('The label was easy to read. Its (readable / readability) improved after the redesign.','알맞은 말을 고르고 품사 근거를 쓰세요.','readability · 명사','소유격 Its 뒤에서 주어의 핵심이 되는 명사가 필요하다. 형용사 readable만으로는 부족하다.'),
      q('The report provides no way to check the claim. The claim is (verifiable / unverifiable) from this report alone.','문맥에 맞는 말을 고르고 사실 여부까지 알 수 있는지 쓰세요.','unverifiable · 이 보고서만으로 사실 여부를 알 수 없다.','un-은 검증 가능성을 부정한다. 검증 불가가 곧 거짓이라는 뜻은 아니다.'),
    ],
    a:q('No instrument in this lab can measure the tiny change. With our current tools, the change is ___ (measure). [un-와 -able 사용]',derive,'unmeasurable · 현재 장비로 측정할 수 없는 · 형용사','is 뒤에서 상태를 나타낸다. -able은 가능, un-은 부정이다. 주어진 접사를 모두 써야 하며 변화 자체가 없다는 뜻은 아니다.'),
    b:q('Even with all the data, no one can tell in advance what the software will produce. Under these conditions the result is ___ (predict). [un-와 -able 사용]',derive,'unpredictable · 주어진 조건에서 예측할 수 없는 · 형용사','is 뒤 보어다. -able은 가능, un-은 부정이다. 조건에 따른 다음 결과를 확정할 수 없다는 뜻이며 오류 발생을 단정하지 않는다.'),
    follow:'다른 분야의 글에서 같은 어족을 찾아 명사·형용사·동사 자리를 표시한다. 용례 하나를 빈도 차이의 증거로 쓰지 않는다.',
  },
  {
    id:32,title:'헤드라인 뒤의 분모',goal:'가상 뉴스와 원자료의 단위와 시점을 대조해 과장된 주장을 고쳐 발표한다.',
    teach:'가상 취재 자료다. 방문 200회와 방문자 200명은 다르다. 뉴스 제목보다 집계 정의와 같은 기간의 원자료를 먼저 확인한다.',
    steps:[
      q('A headline reports 500 readers in July. The log counts 500 page views in July.','기사의 단위를 바로잡는 영어 문장을 쓰세요.','The log shows 500 page views in July, not necessarily 500 readers.','같은 독자의 여러 열람이 가능하다. 실제 독자 수를 500명보다 적다고 단정할 수도 없다.'),
      q('A poll in May found 60% support among 20 respondents. A June poll found 50% among 40 respondents.','찬성률과 찬성자 수가 어떻게 달라졌는지 각각 말하세요.','찬성률은 10%p 하락, 찬성 응답자는 12명에서 20명으로 증가했다.','20×0.6과 40×0.5를 비교한다. 조사 대상이 달라 전체 주민의 마음이 바뀌었다고 단정하지 않는다.'),
    ],
    a:q('모의 뉴스 · A: “Twice as many people visited the park in June as in May.” B: Gate log, May 600 entries, June 1,200 entries. C: The counter records every return visit and stores no visitor IDs.',briefing,'The headline confuses entries with people. The park recorded 600 entries in May and 1,200 in June. Because the counter includes repeat visits, we cannot tell whether the number of visitors doubled.','기간·단위·두 수치와 재입장 집계를 인용해야 한다. 방문 횟수의 두 배를 실제 인원 증가로 단정하지 않는다. 같은 뜻의 다른 영어 표현도 허용한다.'),
    b:q('모의 뉴스 · A: “Our radio show lost half its listeners in August.” B: Server log, July 800 plays, August 400 plays. C: Each replay is counted, and the server does not identify individual listeners.',briefing,'The headline treats plays as listeners. Plays fell from 800 in July to 400 in August. Since replays count, we cannot say that the number of listeners fell by half.','기간·단위·두 수치와 반복 재생을 반영한다. 청취자 수의 변화는 알 수 없다. 표현 정확도와 자료 해석은 따로 확인한다.'),
    follow:'발표 뒤 친구가 반례를 하나 들면 원자료가 보장하는 범위로 주장을 고쳐 녹음하거나 발표한다. 실시간 뉴스의 실제 사실로 인용하지 않는다.',
  },
]
