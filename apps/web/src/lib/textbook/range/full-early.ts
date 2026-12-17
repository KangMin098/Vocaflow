import { lettersExtra } from './full-letters-extra'
import { vowelsExtra } from './full-vowels-extra'
import type { Unit } from './types'

type T=Unit['a']
const t=(text:string,prompt:string,answer:string,why:string,extra:Partial<T>={}):T=>({text,prompt,answer,why,...extra})
function unit(id:number,title:string,goal:string,teach:string,tasks:T[],follow:string,headwords?:string[]):Unit{
  if(tasks.length!==4) throw Error('four activities required')
  return {id,title,goal,teach,steps:tasks.slice(0,2),a:tasks[2]!,b:tasks[3]!,follow,...(headwords?{headwords}:{})}
}
const stages=['함께 하는 첫 장면','도움 줄이기','혼자 확인하기','다음 만남에 확인하기']
const labels=(name:string,i:number)=>name+' · '+stages[i]
const split=(s:string)=>s.split('|')
function rhythm(){
 const moves:Record<string,string[]>={c:['Clap','손뼉 한 번'],t:['Tap your knees','무릎 두드리기'],w:['Wave','손 흔들기'],s:['Smile','미소 짓기'],n:['Nod','고개 끄덕이기'],p:['Point up','위 가리키기'],f:['Freeze','멈추기'],h:['Touch your head','머리 짚기']}
 const chant=(seq:string)=>[...seq].map(k=>moves[k]![0]+'!').join(' ')
 return ['손뼉과 쉼|cf|tf|ccf|ttf','인사|wf|sf|wsf|swf','고개로 대답|nf|cnf|ntf|tnf','위를 가리켜요|pf|ptf|ppf|pttf','어디를 짚을까|hf|hcf|hpf|phf','가운데 동작|wtwf|wcwf|wnwf|whwf','한 번 더|ccwf|wwcf|nncf|ccnf','네 동작 이어가기|cnwtf|hcnwf|pwntf|tnwpf'].map(row=>{
   const [name,...sets]=split(row)
   const criteria:Record<string,string>={
     c:'손뼉은 두 손을 맞댔다 떼면 한 번입니다.',
     t:'무릎을 가볍게 두드리고 손을 떼면 한 번입니다.',
     w:'손을 옆으로 흔들었다가 제자리로 돌리면 한 번입니다.',
     n:'고개를 숙였다가 들면 한 번입니다.',
     p:'위를 한 번 가리킨 뒤 손을 내립니다. 다시 가리키려면 손을 내렸다가 새로 올려야 합니다.',
     h:'머리를 가볍게 짚었다 손을 떼면 한 번입니다.',
     s:'Smile에 입꼬리를 올리고 다음 구호에서 편안히 내립니다. 다음 구호가 Wave이면 입꼬리를 내리며 손을 흔들고, Freeze이면 입꼬리를 내리고 멈춥니다. 표정 변화가 보이지 않으면 미확인으로 기록합니다.'
   }
   const observe=(seq:string)=>[...new Set(seq.replace(/f/g,''))].map(k=>criteria[k]).join(' ')
   const repeat='같은 구호가 이어지면 매번 제자리로 돌아온 뒤 다시 합니다. 한 자세를 유지하면 한 번만 셉니다.'
   const repeated=(seq:string)=>[...seq].some((k,i)=>i>0&&k===seq[i-1])
   const four=name==='네 동작 이어가기'
   return unit(1,name!,'앉아서 한 구호에 한 동작씩 맞추고 마지막 박자에 쉽니다.',
    '함께 하는 첫 장면에서는 어른이 음원에 맞춰 시범을 보입니다. '+(four?chant(sets[0]!)+' ':'')+
    '도움 줄이기에서는 어른이 시작 신호만 주고 동작은 보여 주지 않습니다. Freeze에 멈추고 한 박자 쉽니다. '+observe(sets.join(''))+(sets.some(repeated)?' '+repeat:''),
    sets.map((seq,i)=>{
      const action=four?'네 동작을 차례로 해요.':'구호마다 한 번씩 움직여요.'
      const prompt=i===0?'이 음원을 들으며 어른을 따라 '+action:i===1?'어른이 시작을 알려 주면 이 음원을 듣고 '+action:'이 음원만 듣고 '+action
      return t(labels(name!,i),prompt+(repeated(seq!)?' 같은 말이 또 들리면 제자리로 돌아왔다가 한 번 더 해요.':'')+' 마지막 구호에 멈춰요.',
       [...seq!].map(k=>moves[k]![1]).join(' → '),
       observe(seq!)+' '+(repeated(seq!)?repeat+' ':'')+'순서대로 '+(seq!.length-1)+'번 움직인 뒤 Freeze에 한 박자 멈추는지 봅니다. 멈춤은 동작 수에서 뺍니다. 동작 대신 미리 정한 손가락 신호를 쓰면 별도로 기록합니다.',
       {audio:chant(seq!)})
    }),
    '한 번 쉬고 소리를 끈 뒤 아이가 기억하는 순서를 보여 줍니다. 다음 시간에는 앞 단원의 짧은 구호를 하나 섞습니다.')
 })
}
const pictures=[
 ['간식','apple 🍎 사과','banana 🍌 바나나','grapes 🍇 포도','pear 🍐 배'],
 ['들판','cat 🐈 고양이','dog 🐕 개','rabbit 🐇 토끼','cow 🐄 소'],
 ['바다','fish 🐟 물고기','crab 🦀 게','shell 🐚 조개껍데기','octopus 🐙 문어'],
 ['소풍','hat 👒 모자','bag 🎒 가방','tent ⛺ 텐트','camera 📷 카메라'],
 ['이동','bus 🚌 버스','car 🚗 자동차','train 🚆 기차','bike 🚲 자전거'],
 ['하늘','sun ☀️ 해','moon 🌙 달','star ⭐ 별','cloud ☁️ 구름'],
 ['정원','tree 🌳 나무','flower 🌷 꽃','bee 🐝 벌','bird 🐦 새'],
 ['방 안','chair 🪑 의자','bed 🛏️ 침대','clock 🕒 시계','lamp 💡 전등']
]
function pictureUnits(id:number){
 return pictures.map(([topic,...items],n)=>{
   const entries=items.map(s=>(id===4&&s==='lamp 💡 전등'?'door 🚪 문':s!).split(' '))
   if(id===2)return unit(id,topic+' 그림 산책','바뀐 장면을 보고 사라지거나 새로 생긴 대상을 찾습니다.',
    '보호자는 다음 칸을 가리고 What comes next? 하고 5초 기다립니다. 예측은 자유입니다. 열고 나서 손가락으로 답하면 영어로 되말해 주세요.',
    entries.map(([word,pic,ko],i)=>{
      const other=entries[(i+1)%4]![1], third=entries[(i+2)%4]![1], lost=i===1||n>=4&&i===3
      const base=n<4?other:other+' '+third
      const changed=i%2?base+' '+pic:pic+' '+base
      const alternatives:Record<string,string>={bag:'가방, 배낭, 책가방, bag, backpack, schoolbag',flower:'꽃, 튤립, flower, tulip',lamp:'전구, 불, 램프, light bulb, lightbulb, bulb, light, lamp'}
      const object=word==='lamp'?'전구':ko
      return t(labels(topic!,i),lost?'What is missing? 사라진 것을 짚어 볼까요?':'What is new? 새로 온 것을 짚어 볼까요?',
       alternatives[word!]??(ko+' 또는 '+word),'두 칸에서 같은 그림을 짝지으면 남는 그림은 '+object+'입니다. 그림을 정확히 짚거나 그 대상을 가리키는 자연스러운 우리말·영어 이름 중 하나를 말하면 인정합니다.',
       {art:lost?changed+' → '+base:base+' → '+changed})
    }),'다시 읽을 때에는 아이가 한 그림을 가리면 어른이 무엇이 사라졌는지 답합니다. 첫 반응과 모방을 따로 봅니다.')
   const words=entries.map(x=>x[0]!)
   return unit(id,topic+' 첫 글자','같은 주제의 그림에서 소리를 듣고 단어와 글자를 잇습니다.',
    '보호자가 그림을 짚으며 '+words.join(', ')+' 순서로 읽습니다. 큰 종이에 첫 글자를 써 보이고 아이는 굵은 연필이나 손가락으로 선을 따라갑니다.',
    entries.map(([w,p,ko],i)=>{
      const alt=entries.find((x,j)=>x[0]![0]!==w![0]&&j>i)??entries.find(x=>x[0]![0]!==w![0])!
      const order=(i+n)%2?[p,alt[1]]:[alt[1],p]
      const cardArt=order.map((pic,j)=>(j===0?'① ':'② ')+pic).join('\n')
      return t(labels(topic!,i)+'\n'+[w,alt[0]].sort().join('　　')+'\n┄┄┄┄　　┄┄┄┄',i<2?'들은 그림을 짚고 단어와 이어요.':'들은 그림과 단어를 잇고 첫 글자를 빈 줄에 써요.',
        ko+' · '+w+' · '+w![0],'그림은 '+ko+'입니다. 다른 이름도 설명으로는 허용하고 철자는 들려준 '+w+'의 첫 글자를 기준으로 봅니다.',
        {art:cardArt,audio:w!+'.'})
    }),'읽기와 운필을 따로 기록합니다. 연필을 놓고 그림 위치를 바꿔 다시 찾습니다. 다음 시간에는 이전 카드 두 장을 섞습니다.')
 })
}
function soundPairs(){
 const rows=[
 'm|mat man sun|moon milk dog|map cap mud|mouse fish mop',
 's|sun sock hat|sit soup man|sand tree seed|sail pig sad',
 'p|pig pen mat|pop pan sun|pet dog pin|pot bed pink',
 'f|fan fish hat|fit fun mat|farm park fog|feet cat fork',
 't|top tap pig|ten tea men|tip ship toy|tail dog tin',
 'b|ball bus sun|bat bag hat|boat goat bed|bug rug big',
 'at|cat hat cup|mat bat map|rat run sat|flat flag chat',
 'ig|pig big pin|big wig duck|fig fan dig|jig bag twig',
 'en|hen ten hot|pen men pan|when toy den|wren milk then',
 'un|sun run sit|run fun fan|one red spun|done bat bun',
 'op|mop top man|hop pop hat|drop tea shop|chop pin stop',
 'ake|cake lake can|make bake moon|shake lip snake|wake ball take']
 return rows.map((row,n)=>{
  const [focus,...sets]=split(row), onset=n<6
  return unit(3,focus+' 소리 탐정',onset?'같은 첫 자음을 찾아 소리와 철자 이름을 구분합니다.':'첫소리가 달라도 모음부터 끝까지 닮은 낱말을 찾습니다.',
   onset?'어른은 '+focus+'의 이름과 '+sets[0]!.split(' ')[0]+'의 첫 자음 소리를 구별해 보여 줍니다. 모음을 덧붙이지 마세요.':'어른은 첫 낱말('+sets[0]!.split(' ')[0]+')을 첫 자음과 뒤의 운율로 나누고 다시 붙입니다. 아이에게 글자를 읽게 하지 마세요.'+(focus==='un'?' 철자가 아닌 첫 자음 소리를 기준으로 합니다. 확인 문제에서 철자와 소리가 달라도 소리로만 판별하고, 끝날 때까지 예시나 힌트를 주지 않습니다.':''),
   sets.map((x,i)=>{
    const [base,yes,no]=x!.split(' '),pick=i<2?yes:no,other=i<2?no:yes
    const audio=[base,yes,no].join('. ')+'.'
    return t(labels(onset?'처음 듣는 소리':'끝까지 닮은 소리',i)+' · '+(n+1)+'번째 놀이',onset?'첫 낱말은 듣기만 해요. 두 번째와 세 번째 중 첫 낱말과 첫소리가 같은 하나만 골라 따라 말해요.':'첫 낱말은 듣기만 해요. 두 번째와 세 번째 중 첫 낱말과 끝소리 묶음이 같은 하나만 골라 따라 말해요.',
      pick!,'첫 낱말은 비교 기준이므로 답에서 제외합니다. 기준 낱말 ‘'+base+'’에 맞는 답은 '+(i<2?'두':'세')+' 번째 낱말 ‘'+pick+'’입니다. 공통점은 '+(onset?'첫 자음':'모음부터 끝까지의 소리')+'입니다. 다른 후보 ‘'+other+'’에서는 그 소리가 다릅니다.'+(base==='one'?' one은 자음 글자로 시작하지 않지만 소리는 /w/와 /ʌn/으로 나뉩니다. spun /spʌn/은 /sp/ 뒤가 /ʌn/으로 같습니다. 낯선 소리이므로 번호 선택을 먼저 기록하고 따라 말하기의 정확도와 구분하세요. 활동을 모두 끝낸 뒤 팽이가 돌았던 모습을 보여 주며 spun의 뜻을 알려 주세요.':''),{audio})
   }),'고른 말을 첫 자음 묶음과 남은 소리로 나누어 아이가 다시 합치게 합니다. 이전 시간의 기준과 오늘 기준을 섞지 않도록 먼저 알려 주세요.')
 })
}
function patterns(){
 const rows=[
 '색깔 말하기|It is|red 🍎|yellow 🍌|green 🟢|blue 🔵',
 '개수 세기|I see|two stars ⭐⭐|three cats 🐈🐈🐈|two fish 🐟🐟|three cars 🚗🚗🚗',
 '가진 물건|I have|a key 🔑|a balloon 🎈|a pencil ✏️|an umbrella ☂️',
 '좋아해요|I like|peaches 🍑|pears 🍐|grapes 🍇|strawberries 🍓',
 '몸으로 말해요|I can|swim 🏊|run 🏃|dance 💃|clap 👏',
 '부탁해요|May I have|a cookie 🍪|a sandwich 🥪|a carrot 🥕|an orange 🍊',
 '무엇이 있을까|There is|a tree 🌳|a house 🏠|a boat ⛵|a bird 🐦',
 '같이 하자|Let\'s|play soccer ⚽|read a book 📖|ride a bike 🚲|fly a kite 🪁']
 const cues=[
   ['사과의 빨간색','바나나의 노란색','초록색','파란색'],
   ['별 두 개','고양이 세 마리','물고기 두 마리','자동차 세 대'],
   ['열쇠 한 개','풍선 한 개','연필 한 자루','우산 한 개'],
   ['복숭아를 좋아함','배를 좋아함','포도를 좋아함','딸기를 좋아함'],
   ['헤엄치기','달리기','춤추기','손뼉 치기'],
   ['쿠키 한 개','샌드위치 한 개','당근 한 개','오렌지 한 개'],
   ['나무 한 그루','집 한 채','배 한 척','새 한 마리'],
   ['같이 축구하기','같이 책 읽기','같이 자전거 타기','같이 연 날리기']]
  return rows.map((row,n)=>{
   const [name,frame,...sets]=split(row),end=frame==='May I have'?'?':'.'
   return unit(5,name!,'그림이 바뀔 때마다 같은 말틀을 사용해 한 문장을 끝까지 말합니다.',
    '교사가 '+frame+' 부분을 말하면 아이가 나머지를 채운 뒤 처음부터 한 문장을 말합니다. 다음 그림부터는 어른이 그림만 들고 아이가 혼자 문장 전체를 말합니다. 한국어 안내는 보호자가 읽어 주세요.',
    sets.map((x,i)=>{
     const k=x!.lastIndexOf(' '), what=x!.slice(0,k)
     const cue=cues[n]![i]!
     const guide=i===0?'어른이 '+frame+' 부분을 먼저 말해요. 아이는 이어 말한 뒤 첫말부터 한 문장 전체를 다시 말해요.':
       i===1?'이번에는 어른이 그림만 보여 주세요. 아이가 첫말부터 끝까지 영어 한 문장을 말해요.':
       '그림과 상황에 맞춰 배운 말틀로 영어 한 문장 전체를 혼자 말해요.'
     const alternatives=what==='play soccer'?'play football도 인정합니다. ':what==='ride a bike'?'ride bikes, ride bicycles, ride a bicycle도 인정합니다. ':what==='a boat'?'a sailboat도 인정합니다. ':what==='clap'?'clap my hands도 인정합니다. ':''
     return t(labels(name!,i)+' · '+cue,guide,frame+' '+what+end,
       '아이가 말한 전체 문장에서 첫 부분 '+frame+' 및 '+cue+'에 해당하는 표현을 각각 확인합니다. '+alternatives+'뜻이 같은 자연스러운 표현도 인정합니다. 낱말만 말하면 문장 구성은 다시 연습합니다.',{art:x!.slice(k+1)})
    }),'한 번 더 말해 준 경우 도움으로 표시합니다. 마무리 놀이에서는 아이가 새 그림을 들고 어른이 문장을 말하도록 역할을 바꿉니다.')
  })
}
function decoding(){
 const rows=[
 'a|Dan sat.|Pam sat.|Tag Sam.|Tap Nan.',
 'i|Tim hid.|Kim sat.|Sit, Sid!|Dig, Pip!',
 'o|Tom ran.|Tom hid.|Hop, Rob!|Nod, Dot!',
 'u|Gus can hum.|Gus can cut.|Run, Bud!|Hug Dad.',
 'e|Ben led Dan.|Jen fed Tim.|Get wet.|Yes, Meg!',
 'ck|Rick had jam.|Jack had gum.|Pick Nick.|Duck, Mack!',
 'sh|Fish rush.|Ships rock.|Shut it.|Dash, Josh!',
 'ch|Chad can nod.|Chip can hum.|Chat, Chet!|Chin up!',
 'st|Stan can rest.|Stan can stack.|Step back.|Stop, Deb!',
 'nd|Ben can mend.|Kim can send it.|Bend, Ted!|Stand, Ken!',
 'ee|Bees hum.|Feet kick.|Feed sheep.|See Lee.',
 'ai|Jan can sail.|Rain hit Dan.|Wait, Gail!|Tails wag.']
 const sounds:Record<string,string>={a:'/æ/',i:'/ɪ/',o:'/ɑ/',u:'/ʌ/',e:'/ɛ/',ck:'/k/',sh:'/ʃ/',ch:'/tʃ/',st:'/st/',nd:'/nd/',ee:'/i/',ai:'/eɪ/'}
 const tips:Record<string,string>={
  a:'입을 벌려 짧은 a를 내고 끝 자음으로 이어 줍니다. n이나 m 앞의 자연스러운 비음화도 인정합니다.',
  i:'짧은 i를 글자 이름 /aɪ/로 읽지 않습니다.',
  o:'미국 영어에서 짧은 o를 /ɑ/로 읽습니다. 긴 /oʊ/로 바꾸지 않습니다.',
  u:'짧은 u를 /ʌ/로 읽고 글자 이름 /ju/와 구분합니다.',
  e:'짧은 e를 /ɛ/로 읽고 짧은 i와 구분합니다.',
  ck:'두 글자가 한 소리입니다. 끝에서 /k/를 두 번 내지 않습니다.',
  sh:'두 글자를 가리키며 공기를 길게 내보내는 한 소리를 들려줍니다.',
  ch:'두 글자를 한꺼번에 짚고 시작 부분이 막혔다 풀리는 한 소리를 들려줍니다.',
  st:'어른이 /s/와 /t/를 따로 낸 뒤 모음을 끼우지 않고 이어 내는 모습을 보여 줍니다.',
  nd:'낱말 끝에서 /n/과 /d/ 사이에 모음을 끼우지 않습니다.',
  ee:'두 글자를 한 소리로 읽습니다. 짧은 i와 음질이 다른지 확인합니다.',
  ai:'두 글자를 함께 짚고 /eɪ/로 이어 읽습니다.',
 }
 return rows.map((row,n)=>{
  const [focus,...sets]=split(row)
  const grapheme=focus!,sound=sounds[grapheme]!
  const progress=rows.slice(0,n+1).map(x=>x.split('|')[0]!)
  if(n>=5)progress.splice(5,0,'단모음 대조·전이·누적 확인')
  return unit(6,grapheme+' 소리로 읽기',grapheme+' 부분의 소리를 살려 낱말을 붙여 읽고 한 줄 전체를 혼자 읽습니다.',
   '진도표 · '+progress.join(' → ')+'. 미국 영어 기준으로 '+grapheme+' 부분은 '+sound+'입니다. '+tips[grapheme]+' 첫 연습에서 어른이 해당 글자를 짚고 소리를 낸 뒤 낱말 전체를 이어 읽어 줍니다. 쉼표 뒤의 이름은 부르는 말입니다. A와 B에서는 힌트나 시범을 주지 않습니다.'+(n>=6?' 이 과정에 나오는 복수형의 끝 s는 무성음 뒤에서 /s/, 유성음 뒤에서 /z/입니다.':''),
   sets.map((x,i)=>{
    const words=x!.replace(/[.,!]/g,'').split(' ')
    const targets=words.filter(w=>w.toLowerCase().includes(grapheme))
    const prompt=i>=2?'처음부터 끝까지 두 낱말을 순서대로 혼자 소리 내어 한 번 읽으세요. 문장 부호는 말하지 마세요.':
      i===0?'어른의 시범을 들으세요. 이 문장에서 '+grapheme+' 글자가 들어간 낱말을 모두 찾아 손가락으로 하나씩 짚으며 읽으세요. 그런 다음 문장 전체를 소리 내어 읽으세요.':
      '이번에는 스스로 '+grapheme+' 부분을 모두 찾아보세요. 해당 낱말을 빠짐없이 읽고 문장을 처음부터 끝까지 읽으세요.'
    const guide=targets.join('·')+'에서 '+grapheme+' 부분을 '+sound+'로 읽는지 확인합니다. '
    return t(x!,prompt,x!,guide+(i>=2?'채점할 두 낱말은 다음과 같습니다. '+words.join(' · ')+'. 첫 낭독에서 순서대로 정확히 읽으면 낱말당 1점, 총 2점입니다. 도움을 받은 낱말이나 재시도는 첫 낭독 점수에 넣지 않습니다. 목표 철자 '+grapheme+' 부분의 오류는 다른 소리의 오류와 구분해서 표시합니다.':'목표 낱말만 말하면 나머지 낱말도 짚으며 한 줄 전체를 다시 읽게 합니다. 연습은 첫 낭독 점수에 포함하지 않습니다.'))
   }),'어려웠던 낱말의 모음과 끝 자음을 짚어 다시 읽습니다. 다음 첫 읽기에서는 연습한 문장을 그대로 쓰지 않습니다.')
 })
}
function spelling(){
 const rows=[
 'we can|We can run.|We can hop.|We can sing.|We can swim.',
 'you see|You see me.|You see a fox.|You see a ship.|You see a dog.',
 'they like|They like cake.|They like rice.|They like milk.|They like fruit.',
 'she has|She has a pen.|She has a toy.|She has a hat.|She has a bag.',
 'he is|He is tall.|He is here.|He is kind.|He is fast.',
 'my red|My cup is red.|My cap is red.|My kite is red.|My bike is red.',
 'the on|The cat is on the mat.|The box is on the bed.|The key is on the desk.|The book is on the shelf.',
 'this for|This is for Dad.|This is for Mum.|This is for me.|This is for you.',
 'come with|Come with me.|Come with us.|Come with her.|Come with him.',
 'look at|Look at the moon.|Look at my pen.|Look at the sky.|Look at that tree.']
 return rows.map((row,n)=>{
  const [pair,...sets]=split(row), head=pair!.split(' ')
  return unit(7,'철자 카드 · '+pair,'고빈도어 두 개를 기억해 씁니다. 다른 낱말의 철자는 따로 연습합니다.',
   '카드 '+head.join(' / ')+'를 손가락으로 따라 쓴 뒤 가립니다. 첫 문장만 낱말별로 끊어 들려주고 다음부터는 문장 전체를 재생합니다.',
   sets.map((x,i)=>{
     const support=x==='They like fruit.'?'fruit':x==='The key is on the desk.'?'key':''
     return t((i===0?head.join(' · '):labels('받아쓰기 '+(n+1),i))+(support?' · 참고 낱말 '+support:'')+'\n'+x!.split(' ').map(()=>'＿＿').join('  '),i===0?'두 카드를 짚고 문장을 받아쓰세요.':support?'한 번 듣고 빈칸마다 영어 한 낱말을 쓰세요. 참고 낱말은 보고 써도 됩니다.':'한 번 듣고 빈칸마다 영어 한 낱말을 쓰세요.',
      x!,'채점 대상은 두 카드의 철자입니다('+head.join(', ')+'). 각 낱말을 정확히 쓰면 1점씩 줍니다. 같은 낱말이 두 번 나오면 두 곳 모두 맞아야 1점입니다. 다른 낱말은 점수에서 제외합니다. '+(support?'참고 낱말 '+support+' 사용은 도움으로 기록하지 않습니다. ':'')+'대소문자·문장 부호는 별도 기록합니다.'+(x==='This is for Mum.'?' Mum과 Mom은 모두 인정합니다.':''),{audio:x!})
   }),
   n?'지난 카드 '+rows[n-1]!.split('|')[0]+'를 덮고 다시 씁니다. 빠뜨린 글자만 표시하세요.':'짧은 문장을 한 번 다시 듣고 앞의 두 낱말을 덮어 씁니다.',head)
 })
}
function readers(){
 const rows=[
 '첫 심부름|I got a bag. I put in a pear.|I went home. I gave the pear to Dad.|May got a box. She put a ring inside.|Dan picked a rose. He gave it to Mom.',
 '비 오는 길|Rain fell. We ran to a shop.|We bought a big umbrella. We walked home together.|Snow fell. The kids put on boots.|The sun came out. The boys took off their hats.',
 '도망간 공|A ball rolled down a hill. It hit a tree.|A girl found the ball. She kicked it back.|A kite flew over a fence. It landed in a garden.|A toy boat hit a rock in a pond. A boy lifted the toy boat out of the water.',
 '강아지 돌보기|Benny filled a bowl. His dog drank the water.|Benny picked up a brush. He brushed the dog outside.|A kitten meowed. Nora gave it food.|A rabbit hid in a box. It came out for a carrot.',
 '학교 음악회|The children chose a song. They practiced after class.|Their families came to school. The children sang on stage.|The dancers put on their shoes. They walked onto the stage.|The band finished its last song. The crowd stood up.',
 '바닷가 탐험|We walked along the beach. My sister found a red shell.|She held it close to her ear. She smiled at the sound.|A wave covered the sand. Our footprints disappeared.|A crab climbed onto a rock. It slipped back into the sea.',
 '생일 준비|I cut paper into stars. My brother hung them by the door.|We turned off the lights. Dad came in with a cake.|Ella mixed flour and sugar. She added two eggs.|Noah wrapped the gift. He tied a ribbon around it.',
 '작은 도서관|Our club cleaned an old shelf. We filled it with picture books.|The younger children arrived. They chose stories to take home.|Lina borrowed a book about space. She drew a map of the stars.|The librarian read a funny poem. Everyone laughed at the last line.']
 return rows.map((s,n)=>{
  const [name,...sets]=split(s)
  return unit(8,name!,'연결된 장면을 읽고 사건이 일어난 차례를 말합니다.',
   '앞의 두 쪽을 한 이야기로 읽습니다. 각 쪽에서 첫 문장의 사건에 손가락 하나, 둘째 문장의 사건에 손가락 둘을 펴며 차례를 확인하세요.',
   sets.map((x,i)=>{
     const [first,last]=x!.split('. ')
     const q=i<2?'이 글의 두 문장을 읽거나 듣고 둘째 문장에 나온 사건만 말하세요.':'먼저 혼자 읽거나 들어요. 본문을 덮고 일어난 일을 순서대로 두 가지 말하세요.'
     return t(x!,q,i<2?last!:x!,'먼저 '+first+'입니다. 뒤에 나오는 '+last+'의 행동을 구별합니다. 우리말로 같은 뜻을 전해도 됩니다.',{audio:x!})
   }),n<3?'그림을 그려 두 행동을 다시 이어 봅니다.':'첫 두 쪽을 연결해 주인공과 마지막 행동을 말합니다. 낭독을 듣고 답한 경우 도움을 기록하세요.')
 })
}
function rolePlay(){
 const rows=[
 '빵집에서|I need one roll.|I need two buns.|Three muffins, please.|One pie, please.',
 '학교 준비물|Can I borrow a pen?|May I borrow a ruler?|Can I borrow two pencils?|May I borrow an eraser?',
 '과일 가게|I want a pear.|I want two apples.|Can I have one orange?|Can I have three bananas?',
 '매표소|One ticket, please.|Two tickets for the show, please.|Four tickets for the zoo, please.|Three tickets for the game, please.',
 '색을 정해요|I need blue paper.|I need a green card.|May I have a red brush?|Can I have a yellow cup?',
 '장난감 가게|I want a toy car.|I want a little bear.|Do you have a small ball?|Do you have a long train?',
 '피크닉 준비|Please bring a mat.|Please bring two cups.|Please bring a large bag.|Please bring three plates.',
 '역할극 소품|I need a crown for the play.|I need a cape for the play.|I need a mask for the dance.|I need a hat for the parade.']
 return rows.map(s=>{
   const [name,...sets]=split(s)
   return unit(9,name!,'상대의 요구가 바뀌면 그에 맞게 요청의 핵심을 되묻습니다.',
    '첫 활동에서는 부탁하는 친구가 되어 적힌 문장을 그대로 읽습니다. 두 번째 활동부터는 듣는 친구가 되어 되묻습니다. 예를 들어 I need a blue bag.이라고 들으면 A blue bag?이라고 물어요.',
    sets.map((x,i)=>{
      const part=x!.replace(/^(I need |I want |Can I borrow |May I borrow |Can I have |May I have |Do you have |Please bring )/,'').replace(/, please[.?]|[.?]/,'')
      return t(x!,i===0?'내가 부탁하는 사람입니다. 위 영어 문장을 처음부터 끝까지 한 번 그대로 소리 내어 읽으세요.':part.includes(' for the ')?'물건 이름 앞의 수량이나 관사부터 for the로 시작하는 용도 표현 끝까지 그대로 이어서, 영어로 짧게 되물어 보세요.':i===1?'역할을 바꿔 요청받은 물건을 그대로 되물어 보세요.':'요청한 물건을 영어로 짧게 되물어 보세요. 원문에 있는 관사(a, an), 수량, 특징을 빼지 말고 물건 이름까지 그대로 사용하세요.',
       i===0?x!:part[0]!.toUpperCase()+part.slice(1)+'?',i===0?'낭독할 원문은 “'+x+'”입니다. '+part+' 부분을 포함해 빠진 말 없이 원문 전체를 읽으면 됩니다. 물건 이름만 되묻는 것은 다음 활동입니다.':part.includes(' for the ')?'요청을 확인하는 말은 “'+part[0]!.toUpperCase()+part.slice(1)+'?”입니다. 물건과 용도를 함께 확인해야 하므로 “for the '+part.split(' for the ')[1]+'” 부분을 생략하면 다시 시도합니다.':'요청의 핵심은 '+part+'입니다. 관사·수량·특징이 있다면 모두 들어가야 합니다. 빠진 말이 없는 완전한 의문문도 허용합니다. 상대가 다른 물건을 말했는지 확인하세요.')
    }),'물건과 수량을 바꾸어 배우 역할을 교대합니다. 되묻기와 알맞은 물건을 건네는 행동을 따로 관찰합니다.')
 })
}
function listening(){
 const things=['book 📕 책','pencil ✏️ 연필','bag 🎒 가방','ball ⚽ 공','box 📦 상자','chair 🪑 의자','apple 🍎 사과','cup ☕ 컵','clock 🕒 시계','key 🔑 열쇠','bell 🔔 종','umbrella ☂️ 우산']
 const titles=['교실 물건 찾기','학용품 책상','체육 시간','정리함 위치','간식 탁자','쉬는 시간','교실 점검','도우미의 질문']
 return titles.map((name,n)=>unit(10,name,'같은 물건 두 개 중 지시에 맞는 위치를 고릅니다.',
  '먼저 화면을 보는 아이 기준으로 양쪽을 짚습니다. 가운데 물건을 확인한 뒤 좌우를 말하는 모습을 보여 주고 연습합니다.',
  Array.from({length:4},(_,i)=>{
   const [word,pic,ko]=things[(n+i)%12]!.split(' '),[anchor,middle,other]=things[(n+2*i+4)%12]!.split(' ')
   const left=n===1?[true,false,false,true][i]:n===2?[false,true,true,false][i]:(n+i)%2===0, direction=left?'left':'right'
   // Preserve only previously unique scripts. The next two units add an anchor
   // or a two-turn question so that independent trials never replay a cue.
   const speech=n===1&&i<3?'Point to the '+word+' on the '+direction+'.':
    n===2&&i<3?'Touch the '+word+' to the '+direction+' of the '+anchor+'.':
    n<3?'Touch the '+word+' on the '+direction+'.':n<6?'Point to the '+word+' to the '+direction+' of the '+anchor+'.':'Which '+word+'? The one to the '+direction+' of the '+anchor+'.'
   return t(labels(name,i),i<2?'먼저 가운데 그림을 짚고 지시를 들어요. 알맞은 쪽을 고르세요.':'한 번 듣고 해당 그림 하나를 짚으세요.',
    (left?'왼쪽':'오른쪽')+' '+ko,'가운데 그림은 '+other+'입니다. 그 그림을 기준으로 '+direction+' 쪽을 확인합니다. 위치와 물건을 모두 구분했는지 봅니다.',
    {audio:speech,art:pic+'　　　'+middle+'　　　'+pic})
  }),'A와 B를 서로 다른 성인이 한 번씩 읽습니다. 같은 음성으로 연습하면 화자 전이는 미확인으로 남깁니다.'))
}
function dictionary(){
 const pairs=[
 '식탁|fork 🍴 포크|spoon 🥄 숟가락|pick up noodles with a fork|eat soup with a spoon',
 '날씨|rain 🌧️ 비|snow ❄️ 눈|walk in the rain|play in the snow',
 '가방 속|book 📕 책|pencil ✏️ 연필|open a book|sharpen a pencil',
 '과일|apple 🍎 사과|banana 🍌 바나나|slice an apple|peel a banana',
 '도로|bus 🚌 버스|bike 🚲 자전거|take a bus|ride a bike',
 '운동|ball ⚽ 공|medal 🏅 메달|kick a ball|win a medal',
 '주방|cup ☕ 컵|knife 🔪 칼|wash a cup|cut with a knife',
 '시간|clock 🕒 시계|calendar 📅 달력|check the clock|mark the calendar',
 '동물|bird 🐦 새|fish 🐟 물고기|watch a bird fly|watch a fish swim',
 '주말|kite 🪁 연|tent ⛺ 텐트|fly a kite|put up a tent']
 return pairs.map((row,n)=>{
   const [name,w1,w2,c1,c2]=split(row)
   const pair=[w1!,w2!].map(x=>x.split(' ')),phrases=[c1!,c2!]
   const tasks=[0,1,1,0].map((k,i)=>{
     const [word,pic,ko]=pair[k]!, other=pair[1-k]!,phrase=phrases[k]!
     const text=i<2?word+' · '+phrase:'Can you '+phrase.replace(new RegExp('\\b'+word+'\\b'),'___')+'?'
     return t(i<2?text:text+'  [단서 · '+ko+']',i<2?'표제어가 뜻하는 그림을 짚고 영어 표현 전체를 읽으세요.':'그림과 우리말 단서에 맞는 이 단원의 영어 표제어 한 낱말을 빈칸에 쓰세요.',
       i<2?ko+' · '+phrase:word!,'그림의 뜻은 ‘'+ko+'’입니다. ‘'+phrase+'’ 전체를 소리 내어 읽으세요. 다른 표제어 ‘'+other[0]+'’의 뜻은 ‘'+other[2]+'’입니다.',
       {art:i===0?pic+' '+other[1]:i===1?other[1]+' '+pic:pic})
   })
   return unit(11,name+'의 두 낱말','주제별 그림에서 낱말을 찾아 어울리는 표현까지 말합니다.',
    '그림 사전의 '+name+' 쪽을 펼쳐 두 그림의 이름을 읽고, 낱말 앞의 동사를 손으로 짚습니다. 표제어 카드를 덮고 동작을 흉내 내 보세요.',tasks,
    n?'직전 주제인 '+pairs[n-1]!.split('|')[0]+'에서도 한 표현을 그림만 보고 떠올려 보세요.':'다음 날 두 그림의 순서를 바꿔 낱말과 동작을 함께 말합니다.',pair.map(x=>x[0]!))
 })
}
function journals(){
 const rows=[
 '아침|wash my face|pack my bag|brush my teeth|eat breakfast',
 '등굣길|walk to school|wait for the bus|cross the street|meet my friends',
 '수업|open my book|listen to my teacher|solve a puzzle|ask a question',
 '점심|eat lunch|drink water|share my snack|wash my hands',
 '쉬는 시간|talk to my friends|play outside|read a comic|draw a picture',
 '도서관|look for a book|read a story|borrow a book|return a book',
 '운동|play basketball|run in the park|ride my bike|jump rope',
 '집안일|clean my room|feed my dog|water the plants|set the table',
 '취미|play the guitar|make a model|practice the piano|paint a picture',
 '저녁|do my homework|call my grandma|write in my diary|go to bed']
 const nextActions=['put on my shoes','get on the bus','raise my hand','put away my cup','go back to class','close the book','stretch my legs','fill the water bowl','show it to my family','say good night']
 return rows.map((row,n)=>{
  const [name,...actions]=split(row)
  return unit(12,name+' 습관 일기','현재형으로 일상의 순서를 쓰고, 인물에 맞는 동사를 고릅니다.',
   '매일 하는 행동을 I read books.로 씁니다. 주어를 he 또는 she로 바꾸면 He reads books.처럼 동사도 바뀝니다. my로 시작하는 표현은 주인이 바뀌면 his 또는 her를 씁니다.',
   actions.map((phrase,i)=>{
     const [verb,...rest]=phrase!.split(' ')
     const third=verb==='go'||verb==='do'||/(sh|ch|ss)$/.test(verb!)?verb+'es':verb+'s'
     const subject=i===2?'She':'He', changed=rest.join(' ').replace(/\bmy\b/g,i===2?'her':'his')
     if(i===0)return t(rest.join(' ')+' / I / '+verb,'주어진 덩어리로 I로 시작하는 일기 문장을 완성하세요.','I '+phrase+'.','첫 자리는 I, 다음 자리는 동사 원형 '+verb+'입니다. 남은 표현을 끝에 붙입니다.')
     if(i===1)return t('I '+phrase+'.','문장을 옮겨 쓴 뒤, 그다음에 자연스럽게 이어지는 행동을 I로 시작해 한 문장 덧붙이세요.','I '+phrase+'. I '+nextActions[n]+'.','예시와 달라도 앞 행동과 자연스럽게 이어지면 됩니다. 일상의 행동을 말하는지와 I 뒤 동사 원형을 각각 확인합니다.')
     return t('I '+phrase+'.','주어를 '+subject+'로 바꿔 문장 전체를 다시 쓰세요.'+(rest.includes('my')?' 소유 표현도 새 주어에 맞춰 바꾸세요.':''),subject+' '+third+' '+changed+'.','동사 변화 · '+verb+' → '+third+'. 주어와 동사를 한 묶음으로 읽으세요.'+(rest.includes('my')?' 소유 표현 · my → '+(i===2?'her':'his')+'.':''))
   }),n<4?'동사에 덧붙인 글자를 색 대신 밑줄로 표시하고 다시 읽습니다.':'이전 단원에서 한 행동을 골라 먼저 일어난 일과 나중 일을 두 문장으로 씁니다.')
 })
}
function observation(){
 const rows=[
 '물에 넣기|floated 떴다|sank 가라앉았다|cork|stone|steel key|foam ball',
 '자석에 대기|stuck 붙었다|fell 떨어졌다|iron pin|glass bead|plastic clip|iron nail',
 '바람을 보내기|moved 움직였다|stopped 멈췄다|ribbon|wheel|flag|fan',
 '온도 변화|rose 올랐다|fell 내렸다|air temperature|water temperature|soil temperature|room temperature',
 '빛을 비추기|grew 커졌다|shrank 작아졌다|tree shadow|hand shadow|pencil shadow|box shadow',
 '무게 비교|increased 늘었다|decreased 줄었다|mass of the wet cloth|mass of the fruit|mass of the sponge|mass of the towel',
 '화단 일지|opened 피었다|closed 닫혔다|yellow flower|pink flower|red flower|white flower',
 '비 온 뒤|rose 올랐다|fell 내려갔다|water level in the pond|water level in the tank|water level in the bucket|water level in the pool']
 return rows.map(row=>{
  const [name,up,down,...objects]=split(row)
  const results=[up!,down!,down!,up!].map(x=>x.split(' ')[0]!)
  return unit(13,name+' 관찰 기록','관찰 대상과 결과를 분리하고, 기록으로 확인할 수 없는 원인은 구별합니다.',
   '가상의 과학 관찰 일지입니다. 대상은 무엇을 살폈는지, 결과는 어떤 변화가 보였는지를 뜻합니다. '+up+' / '+down+' 두 표현을 서로 다른 동작으로 표시합니다.',
   objects.map((obj,i)=>{
     const action=results[i]!
     return t('Observation '+(i+1)+' · '+name+'\nWe watched the '+obj+'. It '+action+'.',
      i===0?'We watched the 바로 다음 단어부터 첫 문장 끝까지 모두 옮기세요.':i===1?'둘째 문장에서 It 바로 뒤의 결과 동사 한 낱말만 빈칸에 쓰세요.':'첫 칸에는 We watched the 바로 다음 단어부터 첫 문장 끝까지 모두 옮기세요. 둘째 칸에는 It 뒤의 동사만 쓰세요.',
      i===0?obj!:i===1?action:obj+' | '+action,
      i===1?'결과 동사는 ‘'+action+'’입니다. 대상 표현이나 It을 덧붙이지 않습니다. 마침표는 채점하지 않습니다.':
       '대상 표현은 ‘'+obj+'’입니다. 처음의 the는 제외하고 대상 표현 안의 the는 그대로 둡니다. '+(i===0?'대상만 채점합니다.':'둘째 칸에는 결과 동사 ‘'+action+'’만 씁니다. 두 칸을 따로 확인합니다.')+' 마침표는 채점하지 않습니다.',
      {art:i===0?'대상 __________':i===1?'결과 __________':'대상 __________ │ 결과 __________'})
   }),'표를 가리고 두 번째 문장의 It을 대상 표현으로 바꿔 보세요. 실제 실험의 보편적 결론으로 확대하지 않습니다.')
 })
}
function fluency(){
 const rows=[
 '스포츠|track / train / try|The track is wet.|We ran inside because the track was wet.|We stayed home because the field was icy.',
 '공연|stage / start / stand|The stage is dark.|The show stopped because the lights went out.|The music stopped because the wire broke.',
 '그림 전시|frame / free / fresh|The frame is old.|We used tape because the frame was loose.|We wore gloves because the paint was wet.',
 '약속|clock / class / clean|The clock is slow.|I missed the bus because my clock was slow.|I missed the call because my phone was off.',
 '점심|bread / bring / break|The bread is warm.|We bought bread because the rice was gone.|We packed fruit because the store was closed.',
 '환경 동아리|plant / play / please|The plant needs light.|We moved the plant because the corner was dark.|We covered the soil because the wind was strong.',
 '학교 방송|screen / script / scroll|The screen is blank.|The screen went dark because the battery was empty.|The speaker fell silent because the cable was loose.',
 '여행|flight / flat / flag|Our flight is late.|We took a train because our flight was canceled.|We took a taxi because our train was delayed.']
 return rows.map(s=>{
  const [name,cluster,line,...fresh]=split(s)
  return unit(14,name+' 소식 읽기','자음 묶음을 읽고 처음 보는 글에서 이유를 찾아냅니다.',
   '어려운 첫 자음 묶음을 먼저 느리게 읽고 한 번에 이어 봅니다. 속도는 문장을 처음부터 끝까지 읽는 데 걸린 초로 기록합니다.',
   [t(cluster!,'세 낱말을 읽고 공통으로 시작하는 자음 묶음을 짚으세요.',cluster!.slice(0,cluster!.startsWith('scr')?3:2),'첫 모음 앞의 철자를 비교합니다. 모음을 따로 끼우지 않습니다.'),
    t(line!,'한 번 자연스럽게 읽고 잠깐 쉰 뒤 다시 읽습니다.',line!,'각 회차의 누락·대치·다시 읽기를 나눠 기록합니다. 스스로 고친 오류를 표시합니다.'),
    ...fresh.map(x=>t(x!,'첫 읽기를 마친 뒤 because 앞의 일이 생긴 까닭을 말합니다.',x!.split(' because ')[1]!,'이유는 because 뒤입니다. 뜻이 같은 우리말도 허용합니다. '+x!.split(' ').length+'개 낱말에서 틀린 수와 소요 시간을 별도로 봅니다.'))],
    '오류가 난 낱말을 짧은 덩어리로 나눕니다. 다음 단원에서 의미 이해를 유지한 상태로 정확도를 비교합니다. 서로 다른 글의 시간만으로 향상을 판단하지 않습니다.')
 })
}
const plots=[
 '학교 가는 길|The bus was late|Mina walked to school|학교 버스가 늦어 Mina는 걸어서 등교했다.|The road was closed|Sam took another route|길이 막혀 Sam은 다른 길로 갔다.|The bike had a flat tire|Leo took the bus|타이어에 바람이 빠져 Leo는 버스를 탔다.',
 '점심 준비|The fridge was empty|Dad went shopping|냉장고가 비어 아빠가 장을 보러 갔다.|The bread was old|Kim made rice instead|빵이 오래돼 Kim은 대신 밥을 지었다.|The soup was hot|May waited before eating|수프가 뜨거워 May는 기다렸다가 먹었다.',
 '동네 운동회|The field was wet|Our team played indoors|운동장이 젖어 팀은 실내에서 경기했다.|The ball was missing|The players borrowed one|공이 없어 선수들은 공을 빌렸다.|The sun was bright|Jo put on a cap|햇빛이 강해 Jo는 모자를 썼다.',
 '조용한 공간|The room was noisy|Tia moved upstairs|방이 시끄러워 Tia는 위층으로 옮겼다.|The library was full|Ben studied at home|도서관이 가득 차 Ben은 집에서 공부했다.|Nora’s music woke the baby|Nora put on headphones to keep the room quiet|음악에 아기가 깨서 Nora는 방을 조용하게 하려고 헤드폰을 썼다.',
 '여행 계획|The train was full|The family booked seats for tomorrow|열차가 만석이라 가족은 내일 좌석을 예약했다.|A storm was coming|The group postponed the hike|폭풍이 다가와 일행이 등산을 미뤘다.|The museum was closed|The tourists visited a park|박물관이 닫혀 관광객이 공원에 갔다.',
 '반려동물|The dog was thirsty|Ari filled a bowl with water|개가 목말라 Ari는 그릇에 물을 채웠다.|The cat was cold|June brought a blanket|고양이가 추워 June은 담요를 가져왔다.|The rabbit needed space|Jim built a larger pen|토끼에게 공간이 필요해 Jim은 더 큰 우리를 만들었다.',
 '과학 전시|The model was fragile|Lena put it in a padded box|모형이 깨지기 쉬워 Lena는 완충재가 든 상자에 넣었다.|The labels were too small|Bo printed larger ones|라벨이 작아 Bo는 더 크게 인쇄했다.|The experiment needed light|The class moved outside|실험에 빛이 필요해 반이 밖으로 옮겼다.',
 '공연의 밤|The lead singer lost her voice|Her friend sang in her place|주 가수의 목소리가 나오지 않아 친구가 대신 노래했다.|The drums were too loud|The band moved them farther back|북이 너무 커서 밴드는 북을 더 뒤로 옮겼다.|Many families could not get tickets|The actors added another show for them|여러 가족이 표를 구하지 못해서 배우들이 공연을 추가했다.']
