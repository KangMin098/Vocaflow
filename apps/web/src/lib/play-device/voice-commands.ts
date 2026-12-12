// apps/web/src/lib/play-device/voice-commands.ts
// 동료에게 「말해서 부르기」 — 브라우저 음성 인식은 아이 목소리를 브라우저 회사 서버로 보낼 수 있어서
// 보호자가 보호자 화면에서 켜기 전에는 꺼 둔다(기본값 끔). 이 기기에만 저장한다.

export const PLAY_VOICE_COMMAND_KEY = 'everyen-play-voice-commands'

/** 보호자가 이 기기에서 명시적으로 켰을 때만 true. 저장소를 읽지 못하면 끔. */
export function voiceCommandsEnabled(): boolean {
  try { return localStorage.getItem(PLAY_VOICE_COMMAND_KEY) === 'on' } catch { return false }
}

/** 저장에 성공하면 true — 실패를 숨기지 않고 화면이 알릴 수 있게 돌려준다. */
export function setVoiceCommandsEnabled(on: boolean): boolean {
  try { localStorage.setItem(PLAY_VOICE_COMMAND_KEY, on ? 'on' : 'off') } catch { return false }
  // 같은 탭의 동료 화면이 바로 따라오게 알린다(storage 이벤트는 다른 탭에만 온다).
  try { window.dispatchEvent(new Event('everyen-play-voice-commands-change')) } catch { /* 알림 실패는 다음 focus 때 반영 */ }
  return true
}
