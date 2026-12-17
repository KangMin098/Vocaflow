import type { Unit } from './types'

// Original practice forms. Item categories and reading weights follow the local
// 2026 metadata. Parallel forms share scaffolds and are not independent evidence.
const kinds=['PURPOSE','MOOD','CLAIM','IMPLY','GIST','TOPIC','TITLE','CHART','FACT','NOTICE','NOTICE','GRAMMAR','VOCAB','BLANK','BLANK','BLANK','BLANK','IRRELEVANT','ORDER','ORDER','INSERT','INSERT','SUMMARY','X-TITLE','X-VOCAB','X-ORDER','X-REFER','X-FACT']
const weight=(n:number)=>[6,12,16,24,30,32,34,37,39,41].includes(n)?3:2
const circle=['①','②','③','④','⑤']
const seq=['A → B → C','B → C → A','C → A → B','B → A → C','C → B → A']
export function fullMock(seed:Unit,k:number):Unit{
 if(seed.id!==37||!Number.isInteger(k)||k<0||k>3)throw Error('mock_round')
 const items=seed.steps.slice(0,17).map((a,i)=>({...a,prompt:a.prompt+' ['+weight(i+1)+'점]'}))
 if(k===3){
  items[8]!.prompt='9번  공연 중 정전이 일어난 직접 원인을 손상된 물체와 함께 한국어로 적으세요. ['+weight(9)+'점]'
  items[8]!.why='폭풍이 전선을 손상시키고 그 결과 불이 꺼졌다. 전선 손상이나 케이블이 망가졌다는 뜻이면 인정한다. 폭풍만 쓴 답은 직접 원인인 전선 손상이 빠져 오답이다.'
 }
 if(k===1){
  items[12]!.prompt='13번  방송에서 언급한 세 무리 중 가장 먼저 오는 무리를 한국어로 적으세요. ['+weight(13)+'점]'
  items[12]!.why='말은 마지막이고 무용수는 악대 뒤를 따른다. 따라서 언급된 세 무리 중 악대가 가장 먼저 온다.'
  items[13]!.prompt='14번  예약을 취소한 손님들을 위해 미리 준비해 둔 식사는 모두 몇 개인가요? ['+weight(14)+'점]'
  items[13]!.why='취소한 손님 6명이 한 끼씩 주문했으므로 6개다. 24개는 예약을 유지한 손님들의 몫이다.'
 }
 const v=(a:string,b:string,c:string,d:string)=>[a,b,c,d][k]!
 const city=v('Bayfield','Stonebridge','Elm Point','Westmere')
 const object=v('a portable sound recorder','a digital microscope','an underwater camera','a pocket weather station')
 const project=v('oral history interviews','stream biodiversity surveys','tidal habitat mapping','neighborhood heat surveys')
 const month=v('April','June','August','October')
 const date=v('12','16','20','24')
 const site=v('the boat shed','the glasshouse','the coastal lab','the old mill')
 const site2=v('the town hall','the city library','the arts center','the public market')
 const event=v('a training day for interviewers','a microscope workshop','a marine photography class','a weather observation course')
 const extra=v('Recordings also picked up traffic from the street.','Pollen on the slides sometimes obscured the organisms.','Several promising images showed only a cloud of sand.','The metal case became hot before the readings stabilized.')
 const person=v('Ellen','Sofia','Maya','Helen')
 const friend=v('Jonas','David','Eric','Peter')
 const motif=v('a collection of harbor voices','a guide to tiny river creatures','a photographic atlas of the shore','a map of the hottest streets')
 function ask(body:string,prompt:string,correct:string,wrong:string[],why:string){
  const n=items.length+1
  const pos=(3*n+k*2+Math.floor(n/4))%5
  const choices=[...wrong];choices.splice(pos,0,correct)
  if(new Set(choices).size!==5)throw Error('mock_choices_'+n)
  items.push({text:'독해 '+n+'번 · '+kinds[n-18]+'\n'+body,prompt:prompt+' ['+weight(n)+'점]\n'+choices.map((c,i)=>circle[i]+' '+c).join('\n'),answer:String(pos+1),why:correct+' — '+why})
 }
 function locate(body:string,prompt:string,index:number,choices:string[],why:string){
  const n=items.length+1
  items.push({text:'독해 '+n+'번 · '+kinds[n-18]+'\n'+body,prompt:prompt+' ['+weight(n)+'점]\n'+choices.map((c,i)=>circle[i]+' '+c).join('\n'),answer:String(index+1),why})
 }
 const notice=v('ask members to volunteer as equipment mentors','ask members to lend equipment for one day','request permission to display earlier work','invite members to test a revised instruction sheet')
 const request=v('Could you work alongside a beginner for the first hour and demonstrate how to operate the equipment?','Could you let participants use your spare equipment for the day? We will insure it and return it that evening.','May we show your previous project at the entrance? We will credit you and take the display down that evening.','Would you try the new written guide on your own and mark any step that is difficult to follow?')
 ask(`Dear field club members,\nWhen you signed up last year, all we could offer was a borrowed table and one shared device. This spring, thanks to a grant from the town, we can finally host ${event} in ${city}. The event will introduce newcomers to ${project}. We have reserved a room for ${month} ${date}, and the number of places has already been fixed. Before we open the doors, we need one kind of help from our experienced members. ${request} If you can help, please reply by the end of this week. There is no need to fill out the general registration form. I will contact each of you separately to discuss the arrangements.\nWarm regards,\nThe field club coordinator`,
 '글을 쓴 주된 목적은?',notice,['announce a change in the annual fee','apologize for damage to a device','cancel an event for beginners','collect applications for a paid position'],'구체적인 요청과 이번 주까지의 회신 요구를 연결한다.')
 const mood=v('anxious → relieved','confident → dismayed','disappointed → delighted','impatient → embarrassed')
 const opening=v('Her hands shook. What if nothing had been saved? She had barely slept for fear of losing the work.','She smiled at the thought of the applause. Everything had gone perfectly and she expected to win first prize.','Her shoulders sagged. A note saying that the entries were closed had dashed her hopes of taking part.','She tapped her foot and glared at the clock. Why was the assistant taking so long to find her name?')
 const closing=v('The screen lit up. Every file was there, safely backed up. She let out the breath she had been holding.','The assistant pointed to an empty folder on the screen. Sofia had brought the wrong drive, and the deadline had passed. Her heart sank.','The message was for last year! Her own entry had just been accepted. She danced all the way down the corridor.','She noticed the sign on the door. She was at the wrong building. Blushing, she apologized for complaining.')
 ask(`${person} had spent three months preparing ${motif}. The first morning had been especially difficult. ${extra} Still, she had gone back to the site day after day. She had even persuaded a neighbor to join her on the longer trips. Now, standing at the registration desk with her bag at her feet, she looked past the assistant at the row of screens along the wall. ${opening} The assistant nodded politely, turned away and spoke to a colleague. Somewhere behind her a door slammed. For a moment she could hear only the hum of the air conditioner. Then the assistant turned back. ${closing}`,
 '등록대에서 기다리는 동안부터 마지막 장면까지의 심경 변화는?',mood,['bored → jealous','grateful → frightened','amused → angry','curious → indifferent'],opening+' → '+closing)
 const sitecase=v('The device recorded a ferry horn over the last few words of a story.','A child had to stand on a chair to reach the eyepiece.','A loose strap caught on a rock as the camera moved.','A metal bench in direct sunlight warmed the case of the instrument.')
 ask(`Instructors in ${project} often begin by showing the most successful result from a previous class. This can be inspiring, but it hides the work that made the result possible. During one of our earliest trials, for instance, a visitor noticed a problem that none of the regular staff had anticipated. ${sitecase} No amount of staring at our polished final exhibit would have revealed that problem or the decisions that followed it. A beginner needs to see how an experienced observer responds to an obstacle, not merely what the observer eventually produces. So the next time you design a demonstration, resist the urge to erase all the awkward moments. Leave one unsuccessful trial in the sequence, ask the group to diagnose the difficulty, and then demonstrate the adjustment. The lesson begins where a smooth presentation would normally end.`,
 '필자의 주장으로 가장 적절한 것은?','실패한 시도와 조정 과정을 시범에 포함해야 한다.',['완성품만 보여 주어 수업 시간을 줄여야 한다.','초보자에게 장비 사용을 금지해야 한다.','기술적 오류의 원인은 모두 학습자에게 있다.','전문가의 시범보다 완성품 전시를 우선해야 한다.'],'Leave one unsuccessful trial과 demonstrate the adjustment가 행동을 함께 요구한다.')
 const sense=v('interruptions','tiny differences in shape','motion in shallow water','brief changes in temperature')
 ask(`When a team in ${city} first introduced ${object}, the members celebrated the hundreds of new details it could capture. They wanted to study ${sense}. With so much information in front of them, it seemed that arguments about the quality of their observations would soon disappear. The opposite happened. Each member could now find an example that supported a favorite explanation. The group had never agreed on what would count as a representative observation, or even on how long to observe a single location. A senior member finally remarked that the team had “bought a bigger net without deciding what to fish for.” The device was working exactly as promised. What the members lacked was a question precise enough to tell them which parts of the flood of information deserved their attention and how to compare those parts fairly.`,
 '인용한 그물 비유가 뜻하는 바는?','자료 수집 능력만 늘고 선별 기준은 정하지 못했다.',['장비 고장으로 자료량이 줄었다.','구성원들이 동일한 설명에 합의했다.','기존 질문이 지나치게 구체적이었다.','관찰 장소를 모두 한 곳으로 통일했다.'],'그물은 수집 능력, 잡으려는 대상은 질문과 선별 기준이다.')
 const access=v('ferry workers whose shifts began before sunrise','families unable to pay for lab supplies','visitors who could not reach the rocky shore','residents of buildings without safe roof access')
 ask(`An invitation to take part in a public project may sound generous even when very few people can act on it. In ${city}, a project to produce ${motif} was advertised in every neighborhood. There was no entry test, and the organizers made a sincere effort to explain the work in ordinary language. Yet the first group was remarkably uniform. When volunteers contacted people who had stayed away, they heard from ${access}. These people knew about the project and were interested in it. What they lacked was a practical way to join. The organizers responded by adding several ways to contribute from home. The experience changed how they evaluated an invitation. Instead of counting how many addresses received a message, they began to ask which obstacles would still prevent a willing reader from making a contribution.`,
 '글의 요지로 가장 적절한 것은?','참여 확대에는 홍보뿐 아니라 실제 참여 장벽을 줄이는 일이 필요하다.',['안내문을 많이 보내면 참여자 구성이 자동으로 다양해진다.','지원 자격 시험을 의무화해야 한다.','가정에서 참여하면 자료의 질이 떨어진다.','참여하지 않는 주된 이유는 주제에 대한 무관심이다.'],'관심이 있어도 참여하기 어려운 집단에 재택 참여 방식을 제공했다.')
 const unit=v('a pause between sentences','the outline of a small organism','the shadow of a moving fish','a rapid drop in the evening air temperature')
 ask(`A novice asked to observe ${unit} is likely to focus on the most striking example available. An experienced observer may instead choose an example that looks quite ordinary. The difference is not that training has made the expert less sensitive to unusual events. Rather, an ordinary case supplies a reference against which the unusual one can be interpreted. During a course on ${project}, students were given a set of remarkable observations and asked to explain what made them remarkable. Few could do so without asking what normally happened at the same place. A second group received a series of routine observations first. Its members could describe not just what was different but how far the unusual case departed from the expected range. The supposedly dull material had supplied the scale that gave the surprising material its meaning.`,
 '글의 주제로 가장 적절한 것은?','ordinary cases as a baseline for interpreting unusual observations',['the financial cost of a field course','the loss of curiosity after professional training','how to eliminate unusual cases from a collection','the value of replacing observation with intuition'],'평범한 자료가 특이한 사례를 해석하는 기준을 제공한다.')
 ask(`Every exhibit in ${site} had once carried a short label written by a specialist. The labels identified the equipment and explained how each observation had been made. When visitors asked what had gone wrong during the project, the guides had to rely on their own memories. The staff decided to try a different kind of label. Beside ${object} they placed an account of a difficult morning in the field. ${sitecase} The account ended just before the team chose a response. Visitors were invited to write down what they would do next and then lift a panel to see the actual decision. Instead of trying to remember a list of technical terms, families began debating the costs of different solutions. The device had not changed, yet it had become the starting point of an argument rather than the end point of an explanation.`,
 '가장 적절한 제목은?','A Label That Lets Visitors Decide',['Why Museum Equipment Must Be Sold','How to Memorize Every Technical Term','The End of Public Interest in Exhibits','Why Visitors Should Never Question Specialists'],'결정을 숨기고 관람자가 먼저 해결 방안을 제시하도록 했다.')
 const vals=[12+2*k,24-k,18+k,30+3*k,7+k]
 const names=['North','South','East','West','Central']
 ask(`Field course registrations in ${city} · ${month}\nCenter | Number of students\n${names.map((n,i)=>n+' | '+vals[i]).join('\n')}\nThe figures show completed registrations for ${event}. Each student selected exactly one center. People on the waiting list were not included. The same fee was charged at all five sites. Registrations were counted at the end of the month, after the last opportunity to transfer between centers. A student who changed sites appears only in the final center. The figures do not show how many people attended on the day.`,
 '표와 설명에 일치하는 것은?','West의 등록 인원이 다섯 곳 중 가장 많다.',['Central의 등록 수가 East보다 크다.','North의 등록 수가 South보다 많다.','대기자가 등록 통계에 포함되었다.','센터를 바꾼 학생은 두 번 집계했다.'],'West는 '+vals[3]+'명으로 최댓값이다. 등록과 실제 출석은 구분한다.')
 const profession=v('a radio producer','a laboratory technician','a wildlife photographer','a weather reporter')
 ask(`${person} Vale, a fictional pioneer in community science, grew up in a small farming village and moved to ${city} at the age of nineteen. She first worked as ${profession}. While helping at a youth center on weekends, she discovered how difficult it was for young people to borrow equipment for ${project}. At thirty, she used her savings to open a lending room above a bakery. The room was open only on Saturdays during its first year. Later, a donation from a local foundation allowed her to hire an assistant and extend the opening hours. She retired from daily management at fifty but continued to run a free summer course for new volunteers. Her first book was published three years after she retired.`,
 '가상 인물에 대한 내용과 일치하지 않는 것은?','첫 책을 일상 운영에서 은퇴하기 전에 출간했다.',['열아홉 살에 '+city+'로 이사했다.','주말에 청소년 시설에서 봉사했다.','서른 살에 대여 공간을 열었다.','첫해에는 토요일에만 대여 공간을 열었다.'],'첫 책은 은퇴 3년 후 출간됐다.')
 ask(`Community Workshop · ${city}\nJoin us for ${event} on ${month} ${date}. The doors at ${site} open at nine in the morning. The first session begins thirty minutes later. Participants must be at least fifteen years old. All equipment is supplied, but you must bring your own lunch. To register, send an email with your name and a contact number. Applications by telephone will not be accepted. If you need to cancel, please let us know at least two days before the event so that we can offer your place to someone else.`,
 '참가 안내와 일치하는 것은?','첫 수업은 오전 9시 30분에 시작한다.',['14세도 참가할 수 있다.','참가자가 장비를 준비해야 한다.','점심이 제공된다.','전화로도 신청할 수 있다.'],'오전 9시 개장 후 30분 뒤에 시작한다.')
 ask(`Young Researchers Exhibition · Call for Entries\nOur annual exhibition will be held at ${site2}. We welcome projects on ${project} from teams of two to four students. Each team may submit one entry. A description of no more than two hundred words must accompany the work. Please upload both files by noon on ${month} ${date}. Do not include the name of your school in the description. Selected teams will be notified by email within a week. Although entry is free, travel expenses must be covered by the teams themselves.`,
 '출품 규정에 어긋나는 행동은?','설명문에 학교 이름을 쓴다.',['두 명이 한 팀으로 참가한다.','한 팀이 한 작품을 제출한다.','설명문을 200단어로 작성한다.','참가 팀이 교통비를 부담한다.'],'Do not include가 학교 이름 표기를 금지한다.')
 const nums=['①','②','③','④','⑤']
 const grammar=k+1
 const pairs=[['reveals','reveal'],['share','shares'],['needs','need'],['were','was'],['belongs','belong']]
 const verb=(i:number)=>nums[i]+pairs[i]![i===grammar?1:0]!
 locate(`A close look at the history of ${project} ${verb(0)} how much researchers depend on people outside their own field. In ${city}, for example, the leaders of two neighborhood groups ${verb(1)} a collection of notebooks with visiting students every year. Each of these notebooks ${verb(2)} a short introduction because the symbols used by the original writers have changed over time. Several of the earliest records ${verb(3)} nearly lost when a building was sold. Today the collection ${verb(4)} to a public trust. Its members are determined to keep the material available to future generations without allowing the fragile paper to suffer further damage. For this reason, most visitors now consult digital copies, while the original notebooks remain in a room with carefully controlled lighting and humidity.`,
 '현재 또는 과거 시제를 그대로 두고 주어와 수가 일치하지 않는 동사를 고르세요.',grammar,nums.map((_,i)=>verb(i).slice(1)),['look','leaders','Each','records','collection'][grammar]+'에 맞춰 '+pairs[grammar]![0]+'로 고친다.')
 const lex=k
 const terms=[['visible','invisible'],['include','exclude'],['clear','obscure'],['kept','discarded'],['useful','useless']]
 const word=(i:number)=>nums[i]+terms[i]![i===lex?1:0]!
 locate(`The editors of ${motif} wanted readers to see exactly how they had reached each conclusion. Their rule was simple: every stage in the process must be ${word(0)} to the public, so that anyone could inspect it. They decided to ${word(1)} every observation in the online appendix, leaving none out. They also gave each symbol a ${word(2)} definition that even a newcomer could readily understand. When two observers disagreed, both accounts were ${word(3)} in the permanent record, where they can still be consulted today. Such a record is especially ${word(4)} to anyone trying to reconstruct an argument. A visitor can compare the alternatives and see why one interpretation won support. Without that access, a neat conclusion on a printed page would tell us very little about the uncertainty that surrounded its birth.`,
 '글의 일관된 기록 원칙에 비추어 문맥상 부적절한 낱말은?',lex,nums.map((_,i)=>word(i).slice(1)),['누구나 볼 수 있어야 한다.','한 건도 빠뜨리지 않는다.','초보자도 쉽게 이해한다.','두 기록 모두 지금도 열람할 수 있다.'][lex]+' '+terms[lex]![0]+'로 바꿔야 한다.')
 const intros=[
  `A visitor to ${site} noticed that some of the entries in the record of ${project} had been crossed out. She assumed the team had been careless. The coordinator offered a different explanation. On each trip, two people had independently recorded the same event. They were not allowed to compare notes until both had signed their sheets. Only then did they sit down to discuss any differences.`,
  `For years, ${city} paid a small bonus for every observation added to its community archive. The archive grew quickly, and a graph showing that growth was displayed at the entrance to ${site2}. Yet researchers consulting the archive complained that it was becoming less useful. Most of the new entries came from places that were easy to reach. Some difficult locations had not been visited for months.`,
  `When a new group begins work on ${motif}, the most confident member often volunteers to handle ${object}. At first this arrangement seems sensible. Work proceeds rapidly, and very few observations have to be repeated. But when the experienced operator is absent, the rest of the group may discover that nobody else can even set up the device correctly.`,
  `A report on ${project} showed what appeared to be a sudden increase in the number of recorded events in ${month}. The result attracted considerable attention until a student read the notes at the back of the report. At the beginning of that very month, observers had started visiting the site twice a day rather than once. The equipment, however, had remained the same.`
 ]
 const ends=[
  `A correction was entered only when both could account for the original difference. The earlier wording remained legible, and a reason for the change was written in the margin. A clean copy would have concealed precisely the evidence that the visitor needed in order to judge the reliability of the record. In this setting, a visible correction could be a sign of ___ rather than neglect.`,
  `The arrangement rewarded people for choosing familiar ground, since a short trip could produce several entries in the time needed for a single remote visit. There was no evidence that anyone had invented a result. The problem lay in the choice of what to reward. In effect, the town had mistaken ___ for the broad coverage that researchers needed.`,
  `The coordinator therefore introduced a rotation. Each member had to operate the device while a partner explained the procedure without touching the controls. Output fell temporarily, but the group no longer had to cancel an entire day when one person was ill. The early loss of speed had purchased ___, a resource whose value became clear only when the routine was interrupted.`,
  `Even if conditions had not changed at all, the revised schedule would have provided more opportunities to notice an event. Before concluding that the underlying process had accelerated, the student suggested comparing equal periods with the same number of visits. Her proposal illustrates why a record of change must be interpreted in light of ___.`
 ]
 const solutions=['careful verification','the sheer number of entries','the ability to share a specialized task','the way the observations were collected']
 const reasons=['두 관찰자가 차이의 원인을 확인한 뒤 수정 내역을 남긴다.','방문하기 편한 장소의 기록 수는 늘었지만 범위는 좁다.','교대 훈련으로 특정인의 부재에도 활동을 이어 갈 수 있다.','관찰 횟수가 달라져 기록된 건수만으로 실제 변화를 알 수 없다.']
 for(let j=0;j<4;j++){
  const x=(j+k)%4
  const distractors=[
   ['deliberate concealment','careless copying','a ban on discussion','the destruction of original notes'],
   ['the number of distinct regions visited','a decline in public participation','the cost of forged reports','a reduction in travel time at remote sites'],
   ['permanent reliance on one expert','the immediate maximum output','freedom from all technical procedures','the elimination of teamwork'],
   ['the personal fame of the writer','the price paid for the equipment','the order of the chapters','the number of copies sold']
  ]
  ask(intros[x]+' '+ends[x],'빈칸에 들어갈 말로 가장 적절한 것은?',solutions[x]!,distractors[x]!,reasons[x]!)
 }
 const unrelated=v('The bakery next door offers free bread to anyone who buys three cakes.','A football league in a distant country adopted new rules about player transfers.','My grandfather prefers blue curtains in his bedroom because they match his quilt.','A recent cookbook devotes six pages to the preparation of tomato soup.')
 const flow=['Before going out to the site, students first examined a set of records from the previous year.','They marked every unfamiliar symbol in these records and wrote a question beside it.','They then put those questions to the volunteers who had originally used the symbols.','The answers helped the group prepare a shared glossary for its own notebooks.']
 const odd=(k+1)%5
 flow.splice(odd,0,unrelated)
 locate(`A class in ${city} learned how to avoid confusion when several observers contribute to a single account of ${project}. The teacher began by pointing out that the same mark can mean different things to different people. `+flow.map((s,i)=>nums[i]+s).join(' ')+' With this list of agreed meanings, even a newcomer could read a note written by someone on another team. It also became much easier to identify a genuine disagreement about what had happened, rather than a difference in the way it had been described.',
 '본문에서 ①~⑤로 표시한 문장 중 전체 흐름과 관계없는 것은?',odd,flow,'공동 기호와 용어를 명확히 하는 과정에서 벗어나는 문장은 “'+unrelated+'”이다.')
 function order(start:string,paragraphs:string[],turn:number,why:string){
  const label=seq[turn]!.split(' → ')
  const pieces=['A','B','C'].map(s=>'('+s+') '+paragraphs[label.indexOf(s)])
  const displayed=[start,...pieces].join('\n')
  locate(displayed,items.length===42&&k===1?'각 문단의 요일과 사건을 근거로 도입 뒤의 세 부분을 시간 순서대로 배열한 것은?':'도입 문단 뒤에 이어질 세 부분의 순서는?',turn,seq,seq[turn]+' · '+why)
  return displayed
 }
 order(`When classes first visited ${site}, they were handed a single sheet of instructions explaining how to use ${object}. A beginner often spent half the session looking for the right line.`,
 [`To solve this problem, an instructor cut the sheet into a set of small cards. Each card contained just one action and a drawing of the part of the device involved in that action.`,
 'The cards solved the search problem, but they introduced another one. Students sometimes picked them up in the wrong order and attempted a later operation before completing an earlier one.',
 'Once this new difficulty became clear, the instructor connected the cards with a ring and numbered them. The sequence was now fixed, yet a student could still look at one operation at a time.'],(k+2)%5,'한 장을 카드로 나눈 뒤 순서 혼란이 생기고 마지막에 고리와 번호를 쓴다.')
 order(`The first attempt to display ${motif} in a public square attracted little attention. An observer decided to follow the route people took through the square instead of asking them to rate the exhibit.`,
 ['Her observations revealed that most pedestrians approached from behind the display. The photographs and captions faced a quiet wall, where very few people had any reason to walk.',
 'Acting on that discovery, the staff turned the panels around. This time people stopped to read, but their presence blocked the narrowest section of the path, forcing others into the road.',
 'To relieve the resulting congestion, the staff finally moved the panels into a nearby recess. The new site remained visible from the main approach while leaving room for people who simply wanted to pass.'],(k+4)%5,'접근 방향 발견, 패널 회전과 혼잡 발생, 혼잡 해결의 순서다.')
 function insertion(sentence:string,pieces:string[],pos:number,why:string){
  const lines=pieces.map((s,i)=>s+(i===5?'':' '+nums[i])).join(' ')
  locate('Insert · '+sentence+'\n'+lines,'제시된 문장이 들어갈 가장 적절한 위치는?',pos,['위치 1','위치 2','위치 3','위치 4','위치 5'],why)
 }
 const pairA=['There was just one exception to this rule.','That exception was the final evening visit, when two trained adults had to be present for safety reasons.']
 const leadA=['A detailed schedule for the observation course was posted at the entrance to '+site+'.','Several students had asked how the visits would be supervised.','The question mattered because trained staff were available for only a few hours each week.']
 const tailA=['An adult assigned to this visit also had to carry a radio.','The organizers made sure that both supervisors knew how to contact the office.','They hoped the additional precautions would make it possible to continue the course during the darker months.']
 insertion(pairA[0]!,[...leadA.slice(0,k),'The rule was that one adult would accompany each group on every visit.',pairA[1]!,...tailA.slice(0,3-k),'The arrangement was explained to all participants before the first trip.'],k,'this rule이 성인 한 명 규칙을 받고 That exception이 예외의 구체적인 내용을 밝힌다.')
 const pos=3-k
 const leadB=['For a long time, the team in '+city+' kept all of its observations in a single notebook.','Students in different locations often had to wait several days before they could consult a particular entry.','They wanted to be able to compare their work without carrying the original record from one site to another.']
 const tailB=['A pupil could enlarge a small mark on the screen without touching the paper.','Several groups could now use the same page at the same time.','The original book remained in the archive, where it was protected from further wear.']
 insertion('The second was a digital copy of every page.',[...leadB.slice(0,pos),'The team prepared two resources. The first was a printed index of dates and places.','This electronic version allowed students to inspect the handwriting from home.',...tailB.slice(0,3-pos),'The project became part of the course on '+project+'.'],pos,'The first와 The second가 두 자료를 열거하고 This electronic version은 디지털 사본을 가리킨다.')
 ask(`When the organizers of ${event} asked participants to evaluate their progress, those who had watched an expert work gave themselves the highest scores. Everything the expert did looked familiar, and they could recognize each step as soon as it began. A second group had attempted the procedure without guidance and made several mistakes. Its members felt considerably less confident. The next morning, however, everyone was asked to perform the same procedure alone. Students from the second group were more likely to remember the order of the steps. They had already discovered where they tended to go wrong and had developed ways to recover. The first group had practiced recognizing a correct sequence but had never been required to produce it.\nSummary · The group with greater initial (A) showed weaker independent (B).`,
 '요약문의 두 빈칸에 알맞은 조합은?','confidence — performance',['accuracy — motivation','doubt — recognition','experience — attention','confusion — preparation'],'자기평가가 높았던 관찰 집단이 독립 수행에서는 순서를 덜 기억했다.')
 const article=`For a long time, the public archive in ${city} had a simple policy. Anyone who wished to contribute to ${project} could submit a record, but only the clearest and most complete examples would be made available to visitors. The aim was to spare inexperienced readers the frustration of dealing with incomplete or contradictory evidence. Staff members carefully removed any material that might distract attention from the main findings.\nOne afternoon a group of teachers asked to see what had been left out. A box of rejected records was brought down from a high shelf. Inside it they found a set of observations made on the same day by three people standing only a few meters apart. The differences between the accounts raised a question about the influence of the observer's position. Another folder showed how a change in the equipment had altered what the team could detect. In a third, a series of blank spaces revealed the hours during which no observer had been present.\nThe teachers proposed a new exhibition. They would present one accepted record beside a selection of rejected alternatives and invite visitors to work out why one had been preferred. The point was not to pretend that all accounts were equally reliable. It was to make the process of judging reliability available for examination. A collection that displayed only the final result could teach people what a team had concluded. By showing the alternatives as well, the archive could also teach them how to question a conclusion responsibly.`
 ask(article,'장문에 가장 적절한 제목은?','Learning to Judge Evidence by Seeing What Was Left Out',['The Best Way to Keep Visitors Away','Why All Reports Deserve Equal Trust','Replacing Teachers with Recording Devices','How to Increase the Number of Observation Sites'],'제외 자료와 채택 자료를 비교해 신뢰도 판단 과정을 배운다.')
 const vocab=[['clearest','vaguest'],['inexperienced','novice'],['removed','introduced'],['rejected records','accepted records'],['responsibly','recklessly']]
 const flipped=k===0?0:k+1
 let altered=article
 vocab.forEach(([s,b],i)=>{altered=altered.replace(s!,nums[i]!+(flipped===i?b!:s!))})
 locate(altered,'41번 원문과 비교해 반대 의미로 바뀐 표현을 고르세요.',flipped,vocab.map(([s,b],i)=>(i===flipped?b:s)!), '원문의 '+vocab[flipped]![0]+' 대신 '+vocab[flipped]![1]+' 표현을 사용해 의미가 반대로 바뀌었다.')
 const first=`At the end of the term, ${person} and ${friend} were asked to prepare a small display for the community festival at ${site2}. They chose to tell the story of a project on ${project}. The display was due to open on Saturday morning, and they had only three days to get everything ready. They agreed to divide the work. ${person} would design the panels, while ${friend} would speak to the original contributors and collect their comments.`
 const story=[
   `On Wednesday afternoon, ${friend} called each contributor. The last person he reached was an elderly neighbor who had worked on the project from the beginning. During the call the neighbor mentioned a small wooden box of early notes that had never been shown in public. He invited the two students to come and look at it the following morning.`,
   `On Thursday morning, the students visited the neighbor and opened the wooden box. Among the papers was a sketch of ${object}. A handwritten note explained how a simple adjustment had made the device easier to use. The students asked if they could borrow the sketch for the festival. The neighbor agreed on condition that it be protected from direct sunlight.`,
   `On Friday evening, the students placed the sketch inside a covered case and mounted a copy on the wall. When the doors opened the following morning, the elderly neighbor was the first visitor. He smiled at the copy and then bent down to read the label on the case. It thanked all the people whose early experiments had made the project possible.`]
 const displayedStory=order(first,
  story,(k+1)%5,'수요일 통화에서 초대받고, 목요일에 자료를 빌린 다음 금요일에 전시를 준비한다.'+(k===1?' C의 초대가 A의 방문으로 이어지고, A에서 대여를 허락받은 스케치가 B에서 전시된다.':''))
 const pronoun=v('he reached','He invited','it be protected','He smiled')
 const referent=v(friend,'the elderly neighbor','the sketch','the elderly neighbor')
 const full='43번과 같은 문단 기호 순서로 제시합니다.\n'+displayedStory
 ask(full.replace(pronoun,'【'+pronoun+'】'),'표시한 구절의 첫 대명사가 가리키는 대상은?',referent,
  [person,friend,'the elderly neighbor','the sketch','the case','the festival'].filter(s=>s!==referent).slice(0,4),
  ['전화를 건 학생이 연락한 마지막 사람이 이웃이다.','학생들을 집으로 초대한 사람은 노트를 소장한 이웃이다.','직사광선으로부터 보호해야 빌릴 수 있는 것은 스케치다.','첫 방문객인 이웃이 복사본을 보고 웃는다.'][k]!)
 ask(full,'이야기의 내용과 일치하는 것은?',v('The students planned to open the display on Saturday.','The neighbor had worked on the project from the beginning.','The sketch came with a note about an adjustment.','The students put a copy on the wall.'),
  ['The students had a month to prepare.','The box held only printed photographs.','The owner insisted on exposing the original to sunlight.','The two students were forbidden to borrow the sketch.'],'준비 기간은 사흘이었고 이웃은 햇빛을 피하는 조건으로 스케치를 빌려 주었다.')
 if(items.length!==45||items.filter(t=>t.audio).length!==17) throw Error('mock_shape')
 return {...seed,goal:'자체 모의 45문항에서 청취와 독해의 근거를 찾아 답한다.',
  teach:'자체 모의 100점. 0~20분은 듣기 1~17번, 20~35분은 독해 18~30번, 35~55분은 31~40번, 55~70분은 장문 41~45번이다. 44·45번까지 같은 시험지에서 푼다. 청취는 단답, 독해는 선택 번호로 답한다. 듣기 사이에는 기록 시간 15초를 둔다. 배점은 각 발문 끝에 표시했다. 회차 간 문장틀이 겹쳐 첫 시도 비교에는 한 회차만 사용한다.',
  steps:items.slice(0,43),a:items[43]!,b:items[44]!,follow:'청취 37점과 독해 63점을 분리한다. 음질 문제는 미측정으로 표시한다. 실제 방송 길이와 난도, 문항 간 독립성이 검증되기 전 공식 점수와 비교하지 않는다.'}
}
