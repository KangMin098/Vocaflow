import { createHash } from 'node:crypto'

import type { Lesson, LessonItem } from './studio-lessons'

type Pair = {kind:number; a:string; b:string; points:number; seconds:number}
const edition = (lessons:Lesson[]) => createHash('sha256').update(JSON.stringify(lessons)).digest('hex')
const text = (x:unknown):x is string => typeof x==='string' && !!x.trim()
const escape = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normalized = (s:string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ')
const keys = (x:unknown,fields:string): x is Record<string,unknown> =>
  !!x && typeof x==='object' && !Array.isArray(x) &&
  JSON.stringify(Object.keys(x).sort())===JSON.stringify(fields.split(' ').sort())
function ensure(ok:unknown,error:string):asserts ok { if(!ok) throw Error('exam_'+error) }
const integer = (n:unknown,max:number):n is number => typeof n==='number' && Number.isInteger(n) && n>0 && n<=max

// Approved local originals only. The caller must enforce the current
// operator/edition check. A declaration cannot unlock external materials.
export function examDefaults(lessons:Lesson[]) {
  const blueprint:Pair[]=[]
  for(const lesson of lessons) {
    // Preserve delayed-check reserves, timed comparisons and paired tasks.
    if(![1,2,5,10].includes(lesson.kind)) continue
    const a=lesson.items[0]
    const b=lesson.items.find(i=>a && i.id!==a.id && i.choices.length===a.choices.length &&
      normalized(i.passage)!==normalized(a.passage))
    if(a && b) blueprint.push({kind:lesson.kind,a:a.id,b:b.id,points:10,seconds:lesson.kind===2?90:60})
  }
  return {mode:'private_original',rights:'own_material_only',school:'교내 연습',
    scope:blueprint.map(p=>'유형 '+p.kind).join(' · ')||'선택 범위',edition:edition(lessons),
    minutes:Math.max(1,Math.ceil(blueprint.reduce((n,x)=>n+x.seconds,0)/60)),listening:false,blueprint}
}

function page(title:string,header:string,body:string) {
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+
    '</title><style>@page{size:A4;margin:17mm}body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:auto;padding:24px;color:#153547;overflow-wrap:anywhere}header{border-top:6px solid #116950}h1{font-size:26px}h2{font-size:17px}article,tr{break-inside:avoid}article{border-top:1px solid #a3bbb5;padding:1em 0}blockquote{white-space:pre-wrap;margin:0;background:#edf6f1;padding:1em}li{padding:3px}small{color:#375557}table{border-collapse:collapse;width:100%}td,th{border:1px solid #789;padding:6px;text-align:left}@media print{body{padding:0}}</style><body><header><h1>'+title+'</h1>'+header+'</header><main>'+body+'</main></body></html>'
}

export function examPack(lessons:Lesson[],options:unknown) {
  ensure(keys(options,'mode rights school scope edition minutes listening blueprint'),'shape')
  ensure(options.mode==='private_original'&&options.rights==='own_material_only','rights')
  ensure(options.edition===edition(lessons),'stale_edition')
  ensure(options.listening===false,'audio_missing')
  ensure(text(options.school)&&options.school.length<=80&&text(options.scope)&&options.scope.length<=240,'scope')
  ensure(integer(options.minutes,180)&&Array.isArray(options.blueprint)&&options.blueprint.length>0&&options.blueprint.length<=50,'blueprint')
  const used=new Set<string>()
  const passages=new Set<string>()
  const rows=options.blueprint.map((line,index)=>{
    ensure(keys(line,'kind a b points seconds') && integer(line.kind,12) && text(line.a) && text(line.b) &&
      integer(line.points,100) && integer(line.seconds,1800),'line')
    const kind=line.kind
    ensure(kind!==7,'audio_missing')
    ensure([1,2,5,10].includes(kind),'paired_or_manual_activity')
    const books=lessons.filter(l=>l.kind===kind)
    ensure(books.length===1,'missing_lesson')
    const book=books[0]!
    const pick=(id:string) => {
      const items=book.items.filter(i=>i.id===id)
      ensure(items.length===1&&!used.has(kind+'/'+id),'missing_or_repeated_item')
      const x=items[0]!
      ensure(text(x.passage)&&text(x.stem)&&text(x.explanation)&&!x.voice&&!x.rubric&&
        x.choices.length>=2&&x.choices.every(text)&&new Set(x.choices.map(normalized)).size===x.choices.length&&
        x.choices.some((_,i)=>String(i+1)===x.answer),'missing_material')
      if(kind===10) ensure(text(x.revision)&&x.values?.length===2&&x.values.every(v=>Number.isSafeInteger(v)&&x.passage.includes(String(v))),'missing_chart')
      const key=normalized(x.passage).trim()
      ensure(key&&!passages.has(key),'shared_passage')
      passages.add(key)
      used.add(kind+'/'+id)
      return x
    }
    const a=pick(line.a),b=pick(line.b)
    ensure(a.choices.length===b.choices.length,'unmatched_format')
    return {n:index+1,kind,points:line.points,seconds:line.seconds,a,b}
  })
  const total=rows.reduce((n,r)=>n+r.points,0)
  const seconds=rows.reduce((n,r)=>n+r.seconds,0)
  ensure(seconds<=options.minutes*60,'short_duration')
  const header='<p>'+escape(options.school)+' · '+escape(options.scope)+'</p><p>'+rows.length+'문항 · '+total+'점 · '+options.minutes+
    '분</p><small>자체 제작 비공개 연습용 · 학습 문항 재사용 · 독립 평가 제외 · 판본 '+options.edition.slice(0,12)+'</small>'
  const paper=(form:'a'|'b')=>page('everyEN 영어 소시험 · '+form.toUpperCase()+'형',header,
    '<p>이름 ____________________　각 문항의 답을 하나만 고르세요.</p>'+rows.map(r=>{
      const item=r[form]
      return '<article><small>'+r.points+'점 · 권장 '+r.seconds+'초</small><h2>'+r.n+'. '+escape(item.stem)+'</h2><blockquote lang="en">'+
        escape(item.passage)+'</blockquote><ol>'+item.choices.map(c=>'<li>'+escape(c)+'</li>').join('')+'</ol></article>'
    }).join(''))
  const key=(x:LessonItem)=>escape(x.id)+' · '+x.answer+'번 '+escape(x.choices[Number(x.answer)-1]!)
  const teacher=page('everyEN 교사용 · A/B형 대조',header,
    '<p>두 시험은 유형과 배점, 보기 수를 맞췄습니다. 실제 난도와 점수의 동등성은 검증되지 않았습니다. 문항별 권장 시간 합계는 '+seconds+'초입니다.</p>'+
    '<table><thead><tr><th>번호</th><th>유형</th><th>배점</th><th>초</th><th>A형 정답</th><th>B형 정답</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td>'+r.n+'</td><td>'+r.kind+'</td><td>'+r.points+'</td><td>'+r.seconds+'</td><td>'+key(r.a)+'</td><td>'+key(r.b)+'</td></tr>').join('')+
    '</tbody></table>'+rows.map(r=>'<article><h2>'+r.n+'번 해설</h2><p>A · '+escape(r.a.explanation)+'</p><p>B · '+escape(r.b.explanation)+'</p></article>').join(''))
  return {studentA:paper('a'),studentB:paper('b'),teacher}
}
