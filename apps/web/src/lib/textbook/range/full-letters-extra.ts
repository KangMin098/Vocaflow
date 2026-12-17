import type { Task, Unit } from './types'

// Each triple names the reference, the matching word and the contrast.
// Positions below refer to the complete three-word recording, not just the two choices.
type Row = [
  letter:string, sound:string, tip:string, contrast:string,
  model:string, guided:string, firstCheck:string, delayedCheck:string,
  positions:string
]
const rows:Row[]=[
 ['a','/æ/','입을 넓게 열어 짧게 소리 내요.','글자 이름처럼 읽는 긴 소리와 달라요.',
  'cat map cup','hat bag hut','bat jam jug','cap nap cup','2332'],
 ['c','/k/','혀 뒤쪽에서 공기를 막았다가 짧게 터뜨려요.','같은 글자도 다른 낱말에서는 /s/가 될 수 있어요. 오늘은 /k/만 찾아요.',
  'cat cup sun','cake cap tape','comb car toe','cookie cow pig','3223'],
 ['d','/d/','혀끝을 윗니 바로 뒤에 댔다가 떼요.','목에 손을 가볍게 대고 /t/와 울림을 비교해요.',
  'dog duck top','doll door tall','day deer tea','dad dish fish','2323'],
 ['e','/ɛ/','입을 살짝 벌리고 가운데 모음을 짧게 내요.','글자 이름을 길게 말하는 소리와 구별해요.',
  'bed red bad','pet net pit','bell leg ball','ten wet tin','3232'],
 ['g','/ɡ/','혀 뒤쪽에서 소리를 시작해요.','다른 낱말에서 /dʒ/로 읽는 경우도 있어요. 오늘은 /ɡ/만 찾아요.',
  'goat goose coat','game girl cake','gate gift kite','gold gum cold','2233'],
 ['h','/h/','손바닥을 입 앞에 놓고 가볍게 나오는 숨을 느껴요.','뒤의 모음을 길게 늘이지 말고 맨 앞의 숨소리를 들어요.',
  'hat hand mat','hen hop pen','head house bed','hair horse bear','3322'],
 ['i','/ɪ/','입술에 힘을 빼고 짧게 소리 내요.','글자 이름과 다른 소리예요. 입을 옆으로 길게 당기지 않아요.',
  'pig fish peg','sit pin sat','big hill bag','ship kiss shop','3223'],
 ['j','/dʒ/','혀로 공기를 잠깐 막은 뒤 마찰 소리로 이어 가요.','/tʃ/로 시작할 때와 목의 울림을 비교해요.',
  'jelly jar cherry','jacket juice cheese','jeep jump sheep','jog jet chair','2332'],
 ['k','/k/','혀 뒤쪽에서 공기를 막았다 내보내요.','소리가 같아도 첫 글자는 다를 수 있어요. 듣기에서는 글자 이름을 묻지 않아요.',
  'kitchen key tea','kettle kite game','kid king pig','kitten kick chicken','3232'],
 ['l','/l/','혀끝을 윗니 뒤에 대고 양옆으로 공기를 내보내요.','혀끝을 붙이지 않는 /r/와 비교해요.',
  'light leaf right','lemon lamp melon','lake lion rake','log ladder dog','2323'],
 ['n','/n/','입술을 열고 혀끝을 윗니 뒤에 댄 채 코로 울려요.','입술을 붙이는 /m/과 비교해요.',
  'nose nail mouse','net nest mat','noodle night milk','neck nine duck','3322'],
 ['o','/ɑ/','미국 영어 음원에 맞춰 턱을 내리고 짧은 모음을 들어요.','글자 이름처럼 입술을 둥글게 오므리며 끝나는 소리와 달라요.',
  'hot top hat','mop sock map','pot dot pet','hop rock hip','2233'],
 ['q','/kw/','q 뒤에 u가 붙은 qu를 짚어요. /k/를 내자마자 입술을 둥글게 모아 /w/로 이어요.','/k/ 하나만 들리면 두 소리가 모두 맞은 것이 아니에요.',
  'quilt queen cat','quack quick cap','question quiet key','quit quiz kid','2332'],
 ['r','/r/','혀끝을 윗니 뒤에 붙이지 않고 입술을 살짝 모아요.','혀끝이 닿는 /l/과 비교해요.',
  'rabbit rug lamp','red rain lip','ring rope leaf','road rose light','3223'],
 ['u','/ʌ/','입술을 둥글게 하지 않고 입을 편하게 열어요.','글자 이름처럼 읽거나 입술을 둥글게 내밀어 내는 소리와 달라요.',
  'sun cup sock','bug mud bag','bus nut bed','duck hug deck','2323'],
 ['v','/v/','아랫입술에 윗니를 살짝 대고 소리를 이어 가요.','/f/와 입 모양은 비슷하지만 목이 울려요.',
  'vase vacuum fan','vine violin fish','van vet face','voice vest feet','3232'],
 ['w','/w/','입술을 둥글게 모았다가 바로 벌려요.','윗니가 아랫입술에 닿는 /v/와 비교해요.',
  'water wave van','wing wall vine','window wagon pillow','web wolf fox','2233'],
 ['x','/ks/','낱말 끝에서 /k/ 다음에 바로 /s/를 붙여요.','마지막 /s/ 하나만 같거나 /k/ 하나만 같으면 두 소리가 모두 맞지는 않아요.',
  'fox box bus','mix fix milk','ox wax beak','socks six rice','3322'],
 ['y','/j/','혀 앞쪽을 입천장 가까이 올렸다가 뒤의 모음으로 곧바로 이어요.','여기서는 낱말 맨 앞에 오는 자음 소리만 들어요. 다른 자리에서는 모음이 되기도 해요.',
  'yes yellow red','yard yawn arm','yogurt yarn jar','yummy young honey','3223'],
 ['z','/z/','혀끝 가까이로 바람을 내보내면서 목을 가볍게 울려요.','목의 울림이 없는 /s/와 비교해요.',
  'zoo zip soup','zigzag zoom sun','zipper zebra sock','zone zero seal','2332']
]

