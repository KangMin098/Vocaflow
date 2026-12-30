// apps/web/src/components/kids/papercut/motion/story/__tests__/passage.test.ts
import { it, expect } from 'vitest'
import { passage } from '../passage'
const films = { opening:'open', closing:'close', sailing:'sail', meetings:[1,3,0,6] }
it('섬마다 여는 장면과 신청한 만남만 뒤따르고 마침 영상 뒤 항해와 일기를 한 번씩만 보인다',()=>{
  for(let i=1;i<=6;i++) expect(passage(i,films)).toEqual([
    {type:'film',src:'open'},{type:'scene',id:'i'+i+'-open'},
    {type:'scene',id:'i'+i+'-l1'},{type:'scene',id:'i'+i+'-l3'},
    {type:'film',src:'close'},{type:'scene',id:'i'+i+'-close',afterFilm:true},
    {type:'film',src:'sail'},{type:'diary'}
  ])
})
it('줄임 모드는 영상을 생략하고 등불부터 정지 그림으로 보인다',()=>{
  expect(passage(1,{...films,meetings:[],reduced:true})).toEqual(passage(1,{}))
  expect(passage(1,{})).toEqual([{type:'scene',id:'i1-open'},{type:'scene',id:'i1-close',afterFilm:false},{type:'sail'},{type:'diary'}])
})
