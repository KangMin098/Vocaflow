// apps/web/src/components/kids/papercut/motion/story/__tests__/speech.test.ts
import { it,expect } from 'vitest'
import roster from '@/lib/play-world/friends/roster.json'
import { habits, habitLabelAt, knownHabit } from '../../world/habits'
import { storyVoice, habitVoice, mouthOpen } from '../speech'
import { BOARD, cuesOf } from '../cues'
import { faceReady } from '../encounters'

it('30명 모두 자기 레벨에서 배웠고 실제 녹음이 있는 낱말만 표시한다',()=>{
  expect(roster.friends).toHaveLength(30)
  for (const f of roster.friends) {
    const name=f.name.toLowerCase(), word=habits[name].word
    expect(f.words).toContain(word)
    expect(knownHabit(name,()=>false)).toBeNull()
    expect(knownHabit(name,w=>w===word)).toBe(word)
    expect(habitVoice(word)?.seconds).toBeLessThanOrEqual(1.6)
  }
  expect(knownHabit('dov',w=>w==='shell')).toBeNull()
  expect([0,2.44,2.45,4.05].map(t=>habitLabelAt(t,false))).toEqual([false,false,true,false])
  expect(habitLabelAt(0,true)).toBe(true)
})
it('화자까지 맞는 13개 원음은 얼굴이 나온 뒤 시작해 컷 안에서 끝난다',()=>{
  let n=0
  for(const s of BOARD) {
    const cues=cuesOf(s)
    s.cuts.forEach((c,i)=>{
      for(const [who,text] of c.lines??[]) {
        const v=storyVoice(text)
        if(!v) continue
        n++
        expect(v.key.split('/')[1]).toBe(who)
        expect(faceReady(s,cues[i],who)+.4+v.seconds,s.id).toBeLessThanOrEqual(c.s)
        expect(v.energy?.length).toBe(Math.ceil(v.seconds*20))
        const playback={clip:v.clip,currentTime:v.energy!.indexOf('9')/20+.001,playing:true}
        expect(mouthOpen(v,playback)).toBe(true)
        expect(mouthOpen(v,{...playback,playing:false})).toBe(false)
        expect(mouthOpen(v,{...playback,clip:'other'})).toBe(false)
        expect(mouthOpen(v,{...playback,currentTime:v.seconds})).toBe(false)
        expect(mouthOpen(v,undefined)).toBe(false)
      }
    })
  }
  expect(n).toBe(13)
})