const stages=['어른과 함께','귀로 고르기','새 낱말에 도전','다음 시간에 듣기']
export function lettersExtra():Unit[]{
 return rows.map(([letter,sound,tip,contrast,model,guided,firstCheck,delayedCheck,positions])=>{
   const vowels='aeiou'.includes(letter)
   const part=vowels?'가운데 짧은 모음':letter==='x'?'맨 끝의 두 소리':letter==='q'?'맨 앞의 두 소리':'첫소리'
   const glyph=letter==='q'?'Q q · qu':letter.toUpperCase()+' '+letter
   const sample=model.split(' ')[0]!
   const point=vowels?'가운데':letter==='x'?'맨 끝':letter==='q'?'맨 앞의 두 글자':'맨 앞'
   const cue=vowels?'가운데 모음만 들어요.':letter==='x'?'끝의 두 소리를 모두 들어요.':letter==='q'?'앞의 두 소리를 모두 들어요.':'첫소리만 들어요.'
   const tasks=[model,guided,firstCheck,delayedCheck].map((line,i):Task=>{
     const [base,match,different]=line.split(' ')
     const second=positions[i]==='2'
     const audio=(second?[base,match,different]:[base,different,match]).join('. ')+'.'
     const support=i===0?'어른과 같이 들어요. ':i===1?'어른이 시작만 알려 줘요. ':'도움 없이 들어요. '
     return {
       text:'소리 카드 · '+glyph+' · '+stages[i]+'\n첫째는 듣기만　｜　둘째 또는 셋째 고르기',
       prompt:support+cue+' 첫 낱말과 그 소리가 같은 말을 둘째와 셋째 중 하나만 골라 따라 말해요.',
       audio,
       answer:match!,
       why:(base==='socks'?'양말 두 짝을 가리키는 socks의 끝 철자 cks와 six의 x는 모두 /ks/로 들립니다. 철자 대신 끝의 두 소리로 판단합니다. ':'')+'기준 낱말 ‘'+base+'’의 '+part+' '+sound+'에 맞는 말은 '+(second?'두':'세')+' 번째 ‘'+match+'’입니다. ‘'+different+'’에서는 해당 소리가 다릅니다. '+
          (i<2?'구별한 뒤 두 낱말을 천천히 다시 들려주고 같은 부분을 함께 말합니다.':'첫 반응에서 고른 낱말을 기록합니다. 발음의 유창성은 따로 관찰하고, 재생 후 바꾼 답은 첫 반응과 구분합니다.')
     }
   })
   return {
     id:3,title:glyph+' · '+part+' 찾기',
     goal:'글자 카드 '+glyph+' · '+part+' '+sound+' 듣기. 다른 낱말에서도 같은 소리를 구별합니다.',
     teach:'어른이 안내를 읽어 주세요. 대문자와 소문자를 짚고 '+sample+'의 '+point+'에서 들리는 소리를 보여 주세요. '+tip+' '+contrast+
       ' 첫 연습은 세 낱말을 끝까지 듣고 아이와 함께 고릅니다. 다음 연습은 시작만 알려 주세요.',
     steps:tasks.slice(0,2),a:tasks[2]!,b:tasks[3]!,
     follow:'확인 문제 두 개는 다른 날에 들려주세요. 모두 마친 뒤 '+sample+'에서 '+part+' 부분을 따로 내고 나머지 소리와 다시 붙여 보세요. 글자를 가린 뒤에도 같은 소리를 찾는지 봅니다.'
   }
 })
}
