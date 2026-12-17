import { dictation, listeningForm } from './listening-forms'
import type { Unit } from './types'

// source round | new context. The word in brackets must occur in an earlier test audio.
const banks=[
`1|We planted corn in the school [garden].
2|The [runners] waited behind a white line.
3|Look inside the front [pocket] of my jacket.
1|He hung his coat above the [bench].
2|All team members wore clean [uniforms].
3|She found her train [ticket] inside a book.
1|My sister plays the [piano] after dinner.
2|Our coach took a team [photo] on Sunday.
3|He was [excited] about the trip to the moon.
1|The dog slept under a [wooden] chair.`,
`1|The farmer gave me a small [shovel].
4|A new [elevator] takes visitors to the roof.
5|My uncle sells fish at the night [market].
2|The ball landed in a muddy [field].
4|A river runs through the [valley].
5|She made a paper [flower] in art class.
4|I finished the last chapter of the [novel].
5|Keep the milk [fresh] in the fridge.
4|Our dog is asleep on the kitchen [floor].
5|We bought a warm hat as a [present].`,
`2|My [uncle] is learning how to swim.
8|The [driver] stopped to help a child.
9|We heard someone moving the [picture] upstairs.
3|I keep the old [letters] in a blue box.
8|Cross the [river] by boat in summer.
9|Check your bike for [safety] before riding.
8|You can pay with a card at the [station].
9|A [narrow] path leads through the forest.
8|She used a soft [pencil] to draw my face.
9|Open the [windows] and let in some air.`,
`4|We checked the [weather] before our flight.
10|The school [entrance] faces the playground.
11|My little brother made a [puppet] from a sock.
1|We bought a cake from the new [bakery].
10|My father makes [coffee] before breakfast.
11|Mix the flour with water to make the [dough].
10|The [train] was full of sleeping passengers.
11|Please read the poem [aloud] to your group.
10|My parents met on a [rainy] day in May.
11|We found a quiet corner in the [library].`,
`5|We picked some [fruit] for breakfast.
12|The old gym became a [shelter] during the storm.
13|Our new [kitchen] has a large stove.
8|My [notebook] fell out of my backpack.
15|A tall tree cast a [shadow] across the yard.
15|We decided to [collect] stamps from other countries.
15|You may [compare] answers with a partner now.
15|My favorite [instrument] has six strings.
15|The shop sells empty glass [bottles].
14|The band marched at the front of the [parade].`,
`6|He wrote about our hike in his [diary].
16|The [orchestra] played a song from a movie.
17|Each student wears a name [badge] on the trip.
9|My first [tennis] match lasted an hour.
16|The washing machine is in the [basement].
17|Our town holds a food [festival] every fall.
18|She has an [interview] with the local paper.
17|We heard the sound of [thunder] at noon.
18|She got a wooden [token] at the gate.
17|The gate is made of black [metal].`,
`7|I forgot my [wallet] at the grocery store.
19|Please [prepare] enough food for ten guests.
20|This is the [oldest] tree in the park.
11|The [children] put away their toys.
19|His [delivery] arrived a day early.
20|He found a spelling [mistake] in my story.
19|We just watched a [documentary] about wolves.
20|The visitors were [silent] during the ceremony.
19|Our team thanked the [judges] for their advice.
20|The cat saw its face in the [mirror].`,
]

export function listeningCourse(forms:string[]):Unit[]{
 if(forms.length!==20)throw Error('listening_forms')
 const lessons=forms.map((raw,i)=>listeningForm(raw,i+1))
 const used=new Set<string>()
 const tests=banks.map((bank,i):Unit=>{
  const end=Math.min(3*i+3,20)
  const items=bank.split('\n').map((row,j)=>{
   const [ref,line]=row.split('|')
   const from=Number(ref)
   const t=dictation(line!, '누적 어휘 '+(i+1)+'회 · '+(j<8?(j+1)+'번':j===8?'추가 확인 A':'추가 확인 B'))
   const word=t.answer.toLowerCase()
   if(used.has(word)||from>end||!lessons[from-1]?.steps.some(s=>s.audio?.toLowerCase().match(/[a-z]+/g)?.includes(word)))throw Error('listening_lexicon_'+from+'_'+word)
   used.add(word)
   return {...t,why:t.why+' 듣기 모의 '+from+'회에 나왔던 낱말입니다.'}
  })
  if(items.length!==10)throw Error('listening_lexicon_size')
  return {id:23,title:'누적 단어 시험 '+(i+1)+'회 · 모의 1~'+end+'회 범위',
   goal:'앞에서 들은 단어를 새 문장에서 듣고 정확한 철자와 형태로 적는다.',
   teach:'모의 '+end+'회까지 푼 후 실시합니다. 문장 전체를 듣고 빈칸만 채웁니다. 8문항 각 1점이며 대소문자 차이는 허용합니다.',
   steps:items.slice(0,8),a:items[8]!,b:items[9]!,
   follow:'오답 단어를 앞선 듣기 모의 문맥과 비교한 뒤 예문을 만듭니다. 별도 확인 A와 B는 각각 다른 날 1점씩 따로 기록하세요.'}
 })
 return [...lessons,...tests]
}
