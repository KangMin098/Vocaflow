// apps/web/src/lib/play-api/bearer.ts
// 웹·앱이 함께 쓰는 기존 Play 경로(사용 시간·기록 내보내기·오프라인 꾸러미)에 패드 앱 Bearer 를 더한다.
// Authorization 이 없으면 지금처럼 쿠키 경로 그대로. 있으면 요청 맥락을 열어 같은 처리기가 토큰으로 돈다.
// Bearer 요청은 다른 사이트가 위조할 수 없어(토큰을 모른다) 쿠키용 출처 검사를 건너뛸 수 있다 — handler(true) 로 알린다.
import 'server-only'
import { NextResponse } from 'next/server'
import { runPlayRequest } from './context'
import { corsHeaders, guardianGrantHeader } from './handler'

const BEARER = /^Bearer ([A-Za-z0-9._-]{20,4096})$/

export async function withPlayBearer(request: Request, handler: (bearer: boolean) => Promise<Response>): Promise<Response> {
  const header = request.headers.get('authorization')
  if (header === null) return handler(false)
  const token = BEARER.exec(header)?.[1]
  const cors = corsHeaders(request)
  if (!token) return NextResponse.json({ error: { code: 'unauthorized', retryable: false } }, { status: 401, headers: cors })
  const response = await runPlayRequest({ token, childId: null, guardianGrant: guardianGrantHeader(request) }, () => handler(true))
  for (const [name, value] of Object.entries(cors)) if (name !== 'Vary') response.headers.set(name, value)
  response.headers.append('Vary', 'Authorization')
  response.headers.append('Vary', 'Origin')
  return response
}
