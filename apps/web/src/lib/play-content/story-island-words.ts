// apps/web/src/lib/play-content/story-island-words.ts
// 이야기 섬(섬 6 · 레벨 26~30) 낱말 표 — 52차 M6. 아이 화면용 짧은 뜻(띄어쓰기는 _)과 품사 표시.
// n 그림 물건 · v 그림 동작 · a 그림 모양/상태 — 그림을 받는다. x 그림으로 뜻이 서지 않는 말 — 소리 · 글자 활동에만.
// 뜻 · 품사 판정은 에이전트(사람 검수 아님) — 기본 뜻만 쓴다. 어른 말 · 아이에게 무서운 뜻(다침 · 위협 · 수치 · 내기 …)은 x 로 두어 그림을 만들지 않는다.
// 섬 6 에는 사이트 워드도, 자주 쓰는 낱말 몫도 없다(자주 쓰는 낱말 300 은 섬 3~5 몫) — 아래 빈 표는 생성기 꼴을 섬 5 와 같게 두려는 것.

/** 교육과정 낱말. */
export const STORY_ISLAND_TABLE = `scream:비명을_지르다:x furniture:가구:n loose:헐거운:x tune:가락:x brilliant:아주_멋진:x harm:해치다:x shadow:그림자:n bend:구부리다:v
alarm:자명종:n flood:홍수:x desert:사막:n tap:톡톡_두드리다:v lend:빌려주다:x expert:전문가:x request:부탁하다:x ruin:망치다:x bury:묻다:x
valley:골짜기:n float:뜨다:v electric:전기의:x dust:먼지:n chest:상자:n golf:골프:n weigh:무게를_달다:v injure:다치게_하다:x joy:기쁨:x
click:딸깍:x fortune:행운:x pile:더미:n fancy:멋진:x chat:수다_떨다:v pretend:~인_척하다:x pride:자랑스러움:x wise:지혜로운:x mystery:수수께끼:x
trick:장난:x invent:발명하다:x shine:빛나다:v stomach:배:n bite:깨물다:v anxious:걱정하는:x adventure:모험:x panic:허둥대다:x shade:그늘:n
shore:바닷가:n gentle:다정한:x junior:어린_쪽의:x bay:만:x captain:선장:n annoy:귀찮게_하다:x battery:건전지:n instant:즉석의:x lane:좁은_길:n
quit:그만두다:x clue:단서:x beg:조르다:x swallow:삼키다:v boil:끓이다:v highway:고속도로:n pity:안됨:x grace:우아함:x hug:껴안다:v bush:덤불:n
fry:튀기다:v clerk:점원:x polite:예의_바른:x sauce:소스:n noon:정오:x brake:브레이크:x angel:천사:x teenage:십대의:x supper:저녁밥:n wool:털실:n
sew:바느질하다:v oak:참나무:n pollute:더럽히다:x bloom:꽃이_피다:v crisp:바삭한:a blonde:금발의:x fog:안개:n alive:살아_있는:x although:비록_~이지만:x
among:~사이에:x apart:떨어져:x asleep:잠든:a beyond:~너머:x communicate:소통하다:x continue:계속하다:x crowd:많은_사람들:n delay:늦추다:x
especial:특별한:x even:~조차:x ever:한_번이라도:x except:~을_빼고:x exist:있다:x explain:설명하다:x fantastic:환상적인:x few:몇몇의:x gather:모으다:x
glue:풀:n include:넣다:x instead:대신에:x joke:농담:x lack:모자람:x load:짐:x magic:마법:x mention:말하다:x native:태어난_곳의:x nowadays:요즘:x
plenty:많음:x pronounce:발음하다:x remain:남다:x remind:생각나게_하다:x reply:대답하다:x royal:왕의:x seem:~처럼_보이다:x several:여러:x shut:닫다:v
silly:우스운:x similar:비슷한:x simple:간단한:x since:~부터:x smooth:매끄러운:a such:그런:x though:그래도:x thousand:천:x toward:~쪽으로:x upon:~위에:x
whole:전부의:x wide:넓은:a within:~안에:x without:~없이:x able:할_수_있는:x main:가장_중요한:x rise:떠오르다:x amount:양:x rest:쉬다:x measure:재다:v
risk:위험:x total:합계:x press:누르다:v respect:존중하다:x prove:증명하다:x link:잇다:x serious:진지한:x treat:대하다:x loss:잃음:x worth:값어치:x
huge:아주_큰:a pattern:무늬:n protect:지키다:x balance:균형을_잡다:v damage:망가뜨리다:x recommend:권하다:x stick:막대기:n beat:두드리다:x stress:스트레스:x
remove:치우다:x deliver:배달하다:x inform:알리다:x flow:흐르다:x responsible:책임감_있는:x progress:나아감:x warn:주의를_주다:x excite:신나게_하다:x
guide:안내하는_사람:x pain:아픔:x chief:우두머리:x surface:겉면:x edge:가장자리:x lift:들어_올리다:v struggle:애쓰다:x surround:둘러싸다:x
shift:옮기다:x defense:방어:x transport:실어_나르다:x adopt:받아들이다:x waste:낭비하다:x equal:같은:x connect:연결하다:x brief:짧은:x desire:바라는_것:x
district:구역:x broad:넓은:x experiment:실험:x monitor:화면:x cycle:자전거를_타다:x vehicle:탈것:x switch:스위치:n studio:작업실:x afford:살_여유가_있다:x
beneath:~아래에:x glance:힐끗_보다:x ought:~해야_한다:x register:등록하다:x hire:고용하다:x narrow:좁은:a breath:숨:x sheet:종이_한_장:n engine:엔진:n
recover:회복하다:x stretch:쭉_펴다:v fellow:친구:x bore:지루하게_하다:x protest:항의하다:x attach:붙이다:x rare:드문:x emotion:감정:x enemy:적:x
slip:미끄러지다:v disc:원반:n sharp:날카로운:x disappoint:실망시키다:x crash:쾅_부딪치다:x soul:영혼:x proud:자랑스러운:x climate:기후:x calculate:계산하다:x
aside:옆으로:x comfort:달래다:x bet:내기하다:x plain:무늬_없는:x volunteer:자원봉사자:x calm:차분한:x graph:그래프:x soil:흙:n wire:철사:n slight:약간의:x
solid:단단한:x port:항구:n attract:끌어당기다:x contain:담다:x distance:거리:x interrupt:끼어들다:x limit:한계:x ordinary:보통의:x pause:잠깐_멈추다:x
supply:공급하다:x threat:위협:x steady:꾸준한:x anger:화:x stream:개울:n height:높이:x muscle:근육:x scare:겁주다:x steel:강철:x tank:물탱크:n log:통나무:n
loud:시끄러운:x iron:다리미:n blind:눈이_먼:x boot:장화:n grab:움켜잡다:v rough:거친:x drag:끌다:v wrap:포장하다:v technique:기술:x twin:쌍둥이:n
charm:매력:x react:반응하다:x dare:감히_~하다:x motor:모터:x coal:석탄:x rail:난간:x laboratory:실험실:n champion:우승자:x pump:펌프:n flash:번쩍임:x
altogether:모두_합쳐:x burst:터지다:x delight:큰_기쁨:x entertain:즐겁게_하다:x forth:앞으로:x insist:우기다:x twist:비틀다:v yell:소리치다:x poet:시인:x
curious:궁금한:x boom:쾅:x tale:이야기:x fold:접다:v bin:쓰레기통:n shelter:대피소:x pipe:관:n airline:항공사:x bunch:송이:n hesitate:망설이다:x ocean:바다:n
carpet:양탄자:n comedy:희극:x chase:뒤쫓다:v innocent:죄_없는:x leap:껑충_뛰다:v stir:젓다:v empire:제국:x cough:기침하다:v exit:출구:n hunger:배고픔:x
shame:부끄러움:x steam:김:n cure:낫게_하다:x bow:절하다:v accent:말투:x dump:버리다:x faint:기절하다:x cotton:목화:n dive:다이빙하다:v pin:핀:n bitter:쓴:x
clip:클립:n cruel:잔인한:x lab:실험실:x nail:못:n melt:녹다:v spoil:상하다:x scratch:긁다:v gesture:몸짓:x whisper:속삭이다:v bang:쾅:x pole:막대:n tin:깡통:n
cliff:절벽:n tide:밀물과_썰물:x bounce:통통_튀다:v powder:가루:n mud:진흙:n whistle:호루라기:n bump:부딪치다:x bark:짖다:v awkward:어색한:x fascinate:마음을_사로잡다:x
gorgeous:아주_아름다운:x ambulance:구급차:n shave:면도하다:x sore:아픈:x pork:돼지고기:n bacon:베이컨:n sour:시큼한:x fright:깜짝_놀람:x aloud:소리_내어:x
announce:알리다:x bare:맨:x deserve:받을_만하다:x dirt:흙먼지:x embarrass:창피하게_하다:x exact:정확한:x forever:영원히:x forgive:용서하다:x fortunate:운이_좋은:x
humor:유머:x mess:엉망:x none:하나도_없음:x nor:~도_아니다:x prize:상:n pure:순수한:x rapid:빠른:x refuse:거절하다:x sort:종류:x stare:빤히_보다:x
theater:극장:n tiny:아주_작은:a unless:~하지_않으면:x upper:위쪽의:x purchase:사다:x route:길:x tough:힘든:x amaze:놀라게_하다:x label:이름표:n master:주인:x
relief:안심:x chip:감자칩:n swing:그네:n pitch:던지다:x crack:갈라진_틈:n ease:쉬움:x`

/** 이 섬 유닛의 사이트 워드 — 섬 6 에는 없다. */
export const STORY_ISLAND_SIGHT_TABLE = ''
/** 자주 쓰는 낱말 섬 6 몫 — 없다(목록은 섬 3~5). */
export const STORY_ISLAND_FREQUENT_TABLE = ''
/** 섬 6 활동에 싣지 않는 자주 쓰는 낱말 — 몫이 없어 비어 있다. */
export const STORY_ISLAND_FREQUENT_EXCLUDED: ReadonlySet<string> = new Set<string>()
/** 그림 아닌 자주 쓰는 낱말의 문장 — 몫이 없어 비어 있다. */
export const STORY_ISLAND_FREQUENT_SENTENCES: Readonly<Record<string, string>> = {}
