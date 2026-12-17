import type { Task, Unit } from './types'

// Insert after the eight single-vowel lessons and before ck.
// These are print-to-speech tasks. There is no model audio in either independent reading.
const read=(text:string,prompt:string,why:string):Task=>({text,prompt,answer:text,why})
const first='한 번만 소리 내어 읽으세요. 잘 모르는 낱말도 스스로 읽어 보세요.'
const independent='처음에 혼자 정확히 읽은 낱말마다 1점입니다. 순서대로 짚으며 기록하고, 도움이나 재시도는 별도 칸에 적습니다.'
const trio=(text:string,why:string)=>read(text,first,why+' 세 낱말을 각각 확인합니다. '+independent+' 총 3점입니다.')
const story=(text:string,why:string)=>read(text,'두 문장을 순서대로 혼자 읽으세요. 마침표에서 잠깐 쉬세요.',why+' '+independent+' 총 6점입니다. 문장 부호는 점수에 넣지 않습니다.')

export function vowelsExtra():Unit[]{
 return [
  {
   id:6,title:'가운데 소리 바꾸기 · a, e, i',
   goal:'첫소리와 끝소리가 같을 때 가운데 짧은 모음만 바꾸어 세 낱말을 읽습니다.',
   teach:'진도표 · 짧은 a, i, o, u, e를 익힌 뒤 a, e, i를 비교합니다. 미국 영어 예시입니다. 어른이 sat의 세 글자를 차례로 짚고 /s/ /æ/ /t/를 붙여 읽습니다. 가운데 글자만 갈아 set /sɛt/, sit /sɪt/도 읽습니다. 글자 이름으로 읽지 않습니다. 연습 뒤에는 시범을 가리고 A와 B를 한 장씩 보여 줍니다. 예외어는 없습니다.',
   steps:[
    read('bat   bet   bit','가운데 글자를 하나씩 짚고 세 낱말을 왼쪽부터 읽으세요.','/b/와 /t/를 유지한 채 /æ/ → /ɛ/ → /ɪ/로 바꿉니다. 세 낱말의 모음이 모두 같게 들리면 가운데만 다시 대조합니다.'),
    read('lid   lad   led','첫 글자와 끝 글자를 확인하세요. 이번에는 가운데 소리가 어느 순서로 바뀌는지 생각하며 읽으세요.','lid /lɪd/, lad /læd/, led /lɛd/ 순서입니다. 앞 연습의 모음 순서를 그대로 외워 읽지 않았는지 확인합니다.'),
   ],
   a:trio('pet   pit   pat','첫소리 /p/와 끝소리 /t/ 사이에서 /ɛ/ → /ɪ/ → /æ/ 순서로 읽습니다.'),
   b:trio('bad   bid   bed','bad /bæd/, bid /bɪd/, bed /bɛd/로 읽습니다. 끝의 /d/를 생략하거나 뒤에 모음을 붙이지 않습니다.'),
   follow:'서로 바꿔 읽은 두 모음만 카드에 씁니다. 다음 날 첫소리와 끝소리를 고정하고 모음 카드를 바꿔 읽습니다. 연습 기록과 첫 읽기 기록을 합치지 않습니다.',
  },
  {
   id:6,title:'입 모양과 짧은 소리 · o, u',
   goal:'새 낱말에서 짧은 o와 u를 구별하고 세 낱말에서 끝소리의 변화도 놓치지 않습니다.',
   teach:'진도표 · a, e, i 비교 다음에 o와 u를 대조합니다. 어른이 hot /hɑt/과 hut /hʌt/을 천천히 읽고 가운데 소리만 다시 들려줍니다. 미국 영어 발음 예시이며 지역에 따른 짧은 o의 소리 차이는 인정합니다. 같은 기준으로 두 모음을 구별하는지 확인합니다. 연습에서만 시범을 보이고 A와 B는 따로 제시합니다. 예외어는 없습니다.',
   steps:[
    read('cot   cut   cub','첫 두 낱말의 가운데 소리를 바꾸어 읽으세요. 셋째 낱말은 끝소리를 바꾸세요.','cot에서 cut으로 갈 때 /ɑ/가 /ʌ/로 바뀝니다. cub은 cut의 모음을 유지하고 끝을 /b/로 읽습니다.'),
    read('rub   rut   rot','처음에는 끝소리만, 다음에는 가운데 소리만 바꾸어 세 낱말을 읽으세요.','rub에서 rut으로 갈 때 끝이 /b/에서 /t/로 바뀝니다. rot에서는 끝을 유지하고 짧은 o로 바꿉니다.'),
   ],
   a:trio('not   nut   nun','not /nɑt/에서 nut /nʌt/으로 모음만 바꿉니다. nun /nʌn/에서는 첫소리와 모음은 유지하고 끝만 /t/에서 /n/으로 바꿉니다.'),
   b:trio('pup   pop   pot','pup /pʌp/에서 pop /pɑp/으로 모음을 바꾸고 pot /pɑt/에서는 끝을 /t/로 바꿉니다.'),
   follow:'두 색의 카드로 o와 u를 구별한 다음 색을 가리고 같은 소리를 찾습니다. 색을 보고 고른 결과는 독립 낭독에 포함하지 않습니다.',
  },
  {
   id:6,title:'낱말에서 짧은 말덩이로 · 새 조합 읽기',
   goal:'세 글자 낱말의 소리를 합치고, 짧은 모음이 섞인 세 낱말을 순서대로 이어 읽습니다.',
   teach:'진도표 · 다섯 단모음을 섞어 한 줄로 읽습니다. 어른이 dim을 /d/ /ɪ/ /m/으로 나누어 붙인 뒤 big dim sun을 한 덩이로 읽습니다. 뒤의 낱말이 보인다고 첫 낱말을 짐작하지 않습니다. 연습에서만 손가락으로 안내합니다. A와 B에서는 그림이나 뜻을 미리 주지 않습니다. 예외어는 없습니다.',
   steps:[
    read('big wet dog','첫 낱말의 소리를 하나씩 낸 뒤 붙이세요. 나머지 두 낱말까지 이어 읽으세요.','big은 /b/ /ɪ/ /ɡ/를 붙입니다. wet의 짧은 e와 dog의 짧은 o도 확인합니다. dog은 지역에 따라 /dɔɡ/ 또는 /dɑɡ/로 읽을 수 있습니다.'),
    read('bus sun gum','세 낱말을 읽고, 소리가 같은 가운데 글자를 차례로 가리키세요.','세 낱말 모두 가운데 u를 /ʌ/로 읽습니다. 끝소리는 차례로 /s/, /n/, /m/입니다.'),
   ],
   a:trio('fat tan hen','fat과 tan은 짧은 a, hen은 짧은 e입니다. 첫 낱말과 두 번째 낱말에서 /t/의 위치가 다릅니다.'),
   b:trio('mop tin mug','mop은 짧은 o, tin은 짧은 i, mug는 짧은 u입니다. 세 낱말을 각각 분리해 적힌 순서대로 읽습니다.'),
   follow:'한 줄을 읽은 다음 낱말 카드를 섞어 하나씩 읽습니다. 묶음에서는 맞고 낱말에서 틀렸다면 그 낱말을 세 소리로 나누어 붙입니다.',
  },
  {
   id:6,title:'두 문장 첫 읽기 · 다섯 단모음 누적 확인',
   goal:'두 문장에서 a, e, i, o, u를 모두 만나도 낱말을 빠뜨리지 않고 독립적으로 읽습니다.',
   teach:'진도표 · 단모음이 섞인 말덩이에서 두 문장으로 넘어갑니다. 시범은 “Kit sat. Kit hid.”입니다. Kit을 /k/ /ɪ/ /t/로 나눈 뒤 두 문장을 붙여 읽고 점에서 쉽니다. 첫 글자가 큰 이름도 같은 소리 규칙으로 읽습니다. 연습 후 시범을 가리고 A와 B의 첫 낭독이 모두 끝날 때까지 교정하지 않습니다. 예외어는 없습니다.',
   steps:[
    read('Jim got wet. Gus ran.','이름을 먼저 찾아보세요. 두 문장을 읽고 두 이름의 가운데 소리가 어떻게 다른지 들어 보세요.','Jim은 짧은 i /ɪ/, Gus는 짧은 u /ʌ/입니다. got, wet, ran의 가운데는 차례로 짧은 o, e, a입니다.'),
    read('Tim fed Gus. Tom fed Nan.','첫 문장의 마지막 낱말을 읽은 뒤 잠깐 쉬세요. 두 번째 문장도 끝까지 읽으세요.','Tim과 Tom의 가운데는 짧은 i와 o입니다. fed의 /ɛ/, Gus의 /ʌ/, Nan의 /æ/를 구별합니다.'),
   ],
   a:story('Bob dug. Red mud hit Jan.','Bob, dug, Red, mud, hit, Jan의 모음은 o, u, e, u, i, a 순서입니다. Red를 빼고 읽으면 해당 낱말 점수를 주지 않습니다.'),
   b:story('Ron met Liz. Val had fun.','Ron, met, Liz, Val, had, fun의 모음은 o, e, i, a, a, u 순서입니다. 이름도 빠짐없이 읽어야 합니다.'),
   follow:'A를 먼저 기록하고 B는 다음 날에 처음 보여 줍니다. 각각 6점으로 기록한 뒤 틀린 단모음에 표시합니다. 자음만 틀린 경우는 모음 오류로 세지 않습니다. 둘 다 끝난 뒤에만 다시 읽습니다.',
  },
 ]
}

