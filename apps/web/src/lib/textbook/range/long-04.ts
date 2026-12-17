import type {Unit} from './types'

type Task=Unit['a']
const insert=(text:string,sentence:string,answer:number,why:string):Task=>({
 text,prompt:'제시한 문장을 넣었을 때 앞뒤의 지시 관계가 모두 이어지는 위치를 고르세요. ①~⑤ 중 번호만 쓰세요.\n'+sentence,answer:String(answer),why
})
const order=(text:string,answer:string,why:string):Task=>({
 text,prompt:'도입부 뒤에 이어질 세 문단의 순서를 A, B, C 기호로 쓰세요. 각 기호는 한 번만 사용하세요.',answer,why
})
const refer=(text:string,term:string,options:string[],answer:number,why:string):Task=>({
 text,prompt:'본문의 지시 표현 “'+term+'”에 해당하는 내용을 가장 정확히 풀어 쓴 보기를 고르세요. 번호만 쓰세요.\n'+options.map((s,i)=>'①②③④⑤'[i]+' '+s).join('\n'),answer:String(answer),why
})
const section=(title:string,goal:string,teach:string,tasks:[Task,Task,Task,Task],follow:string):Unit=>({
 id:29,title,goal,teach,steps:tasks.slice(0,2),a:tasks[2],b:tasks[3],follow
})

