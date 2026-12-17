import type {Unit,Task} from './types'

type Item=[text:string,question:string,choices:string,key:1|2|3|4|5,reason:string]
const marks=['①','②','③','④','⑤']
function question(kind:string,seconds:number,[text,ask,choices,key,reason]:Item):Task{
 const options=choices.split('|')
 if(options.length!==5||new Set(options).size!==5)throw Error('apex33_options')
 const timing=seconds===0?'시간 제한 없이 한 번 풀고 번호와 결정적 근거를 적으세요.':seconds+'초 안에 번호와 근거를 적고 시간이 끝나면 빈칸도 그대로 두세요. 해설을 보기 전에 시간 제한 없이 다시 풀고 번호와 근거를 따로 적으세요.'
 return {text,prompt:'['+kind+'] '+ask+' '+timing+'\n'+options.map((o,i)=>marks[i]+' '+o).join('\n'),
 answer:marks[key-1]+' '+options[key-1],why:reason+(seconds?' 두 기록에서 각각 선택과 근거를 대조하고 미응답은 별도로 표시합니다.':' 이 문항은 첫 풀이의 근거만 확인하고 속도는 평가하지 않습니다.')}
}
function lesson(n:number,x:string,y:string,goal:string,model:string,follow:string,limits:[number,number],p:Item,q:Item,a:Item,b:Item):Unit{
 const [sx,sy]=limits
 return {id:33,title:n+' · Apex · '+x+' · '+y,goal,teach:'자체 모의 기초 연습. '+model+' 첫 문항은 시간 제한 없이 풀고 둘째는 '+sy+'초, 독립 평가 A는 '+sx+'초, B는 '+sy+'초에 멈춥니다. 제한 시간은 연습용입니다.',
 steps:[question(x,0,p),question(y,sy,q)],a:question(x,sx,a),b:question(y,sy,b),follow:follow+' 이틀 뒤에는 근거를 가리고 놓친 단서를 다시 찾습니다.'}
}
export function apex33():Unit[]{
 return [
 lesson(9,'글의 목적','심경 변화','상대에게 바라는 행동과 사건 전후의 감정을 구별한다.',
 '“My hands shook. Then I heard my friends clap and smiled.” 손이 떨리던 때와 박수를 들은 뒤를 나누면 긴장에서 기쁨으로 바뀝니다. 편지에서는 끝에 상대에게 어떤 행동을 기대하는지 찾습니다.',
 '두 번째에만 맞히면 요청 동사나 표정 변화부터 훑습니다. 두 번 다 틀리면 배경 사건과 글쓴이가 기대한 결과를 두 칸에 나눕니다.',[55,60],
 ['Dear neighbors, our film club borrowed several folding chairs for the outdoor show. After the last film, we found a brown jacket on one of them. If it belongs to you, please come to the front desk before Friday and tell us what is in the left pocket. We will keep it there until then.',
 '글을 쓴 주된 목적은?','의자 대여를 부탁하려고|상영 취소를 알리려고|분실물 주인에게 찾아가도록 안내하려고|영화 후기를 모집하려고|외투 기부에 감사하려고',3,'come to the front desk와 주머니 내용 확인은 주인이 외투를 받는 절차입니다. 의자는 이미 빌렸고 영화도 끝났습니다.'],
 ['I was sure the bakery would choose my cake for the window. I had even invited my cousins to come and see it. Then the baker pointed to a cake covered in tiny sugar birds. It was not mine. I put my camera away. The walk home felt much longer than usual.',
 '화자의 심경 변화로 가장 적절한 것은?','기대에서 실망으로|불안에서 안도로|부끄러움에서 자부심으로|분노에서 감사로|지루함에서 호기심으로',1,'선정될 것으로 확신해 친척까지 초대했지만 다른 케이크가 뽑히자 사진기를 넣고 무거운 발걸음으로 돌아갑니다. 불안이 풀린 장면은 없습니다.'],
 ['Dear Coach, I signed up to help at the swimming meet on Saturday morning. My school has just moved our final music practice to that time. I can still help at the afternoon races. Would you please move my name from the morning list to the afternoon list? My friend can cover the early races.',
 '글쓴이가 코치에게 이 글을 쓴 목적은?','음악 연습 장소를 빌리려고|수영 대회 참가비를 문의하려고|친구의 선수 등록을 취소하려고|오전 경기를 연기하려고|봉사 시간대 변경을 요청하려고',5,'move my name의 대상은 봉사자 명단입니다. 경기 시각 자체를 바꾸거나 봉사를 취소하려는 요청과 다릅니다.'],
 ['As the last train pulled in, I reached for my ticket. My pocket was empty. I could feel my heart beating faster as the other passengers stepped aboard. Then I opened the book under my arm. There was the ticket, right where I had marked my page. I took a deep breath and walked calmly to my seat.',
 '화자의 심경은 어떻게 바뀌는가?','후회에서 질투로|초조함에서 안도감으로|무관심에서 감탄으로|즐거움에서 당혹감으로|자신감에서 두려움으로',2,'빈 주머니와 빨라진 심장 박동은 초조함, 책 속 표를 찾고 차분히 앉는 모습은 안도감의 단서입니다. 표를 잃은 채 끝나지 않습니다.']),
 lesson(10,'필자의 주장','함축 의미','글쓴이가 권하는 변화와 비유가 가리키는 구체적 행동을 찾는다.',
 '“A map cannot walk for you.” 계획을 세워도 직접 실행해야 한다는 뜻입니다. 비유를 앞뒤 사건에 맞게 일상말로 바꿔 보고, 주장은 찬성하는 행동이 무엇인지 동사로 적습니다.',
 '시간을 더 주자 맞혔다면 대조 뒤의 제안을 먼저 찾습니다. 같은 오답을 반복했다면 비유를 글자 그대로 읽었는지 확인합니다.',[65,70],
 ['Teachers often return a page full of corrections just as the class starts a new project. Students glance at the marks and put the old work away. Set aside the first ten minutes of the next lesson for students to revise one paragraph. A comment becomes useful when its reader has a chance to act on it.',
 '필자가 주장하는 바로 가장 적절한 것은?','교사는 모든 문장을 직접 고쳐야 한다.|새 과제에는 평가를 생략해야 한다.|학생은 매일 새 글을 한 편 써야 한다.|수업 중 피드백을 적용해 고쳐 쓸 시간을 주어야 한다.|첨삭 결과는 학기 말에 모아 주어야 한다.',4,'Set aside 뒤의 시간은 학생이 한 문단을 직접 고치는 데 씁니다. 교사가 대신 수정하거나 피드백을 미루자는 제안은 아닙니다.'],
 ['For weeks our team wrote down every idea for the empty yard. The list grew to three pages, but the yard stayed empty. On Monday we finally planted a single apple tree. As we put away the tools, our captain smiled and said, “Today we got off the page.”',
 '“got off the page”가 이 글에서 뜻하는 것은?','계획을 잊어버렸다.|기록하던 계획을 실제 행동으로 옮겼다.|규칙을 어겼다.|다른 팀의 아이디어를 베꼈다.|목록을 한 장으로 줄였다.',2,'메모만 쌓이던 상태에서 사과나무 한 그루를 심었습니다. 종이 분량이 아니라 행동의 시작이 변화입니다.'],
 ['At our science fair the judges see beautiful models but rarely hear about the tests that failed. Yet an unsuccessful test can explain why a student changed a design. Ask every team to show one early mistake and the change it led to. Visitors could then follow the thinking behind the finished model.',
 '필자가 과학 전시회 운영자에게 제안하는 것은?','초기 실수 하나와 그에 따른 개선을 함께 전시하게 하라.|실험에 실패한 팀은 심사에서 제외하라.|완성품의 외형만으로 순위를 정하라.|방문객이 모형을 직접 제작하게 하라.|모든 팀에 같은 설계도를 제공하라.',1,'one early mistake와 그로 인한 change를 함께 보여 달라고 합니다. 완성품만 전시하는 현재 방식의 한계를 지적합니다.'],
 ['Every member of our book club had read the same novel, but only two people spoke at meetings. Then we let everyone write a question on a card before the talk began. Even the quietest readers had their questions discussed. As one member put it, “We gave the room more doors.”',
 '“gave the room more doors”에 담긴 뜻은?','회원 수에 맞게 공간을 넓혔다.|서로 다른 소설을 읽게 했다.|모임 장소를 여러 곳으로 나누었다.|말수가 적은 회원도 토론에 참여할 길을 마련했다.|모임 시간을 자유롭게 바꾸었다.',4,'질문 카드 덕분에 말수가 적은 사람의 생각도 다루었습니다. doors는 참여 경로이며 방의 구조는 바뀌지 않았습니다.']),
 lesson(11,'요지','제목','여러 사례를 관통하는 설명을 한 문장과 제목으로 각각 압축한다.',
 '“A sketch saves a potter clay. A paper model saves a builder wood.” 두 예의 공통점은 작은 시험으로 재료 낭비를 줄인다는 것입니다. 제목도 두 예를 모두 덮어야 합니다.',
 '재독에서만 성공했다면 사례마다 같은 역할을 한 낱말을 묶습니다. 계속 틀리면 첫 사례만 설명하는 보기와 결론의 방향을 뒤집은 보기를 따로 지웁니다.',[65,70],
 ['A museum visitor who sees a broken cup may walk past it. Tell her that the cracks were repaired by three generations of one family, and she may stop to look at each line. A torn flag can hold attention in the same way once people learn who carried it. An object gains meaning from the story attached to it.',
 '글의 요지는?','전시품의 크기가 관람 시간을 결정한다.|오래된 물건은 손상된 채 두어야 한다.|가족의 물건만 박물관에 전시할 가치가 있다.|전시 해설에는 수리 기술만 담아야 한다.|사물에 얽힌 이야기는 그 사물을 의미 있게 보도록 돕는다.',5,'컵과 깃발 모두 그 배경을 알 때 관심이 생깁니다. 손상을 보존해야 한다는 전시 원칙은 다루지 않습니다.'],
 ['A playground designer watched children balance on a low wall while an expensive climbing frame stood empty. Instead of telling them to use the frame, she asked what made the wall fun. They liked choosing their own path. Her next playground included a network of low walls with many possible routes.',
 '가장 적절한 영어 제목은?','A Guide to Painting Outdoor Walls|Why Children Need Higher Climbing Frames|Let Play Show Designers What to Build|The Cost of Keeping a Playground Clean|How to Make Everyone Follow One Path',3,'아이들의 실제 놀이를 관찰한 뒤 여러 길을 설계했습니다. 하나의 길을 따르게 한다는 제목은 선택을 늘린 결과와 반대입니다.'],
 ['A student may recognize a tune when a teacher plays it but fail to sing the first line alone. Another may follow a solution on the board yet struggle with a fresh problem. To find out what you can do on your own, put the example aside and try to produce the next step without looking.',
 '두 사례가 뒷받침하는 요지는?','음악을 들으면 수학 풀이가 쉬워진다.|독립적으로 할 수 있는지 알려면 예시를 가리고 직접 시도해야 한다.|보기만 해도 새 문제에 충분히 대비할 수 있다.|익숙한 곡은 연습 목록에서 빼야 한다.|교사는 풀이 과정을 공개하지 말아야 한다.',2,'노래와 수학에서 알아보는 것과 스스로 해내는 것은 다릅니다. 예시를 숨기는 시점은 독립 수행을 확인할 때이며 교사가 시범을 보여서는 안 된다는 말은 없습니다.'],
 ['When a storm closed the main road, a village shop began taking orders by phone and sending food by bicycle. The road opened again a week later. Several older neighbors asked to keep the service because carrying heavy bags had always been difficult. The shop now sends a bicycle around the village every Tuesday.',
 '제목으로 가장 적절한 것은?','How a Temporary Fix Became a Weekly Service|Why the Main Road Never Opened Again|A Village Without a Food Shop|The Storm That Ended Bicycle Deliveries|Teaching Older Riders to Race',1,'도로가 막혀 시작한 배달이 주민 요청으로 정기 서비스가 됐습니다. 도로는 다시 열렸고 자전거 배달도 계속됩니다.']),
 lesson(12,'주제','지칭 추론','글의 설명 범위를 정하고 대명사와 앞선 명사 사이의 관계를 확인한다.',
 '“A girl gave her brother a drum. He played it.” He와 it에 각각 사람과 물건을 넣어 동작이 성립하는지 확인합니다. 주제를 찾을 때는 글 전체가 무엇의 어떤 면을 설명하는지 묻습니다.',
 '재독에서 맞히면 주제어와 행동 주체에 서로 다른 표시를 합니다. 계속 틀리면 가장 가까운 명사를 기계적으로 골랐는지 동사를 넣어 확인합니다.',[65,55],
 ['A city map for cyclists may highlight gentle hills and safe places to leave a bike. A map of the same streets for visitors on foot might mark shaded paths and public toilets instead. Both maps can be accurate. What belongs on each one depends on the questions its users are likely to ask.',
 '글의 주제로 가장 적절한 것은?','자전거 보관소의 설치 비용|종이 지도를 인쇄하는 과정|이용 목적에 따른 지도 정보의 선택|걷기 운동의 건강 효과|도시별 언덕 높이 측정법',3,'같은 거리를 그려도 이용자가 원하는 정보가 다릅니다. 보관소는 자전거 이용자에게 필요한 정보의 한 예입니다.'],
 ['A writer brought her new story to a classroom. She asked a boy in the front row to read the first page. His sister held the book so he could use both hands to act out the story. When the children laughed, he bowed. The writer asked him to read the next page too.',
 '마지막 문장의 him이 가리키는 대상은?','작가|소년의 누이|교실의 아이들 전체|이야기 속 등장인물|앞줄에서 첫 쪽을 읽은 소년',5,'첫 쪽을 읽고 몸짓으로 연기한 소년에게 다음 쪽도 부탁했습니다. 책을 든 누이와 읽은 사람은 역할이 다릅니다.'],
 ['In a busy kitchen, a cook calls out each order and a partner repeats it before starting. On a small boat, a sailor repeats a change of direction before turning. The second voice gives the first speaker a chance to catch a mistake while there is still time to correct it.',
 '주제로 가장 알맞은 것은?','지시를 되풀이해 실행 전에 오류를 확인하는 방식|일손 부족으로 생기는 조리 시간의 변화|배의 방향을 결정하는 바람의 역할|낯선 사람에게 목소리를 크게 내는 방법|직장마다 다른 업무 분담 기준',1,'두 상황 모두 지시를 다시 말해 바로잡을 기회를 만듭니다. 주방과 배의 업무 차이 자체를 설명하는 글은 아닙니다.'],
 ['The garden club gave a young tree to the library. A gardener brought a wooden post and a long rope. She drove the post into the ground beside the tree. Then she tied the tree to the post with the rope. By spring the tree could stand alone. The gardener tried to untie the rope but could not. In the end, she cut it with scissors and rolled up the loose ends.',
 '마지막 문장에서 가위로 자른 it은 무엇인가?','도서관|어린 나무|나무 기둥|긴 밧줄|정원 동아리',4,'바로 앞 문장에서 풀려고 한 대상은 the rope입니다. 풀지 못한 밧줄을 잘라 양 끝을 감았으므로 it도 같은 밧줄입니다. 지지대였던 기둥과 나무는 가위로 푸는 연결물이 아닙니다.']),
 lesson(13,'도표 해석','내용 불일치','자료의 단위와 비교 기준을 확인하고 원문에 어긋나는 한 항목을 찾는다.',
 '“Blue bags: Monday 6, Tuesday 9.” 화요일 수는 9개이고 증가량은 3개입니다. 수 자체와 차이를 나눠 적고 안내문에서는 대상과 시각을 묶어 읽습니다.',
 '재독에서만 맞히면 행과 열에 손가락을 대고 값을 옮깁니다. 계속 틀리면 일치와 불일치 중 무엇을 고르는지 표시하고 틀린 숫자나 조건만 고칩니다.',[80,70],
 ['Books borrowed in one week (number of books)\nSection | May | June\nArt | 12 | 18\nHistory | 21 | 19\nScience | 15 | 24\nEach column shows the first week of that month.',
 '표와 일치하는 설명은?','5월 첫 주 미술이 가장 많았다.|과학은 두 기간 사이에 9권 늘었다.|역사는 2권 늘었다.|6월 첫 주 세 분야가 모두 20권 이상이었다.|미술 증가량이 과학 증가량보다 컸다.',2,'과학은 24에서 15를 빼면 9권 증가입니다. 미술은 6권 늘고 역사는 2권 줄었습니다. 6월 미술과 역사는 20권 미만입니다.'],
 ['Night Walk at Pine Farm\nMeet at the north gate at six on Friday. The walk starts ten minutes later and lasts one hour. Bring your own water. We will lend each visitor a small light. Children under twelve must stay with an adult throughout the walk.',
 '안내문과 일치하지 않는 것은?','금요일에 모인다.|집합 장소는 북문이다.|걷기는 여섯 시 십 분에 시작한다.|방문자는 마실 물을 제공받는다.|열두 살 미만은 걷는 동안 어른과 함께 있어야 한다.',4,'Bring your own water는 물을 직접 준비하라는 말입니다. 제공되는 것은 조명이며 출발은 집합 시각보다 10분 늦습니다.'],
 ['Travel to school (number of students)\nMethod | Class A | Class B\nWalk | 8 | 12\nBike | 7 | 4\nBus | 10 | 9\nEach student chose one method.',
 '표의 수치와 일치하는 것은?','A반에서 걷는 학생이 가장 많다.|B반에서 버스 이용자는 10명이다.|두 반을 합치면 자전거 이용자가 12명이다.|A반 응답자가 B반보다 많다.|두 반을 합치면 걷는 학생이 버스 이용자보다 한 명 많다.',5,'걷기는 20명, 버스는 19명입니다. 자전거는 11명이며 각 반은 25명씩입니다. A반 최다는 버스입니다.'],
 ['At sixteen, Rosa began repairing clocks in her uncle’s shop. She opened her own shop near the harbor five years later. In winter she taught a free class there every Sunday. When the shop moved to the station, she kept teaching at the harbor, this time in the public library.',
 '로사의 행적과 일치하지 않는 것은?','열여섯 살에 시계 수리를 시작했다.|처음에는 삼촌의 가게에서 일했다.|가게를 옮긴 뒤 수업 장소도 역으로 옮겼다.|자기 가게를 처음 연 곳은 항구 근처였다.|겨울에는 일요일마다 무료로 가르쳤다.',3,'역으로 옮긴 것은 가게입니다. kept teaching at the harbor와 도서관이라는 새 장소가 항구에서 수업을 계속했다는 근거입니다.']),
 lesson(14,'어법','문맥 어휘','문장 성분 사이의 문법 관계와 앞뒤 의미의 방향을 구분해 오류를 고친다.',
 '“The lid of the boxes is blue.” 중심어 lid가 하나라 is가 옵니다. “A closed door lets us enter freely.”에서는 문법이 맞아도 닫힌 문과 자유로운 출입의 관계를 의심해 봅니다.',
 '재독으로 고쳤다면 중심어와 동사를 먼저 묶습니다. 같은 답을 반복했다면 고른 말을 직접 바꿔 문법과 뜻이 모두 자연스러운지 대조합니다.',[75,75],
 ['The students [kept] a record of every bird they [saw] in the park. The list of birds [were] long enough to fill a page. Each student [chose] one bird and [drew] a picture of it for the school magazine.',
 '대괄호 친 표현 중 어법상 틀린 것은?','kept|saw|were|chose|drew',3,'중심어는 단수 list이므로 were를 was로 고칩니다. birds는 전치사 뒤의 명사이며 나머지 네 동사는 과거 사건을 나타냅니다.'],
 ['Our old sign was [hard] to read from the road. To make the letters [easier] to see, we changed the small gray print to [large] black letters on a white board. The new sign was so [clear] that drivers could read it from much [closer] than before, even at the far end of the street.',
 '대괄호 친 낱말 중 전체 문맥에 맞지 않는 것은?','closer|large|clear|hard|easier',1,'길 저 끝에서도 볼 수 있게 되었으므로 closer 대신 farther가 맞습니다. 큰 검은 글자와 흰 바탕은 더 잘 읽히게 한 원인입니다.'],
 ['The town library [invites] local artists to [show] their work in the hall. Last year a painter [brought] six pictures of streets that she had [paint] from memory. Visitors enjoyed [finding] their own houses in the pictures.',
 '대괄호 친 표현 중 어법상 틀린 것은?','invites|show|brought|paint|finding',4,'had 뒤에는 과거분사 painted가 필요합니다. invites local artists에 이어지는 to 뒤에는 동사원형이 오며 enjoyed 뒤의 finding도 맞습니다.'],
 ['When a bowl cracked, my uncle decided to [keep] it. He filled the crack with a line of bright gold. Instead of trying to [hide] the break, he wanted people to [miss] it at once. The gold made the line [stand out], and the old bowl became the most [noticeable] object on the shelf.',
 '대괄호 친 표현 중 문맥상 적절하지 않은 것은?','keep|hide|stand out|noticeable|miss',5,'금빛 선을 두드러지게 해 즉시 알아보도록 했으므로 miss를 notice로 바꿉니다. hide는 Instead of 뒤에서 의도적으로 배제된 행동입니다.']),
 lesson(15,'빈칸 추론','무관한 문장','빈자리에 들어갈 논리 관계를 복원하고 소재만 같은 문장을 가려낸다.',
 '“I drew a large arrow. Now visitors can find the exit.” 핵심은 화살표가 길 찾기를 돕는다는 것입니다. 화살표의 장식용 색상 유행은 이 관계를 설명하지 못합니다.',
 '재독에서 해결했다면 빈칸 양쪽의 원인과 결과부터 봅니다. 두 번 다 놓쳤다면 공통 소재를 지우고 남은 동작이 같은 목적에 기여하는지 확인합니다.',[75,80],
 ['At a school sale, visitors had to ask the price of every toy. Some left while the only helper was busy. The next morning, children put a price card beside each toy. Shoppers no longer had to wait for a reply. The cards saved time by ______.',
 '빈칸에 가장 알맞은 말은?','bringing more helpers into the room|making answers available before anyone asked|letting shoppers set their own prices|moving the sale to a larger building|reducing the number of toys for sale',2,'가격표가 질문 전에 답을 보여 주어 대기를 줄였습니다. 판매 인원을 늘리거나 구매자가 가격을 정한 것이 아닙니다.'],
 ['A family found a way to waste less food. (1) Every Sunday they checked the dates on the food in the fridge. (2) They put items that needed to be eaten soon in a yellow box. (3) Yellow is also the color of their favorite football team. (4) Before cooking, they looked in that box first. (5) As a result, fewer vegetables went bad before dinner.',
 '전체 흐름과 관계없는 문장은?','(1)|(2)|(3)|(4)|(5)',3,'날짜 확인, 상자에 분류, 먼저 사용, 낭비 감소의 흐름입니다. 응원 팀 색은 상자 색과 같을 뿐이며 4번의 that box는 2번에서 이어집니다.'],
 ['During a group drawing lesson, the teacher left one corner of each picture unfinished. The children had to decide what belonged there. In one picture a path led to a castle. In another, the very same path ended at a tiny tent. By leaving a gap, the teacher gave the children room to ______.',
 '빈칸에 들어갈 말로 가장 적절한 것은?','copy a single answer more closely|finish before the lesson began|avoid making any decisions|imagine different endings for the same scene|practice drawing perfectly straight lines',4,'같은 길 끝에 성과 천막을 각각 그렸으므로 빈 공간이 여러 결말을 상상하게 했습니다. 한 정답을 베끼는 활동과 반대입니다.'],
 ['A stage crew needed to move chairs quietly between scenes. (1) The play was based on a novel about two brothers. (2) At first the chair legs made a loud noise on the wooden floor. (3) A crew member cut soft cloth into small squares. (4) She fixed one square under each leg. (5) Now the chairs could slide across the floor without a sound.',
 '글의 중심 흐름에서 벗어나는 문장은?','(1)|(2)|(3)|(4)|(5)',1,'문제는 의자 소리이며 천 조각을 붙여 해결합니다. 원작의 등장인물은 의자를 조용히 옮기는 방법을 설명하지 않습니다.']),
 lesson(16,'글의 순서','문장 삽입','처음 등장하는 대상과 그것을 다시 부르는 말, 사건의 선후 관계를 함께 확인한다.',
 '“A package arrived. Inside it was a red cup. The cup was empty.” package가 it보다, a red cup이 The cup보다 먼저 나옵니다. 문장 앞과 뒤가 모두 이어지는지 살펴봅니다.',
 '다시 풀어서 맞히면 처음 등장한 명사와 지시어를 화살표로 잇습니다. 계속 틀리면 앞 문장만 자연스러운 위치에 놓지는 않았는지 다음 문장까지 소리 내어 읽습니다.',[90,90],
 ['A theater wanted to know which seats had a poor view of the stage.\n(A) Those marks formed a line behind a tall speaker. The crew moved the speaker to the side.\n(B) Before the show, a helper sat in every seat and took a photo of the stage.\n(C) She then checked the photos and marked each seat with a blocked view on a map.',
 '첫 문장 뒤에 이어질 순서는?','A–B–C|A–C–B|B–A–C|C–B–A|B–C–A',5,'B에서 사진을 찍은 뒤 C에서 그 사진으로 좌석을 표시합니다. A의 Those marks는 C의 표시이므로 A를 C 앞에 둘 수 없습니다.'],
 ['A school opened a small garden on the roof. (1) The children planted beans in wooden boxes. (2) On hot days the soil dried out before lunch. (3) Each bottle had a tiny hole in its cap. (4) Water slowly passed through these holes into the soil. (5) The roots stayed wet even on warm afternoons.',
 '다음 문장이 들어갈 위치는? “To solve this problem, they filled plastic bottles with water and placed them upside down in the soil.”','(1)|(2)|(3)|(4)|(5)',3,'this problem은 점심 전 흙이 마르는 현상입니다. 병을 처음 소개한 후에야 Each bottle의 뚜껑을 설명할 수 있습니다.'],
 ['On the way to school, June found a camera beside a bench.\n(A) In the last photo she noticed a red gate with the name of a music school on it.\n(B) She took the camera to that school. The piano teacher there was delighted to get it back.\n(C) Hoping to find a clue about the owner, she looked through the photos on the camera.',
 '첫 문장 뒤에 이어질 순서는?','A–B–C|B–C–A|C–B–A|C–A–B|B–A–C',4,'C에서 사진을 살펴보고 A에서 마지막 사진 속 학교 이름을 찾습니다. B의 that school은 A에서 특정한 학교여서 C 다음에 곧바로 B가 올 수 없습니다.'],
 ['The town band played in the park every Friday. (1) One evening a storm forced the players into the station hall. (2) Some of these travelers even missed their trains to hear the final song. (3) After the concert, the station manager asked the band to return. (4) The players gladly agreed. (5) Now they give a second concert at the station each month.',
 '다음 문장을 넣기에 가장 알맞은 곳은? “There, a crowd of travelers waiting for trains gathered around the musicians.”','(1)|(2)|(3)|(4)|(5)',2,'There는 역 대합실을 가리키고 these travelers는 새로 소개한 여행객들을 받습니다. 1번은 아직 역이 나오기 전이고 3번은 여행객 지칭이 먼저 나와 늦습니다.'])
 ]
}

