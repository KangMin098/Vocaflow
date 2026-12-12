// apps/web/src/lib/play-port/config.ts
// 패드 앱 원격 설정 계약(GET /api/play/v1/config). 필드는 더하기만 한다(출시된 앱이 읽는다).
export interface PlayAppConfig {
  api: 'v1'
  minAppVersion: string
  /** required 면 앱은 놀이 대신 「업데이트해 주세요」 화면을 보인다. */
  update: 'required' | 'none'
  flags: { curriculum: boolean; rewards: boolean; bundles: boolean }
}
