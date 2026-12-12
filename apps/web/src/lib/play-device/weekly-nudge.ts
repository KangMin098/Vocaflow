// apps/web/src/lib/play-device/weekly-nudge.ts
// 주간 성장 알림: 패드 앱이 매주 월요일 아침 보호자에게 「지난주 영어 성장 리포트」를 알려 준다(기기 안 예약 알림).
// 서버 푸시가 아니다 — 아이 이름·기록은 알림에 넣지 않는다(잠금 화면 노출 방지). 웹에는 드라이버가 없어 단추가 숨는다.
export interface WeeklyNudgeDriver {
  isOn: () => Promise<boolean>
  /** 'denied' = 기기 알림 권한 거절 */
  turnOn: () => Promise<'on' | 'denied'>
  turnOff: () => Promise<void>
}
let driver: WeeklyNudgeDriver | null = null
export function configureWeeklyNudge(next: WeeklyNudgeDriver | null): void { driver = next }
export function weeklyNudgeDriver(): WeeklyNudgeDriver | null { return driver }

export const WEEKLY_NUDGE = {
  id: 7001,
  title: 'everyEn Play',
  body: '지난주 영어 성장 리포트가 준비됐어요. 보호자 화면에서 함께 봐 주세요.',
  /** Capacitor weekday: 1=일요일 → 2=월요일 */
  weekday: 2, hour: 8, minute: 0,
} as const
