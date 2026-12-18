'use client'
import {useRef,useState} from 'react'
import {pictureProtocol} from './picture-trial'

export function PictureTrial({version}:{version:string}){
 const operation=useRef(0)
 const [note,setNote]=useState('')
 const [plan,setPlan]=useState<Awaited<ReturnType<typeof pictureProtocol>>>()
 async function compare(files:File[]){
  const request=++operation.current
  setPlan(undefined)
  setNote('판본과 학습판 파일을 대조하고 있습니다.')
  try{
   const catalog=files.find(f=>/\.json$/i.test(f.name))
   const student=files.find(f=>/\.html$/i.test(f.name))
   if(files.length!==2||!catalog||!student||catalog.size>2000000||student.size>300000000||!student.size)throw Error()
   const result=await pictureProtocol(version,JSON.parse(await catalog.text()),await student.arrayBuffer())
   if(request!==operation.current)return
   setPlan(result)
   setNote('현재 원고와 비교 목록의 판본이 같고 학습판 해시가 일치합니다. 이용 권리와 청취 검수는 별도입니다.')
  }catch{
   if(request===operation.current)setNote('확장판 비교 목록과 학습판이 현재 판본에 맞는지 확인하세요.')
  }
 }
 function download(){
  if(!plan||plan.digest!==version)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}))
  link.download='everyEN-trial-draft-11-expanded.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 return <details className="min-w-0 rounded-lg border border-[var(--bd)] p-3">
  <summary className="cursor-pointer font-semibold">1,000단어판 모의 비교 계획</summary>
  <p className="my-2 text-sm">확장판 비교 목록 JSON과 학생용 HTML을 함께 선택하세요. 파일을 서버로 보내지 않고 이 기기에서 대조합니다.</p>
  <input type="file" multiple accept=".json,.html" aria-label="확장판 목록과 학습판" className="block w-full min-w-0 max-w-full text-sm"
   onChange={e=>{void compare(Array.from(e.target.files??[]));e.target.value=''}}/>
  <p role="status" className="my-2 text-sm">{note}</p>
  {plan&&<button type="button" onClick={download} className="min-h-11 rounded-md border border-[var(--bd)] px-3">모의 비교 계획 받기</button>}
 </details>
}
