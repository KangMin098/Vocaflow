// apps/web/src/components/admin/PlayEvidencePanel.tsx
import Link from 'next/link'
import type { AdminPlayEvidence } from '@/lib/admin/play-evidence'

export function PlayEvidencePanel({evidence,showProfiles=false}:{evidence:AdminPlayEvidence;showProfiles?:boolean}) {
 const profile=evidence.profiles
 return <section aria-label="everyEn Play 원기록" className="my-6 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 break-keep">
  <h2 className="font-display text-lg font-semibold text-[var(--t1)]">everyEn Play · 원기록</h2>
  <p className="mt-2 text-sm text-[var(--t2)]">전체 계정의 누적 기록입니다. 내부·테스트 계정이 포함되며, 검증된 외부 학습자 이용이나 학습 효과를 뜻하지 않습니다.</p>
  {profile?.status==='error'&&<p role="status" className="mt-3 text-sm text-[var(--t2)]">Play 보호자·자녀 기록을 읽지 못했습니다. 0명이 아니라 조회 실패입니다.</p>}
  {profile?.status==='ok'&&<>
   <dl className="mt-4 grid gap-4 sm:grid-cols-3">{[['보호자 계정',profile.guardians],['자녀 프로필',profile.children],['가입 시 동의 표시',profile.acknowledged]].map(([label,value])=><div key={label}><dt className="text-sm text-[var(--t2)]">{label}</dt><dd className="mt-1 font-display text-2xl text-[var(--t1)]">{Number(value).toLocaleString('ko-KR')}</dd></div>)}</dl>
   <p className="mt-3 text-sm text-[var(--t2)]">가입 시 계정 소유자가 남긴 동의 표시입니다. 법정대리인 신원 확인이나 별도 동의 문서의 서명을 대신하지 않습니다.</p>
   {showProfiles&&<div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-2 text-left text-[var(--t2)]">최근 자녀 프로필 · 최대 20개 · 식별자 앞 8자만 표시</caption><thead><tr>{['보호자','자녀 프로필','동의 표시 시각','프로필 생성'].map(label=><th key={label} scope="col" className="p-2 font-semibold">{label}</th>)}</tr></thead><tbody>{profile.recent.map((row,index)=><tr key={index} className="border-t border-[var(--bd)]"><td className="p-2">{row.guardian}</td><td className="p-2">{row.child}</td><td className="p-2">{new Date(row.acknowledgedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</td><td className="p-2">{new Date(row.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</td></tr>)}</tbody></table>{!profile.recent.length&&<p className="p-2 text-[var(--t2)]">등록된 Play 자녀 프로필이 없습니다.</p>}</div>}
  </>}
  {evidence.metrics.length>0&&<><div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-2 text-left text-[var(--t2)]">학습·노출 기록의 종류별 누적 건수</caption><thead><tr><th scope="col" className="p-2">원기록</th><th scope="col" className="p-2">건수</th><th scope="col" className="p-2">해석</th></tr></thead><tbody>{evidence.metrics.map(metric=><tr key={metric.id} className="border-t border-[var(--bd)]"><th scope="row" className="p-2 font-medium">{metric.label}</th><td className="p-2 whitespace-nowrap">{metric.value===null?'조회 실패':metric.value.toLocaleString('ko-KR')}</td><td className="p-2 text-[var(--t2)]">{metric.meaning}</td></tr>)}</tbody></table></div><p className="mt-3 text-sm text-[var(--t2)]">새 영수증 표가 아직 적용되지 않았거나 조회가 실패하면 해당 칸은 조회 실패로 표시합니다. 노출·게임·보충 시도와 첫 무도움 평가를 합쳐 숙달 수치로 만들지 않습니다.</p></>}
  <nav aria-label="Play 관리 연결" className="mt-4 flex flex-wrap gap-3">{[['보호자·동의','/admin/users/guardians'],['활동 분석','/admin/analytics'],['원기록 리포트','/admin/reports'],['콘텐츠 조립','/admin/play']].map(([label,href])=><Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{label}</Link>)}</nav>
 </section>
}
