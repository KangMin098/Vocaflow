// apps/web/src/app/admin/play/narration/clip/route.ts
//
// 낭독 재생 미리보기(재료 확인용)의 시범 클립 — 저장소 scripts/kids/voice/checks/20261215 의 wav 를 관리자에게만 내준다.
// 파일 이름은 story-pNNsK.wav · clear-pNNsK.wav 만 허용(경로 이동 불가). 운영 소리 주소가 아니다.

import fs from 'node:fs/promises'
import path from 'node:path'

import { NextResponse } from 'next/server'

import { getAdminUser } from '@/lib/auth/require-admin'
import { DEMO_CLIP_NAME } from '@/lib/play-content/narration-preview'

export const dynamic = 'force-dynamic'

const DIR = path.resolve(process.cwd(), '../../scripts/kids/voice/checks/20261215')

export async function GET(req: Request) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'admin only' }, { status: 401 })
  const name = new URL(req.url).searchParams.get('f') ?? ''
  if (!DEMO_CLIP_NAME.test(name)) return NextResponse.json({ error: 'bad name' }, { status: 400 })
  try {
    const buf = await fs.readFile(path.join(DIR, name))
    return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'audio/wav', 'cache-control': 'private, max-age=300' } })
  } catch {
    return NextResponse.json({ error: 'missing' }, { status: 404 })
  }
}