function stories(){
 return plots.map((s,n)=>{
   const [name,x,y,summary,...other]=split(s)
   return unit(15,name!,'문제가 된 조건과 인물이 취한 행동을 이어 짧게 요약합니다.',
    '첫 장에서 문제를 적고 다음 장에서 달라진 행동을 찾아요. 인물과 행동이 그대로인지 확인한 뒤 한 문장으로 줄입니다.',
    [t('Chapter 1 · '+x+'.','어떤 문제가 생겼나요?',x!,'첫 장에 나온 조건을 확인합니다. 인물이 어떻게 할지는 아직 예상입니다.'),
     t('Chapter 2 · '+y+'.','앞 장과 연결해 전체 내용을 요약하세요.',summary!,'문제와 행동을 둘 다 포함해야 합니다. 다른 말로 표현해도 좋습니다.'),
     ...[0,3].map(j=>t('Scene 1 · '+other[j]+'.\nScene 2 · '+other[j+1]+' because of this.',
       n<4?'두 장면을 읽고 어떤 문제 때문에 어떤 일이 생겼는지 말하세요.':'읽은 뒤 덮고 문제와 대응을 한 문장으로 요약하세요.',other[j+2]!,
       '두 번째 장면의 this는 첫 장면의 상황입니다. 문제·대응이 맞아야 하고 원문을 그대로 외울 필요는 없습니다.'))],
    '이틀 뒤 첫 장을 안 보고 다시 말합니다. 완독 여부와 문제·대응 회상을 구분하고, 사건 연결이 어려우면 두 장면을 다시 짝지어 읽습니다.')
 })
}
function bridge(){
 const rows=[
 '기온|cold 춥다|We wore coats|warm 따뜻하다|We opened a window|hot 덥다|We rested in the shade',
 '빛|dark 어둡다|We turned on a light|bright 밝다|We closed the curtains|sunny 화창하다|We played outside',
 '교통|foggy 안개가 낀|We drove slowly|icy 얼음이 언|We walked carefully|windy 바람이 부는|We canceled the boat trip',
 '가게|closed 닫힌|We went home|open 열린|We went inside|busy 붐비는|We joined the line',
 '날씨|rainy 비가 오는|We stayed indoors|snowy 눈이 오는|We built a snowman|dry 건조하다|We watered the flowers',
 '교실|quiet 조용하다|We read in peace|noisy 시끄럽다|We shut the door|crowded 붐비다|We moved outside',
 '물건|heavy 무겁다|We used a cart|light 가볍다|We carried it by hand|fragile 깨지기 쉽다|We wrapped it in paper',
 '음식|sweet 달다|We added no sugar|salty 짜다|We added water|spicy 맵다|We drank milk',
 '길|narrow 좁다|We walked in a line|steep 가파르다|We stopped to rest|muddy 진흙투성이다|We wore boots',
 '전시품|tiny 아주 작다|We used a lens|valuable 귀중하다|We locked it away|popular 인기가 많다|We put it near the entrance']
 return rows.map((row,n)=>{
   const [name,...raw]=split(row)
   const subject=['It','It','It','The shop','It','The classroom','The package','The soup','The path','The exhibit'][n]!
   const cases=[0,2,4].map(k=>{
     const [word,...gloss]=raw[k]!.split(' '),meaning=gloss.join(' '),action=raw[k+1]!
     return {word,meaning,action,text:subject+' was '+word+', so '+action.charAt(0).toLowerCase()+action.slice(1)+'.'}
   })
   const intro=cases[0]!
   return unit(16,name+'에서 찾는 원인','원인과 결과를 읽고 문맥상 낱말 뜻과 시제 변화를 확인합니다.',
    '한 상황을 가정합니다. so 앞은 원인이고 뒤는 결과입니다. It was cold.를 현재로 바꾸면 It is cold.입니다.',
    [t(intro.text,'원인 표현과 그 뒤에 한 행동을 구별해 말하세요.',intro.word+' → '+intro.action,'so는 앞 상황에 따른 결과를 연결합니다.'),
     t('Yesterday we noticed that '+subject.charAt(0).toLowerCase()+subject.slice(1)+' ___ '+intro.word+'.','어제 관찰한 당시 상태를 과거형으로 보고하세요. is, was 중 하나를 고르고 문장 첫 시간 표현으로 이유를 설명하세요.','was','yesterday는 어제이고 주어는 단수이므로 과거형 was가 맞습니다.'),
     ...cases.slice(1).map(c=>t(c.text,'so 뒤 행동의 이유를 우리말로 쓰고, was 바로 뒤 낱말의 뜻과 was의 현재형을 말하세요.',
       '원인과 낱말 뜻: '+c.word+' ('+c.meaning+') / 현재형: is','원인 근거는 '+subject+' was '+c.word+'입니다. 적절한 우리말 표현을 허용합니다. 뜻, 근거, 시제는 각각 확인합니다.'))],
    '세 기준 중 놓친 부분만 가려서 다시 풉니다. 다음 단원에서는 오늘의 원인과 다른 행동을 연결해 말해 봅니다.')
 })
}
function interviews(){
 const rows=[
 '문구점|pencil ✏️|book 📕|pen 🖊️|ruler 📏',
 '동물원|lion 🦁|tiger 🐯|elephant 🐘|monkey 🐒',
 '길 위|car 🚗|truck 🚚|bike 🚲|taxi 🚕',
 '과일 가게|apple 🍎|pear 🍐|banana 🍌|peach 🍑',
 '파티|balloon 🎈|gift 🎁|cake 🎂|star ⭐',
 '야외 활동|tent ⛺|tree 🌳|flower 🌷|bird 🐦']
 return rows.map((s,n)=>{
   const [name,...sets]=split(s)
   return unit(17,name+' 그림 인터뷰','그림 속 대상을 세고 낯선 질문에 영어 한 문장으로 답합니다.',
    '교사는 How many bags can you see? 하고 묻습니다. I can see two bags.처럼 수와 물건을 함께 말하는 모습을 보여 주세요. 공식 시험 문제는 아닙니다.',
    sets.map((x,i)=>{
      const [word,icon]=x!.split(' '),num=(n+i)%3+2,count=['','','two','three','four'][num]!
      const plural=word!.endsWith('ch')?word+'es':word+'s'
      const question='How many '+plural+' can you see?'
      return t(name+' · '+(i<2?'면접 연습 ':'새 장면 ')+(i+1),i===0?'질문을 듣고 그림을 하나씩 짚으며 수와 대상 이름을 넣어 영어 한 문장으로 답하세요.':i===1?'면접관이 되어 그림의 수를 묻는 영어 질문을 말하세요.':'면접관의 질문을 듣고 수와 이름을 영어 한 문장으로 답하세요.',
       i===1?question:'I can see '+count+' '+plural+'.'+(word==='flower'?' 또는 I can see '+count+' tulips.':''),
       i===1?'How many와 복수 명사, 질문 형태를 확인합니다. 같은 뜻의 질문도 허용합니다.':'수량은 '+count+'입니다. 수량과 대상의 이름, 문장 완성 여부를 따로 확인합니다. 수만 말하면 문장을 완성한 것으로 보지 않습니다. 같은 뜻의 답도 허용합니다.'+(word==='flower'?' 그림은 튤립이므로 flowers와 tulips 모두 인정합니다.':''),
       {art:Array(num).fill(icon).join('　'),...(i===1?{}:{audio:question})})
    }),'점수표에는 듣고 이해함, 정확한 수량과 대상, 영어 발화를 각각 기록합니다. 처음 말하기와 다시 들은 뒤 말하기를 구별합니다.')
 })
}
function letters(){
 const rows=[
 '친구와 약속|친구 Mia|도서관에서 만나자고 제안|Can we meet at the library|공원에서 만나자고 제안|Can we meet at the park|체육관에서 만나자고 제안|Can we meet at the gym',
 '공손한 허락|선생님 Ms. Lee|교실 사용 허락|May I use the classroom|피아노 사용 허락|May I use the piano|컴퓨터 사용 허락|May I use the computer',
 '물건 빌리기|친구 Alex|자전거 빌리기|Can I borrow your bike|카메라 빌리기|Can I borrow your camera|기타 빌리기|Can I borrow your guitar',
 '초대|친구 Joy|생일 파티 초대|Can you come to my birthday party|학교 공연 초대|Can you come to our school show|축구 경기 초대|Can you come to our soccer game',
 '동아리 소개|친구 Ben|그림 동아리 소개|Our art club draws pictures|독서 동아리 소개|Our book club reads books together|노래 동아리 소개|Our singing club sings together',
 '가족에게 소식|할머니 Grandma|동물원 방문 알림|I will visit the zoo|박물관 방문 알림|I will visit the museum|농장 방문 알림|I will visit a farm',
 '선생님께 도움 청하기|선생님 Mr. Kim|과학 과제 도움 요청|Could you help me with my science project|글쓰기 과제 도움 요청|Could you help me with my writing assignment|수학 과제 도움 요청|Could you help me with my math homework',
 '학교 행사 소개|교환학생 Kim|책 축제 안내|We have a book festival|미술 전시 안내|We have an art show|운동회 안내|We have a sports day']
 return rows.map(row=>{
   const [name,who,...actions]=split(row)
   const formal=who!.includes('선생님'),person=who!.slice(who!.indexOf(' ')+1)
   const hello=(formal?'Dear ':'Hi ')+person+','
   const line=(i:number,day:string)=>actions[i]+' on '+day+(/^(May|Can|Could)/.test(actions[i]!)?'?':'.')
   const email=(i:number,day:string)=>hello+'\n'+line(i,day)+'\nBest wishes,\nSol'
   return unit(18,name!,'독자와 목적에 맞는 이메일을 쓰고 말로 핵심을 전합니다.',
    '보내는 사람은 Sol입니다. 인사, 목적, 요일, 마무리와 서명 순서로 씁니다. 친구에게는 Hi를, 선생님께는 Dear와 호칭을 써 봅니다.',
    [t('Best wishes, Sol / '+line(1,'Monday')+' / '+hello,'인사를 맨 앞에 두고 이메일을 다시 배열하세요.',email(1,'Monday'),'읽는 사람을 먼저 부르고 본문을 쓴 다음 끝인사를 합니다.'),
     t('월요일 · '+actions[0]+' · '+who,'이메일을 덮고 목적과 요일을 담은 핵심 문장만 영어로 말하세요.',line(1,'Monday'),'월요일과 '+actions[0]+'의 뜻을 전하면 됩니다. 같은 의미의 표현도 허용합니다.'),
     ...[2,4].map((k,i)=>t('보낸 사람 Sol · '+who+' · '+actions[k]+' · '+(i?'금요일':'수요일'),
      '상대에게 보낼 짧은 영어 이메일을 쓰세요. 인사, 목적과 요일, 마무리와 서명을 넣습니다.',
      email(k+1,i?'Friday':'Wednesday'),'독자에 맞는 인사, '+actions[k]+', 요일, 끝인사와 이름의 네 기준을 확인합니다. 다른 자연스러운 표현을 허용하고 철자는 따로 봅니다.'))],
    '다른 사람이 읽고 알게 된 목적과 요일을 말합니다. 빠뜨린 정보를 덧붙이고 받는 사람을 바꾸어 인사를 다시 씁니다.')
 })
}

export function fullEarly(id:number):Unit[] {
  const builders=[rhythm,()=>pictureUnits(2),soundPairs,()=>pictureUnits(4),patterns,decoding,spelling,readers,rolePlay,listening,dictionary,journals,observation,fluency,stories,bridge,interviews,letters]
  const build=builders[id-1]
  if(!Number.isInteger(id)||!build)throw Error('unsupported_early_profile')
  const units=build()
  if(id===3)units.splice(6,0,...lettersExtra())
  if(id===6)units.splice(5,0,...vowelsExtra())
  return units
}
