// apps/web/src/components/csat/goal/v2/InsertTrainingV2.tsx
'use client'
import Link from 'next/link'
import { useState } from 'react'
import { OUTCOME_COPY, trainingItemHref, trainingLessonHref, trainingRecheckHref, type InsertTraining } from '@/lib/csat/map/v5/reading-training'
import s from './goal-journey.module.css'

export function InsertTrainingV2({training,onBook,summary}:{training:InsertTraining;onBook:(cell:InsertTraining['cell'])=>void;summary?:{current:number|null;target:number|null;date:string|null}}) {
  const [blocked,setBlocked]=useState<string|null>(null)
  const state=OUTCOME_COPY[training.outcome], lesson=training.book?.lesson
  const source=trainingItemHref(training,'source'), independent=trainingItemHref(training,'independent')
  const exercise=trainingLessonHref(training),repair=trainingLessonHref(training,true),recheck=trainingRecheckHref(training)
  const needsRepair=training.outcome==='retry_judgment'||training.outcome==='evidence_missing'
  const laterConfirmed=training.recheckResult?.correct===true&&training.recheckResult.evidenceMatch===true
  return <section className={s.section} aria-labelledby="insert-training-h" data-testid="insert-training">
    {summary&&<p>지금 {summary.current===null?'시험 결과 확인 전':`${summary.current}등급`} → 목표 {summary.target===null?'설정 전':`${summary.target}등급`}{summary.date?` · 목표일 ${summary.date}`:''}</p>}
    <small>지금 먼저 고칠 판단 · 문장 삽입</small>
    <h2 id="insert-training-h">앞 연결을 찾은 뒤, 뒤 문장까지 이어지는지 확인해요</h2>
    <p data-testid="insert-training-source">내 시험 근거: {training.source.no}번 오답{training.source.facts.length?` · ${training.source.facts.join(' · ')}`:' · 아직 막힌 판단은 원인 후보예요.'}</p>
    {source&&<Link className={training.outcome==='collecting'&&(!blocked||!training.book)?s.primary:s.button} href={source}>실제 오답에서 막힌 판단 확인</Link>}
    <fieldset className="mt-3"><legend>자기보고 · 어디서 막힌 것 같은가요? 선택은 잠정이에요</legend>
      <div className="flex flex-wrap gap-2">{['앞 문장의 대상','뒤 문장으로 이어짐','낱말·문장 뜻','아직 모르겠어요'].map(v=><button className={s.button} type="button" key={v} aria-pressed={blocked===v} onClick={()=>setBlocked(v)}>{v}</button>)}</div>
    </fieldset>
    {blocked&&<p role="status">{blocked==='낱말·문장 뜻'?'오답 화면의 낱말·문장 뜻 확인을 먼저 살펴요. 삽입 오답만으로 해석 문제라고 단정하지 않아요.':`「${blocked}」를 실제 문장과 대조해요. 다음 꼭지에서 고른 위치의 앞뒤 문장을 나란히 볼 수 있어요.`}</p>}
    {exercise&&<p><Link className={s.button} href={exercise} data-testid="insert-contrast-open">실제 꼭지의 두 위치 대조 과제</Link><span className={s.muted}> 제출 뒤 정답 위치·해설이 있으면 앞뒤 연결을 직접 대조해요. 자료가 없으면 원인은 잠정으로 남겨요.</span></p>}
    <div className={s.comparison}>
      <div><h3>실제 교재에서 훈련</h3>{training.book?<><p>{training.book.title}</p><p>{lesson?`${lesson.unitNo}단원 ${lesson.lessonNo}꼭지 · 실제 ${lesson.items}문항`:'진행에 맞는 꼭지 차례를 확인해요.'}</p><p>자리를 골라 앞뒤 문장을 이어 읽고, 제출 뒤 확인된 정답·근거와 대조해요.</p><button type="button" className={blocked&&training.outcome==='collecting'?s.primary:s.button} onClick={()=>onBook(training.cell)}>이 교재·꼭지 확인</button></>:<p>이 판단에 연결된 교재를 아직 확인하지 못했어요. 오답 근거와 새 응답지로 먼저 확인해요.</p>}</div>
      <div><h3>도움 없이 다른 기출</h3><p>교재 완료는 연습 기록이에요. 기존 적격 경로에서 첫 답과 근거를 먼저 고르고, 지도에 돌아와 적용 결과를 확인해요.</p>{independent?<Link className={s.button} href={independent} data-testid="insert-independent">{training.independent!.label} · 혼자 확인</Link>:<p>{training.unavailable??'새 문항을 권하기 전 기존 적용 결과를 확인해요.'}</p>}</div>
    </div>
    {independent&&<p className={s.muted}>기존 노출 기록과 원래 오답의 지문을 대조한 후보예요. 교재 소재와의 차이는 아직 확인 전이에요.</p>}
    <div className="mt-3" data-testid="insert-training-outcome"><h3>{training.recheckResult?'처음 적용 기록 · ':''}{state.title}</h3><p>{state.body}</p>
      {needsRepair&&<div data-testid="insert-repair-path"><h4>방법 조정 → 바꾼 연습 → 다음 확인</h4>
        {!laterConfirmed&&(repair&&training.repair?<><p>{training.repair.title} · {training.repair.lesson.unitNo}단원 {training.repair.lesson.lessonNo}꼭지 · 실제 {training.repair.lesson.items}문항</p><p>{training.repair.reason}</p><Link className={s.primary} href={repair} data-testid="insert-repair-open">방법 조정 · 다른 꼭지에서 두 위치 대조</Link></>:<p>다른 꼭지의 실제 자료를 아직 확인하지 못했어요. 같은 교재만 반복 배정하거나 새 방법의 효과를 추정하지 않아요.</p>)}
        <p>먼저 두 위치에서 앞 문장을 잇고, 뒤 문장이 이어 받는지 비교해요. 정답 위치만 고르지 말고 제출 뒤 받은 해설과 대조해요.</p>
        {recheck?<Link className={s.button} href={recheck} data-testid="insert-recheck-open">바꾼 연습 뒤 적격 재확인 · {training.recheck!.label}</Link>:<p>{training.unavailable??'지금 열 수 있는 적격 재확인 자료가 없어요.'}</p>}
        {training.recheckResult&&<p data-testid="insert-recheck-result">후속 재확인: {training.recheckResult.correct?(training.recheckResult.evidenceMatch===true?'이 문항의 답·근거 일치':'답은 맞음 · 근거는 추가 확인 필요'):'이 문항에서 다시 막힘'}. 처음 적용 결과는 바꾸지 않아요.</p>}
        {laterConfirmed&&training.nextCell&&<button className={s.primary} type="button" onClick={()=>onBook(training.nextCell!)}>후속 근거 확인 · 다음 약점 보기</button>}
        <a className={s.button} href="#rec-h" data-testid="insert-next-sheet">다음 시험 응답지 입력·확인</a>
      </div>}
      {training.outcome==='applied'&&<a className={training.nextCell?s.button:s.primary} href="#chk-h">기존 2주 점검·다음 시험으로 재확인</a>}
      {training.outcome==='applied'&&training.nextCell&&<button className={s.primary} type="button" onClick={()=>onBook(training.nextCell!)}>다음 약점의 근거·교재 확인</button>}
    </div>
    {!independent&&!needsRepair&&training.outcome==='collecting'&&<a className={s.button} href="#rec-h" data-testid="insert-next-sheet">다음 시험 응답지 입력·확인</a>}
    <p className={s.muted}>여기의 선택·힌트·교재 완료는 실력 판정이 아니에요. 목표 도달은 기존 적격 응답지 기준을 그대로 써요.</p>
  </section>
}