export function apexAudit(units:Unit[]){
 const errors=new Set<string>()
 const types=new Set<string>()
 const passages=new Set<string>()
 for(const [index,u] of units.entries()){
  const label=(index+1)+'강 '
  for(const t of [...u.steps,u.a,u.b]){
   const key=t.text.toLowerCase().replace(/[^a-z0-9]/g,'')
   if(!key||passages.has(key))errors.add(label+'독립 지문 확인')
   passages.add(key)
  }
  if(index<8)continue
  if(u.steps.length!==2)errors.add(label+'유형별 연습 문항 수 확인')
  for(const [j,exam] of [u.a,u.b].entries()){
   const token=exam.prompt.match(/^\[([^\]]+)\]/)?.[1]?.trim()
   const practice=u.steps[j]
   if(!token||!practice?.prompt.startsWith('['+token+']')||types.has(token))errors.add(label+'연습과 평가 유형 대응 확인')
   if(token)types.add(token)
   for(const t of [practice,exam]){
    if(!t)continue
    const lines=t.prompt.split('\n').slice(-5)
    const opts=lines.map(x=>x.slice(2).trim().toLowerCase())
    if(lines.length!==5||!lines.every((s,i)=>s.startsWith(marks[i]+' '))||opts.includes('')||new Set(opts).size!==5||!lines.includes(t.answer)){
     errors.add(label+'다섯 보기와 정답 일치 확인')
    }
   }
   if(!/\d+초/.test(exam.prompt)||!exam.prompt.includes('근거')||!exam.prompt.includes('제한 없이'))errors.add(label+'시간 제한 전후 근거 기록 확인')
  }
 }
 if(types.size<16)errors.add('복합 독해 유형 16종 미만')
 return [...errors]
}
