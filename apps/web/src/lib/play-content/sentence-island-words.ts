// apps/web/src/lib/play-content/sentence-island-words.ts
// 문장 섬(섬 5 · 레벨 21~25) 낱말 표 — 51차 M5. 아이 화면용 짧은 뜻(띄어쓰기는 _)과 품사 표시.
// n 그림 물건 · v 그림 동작 · a 그림 모양/상태 — 그림을 받는다. x 그림으로 뜻이 서지 않는 말 — 소리 · 글자 활동에만.
// 뜻 · 품사 판정은 에이전트(사람 검수 아님) — 기본 뜻만 쓴다. 어른 말 · 아이에게 무서운 뜻은 x 로 두어 그림을 만들지 않는다.

/** 교육과정 낱말(사이트 워드 뺀 것). */
export const SENTENCE_ISLAND_TABLE = `brain:뇌:n fur:털:n wing:날개:n cage:새장:n lamb:어린_양:n mushroom:버섯:n pepper:고추:n airport:공항:n hotel:호텔:n cinema:영화관:n
museum:박물관:n dentist:치과_의사:n triangle:세모:n zero:영:x dozen:열두_개:x calendar:달력:n menu:차림표:n other:다른:x mean:뜻하다:x still:아직:x
leave:떠나다:x own:자기의:x let:~하게_하다:x hear:듣다:x order:주문하다:x happen:일어나다:x spend:돈을_쓰다:x person:사람:x price:값:x yet:아직:x
past:지난:x matter:문제:x share:나누다:x language:언어:x subject:과목:x half:반:x minute:분:x gate:대문:n cottage:오두막:n village:마을:n
moment:잠깐:x rule:규칙:x event:행사:x maybe:아마:x flag:깃발:n health:건강:x step:걸음:x practice:연습:x bench:긴_의자:n sign:표지판:n
list:목록:x neat:깔끔한:x toilet:변기:n piece:조각:x laugh:웃다:v tool:도구:n surprise:놀라게_하다:x shell:조개껍데기:n skill:솜씨:x character:등장인물:x
station:역:n machine:기계:n rope:밧줄:n bar:막대:x match:성냥:x seat:자리:x throw:던지다:v message:메시지:x speech:연설:x officer:경찰관:x
imagine:상상하다:x judge:판사:x block:블록:n copy:베끼다:x ride:타다:v straight:곧은:x flat:평평한:x fair:공평한:x band:악단:x pair:한_쌍:x
sentence:문장:x spot:점:x feed:먹이를_주다:v solve:풀다:x smoke:연기:x hide:숨다:v meal:끼니:x repeat:되풀이하다:x plane:비행기:n pop:펑_터지다:x
engineer:기술자:x coach:코치:x code:암호:x blow:불다:v sum:합계:x concert:음악회:x hurt:다치다:x sight:시력:x guest:손님:x noise:시끄러운_소리:x
shake:흔들다:v hall:강당:x hole:구멍:n factory:공장:n grade:학년:x row:줄:x terrible:끔찍한:x thin:얇은:a medicine:약:x sweet:달콤한:x
breathe:숨_쉬다:x spell:철자를_말하다:x neighbor:이웃:x drama:연극:x thick:두꺼운:a smart:똑똑한:x tight:꽉_끼는:x describe:묘사하다:x poem:시:x
dig:파다:v greet:인사하다:x opera:오페라:x contest:대회:x paragraph:문단:x rat:쥐:n handsome:잘생긴:x spy:스파이:x cute:귀여운:x purple:보라색:x
pardon:다시_말해_주세요:x fever:열:x rude:무례한:x awake:깨어_있는:x blank:빈칸:x correct:맞는:x each:각각:x else:그_밖의:x excuse:실례합니다:x
lot:많음:x once:한_번:x peace:평화:x real:진짜의:x bill:계산서:x soon:곧:x strange:이상한:x super:아주_좋은:x then:그때:x until:~까지:x
which:어느:x would:~할_것이다:x interest:흥미:x while:~하는_동안:x report:보고하다:x system:체계:x follow:따라가다:x increase:늘다:x offer:권하다:x
lead:이끌다:x level:단계:x experience:경험:x support:돕다:x quite:꽤:x public:모두의:x possible:가능한:x view:경치:x local:동네의:x lose:잃다:x
expect:기대하다:x cause:원인:x deal:거래:x suggest:제안하다:x value:가치:x record:기록하다:x force:힘:x bit:조금:x figure:모양:x reach:닿다:x
appear:나타나다:x perhaps:아마도:x research:조사:x forward:앞으로:x detail:자세한_내용:x raise:들어_올리다:x improve:나아지게_하다:x quality:품질:x
round:둥근:x serve:차려_내다:x trade:맞바꾸다:x single:하나의:x accept:받아들이다:x choice:고르기:x common:흔한:x effort:노력:x complete:끝내다:x
photograph:사진:x sense:감각:x patient:환자:x contact:연락하다:x prepare:준비하다:x knowledge:지식:x manage:해내다:x feature:특징:x recent:최근의:x
private:개인의:x opinion:의견:x notice:알아차리다:x wonder:궁금하다:x plant:식물:n necessary:필요한:x final:마지막의:x fit:꼭_맞다:x direct:곧장_가는:x
success:성공:x argue:다투다:x mark:표시:x achieve:이루다:x stuff:물건:x challenge:도전:x advantage:이점:x strike:치다:x unit:단원:x fear:두려움:x
target:과녁:n pull:당기다:v shall:~할까요:x modern:현대의:x express:나타내다:x promise:약속하다:x trouble:어려움:x doubt:의심:x search:찾다:x
separate:따로따로의:x male:남성:x operate:작동하다:x earn:벌다:x perform:공연하다:x prefer:더_좋아하다:x screen:화면:x female:여성:x university:대학교:x
shape:모양:x shoot:쏘다:x exchange:바꾸다:x count:세다:x scene:장면:x mix:섞다:v medical:의학의:x advice:충고:x handle:손잡이:x text:글:x
title:제목:x extra:추가의:x sample:맛보기:x trust:믿다:x tour:여행:x truth:진실:x display:보여_주다:x perfect:완벽한:x regular:규칙적인:x physical:몸의:x
suit:정장:x satisfy:만족시키다:x wave:손을_흔들다:v roll:굴리다:v net:그물:n secretary:비서:x scale:저울:n flight:비행:x background:배경:x
traffic:교통:x schedule:일정:x plus:더하기:x secret:비밀:x path:오솔길:n divide:나누다:x tradition:전통:x award:상:x accident:사고:x shock:충격:x
pack:짐을_싸다:x branch:나뭇가지:n belong:~의_것이다:x fashion:유행:x square:네모:x temperature:온도:x tear:눈물:x fee:요금:x escape:달아나다:x
proper:알맞은:x relax:쉬다:x lawyer:변호사:x complain:불평하다:x indeed:정말로:x frame:틀:x tie:묶다:x chain:사슬:x root:뿌리:n rent:빌리다:x
till:~까지:x succeed:성공하다:x wild:야생의:x empty:빈:a instrument:악기:x lock:자물쇠:n journey:여행:x honor:명예:x retire:은퇴하다:x tip:끝:x
shout:소리치다:x guard:지키다:x weak:약한:x tone:말투:x rush:서두르다:x coast:바닷가:x ill:아픈:x chart:표:x countryside:시골:x knock:두드리다:v
metal:쇠붙이:x diet:식단:x boss:우두머리:x freeze:얼다:x repair:고치다:x slide:미끄럼틀:n sudden:갑작스러운:x favor:부탁:x fault:잘못:x
storm:폭풍:x upset:속상한:x silver:은색:x mood:기분:x admire:감탄하다:x attention:주의:x avoid:피하다:x blame:탓하다:x cheer:응원하다:x
compare:비교하다:x confuse:헷갈리게_하다:x create:만들다:x destroy:부수다:x disturb:방해하다:x enormous:거대한:x familiar:익숙한:x popular:인기_있는:x
prevent:막다:x purpose:목적:x replace:바꾸다:x spread:펴다:x string:끈:x survive:살아남다:x trap:덫:x sink:가라앉다:x pour:붓다:v essay:글짓기:x`

