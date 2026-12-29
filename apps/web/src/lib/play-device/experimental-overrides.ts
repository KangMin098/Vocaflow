// apps/web/src/lib/play-device/experimental-overrides.ts
// 실험용 화면 설정(play_art · play_gameart · play_motion_tier · play_cuts)을 주소·기기 기억으로 바꿀 수 있는가(R64 검수 10).
// 운영 빌드에서는 아니다 — 주소 값도, 전에 기억한 값도 무시하고 환경 기본값만 쓴다. 사용자에게 줄 화면 설정은 따로 정의한다.
export function experimentalOverridesAllowed(env: { NODE_ENV?: string } = { NODE_ENV: process.env.NODE_ENV }): boolean {
  return env.NODE_ENV !== 'production'
}
