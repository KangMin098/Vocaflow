// Offline decision support only. Never a release, a reviewer signature or a PR authorization.
export const axes = ['디자인', '구성·진도', '해설', '문항', '학습자 가치', '차별성', '교재 소개']
const weights = [15, 15, 20, 20, 15, 10, 5]
const critical = ['정답 오류', '복수 답 미처리', '근거 불일치', '권리 위반', '답 노출', '사용 불능']
const valid = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0
const hash = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s)
const distinct = (values: string[]) => values.every(valid) && new Set(values.map(x => x.trim().toLowerCase())).size === values.length

export function worksheet(digest: string) {
  return {
    schema: 'vf.market-comparison/1', digest,
    condition: '', learnerStudy: '', producerSession: '',
    defects: critical.map(name => ({name, count: null as number | null, evidence: ''})),
    books: ['우리 교재','직접 비교 1','직접 비교 2','도전 기준'].map((role,i) => ({
      role, edition: '', artifact: i === 0 ? digest : '', pages: '', matched: false,
    })),
    reviews: Array.from({length:3}, () => ({
      session:'', model:'', independent:false, inputDigest:digest,
      products:Array.from({length:4},(_,i)=>({
        artifact:i===0?digest:'', marks:axes.map(axis=>({axis, score:null as number|null, evidence:'', blindNote:''})),
      })),
    })),
  }
}
export type Worksheet = ReturnType<typeof worksheet>
export interface QualityPack {
  reviewedDigest?:string
  coverage?:import('./quality-preflight').Coverage
  contentHolds?:{id:string;code:string;detail:string}[]
  digest:string
  brief:string[]
  findings:{ id:string; issue:string; action:string }[]
  worksheet:Worksheet
}
export function evaluate(pack: QualityPack, data: Worksheet) {
  if (!hash(pack.digest) || data.schema!=='vf.market-comparison/1' || data.digest!==pack.digest) throw Error('현재 교재의 평가표가 아닙니다.')
  const requireShape = (ok:boolean) => { if (!ok) throw Error('평가표 구조·판본 해시·점수 단위를 확인하세요.') }
  requireShape(pack.brief.length===axes.length)
  const missing = new Set<string>(), repair = new Set<string>(), dispute = new Set<string>()
  const exact = (a:unknown,n:number) => Array.isArray(a) && a.length===n
  requireShape(exact(data.books,4) && exact(data.defects,6) && exact(data.reviews,3))
  for(const h of pack.contentHolds??[]) repair.add(h.id+' · '+h.detail)
  for (const f of pack.findings) repair.add(f.id+' · '+f.issue+' · '+f.action)
  if (pack.reviewedDigest!==pack.digest) missing.add('같은 판본의 검수 통과 확인 · 검수된 연습을 열어 주세요.')
  if (!valid(data.condition)) missing.add('동일 수준·목표·매체·시간·도움 조건')
  if (!hash(data.learnerStudy)) missing.add('실제 대상 학습자의 비교 과제 기록 SHA-256')
  data.defects.forEach(({name,count,evidence},i)=>{
    requireShape(name===critical[i] && (count===null || (Number.isSafeInteger(count) && count>=0)))
    if (count===null || !valid(evidence)) missing.add('중대 결함 6종의 검사 수치와 근거')
    if (count!==null && count>0) repair.add(name+' '+count+'건 해결 후 재검수')
  })
  const template=worksheet(pack.digest)
  data.books.forEach((b,i)=>{
    requireShape(b.role===template.books[i]!.role && (i!==0 || b.artifact===pack.digest))
    if (![b.pages,b.edition].every(valid) || !hash(b.artifact) || b.matched!==true) missing.add(b.role+' 판본·대응 쪽·실물 해시·조건 일치 확인')
  })
  if (!distinct(data.books.map(b=>b.edition)) || !distinct(data.books.map(b=>b.artifact))) missing.add('서로 다른 실물 4종')
  const sessions=[data.producerSession,...data.reviews.map(r=>r.session)]
  const independent=sessions.every(valid) && distinct(sessions) && data.reviews.every(r=>r.independent===true && valid(r.model) && /^claude(?:$|[- .])/i.test(r.model.trim()))
  if (!independent) missing.add('제작자와 분리된 Claude Code 검수 세션 3개와 모델 기록')
  for (const r of data.reviews) {
    requireShape(r.inputDigest===pack.digest && exact(r.products,4))
    r.products.forEach((product,b)=>{
      requireShape(product.artifact===data.books[b]!.artifact && exact(product.marks,7))
      product.marks.forEach((m,i)=>requireShape(m.axis===axes[i] && (m.score===null || (typeof m.score==='number' && m.score>=0 && m.score<=4 && Number.isInteger(m.score*2)))))
    })
  }
  const results=data.books.map((book,b)=>{
    const median=axes.map((axis,i)=>{
      const marks=data.reviews.map(r=>r.products[b]!.marks[i]!)
      const measured=marks.flatMap(m=>m.score===null?[]:[m.score])
      if (independent && measured.length>=2 && Math.max(...measured)-Math.min(...measured)>=1.5) dispute.add(book.role+' '+axis+' 근거 보완 후 독립 재검수')
      if (!independent || !hash(book.artifact) || (i===4 && !hash(data.learnerStudy)) ||
          marks.some(m=>m.score===null || !valid(m.evidence) || !valid(m.blindNote))) {
        missing.add(book.role+' 미측정 축의 점수·근거·블라인드 기록')
        return null
      }
      const [,mid]=marks.map(m=>m.score!).sort((a,c)=>a-c)
      if (b===0 && mid!<3) repair.add(axis+' 개선 · '+pack.brief[i])
      return mid!
    })
    const total=median.includes(null) ? null : median.reduce<number>((sum,n,i)=>sum+n!*weights[i]!/4,0)
    return {role:book.role,median,total}
  })
  const own=results[0]!
  if (own.total!==null && own.total<85) repair.add('가중 합계 85점 미달 · 낮은 축부터 보완')
  const gaps=results.slice(1).map(r=>{
    const priorities=axes.flatMap((axis,i)=>{
      const a=own.median[i], b=r.median[i]
      if (a==null || b==null) return []
      const delta=a-b
      return delta < 0.5 ? [{axis,delta,action:pack.brief[i]}] : []
    }).sort((a,b)=>a.delta-b.delta)
    for(const p of priorities) if(p.delta<0) repair.add(r.role+' 대비 '+p.axis+' 열세 '+(-p.delta)+'점 · '+p.action)
    if (own.total===null || r.total===null) return null
    const wins=axes.filter((_,i)=>own.median[i]!-r.median[i]!>=0.5)
    const lead=own.total-r.total
    if (lead<5) repair.add(r.role+' 대비 총점 차이 5점 미달')
    if (wins.length<2 || !wins.some(a=>axes.slice(2,5).includes(a))) repair.add(r.role+' 대비 2축 이상 0.5점 차이 필요 · 해설·문항·학습자 가치 중 하나 포함')
    return {role:r.role,lead,wins,priorities}
  })
  const status=dispute.size?'재검수':repair.size?'보완 필요':missing.size?'근거 대기':'입력값 기준 후보 · 검수 및 증빙 미확정'
  return {digest:pack.digest,status,results,gaps,repair:[...repair],missing:[...missing],dispute:[...dispute],
    findings:pack.findings, claimAuthorized:false as const, publication:false as const}
}