/** 이 섬 유닛의 사이트 워드(그림 없음). */
export const SENTENCE_ISLAND_SIGHT_TABLE = `yesterday:어제 hello:안녕 energy:힘 luck:행운 goodbye:잘_가 ok:좋아 ugly:못생긴 yeah:응 understand:이해하다 answer:대답하다 add:더하다
image:모습 year:해 bill:계산서 young:어린 quiz:퀴즈 internet:인터넷 act:행동하다 set:놓다 get:얻다 enter:들어가다 invite:초대하다`

/** 자주 쓰는 낱말 섬 5 몫의 뜻. */
export const SENTENCE_ISLAND_FREQUENT_TABLE = `raw:날것의 harvest:거두다 gently:부드럽게 anymore:이제는 themselves:그들_자신 exactly:정확히 we'll:우리는_~할_거야 won:이겼다 leader:대장
practise:연습하다 shark:상어 thunder:천둥 mosquito:모기 mamma:엄마 thief:도둑 rhyme:끝소리_맞추기 tick:똑딱 careful:조심하는 allow:허락하다 anywhere:어디든
frown:얼굴을_찡그리다 nearly:거의 noisy:시끄러운 higher:더_높이 neighbour:이웃 elder:손위의 grumpy:심술난 chameleon:카멜레온 metre:미터 usual:평소의
fibre:섬유 colourful:알록달록한 healthy:건강한 march:행진하다 cave:동굴 steal:훔치다 object:물건 monster:괴물 army:군대 kite:연 suck:빨다 thread:실
granny:할머니 guava:구아바 woof:멍멍 fabric:천 excitement:신남 powerful:힘센 snap:딱 feast:잔치 actually:사실은 smaller:더_작은 haven't:~하지_않았다
state:상태 learnt:배웠다 itself:그것_자체 soap:비누 lizard:도마뱀 sniff:킁킁거리다 beep:삐 petal:꽃잎 peanut:땅콩 either:둘_중_하나 whenever:~할_때마다
yourself:너_자신 especially:특히 famous:유명한 frighten:겁주다 activity:활동 juicy:즙이_많은 receive:받다 sleepy:졸린 we've:우리는_~했다 laughter:웃음
entire:전체의 parrot:앵무새 wound:상처 buzz:윙윙 donkey:당나귀 produce:만들어_내다 beam:빛줄기 caw:까악 spear:창 cabbage:양배추 nodded:끄덕였다
realise:깨닫다 sadly:슬프게 born:태어난 tickle:간지럽히다 chew:씹다 discover:발견하다 seek:찾다 web:거미줄 lightning:번개 cattle:소_떼 highest:가장_높은
worm:지렁이 chicks:병아리들 seller:파는_사람 germ:세균`

