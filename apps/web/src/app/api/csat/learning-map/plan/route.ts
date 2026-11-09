// apps/web/src/app/api/csat/learning-map/plan/route.ts
import { NextRequest,NextResponse } from 'next/server'
import { learnerContext } from '@/lib/csat/diagnosis/route-helpers'
import { ManagedPlanInputError,parseManagedPlanRequest } from '@/lib/csat/map/management/managed-plan'
import { readManagedPlans,saveManagedPlan,ManagedPlanConflict,ManagedPlanUnavailable } from '@/lib/csat/map/management/managed-plan-server'
export const dynamic='force-dynamic'
const NO_STORE={'Cache-Control':'private, no-store'}
export async function GET() {
  const ctx=await learnerContext();if(ctx instanceof NextResponse)return ctx
  try{return NextResponse.json(await readManagedPlans(ctx.db,ctx.userId),{headers:NO_STORE})}catch{return NextResponse.json({error:'저장한 계획을 읽지 못했어요.'},{status:503})}
}
// 오류 분리 — 검증 실패(형식 · 식별자 · 지금 기준과 다름 · JSON 아님)만 400 에 메시지를 싣는다. 409 conflict · 503 미설치는 그대로.
// 그 밖(DB · 내부 예외)은 500 + 일반 문구 — 내부 메시지를 응답에 싣지 않고, 클라이언트가 입력 오류로 오독하지 않게 한다. 원문은 서버 로그에만
export async function POST(request:NextRequest) {
  const ctx=await learnerContext();if(ctx instanceof NextResponse)return ctx
  if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'요청 출처를 확인하지 못했어요.'},{status:403})
  try {const raw=await request.text();if(raw.length>4000)return NextResponse.json({error:'요청이 너무 커요.'},{status:413});const input=parseManagedPlanRequest(parseJson(raw));return NextResponse.json(await saveManagedPlan(ctx.db,ctx.userId,input,new Date().toISOString()),{headers:NO_STORE})}
  catch(e){
    if(e instanceof ManagedPlanConflict)return NextResponse.json({error:e.message},{status:409,headers:NO_STORE})
    if(e instanceof ManagedPlanUnavailable)return NextResponse.json({error:e.message},{status:503,headers:NO_STORE})
    if(e instanceof ManagedPlanInputError)return NextResponse.json({error:e.message},{status:400,headers:NO_STORE})
    console.error('[learning-map plan] 저장 실패',e instanceof Error?e.message:e)
    return NextResponse.json({error:'계획 저장에 실패했어요.'},{status:500,headers:NO_STORE})
  }
}
function parseJson(raw:string):unknown {
  try{return JSON.parse(raw)}catch{throw new ManagedPlanInputError('계획 요청 형식이 올바르지 않습니다.')}
}