export function long04():Unit[]{
 return [
 section('04 · 앞에서 받아 뒤로 넘기는 문장','삽입문에 이미 알려진 대상과 처음 등장하는 정보를 구분해 앞뒤 두 경계를 검증한다.',
 '시범 “A bell rang. The delay worried us.” 사이에 “Its echo came several seconds later.”를 넣는다. Its는 종을 받고 several seconds later는 뒤 문장의 지연을 설명한다. 앞 문장에 맞아도 뒤의 지연을 설명하지 못하는 문장은 제외한다.',[
 insert(`Visitors to a temporary exhibition of handwritten music at a neighborhood gallery were invited to follow a performance by reading the score projected above the players. ① Even experienced readers occasionally lost their place when the musicians repeated a passage without warning. ② A small lamp on the conductor's desk now sends a signal whenever she presses a switch with her foot. ③ The operator uses this number to select the correct page, even if the musicians have unexpectedly returned to an earlier movement. ④ From the audience, the transition looks as effortless as turning a sheet of paper. ⑤ Behind the curtain, however, the operator must remain alert to every signal, since the musicians are free to depart from the sequence established during the final rehearsal.`,
 'Each signal displays the required page number on a screen backstage.',3,
 '③ 앞에서 신호를 소개하고 삽입문이 그 신호로 쪽 번호를 보여 준 뒤 this number로 이어진다. ①·②에는 신호가 아직 없고 ④·⑤는 번호를 이미 사용한 뒤다.'),
 insert(`A baker who wishes to reproduce a loaf described in a family notebook from a previous generation encounters an unexpected obstacle when measuring the flour. ① The very same cup, filled by different hands, may contain quite different amounts of flour. ② Someone who pushes it deep into a sack packs the flour more tightly than someone who gently spoons flour into it. ③ Both cooks can honestly claim to have followed the written directions. ④ To recover the texture she remembers, the baker may have to watch an older relative preparing the dough and pay particular attention to the movement of the wrist. ⑤ What looks like a complete recipe on paper may thus depend on a physical gesture that its original author never thought necessary to describe.`,
 'The recipe specifies a cup as the measuring unit.',1,
 '①에서 계량 문제를 컵이라는 단위로 구체화해야 바로 뒤의 The very same cup이 성립한다. ② 이후는 컵을 이미 특정한 뒤이며 손의 움직임을 설명하는 흐름도 끊긴다.'),
 insert(`When a coastal village decided to restore a footpath along the cliffs, the oldest available map of the village seemed to offer a straightforward solution. ① Its dotted line ran from the harbor to a lighthouse without crossing any private garden. ② Several residents who remembered taking the path as children were nevertheless convinced that it had passed through an orchard. ③ To settle the disagreement, a surveyor examined the instructions originally issued to the people who drew the map. ④ Under that convention, a path through an orchard could disappear from the drawing while a proposed route along the shore appeared in its place. ⑤ The surveyor therefore asked to see the records of the meeting at which the village had first discussed moving the path.`,
 'Those instructions told them to favor planned routes over existing ones.',4,
 'Those instructions와 them은 ④ 앞의 작성 지침과 지도 제작자들을 받는다. 새로 제시한 계획 노선 우선 원칙이 뒤의 that convention이다. ①~③에는 지침이 없고 ⑤는 원칙의 적용 뒤다.'),
 insert(`For a documentary about a city at dawn, I recorded the sounds of a street market from the balcony of an empty apartment above the market. ① Listening to the recording at home, I noticed a faint whistle that returned whenever the vegetable sellers began moving their wooden stands. ② Knowing its source changed what I wanted the audience to hear. ③ I had originally planned to remove the whistle because it interrupted the conversations that interested me most. ④ Instead, I allowed it to continue over a close view of the wheels, giving a mechanical detail the sort of attention usually reserved for a human voice. ⑤ A sound I had considered a distraction ended up determining where I pointed the camera on my next visit.`,
 'I traced that whistle to the wheels beneath the stands.',2,
 '② 앞에 등장한 휘파람 같은 소리의 출처가 바퀴라는 사실을 삽입문에서 알아낸다. ①에는 아직 이 소리가 없고 ③ 이후라면 출처를 알아낸 일이 Knowing its source보다 늦게 나온다.')
 ],'지시어 위에 선행 대상을 쓰고 뒤 문장의 첫 명사구에는 새 정보가 어디서 도입됐는지 표시한다. 한쪽 근거만 맞으면 가장 가까운 다른 위치와 대조한다.'),
 section('05 · 결과가 원인을 요구하는 문단','각 문단이 전제하는 사건을 찾아 원인·발견·대응의 순서로 재구성한다.',
 '시범 “The lock jammed. A locksmith removed it. The door could finally open.” 마지막 결과의 조건은 자물쇠 제거이고 it의 대상은 고장 난 자물쇠다. 마지막 문단부터 필요한 조건을 거슬러 올라간다.',[
 order(`A theater director asked a carpenter to build a table that would appear perfectly ordinary until an actor placed a letter on it. At that moment the letter had to vanish without anyone touching it.
(A) To conceal the opening revealed by the light, the carpenter covered the surface with a cloth bearing a pattern of dark squares. A cut along the edge of one square became almost invisible from the seats.
(B) With the cut successfully hidden, the actor could finally rehearse the disappearance. She discovered that a stiff envelope slid through much more easily than the thin sheet she had originally intended to use.
(C) The carpenter began by cutting a narrow slot in the tabletop. Unfortunately, a beam from the stage lights made its pale wooden edges shine.`,
 'C → A → B','C에서 낸 홈에 빛이 비쳐 A의 가릴 대상이 생긴다. A의 천에 낸 절개선을 숨겨야 B에서 연습할 수 있다. B를 A보다 먼저 두면 천의 절개선이 아직 없다.'),
 order(`A neighborhood newspaper invited readers to supply memories of shops that had disappeared from the main street. The editor hoped to arrange the resulting stories beneath a single drawing of the street.
(A) As the letters arrived, she encountered an apparent contradiction. Several readers placed a bicycle shop at the very address where others remembered buying flowers after school.
(B) Armed with this sequence of tenants, the editor abandoned her original plan. She commissioned a series of transparent drawings that readers could lay over one another to watch the street change.
(C) To investigate the conflicting accounts, she consulted a property register. It revealed that the flower seller had rented the building immediately after the bicycle mechanic retired and had remained there for decades.`,
 'A → C → B','A의 상충하는 기억 때문에 C에서 대장을 확인한다. C가 세입자의 순서를 밝힌 뒤에야 B의 this sequence of tenants를 이해할 수 있다. B부터 두면 구상 변경의 근거가 사라진다.'),
 order(`While studying a collection of traditional songs, a musician noticed that a melody familiar from childhood ended abruptly in the printed edition. She wondered whether a page had fallen out before the book went to press.
(A) The answer on the recording prompted her to revisit the printed edition. In the margin beside the final note, she found a tiny drawing of an ear that she had previously mistaken for a stain.
(B) Before looking for a missing page, she borrowed a recording made at a village celebration. The singer stopped at exactly the point where the printed music ended.
(C) Into the sudden silence came an answer from the entire crowd. The familiar ending belonged to the listeners, whose voices the editor had apparently expected a performer to invite.`,
 'B → C → A','B에서 노래가 멎어 C의 갑작스러운 정적이 생기고 청중이 응답한다. A는 녹음 속 응답을 듣고 책으로 돌아간 단계이므로 B 바로 뒤에 A를 놓을 수 없다.'),
 order(`An engineer designing a folding shelter for a traveling book fair was delighted by how little space the folded structure occupied. The real difficulty emerged when volunteers tried to put it up on a windy field.
(A) When the revised frame was ready, the volunteers returned to the field and raised the shelter without difficulty. The engineer then added a drawing of the new joint to the assembly instructions.
(B) To make such independent assembly possible, the engineer designed a joint that held each pole upright as soon as its base was attached to the floor.
(C) Each volunteer had to hold a pole steady while another person connected it to the roof. The group wanted a way to install each pole without waiting for a partner.`,
 'C → B → A','C에서 혼자 기둥을 세우려는 요구가 나오고 B가 such independent assembly를 가능하게 하는 연결부를 설계한다. A의 바뀐 틀과 새 연결부는 B보다 앞설 수 없다.')
 ],'먼저 읽은 순서를 가리고 문단마다 필요한 앞 사건을 하나씩 적는다. 오답 배열의 첫 연결에서 아직 등장하지 않은 대상을 찾아 설명하게 한다.'),
 section('06 · 한 표현에 묶인 앞 이야기','지시 표현의 범위가 단일 사물인지 사건이나 판단 전체인지 구분한다.',
 '시범 “Mira locked the gate and left the key inside. This mistake cost her an hour.” 실수는 열쇠라는 사물 하나가 아니다. 문을 잠그고 열쇠를 안에 둔 행동을 함께 넣어야 뒤 문장의 시간 손실이 설명된다.',[
 refer(`At a workshop on public speaking, I invited a student to describe an unfamiliar object hidden inside a paper bag. Her classmates could ask questions, but she was forbidden to name the object or mention its usual purpose. She began by describing its curved surface and the row of small holes along one edge. An impatient listener immediately asked whether the object belonged in a kitchen. Instead of replying, the speaker asked him to explain which feature had suggested a connection with cooking. This reversal transformed the conversation. The class began examining the assumptions behind its questions, and the object itself remained in the bag long after everyone had correctly guessed that it was a kitchen tool. By then, identifying it seemed almost beside the point.`,
 'This reversal',['The student described the shape without giving the name.','A listener interrupted the description to suggest a kitchen.','The class identified the tool while it was still hidden.','The speaker asked the questioner to justify his own suggestion.','The teacher allowed the audience to see the object.'],4,
 '질문을 받던 학생이 도리어 질문자에게 추론의 근거를 묻는 역할 전환이다. 외형 설명과 청중의 첫 질문은 전환 전의 일이다. 정체를 맞힌 것은 결과이며 물건은 계속 봉투 안에 있었다.'),
 refer(`The residents of an apartment building were given a choice between planting trees in the courtyard and installing a covered area for bicycles. At the meeting, a gardener suggested that the trees could eventually provide enough shade for both people and bicycles. A parent pointed out that shade would offer little protection against winter rain. The chair then asked everyone to imagine a shelter with a roof strong enough to support a garden. This possibility had been missing from the original ballot, which allowed residents to mark only one of the competing proposals. Rather than announcing a winner that evening, the chair invited a builder to the next meeting to discuss how much weight such a roof could safely carry and what the necessary supports might cost.`,
 'This possibility',['Planting trees to shade bicycles without building a roof','Combining bicycle storage with a garden on the roof','Choosing a winner without consulting a builder','Moving bicycles indoors throughout the winter','Replacing the proposed garden with a larger courtyard'],2,
 '자전거 보관소 지붕에 정원을 조성해 두 요구를 결합하는 구상이다. 나무 그늘만 이용하는 앞선 제안은 겨울비 문제를 남긴다. 즉시 승자를 정하지 않았고 실내 이동이나 마당 확장도 제안하지 않았다.'),
 refer(`A travel writer described her first night in a mountain village as an encounter with absolute silence. Reading the published account years later, she found the description difficult to reconcile with the diary she had kept during the trip. Its pages mentioned a dog barking across the valley, the steady rhythm of a distant mill, and water rushing beneath the floor of the guesthouse. None of those sounds had disturbed her sleep. She had apparently mistaken the absence of irritation for the absence of noise. That distinction became important when she returned to write about a proposed railway through the valley. Simply measuring how loud the trains would be could scarcely reveal how the people living beside the tracks would experience their arrival each morning.`,
 'That distinction',['The contrast between a diary and a published book as physical objects','The difference between loud trains and quiet trains','The contrast between hearing no sound and feeling untroubled by sound','The difference between arriving in the morning and leaving at night','The distinction between a working mill and an abandoned mill'],3,
 '소리가 없다는 것과 소리가 있어도 거슬리지 않는다는 것의 차이다. 일기와 책은 이 차이를 발견한 자료이고 열차의 음량만 비교해서는 부족하다. 출발 시각과 방앗간 폐업 여부는 다루지 않는다.'),
 refer(`When a small gallery invited local residents to choose a painting for its entrance hall, the director expected the discussion to center on color and subject matter. Instead, a retired teacher asked whether a child standing near the door would be able to see the bottom of a large canvas over the reception desk. A visitor who used a wheelchair wondered whether sunlight reflected in the glass would hide the image from a seated viewer. These concerns led the director to postpone the purchase until the gallery could borrow the paintings and hang them temporarily. During the trial, visitors were encouraged to approach each work from the doorway and from the seats beside the window before expressing a preference on the cards provided by the staff.`,
 'These concerns',['Which colors and subjects would appeal to the director','Whether children should be permitted to vote in the gallery','How the gallery could afford to purchase several paintings','Whether the staff could finish collecting cards before closing','Whether furniture and reflected light would block particular viewers’ sight'],5,
 '안내 데스크에 가려지는 문제와 햇빛 반사가 앉은 사람의 시야를 막는 문제를 함께 받는다. 색과 소재는 관장의 예상에 그쳤다. 아동의 투표권, 여러 작품의 구매 비용, 카드 수거 마감은 논점이 아니다.')
 ],'선택지의 표현을 지시어 자리에 넣어 다시 읽는다. 원인과 결과를 뒤집은 선택지, 여러 사례 중 하나만 담은 선택지, 본문 밖 조건을 덧붙인 선택지를 구별하게 한다.')
 ]
}
