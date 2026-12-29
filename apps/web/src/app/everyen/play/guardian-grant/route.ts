// apps/web/src/app/everyen/play/guardian-grant/route.ts
// 보호자 재확인 권한 발급·확인·지우기(R64 검수 01). 처리는 guardian-grant-http.ts.
import { guardianGrantDelete, guardianGrantGet, guardianGrantPost } from '@/app/kids/_data/guardian-grant-http'
import { preflight } from '@/lib/play-api/handler'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export function GET(request: Request) { return guardianGrantGet(request) }
export function POST(request: Request) { return guardianGrantPost(request) }
export function DELETE(request: Request) { return guardianGrantDelete(request) }
export function OPTIONS(request: Request) { return preflight(request) }
