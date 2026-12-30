// apps/web/src/components/kids/papercut/motion/story/__tests__/encounters.test.ts
import { it, expect } from 'vitest'
import raw from '../board.json'
import { BOARD, cuesOf, secondsOf } from '../cues'
import { encounter, faceReady, lineAt } from '../encounters'

it('섬마다 다른 만남 다섯을 쓰고 전체 여섯 가지를 쓴다', () => {
  expect(new Set(Object.values(encounter)).size).toBe(6)
  for (let i=1;i<=6;i++) {
    const meet = BOARD.filter(s=>s.island===i && s.kind==='meet')
    expect(new Set(meet.map(s=>encounter[s.friend!])).size).toBe(5)
  }
})
it('173컷 전부에서 보이는 화자만 0.3초 뒤 말하며 총 시간과 원 대사를 보존한다', () => {
  let n = 0, lines = 0
  BOARD.forEach((s,k)=>{
    const cues = cuesOf(s)
    expect(secondsOf(s)).toBe(raw[k].cuts.reduce((v,c)=>v+c.s,0))
    s.cuts.forEach((c,i)=>{
      n++
      const q = cues[i], id = s.id + ' ' + i
      const original = raw[k].cuts[i]
      expect(c.lines).toEqual('lines' in original ? original.lines : undefined)
      if (s.kind === 'meet') {
        expect(c.s,id).toBeGreaterThanOrEqual(3)
        expect(c.s,id).toBeLessThanOrEqual(8)
      }
      if (!c.lines?.length) {
        expect(lineAt(s,q,i,c.s/2)).toBeNull()
        return
      }
      expect(c.lines).toHaveLength(1)
      lines++
      const [who,text]=c.lines[0], ready = faceReady(s,q,who)
      if(who==='hero') expect(q.hero && c.pose,id).toBeTruthy()
      expect(ready+.4,id).toBeLessThan(c.s)
      expect(lineAt(s,q,i,ready+.3),id).toBeNull()
      expect(lineAt(s,q,i,ready+.41),id).toMatchObject({who,text})
      expect(lineAt(s,q,i,c.s),id).toBeNull()
    })
  })
  expect([n,lines]).toEqual([173,49])
})
