// apps/web/src/app/api/play/v1/config/route.ts
// 패드 앱 원격 설정(로그인 전에도 읽는다 — 개인 정보 없음): 최소 앱 버전·기능 켜기. 앱 재배포 없이 서버에서 켜고 끈다.
import { NextResponse } from 'next/server'
import { kidsCurriculumEnabled } from '@/app/kids/_data/curriculum-server'
import { kidsRewardsEnabled } from '@/app/kids/_data/rewards-server'
import { playBundlesEnabled } from '@/app/kids/_data/bundle-server'
import { corsHeaders, preflight, versionBelow } from '@/lib/play-api/handler'
import type { PlayAppConfig } from '@/lib/play-port/config'

export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  const minAppVersion = process.env.PLAY_MIN_APP_VERSION ?? '0.0.0'
  const body: PlayAppConfig = {
    api: 'v1',
    minAppVersion,
    update: versionBelow(request.headers.get('x-play-app-version'), minAppVersion) ? 'required' : 'none',
    flags: { curriculum: kidsCurriculumEnabled(), rewards: kidsRewardsEnabled(), bundles: playBundlesEnabled() },
  }
  return NextResponse.json(body, { headers: corsHeaders(request) })
}

export function OPTIONS(request: Request) { return preflight(request) }
