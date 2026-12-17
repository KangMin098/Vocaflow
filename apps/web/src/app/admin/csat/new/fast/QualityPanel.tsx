'use client'
import { useState } from 'react'

import { axes, evaluate, type QualityPack } from '@/lib/textbook/market-quality'

const btn = 'inline-flex min-h-[44px] items-center rounded border border-[var(--bd)] p-2 focus-visible:outline focus-visible:outline-2'
export function QualityPanel({ pack, download }: { pack: QualityPack; download:(value:unknown,name:string)=>void }) {
  const [state, setState] = useState(() => ({data:pack.worksheet}))
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  const report=evaluate(pack,state.data)
  async function apply(file:File) {
    setLoading(true)
    try {
      if(file.size>1000000) throw Error('1MB 이하의 평가표를 선택하세요.')
      const input=JSON.parse(await file.text())
      const data=input.data??input.worksheet??input
      evaluate(pack,data)
      setState({data})
      setError('')
    } catch { setError('가져오지 못했습니다. 현재 판본·평가표 형식·점수를 확인하세요. 아래는 직전 결과입니다.') }
    finally { setLoading(false) }
  }
  return <section aria-label="시중 교재 비교" className="grid min-w-0 gap-3 rounded border border-[var(--bd)] p-4">
    <h3 className="font-bold">시중 교재 비교 · {report.status}</h3>
    <p>비공개 편집용입니다. 입력 자료의 진위와 독립성은 별도로 확인해야 합니다. 이 계산으로 우위 광고나 발행을 승인하지 않습니다.</p>
    <div className="border-l-4 border-current pl-3">
      <b>내용 검수 · 자동 보류 {pack.contentHolds?.length??0}건</b>
      <p>자동 검사 후에도 정답을 가린 두 풀이와 해설 대조가 필요합니다. 한 건이라도 이견이 있으면 새 판본에서 다시 검수합니다.</p>
      {pack.contentHolds?.filter(h=>h.code!=='editorial_revision').map((h,i)=><p key={i}>{h.id} · {h.detail}</p>)}
    </div>
    <details><summary className={btn}>제작 기준 7개</summary><ol className="list-decimal pl-5">{pack.brief.map(s=><li key={s}>{s}</li>)}</ol></details>
    {!!pack.coverage?.length && <details open={pack.findings.length>0}>
      <summary className={btn}>새 문장 인출 연결 {pack.coverage.filter(c=>c.transfer).length} / {pack.coverage.length}개 낱말</summary>
      <p>문장 표기 차이로 집계합니다. 상황이 실제로 달라졌는지는 독립 검수에서 확인하세요.</p>
      <ul>{pack.coverage.map(c=><li key={c.word}><b>{c.word}</b> · 문장 {c.contexts}개 · 뜻 선택 {c.choice.join(', ')||'없음'} → 새 문장 인출 {c.transfer||'미연결'}</li>)}</ul>
    </details>}
    <details open={pack.findings.length>0}><summary className={btn}>자동 보류 중 편집 보완 {pack.findings.length}건</summary>
      <ul>{pack.findings.map((x,i)=><li key={i}><b>{x.id} · {x.issue}</b> {x.action}</li>)}</ul>
      <p>남은 보완이 있으면 검수 통과가 보류됩니다. 활동 수나 원문을 바꿀 때는 주문부터 다시 만들고 같은 주문 범위에서는 수정본을 새로 가져오세요.</p>
    </details>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btn} onClick={()=>download(pack.worksheet,'market-worksheet.json')}>비교평가표 받기</button>
      <label className={btn+' cursor-pointer focus-within:outline'}>작성한 평가표 열기<input type="file" disabled={loading} className="sr-only" accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void apply(f)}}/></label>
      <button type="button" className={btn} disabled={loading} onClick={()=>download({advisoryOnly:true,claimAuthorized:false,publication:false,data:state.data,report,brief:pack.brief,coverage:pack.coverage},'draft-market-revision-'+pack.digest.slice(0,10)+'.json')}>평가 근거와 보완 지시 받기</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <p className="text-sm">같은 판본에 대해 비교 3종과 검수자 3명의 근거를 입력하세요. 0~4점, 0.5점 단위입니다. 미측정은 null로 두세요. learnerStudy에는 실제 비교 사용 기록의 SHA-256만 넣으세요. 평가는 이 화면에서만 계산하므로 변경 전에 결과를 저장하세요.</p>
    <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><caption>축별 중앙값과 100점 환산 점수 · 미측정은 —</caption><thead><tr>{['교재',...axes,'합계'].map(a=><th className="p-2" key={a}>{a}</th>)}</tr></thead><tbody>
      {report.results.map(r=><tr key={r.role}><th className="p-2">{r.role}</th>{[...r.median,r.total].map((s,i)=><td className="p-2" key={i}>{s??'—'}</td>)}</tr>)}
    </tbody></table></div>
    {report.gaps.map(g=>g && <details key={g.role}><summary className={btn}>{g.role} 대비 총점 차이 {g.lead.toFixed(1)}점 · 우세 {g.wins.length}축</summary>
      <ul>{g.priorities.map(p=><li key={p.axis}>{p.axis} ({p.delta}점) · {p.action}</li>)}</ul></details>)}
    <ul aria-live="polite">{[...report.repair,...report.dispute,...report.missing].map((x,i)=><li key={i}>· {x}</li>)}</ul>
  </section>
}
