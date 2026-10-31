// apps/web/src/app/api/csat/learning-map/plan/route.ts
import { NextRequest,NextResponse } from 'next/server'
import { learnerContext } from '@/lib/csat/diagnosis/route-helpers'
import { parseManagedPlanRequest } from '@/lib/csat/map/management/managed-plan'
import { readManagedPlans,saveManagedPlan,ManagedPlanConflict } from '@/lib/csat/map/management/managed-plan-server'
export const dynamic='force-dynamic'
export async function GET() {
  const ctx=await learnerContext();if(ctx instanceof NextResponse)return ctx
  try{return NextResponse.json(await readManagedPlans(ctx.db,ctx.userId),{headers:{'Cache-Control':'private, no-store'}})}catch{return NextResponse.json({error:'저장한 계획을 읽지 못했어요.'},{status:503})}
}
export async function POST(request:NextRequest) {
  const ctx=await learnerContext();if(ctx instanceof NextResponse)return ctx
  if(request.headers.get('origin')!==request.nextUrl.origin)return NextResponse.json({error:'요청 출처를 확인하지 못했어요.'},{status:403})
  try {const raw=await request.text();if(raw.length>4000)return NextResponse.json({error:'요청이 너무 커요.'},{status:413});const input=parseManagedPlanRequest(JSON.parse(raw));return NextResponse.json(await saveManagedPlan(ctx.db,ctx.userId,input,new Date().toISOString()),{headers:{'Cache-Control':'private, no-store'}})}
  catch(e){return NextResponse.json({error:e instanceof Error?e.message:'계획 저장에 실패했어요.'},{status:e instanceof ManagedPlanConflict?409:400})}
}
