// apps/web/src/components/kids/papercut/motion/sentence-train/__tests__/scope.test.ts
import { expect, it } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildWordIslandDraft } from '@/lib/play-content/word-island.draft'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { relations, sentence } from '../round'
import { colours } from '../../chain-reaction/chain'

it('binds the rehearsal to exact generated activities, without treating planned lessons as exposure',()=>{
  const first=buildIslandOne().courses
  const second=buildLetterIsland().courses
  const third=buildPhonicsIsland().courses
  const fourth=buildWordIslandDraft().courses
  const activity=(courses:typeof first,unit:string,day:number,slot:number)=>
    courses.find(c=>c.unitId===unit && c.dayInUnit===day)?.activities[slot-1]
  for(const [word,day,slot,kind] of [['brown',2,4,'repeat'],['green',4,1,'listen'],['white',4,4,'repeat']] as const) {
    expect(colours).toContain(word)
    expect(activity(first,'colors',day,slot)).toMatchObject({kind,target:{word}})
  }
  expect(activity(second,'i2-l07-u2',1,2)).toMatchObject({kind:'listen',target:{word:'end',ko:'끝'}})
  const finish=activity(third,'i3-l11-u1',1,1)
  expect(finish?.kind==='picture-card' && finish.words.some(w=>w.word==='finish' && w.ko==='끝내다')).toBe(true)
  expect(activity(third,'i3-l15-u3',5,2)).toMatchObject({kind:'read-pick',target:{word:'first',ko:'첫 번째의'}})
  for(const key of relations) {
    const item=activity(fourth,key==='in'?'i4-l16-u2':'i4-l16-u3',4,1)
    expect(item).toMatchObject({kind:'sentence-picture',text:sentence(key),
      answer:'/kids/media/word-island/contrast/ball-'+key+'-box.webp'})
    if(item?.kind==='sentence-picture') for(const other of relations)
      expect(item.choices.some(c=>c.image.endsWith('/ball-'+other+'-box.webp'))).toBe(true)
  }
  expect(CURRICULUM_UNITS.find(u=>u.id==='i5-l22-u4')?.activities[1][2]).toBe('sentence-build')
})
