// apps/web/src/lib/csat/map/v5/reading-training-server.ts
// Read-only bridge: owned exam error -> registered outline -> existing independent route.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadBrowseCatalog } from '@/lib/csat/browse'
import { judgeFirstEligible, loadApplyCandidate, priorExposure } from '@/lib/csat/attempts/answer-server'
import { loadItemAnswers, nextReviewAt } from '@/lib/csat/attempts/item-answer'
import { recheckToday } from '@/lib/csat/recheck/due'
import { itemRevealDecision } from '@/lib/csat/embargo-gate'
import { loadCsatItemExplain } from '@/lib/csat/learner'
import { loadPassageKeys } from '@/lib/csat/map/load'
import { toItemSlug } from '@/lib/csat/item-slug'
import type { GoalReachView } from './compose'
import type { GoalReachData } from './load'
import { productLessons, type BankView } from './bank-server'
import { applicationOutcome, type InsertTraining } from './reading-training'

export async function loadInsertTraining(db: SupabaseClient, bankDb: SupabaseClient | null, userId: string, view: GoalReachView, data: GoalReachData, bank: BankView | null, now?: Date): Promise<InsertTraining | null> {
  if (view.stage !== 'ready') return null
  const order = view.gap?.order.map(g=>g.cell) ?? []
  const wrongs = data.sessions.filter(s => s.track === view.basis).slice().reverse().flatMap(s => s.wrong.filter(w => w.hasItemPage && w.mark === 'none' && w.cell?.startsWith('R2-') && order.includes(w.cell)).map(w => ({...w,session:s}))).sort((a,b)=>order.indexOf(a.cell!)-order.indexOf(b.cell!))
  if(!wrongs.length)return null
  const catalog = await loadBrowseCatalog()
  if(catalog.error)throw new Error('훈련 대상의 공개 유형 목록을 읽지 못했어요')
  const inserts=new Set(catalog.items.filter(i=>i.type_id==='insert').map(i=>i.id))
  const choices=wrongs.filter(w=>inserts.has(w.itemId))
  for (const wrong of choices) {
    const source = await loadCsatItemExplain(wrong.itemId)
    if (!source.item || source.item.type_id !== 'insert') continue
    const cell = wrong.cell!
    const line = view.lines.find(l => l.cell === cell)
    const offer = (bank?.offers[cell] ?? []).find(o => o.id === line?.product?.id && o.itemTypes.includes('insert')) ?? (bank?.offers[cell] ?? []).find(o => o.itemTypes.includes('insert') && !o.finished)
    let lesson = offer ? (bank?.lessons[offer.id] ?? []).find(l => !l.done && !l.closed && l.itemType === 'insert') ?? null : null
    if (offer && !lesson && bankDb) {
      const rows = await productLessons(bankDb,offer.id)
      lesson = rows.find(l => !l.done && !l.closed && l.itemType === 'insert') ?? null
      if (bank) bank.lessons[offer.id] = rows
    }
    const explanation = data.explanations?.find(e => e.itemRef === wrong.itemId && e.dxSession === wrong.session.id)
    const training: InsertTraining = {cell,source:{itemRef:wrong.itemId,sessionId:wrong.session.id,no:wrong.no,facts:explanation?.says ?? []},book:offer?{id:offer.id,title:offer.title,lesson}:null,independent:null,outcome:'collecting',observed:explanation?.says ?? [],unavailable:null,nextCell:view.gap?.order.find(g=>g.cell!==cell)?.cell??null}
    const answers = await loadItemAnswers(db,userId)
    if (answers.status !== 'ok') return {...training,unavailable:'독립 풀이 기록을 읽지 못해 새 문항을 권하지 않아요. 시험 결과와 기존 기록은 그대로예요.'}
    training.outcome = applicationOutcome(answers.answers,wrong.itemId)
    if (training.outcome === 'applied') return training
    const repairNeeded=training.outcome!=='collecting'
    if(repairNeeded){
      // Actual outline/progress only: do not invent a new lesson or silently change the saved plan.
      for(const book of bank?.offers[cell]??[]){
        if(!book.itemTypes.includes('insert'))continue
        const rows=bank?.lessons[book.id]??(bankDb?await productLessons(bankDb,book.id):[])
        if(bank)bank.lessons[book.id]=rows
        const practiced=rows.filter(l=>l.itemType==='insert'&&(l.done||l.attempted>0))
        const next=rows.find(l=>l.itemType==='insert'&&!l.closed&&!l.done&&l.attempted===0)
        const hasEarlierPractice=practiced.length>0||Object.values(bank?.lessons??{}).some(ls=>ls.some(l=>l.itemType==='insert'&&(l.done||l.attempted>0)))
        if(!hasEarlierPractice||!next)continue
        training.repair={bookId:book.id,title:book.title,lesson:next,reason:'앞서 연습한 꼭지와 다른 등록 꼭지예요. 이번에는 두 후보의 앞·뒤 문장을 모두 짚고 위치를 다시 골라, 제출 뒤 받은 해설과 대조해요. 원인과 방법의 효과는 아직 잠정이에요.'}
        break
      }
      const delayed=answers.answers.filter(a=>a.src===wrong.itemId&&a.phase==='delayed').sort((a,b)=>b.answeredAt.localeCompare(a.answeredAt))[0]
      if(delayed)training.recheckResult={correct:delayed.isCorrect,evidenceMatch:delayed.evidenceMatch}
      const due=nextReviewAt(wrong.itemId,answers.answers)
      if(!now||!due||Date.parse(due)>now.getTime())return {...training,unavailable:due?`기존 재확인 예정은 ${due.slice(0,10)}이에요. 예정 전에는 독립 재확인을 열지 않아요. 다음 시험 응답지로도 확인할 수 있어요.`:'재확인에 필요한 원문항의 첫 판단 기록이 없거나 기존 재확인이 종료됐어요. 다음 시험 응답지를 입력해 다시 확인해요.'}
    }
    // Entire recorded exams are excluded too: a paper response is prior exposure even without an app attempt.
    const taken = new Set(data.sessions.map(s=>s.examId))
    const pool = catalog.items.filter(i=>i.type_id==='insert' && i.map && !taken.has(i.exam_id) && i.id!==wrong.itemId)
    const gate = await itemRevealDecision(pool.map(i=>i.id))
    if (gate.failed) return {...training,unavailable:'공개 범위를 확인하지 못해 새 기출을 열지 않아요.'}
    const keys = await loadPassageKeys(db,[wrong.itemId,...pool.map(i=>i.id)])
    const siblings = pool.filter(i=>!gate.held.has(i.id) && keys[i.id] && keys[wrong.itemId] && keys[i.id]!==keys[wrong.itemId]).map(i=>({id:i.id,slug:toItemSlug(i.id),exam_label:catalog.exams.find(e=>e.id===i.exam_id)?.label??i.exam_id,no:i.no}))
    if(repairNeeded&&now){
      // Keep the source's one transfer attempt. A due delayed phase is a separate, existing contract.
      let remaining=siblings.filter(s=>!answers.answers.some(a=>a.itemRef===s.id))
      while(remaining.length){
        const sourceAnswers=answers.answers.filter(a=>a.itemRef===wrong.itemId||a.src===wrong.itemId)
        const due=recheckToday(sourceAnswers,id=>id===wrong.itemId||remaining.some(s=>s.id===id)?'insert':null,now,remaining.map(s=>s.id)).find(d=>d.itemRef===wrong.itemId)
        const slug=due?.href?.split('/csat/item/')[1]?.split('?')[0]
        const picked=remaining.find(s=>s.slug===slug)
        if(!picked)break
        remaining=remaining.filter(s=>s.id!==picked.id)
        const exposure=await priorExposure(db,userId,picked.id)
        if(exposure.status!=='ok')return {...training,unavailable:'재확인 후보의 노출 기록을 읽지 못했어요. 다음 시험 응답지로 확인해요.'}
        if(exposure.value)continue
        const checked=await loadCsatItemExplain(picked.id)
        if(!checked.item||!judgeFirstEligible(checked.item)||checked.item.analysis_version===null||!checked.item.evidence_quote||!checked.item.evidence_reasoning)continue
        training.recheck={slug:picked.slug,label:`${picked.exam_label} ${picked.no}번`,dueAt:due!.dueAt}
        return training
      }
      return {...training,unavailable:'지금 열 수 있는 미노출·근거 확인 재확인 후보를 찾지 못했어요. 다음 시험 응답지로 확인해요.'}
    }
    const candidate = await loadApplyCandidate(db,userId,source.item,[],siblings)
    if (candidate) {
      const picked = pool.find(i=>toItemSlug(i.id)===candidate.slug)
      if (picked && siblings.some(s=>s.id===picked.id)) {
        const checked = await loadCsatItemExplain(picked.id)
        if (checked.item && judgeFirstEligible(checked.item) && checked.item.analysis_version !== null && checked.item.evidence_quote && checked.item.evidence_reasoning) training.independent={slug:candidate.slug,label:candidate.label}
      }
    }
    if (!training.independent) training.unavailable='기록상 미노출이며 원문·정답·근거를 확인할 수 있는 다른 기출을 아직 찾지 못했어요. 기존 오답 근거를 대조하거나 새 시험 응답지로 확인해요.'
    return training
  }
  return null
}