// Revisit the same short vowel with a new onset or coda before mixed practice.
export function singleVowelPractice():Unit[]{
 const pair=(text:string,guide:string,independent=false):Task=>read(text,
  independent?'처음 보는 두 낱말을 왼쪽부터 한 번 소리 내어 읽으세요.':'두 낱말을 읽으면서 바뀐 자리에 손을 대고, 다시 처음부터 끝까지 이어 읽으세요.',
  guide+(independent?' 도움 없이 처음부터 정확히 읽은 낱말마다 1점입니다. 총 2점입니다. 모음과 자음의 오류를 구분하고, 다시 읽은 점수는 별도로 표시하세요.':' 가운데 소리가 그대로인지 확인합니다.'))
 return [
  {id:6,title:'a 소리로 읽기 · 끝소리와 첫소리 바꾸기',goal:'짧은 a를 유지하며 첫 자음과 끝 자음을 구별해요.',
   teach:'낱말 sat에서 /s/와 /t/를 짚고 가운데 /æ/를 짧게 소리 내요. 다음에는 자음 한 글자만 바꿔요. 글자 이름 대신 소리를 이어 보세요. 예외어는 없습니다.',
   steps:[pair('cat   cap','cat /kæt/과 cap /kæp/의 마지막 /t/와 /p/가 다릅니다.'),pair('map   mat','map /mæp/과 mat /mæt/에서는 끝소리가 /p/에서 /t/로 바뀝니다.')],
   a:pair('bag   rag','bag /bæɡ/, rag /ræɡ/. 첫소리 /b/와 /r/를 구별합니다.',true),
   b:pair('fan   van','fan /fæn/, van /væn/. /f/와 /v/를 구별하고 n 앞의 자연스러운 모음 변화는 인정합니다.',true),
   follow:'끝소리를 빠뜨리면 마지막 칸에 손을 놓고 멈춰요. 첫소리가 달랐다면 처음 칸을 바꾸며 두 낱말을 다시 읽어요.'},
  {id:6,title:'e 소리로 읽기 · 같은 끝소리 찾기',goal:'짧은 e를 글자 이름으로 읽지 않고 자음 사이에서 연결해요.',
   teach:'Ben /bɛn/의 세 소리를 손가락으로 하나씩 세고 붙여요. 가운데는 짧은 /ɛ/입니다. 첫 글자가 달라져도 가운데 소리를 유지해요. 예외어는 없습니다.',
   steps:[pair('men   pen','men /mɛn/, pen /pɛn/. 첫 자음이 /m/에서 /p/로 바뀝니다.'),pair('ten   den','ten /tɛn/, den /dɛn/. 혀 위치를 유지하고 첫소리의 차이를 들어 봅니다.')],
   a:pair('jet   net','jet /dʒɛt/, net /nɛt/. 첫 자음이 달라도 끝의 /t/를 살립니다.',true),
   b:pair('leg   peg','leg /lɛɡ/, peg /pɛɡ/. 첫소리를 바꾸고 끝소리 /ɡ/를 유지합니다. 지역별 자연스러운 모음 차이는 허용합니다.',true),
   follow:'처음 소리에서 막혔는지 가운데 모음에서 막혔는지 나눠 기록합니다. 짧은 e가 들어간 새 카드로 다시 읽어 보세요.'},
  {id:6,title:'u 소리로 읽기 · 모음을 지키며 연결하기',goal:'첫소리나 끝소리가 달라져도 가운데의 짧은 u를 유지해요.',
   teach:'hum /hʌm/에서 가운데 /ʌ/를 짧게 내고 앞뒤 소리를 붙여요. 뒤에 불필요한 모음을 덧붙이지 않아요. 예외어는 없습니다.',
   steps:[pair('bug   rug','bug /bʌɡ/, rug /rʌɡ/. 첫 자음이 /b/에서 /r/로 바뀝니다.'),pair('bun   sun','bun /bʌn/, sun /sʌn/. 첫 자음만 바뀝니다.')],
   a:pair('hut   tub','hut /hʌt/, tub /tʌb/. 양끝 자음이 모두 달라집니다.',true),
   b:pair('pug   jug','pug /pʌɡ/, jug /dʒʌɡ/. 끝에 모음을 붙이지 않습니다.',true),
   follow:'가운데 글자만 보인 채 소리를 내고 첫 글자와 마지막 글자를 차례로 열어 이어 읽습니다. 다른 모음과 섞기 전에 처음 읽은 기록을 남겨요.'},
 ]
}