/** 섬 5 활동에 싣지 않는 자주 쓰는 낱말 — 5~8세 그림 낱말로 맞지 않는 뜻(무기 · 다침). 섬 3 의 die 와 같은 처리(목록에는 남는다). */
export const SENTENCE_ISLAND_FREQUENT_EXCLUDED: ReadonlySet<string> = new Set(['spear', 'wound'])

/** 그림 아닌 자주 쓰는 낱말의 문장(빈칸 고르기 · 문장 안에 그 낱말이 한 번). */
export const SENTENCE_ISLAND_FREQUENT_SENTENCES: Readonly<Record<string, string>> = {
  harvest: 'We harvest the corn.', gently: 'Pet the cat gently.', anymore: 'I am not sad anymore.', themselves: 'They did it themselves.', exactly: 'That is exactly right.',
  "we'll": "We'll play after lunch.", won: 'Our team won the game.', practise: 'I practise every day.', mamma: 'Mamma, I love you!', rhyme: 'Cat and hat rhyme.',
  tick: 'Tick, tock goes the clock.', careful: 'Be careful on the stairs.', allow: 'Mom will allow one cake.', anywhere: 'You can sit anywhere.', frown: 'Do not frown at me.',
  nearly: 'It is nearly time for bed.', higher: 'Jump higher, Pip!', elder: 'My elder sister is ten.', usual: 'We eat at the usual time.', steal: 'Do not steal the cake.',
  object: 'What is that object?', suck: 'Babies suck their thumbs.', granny: 'Granny reads me a book.', woof: 'Woof! says the dog.', excitement: 'I jump with excitement.',
  powerful: 'The wind is powerful.', snap: 'Snap! The stick breaks.', actually: 'Actually, I like it.', smaller: 'My cup is smaller.', "haven't": "I haven't seen it.",
  state: 'Look at the state of my room!', learnt: 'I learnt a new song.', itself: 'The cat cleans itself.', sniff: 'The dog likes to sniff.', beep: 'Beep! goes the car.',
  either: 'You can have either one.', whenever: 'Come whenever you like.', yourself: 'Look at yourself!', especially: 'I like fruit, especially apples.', famous: 'This is a famous song.',
  activity: 'This is a fun activity.', receive: 'I receive a letter.', "we've": "We've got a new pet.", entire: 'I ate the entire cake.', buzz: 'Buzz! goes the bee.',
  produce: 'Cows produce milk.', caw: 'Caw! says the crow.', nodded: 'Pip nodded and smiled.', realise: 'Now I realise it.', sadly: 'Sadly, it is raining.',
  born: 'The puppy was born today.', tickle: 'Do not tickle me!', chew: 'Chew your food well.', discover: 'We discover a cave.', seek: 'Let us play hide and seek.',
  highest: 'This is the highest tree.',
}
