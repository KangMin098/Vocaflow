import type { Unit,Task } from './types'
import { round1 } from './mock-round1'
import { round2 } from './mock-round2'
import { round3 } from './mock-round3'
import { round4 } from './mock-round4'
import { round5, hearing5 } from './mock-round5'
import { round6, hearing6 } from './mock-round6'
import { round7, hearing7 } from './mock-round7'
import { round8, hearing8 } from './mock-round8'
import { round9, hearing9 } from './mock-round9'
import { round10, hearing10 } from './mock-round10'
import { round11, hearing11 } from './mock-round11'
import { round12, hearing12 } from './mock-round12'
import { round13, hearing13 } from './mock-round13'
import { round14, hearing14 } from './mock-round14'
import { round15, hearing15 } from './mock-round15'
import { round16, hearing16 } from './mock-round16'
import { round17, hearing17 } from './mock-round17'
import { round18, hearing18 } from './mock-round18'
import { round19, hearing19 } from './mock-round19'
import { round20, hearing20 } from './mock-round20'
import { round21, hearing21 } from './mock-round21'
import { round22, hearing22 } from './mock-round22'
import { round23, hearing23 } from './mock-round23'
import { round24, hearing24 } from './mock-round24'
import { round25, hearing25 } from './mock-round25'
import { round26, hearing26 } from './mock-round26'
import { round27, hearing27 } from './mock-round27'
import { round28, hearing28 } from './mock-round28'
import { round29, hearing29 } from './mock-round29'
import { round30, hearing30 } from './mock-round30'

const readings=[round1,round2,round3,round4,round5,round6,round7,round8,round9,round10,round11,round12,round13,round14,round15,round16,round17,round18,round19,round20,round21,round22,round23,round24,round25,round26,round27,round28,round29,round30]
const additions=[hearing5,hearing6,hearing7,hearing8,hearing9,hearing10,hearing11,hearing12,hearing13,hearing14,hearing15,hearing16,hearing17,hearing18,hearing19,hearing20,hearing21,hearing22,hearing23,hearing24,hearing25,hearing26,hearing27,hearing28,hearing29,hearing30]
export const mockCount=readings.length
export function additionalHearing(k:number){
 const factory=additions[k-4]
 if(!factory)throw Error('mock_hearing')
 return factory()
}
const weight=(n:number)=>[6,12,16,24,30,32,34,37,39,41].includes(n)?3:2
export function fullMock(hearing:Task[],k:number):Unit{
 if(hearing.length!==17||!Number.isInteger(k)||k<0||k>=mockCount)throw Error('mock_round')
 const items=hearing.map((a,i)=>({...a,prompt:a.prompt+' ['+weight(i+1)+'점]'}))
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
 items.push(...readings[k]!())
 if(items.length!==45||items.filter(t=>t.audio).length!==17) throw Error('mock_shape')
 return {id:37,title:(k+1)+' · 영어 종합 자체 모의 '+(k+1)+'회',goal:'자체 모의 45문항에서 청취와 독해의 근거를 찾아 답한다.',
  teach:'자체 모의 100점. 0~20분은 듣기 1~17번, 20~35분은 독해 18~30번, 35~55분은 31~40번, 55~70분은 장문 41~45번이다. 44·45번까지 같은 시험지에서 푼다. 청취는 단답, 독해는 선택 번호로 답한다. 듣기 사이에는 기록 시간 15초를 둔다. 배점은 각 발문 끝에 표시했다. 이미 본 문항이나 지문은 첫 시도 점수에서 제외한다.',
  steps:items.slice(0,43),a:items[43]!,b:items[44]!,follow:'청취 37점과 독해 63점을 분리한다. 음질 문제는 미측정으로 표시한다. 실제 방송 길이와 난도, 문항 간 독립성이 검증되기 전 공식 점수와 비교하지 않는다.'}
}
