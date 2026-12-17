import type { Task, Unit } from './types'

// A and B are separate short dictations. Neither contributes to the twenty-item test.
const checks=[
 ['We saved a [seat] for you near the front.','Please put the [basket] under the table.'],
 ['The next bus leaves from [platform] five.','Follow the blue [arrows] to the hall.'],
 ['Someone left a [sweater] in the gym.','I packed two extra [towels] for practice.'],
 ['You can borrow a [helmet] at the desk.','My aunt lent me a [camera] for the trip.'],
 ['The [bridge] is closed for repairs today.','Our kitchen needs a new [window] above the sink.'],
 ['They opened a small [bakery] last summer.','We visited the science [museum] after lunch.'],
 ['Our local shelter needs [volunteers] to walk the dogs after school.','The science club invited [visitors] to watch the final experiment.'],
 ['Our class will collect empty [bottles] on Friday.','We need some clean [newspapers] for this project.'],
 ['Rain has damaged the [roof] of the shed.','A storm knocked down the [fence] near our farm.'],
 ['Can you bring a [blanket] for the picnic?','Will you carry the [ladder] to the garage?'],
 ['A [magician] will perform after the parade.','The [musicians] will play before the race.'],
 ['Put your [signature] at the bottom of this page.','Please check the [address] on the back of the card.'],
 ['They measured the [distance] between the trees.','She wrote the [temperature] in her notebook.'],
 ['Our team made a [poster] about clean water.','The club recorded a [podcast] on school meals.'],
 ['The train will arrive on the [opposite] side.','The museum has a [separate] room for children.'],
 ['We ordered some [wooden] spoons for the kitchen.','They donated several [plastic] boxes to the shelter.'],
 ['The city will [replace] the damaged street signs.','This group will [repair] the old fishing boats.'],
 ['Students should [compare] their results after class.','Please [describe] the changes in your own words.'],
 ['The tour includes a brief [introduction] to local history.','The class includes a short [discussion] about healthy habits.'],
 ['Please attach a recent [photograph] to your application.','Remember to include a written [summary] with your report.'],
] as const

export function dictation(marked:string,label:string):Task{
 const found=/\[([A-Za-z]+)\]/.exec(marked)
 if(!found||marked.match(/[\[\]]/g)?.length!==2)throw Error('listening_blank')
 const answer=found[1]!
 const audio=marked.replace(found[0],answer)
 return {text:label+'\n'+marked.replace(found[0],'________'),audio,
  prompt:'문장을 듣고 빈칸에 들어갈 영어 한 단어를 들린 형태 그대로 쓰세요.',
  answer,why:'완성 문장 “'+audio+'”에서 빈칸에 해당하는 말은 '+answer+'입니다. 대소문자 차이는 허용하고 어미와 철자를 확인합니다.'}
}

export function listeningForm(raw:string,round:number):Unit{
 const pair=checks[round-1]
 if(!pair)throw Error('listening_round')
 const steps=raw.trim().split(/\r?\n/).map((line,i):Task=>{
  const parts=line.split('|').map(s=>s.trim())
  if(parts.length!==4||parts.some(v=>!v))throw Error('listening_fields_'+round+'_'+(i+1))
  const [audio,prompt,answer,why]=parts as [string,string,string,string]
  return {text:'듣기 모의 '+round+'회 · '+(i+1)+'번',audio,prompt,answer,why}
 })
 if(steps.length!==20)throw Error('listening_count_'+round)
 return {id:23,title:'듣기 모의 '+round+'회 · '+(round<=18?'일반':'심화'),
  goal:'질문이 요구하는 정보를 듣고, 근거가 되는 표현을 구분한다.',
  teach:'먼저 질문을 읽고 음성을 한 번 듣습니다. 영어로 답하라는 지시가 없으면 한국어로 짧게 씁니다. 각 1점, 총 20점입니다. 의미가 같은 답은 인정합니다. 영어 받아쓰기는 대소문자를 제외한 철자와 형태가 맞아야 합니다.',
  steps,a:dictation(pair[0],round+'회 별도 확인 A'),b:dictation(pair[1],round+'회 별도 확인 B'),
  follow:'첫 답안을 채점한 뒤에만 대본을 엽니다. 놓친 부분을 한 번 더 듣고, 틀린 단서가 나온 문장을 멈춰 따라 합니다. 별도 확인 A와 B는 다른 날에 각각 1점으로 기록하고 본시험 합계에서 제외합니다.'}
}
