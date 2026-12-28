// apps/web/src/app/kids/_data/media-gate.ts
// 코스 · 확인을 열 때 파일 문턱(54차). 기본(운영)은 지금 그대로 모든 소리 · 그림 파일이 있어야 연다.
// 개발 채널 아이만 소리 파일이 없어도 연다(그 자리는 조용하다) — 녹음이 오기 전에 섬 3~6 을 걸어 보려는 것. 그림이 없으면 어디서든 열지 않는다(빈 그림은 보이지 않는다).
import type { PlayBundleChannel } from './bundle-server'
import { openaiCovers } from '@/lib/play-content/voice-openai'

export type MediaGate = 'all-media' | 'dev-silent-audio'

export const isAudioAsset = (asset: string): boolean => /\.(wav|mp3|m4a|ogg)$/i.test(asset)

/** 채널 → 문턱. 개발 채널만 소리 빠짐을 허락한다. */
export function mediaGateOf(channel: PlayBundleChannel | undefined): MediaGate {
  return channel === 'dev' ? 'dev-silent-audio' : 'all-media'
}

/** missing = 디스크에 없는 자산 경로. 문턱을 넘으면 true. */
export function courseMediaReady(missing: readonly string[], gate: MediaGate): boolean {
  return gate === 'dev-silent-audio' ? missing.every(isAudioAsset) : missing.length === 0
}

/**
 * 자산이 「있다」: 디스크(public)에 있거나, 소리면 37차 OpenAI cedar 색인이 맡는다(Storage 주소 또는 일부러 조용한 자리 · 게시판 §89·§90).
 * 그림은 디스크만 센다.
 */
export function mediaPresent(asset: string, onDisk: (asset: string) => boolean): boolean {
  return onDisk(asset) || (isAudioAsset(asset) && openaiCovers(asset))
}
