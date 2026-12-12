// apps/web/src/lib/play-device/voice-commands.ts
// 동료에게 「말해서 부르기」 — 아이 목소리는 기기 안에서만 글자로 바꾼다.
// 브라우저 기본 음성 인식은 소리를 브라우저 회사 서버로 보낼 수 있으므로, 이 기능은
//   ① 보호자가 보호자 화면에서 켰고(기본값 끔, 이 기기에만 저장)
//   ② 이 기기가 영어(en-US)를 기기 안에서 인식할 수 있다고 브라우저가 확인해 줄 때만 쓴다.
// 확인할 수 없거나(구형 브라우저·확인 실패) 언어 팩이 아직 없으면 단추를 보이지 않는다.

import { canInstallOnDeviceRecognition, installOnDeviceRecognition, onDeviceRecognitionAvailability, type OnDeviceRecognitionStatus } from '@/lib/workspace/speech-recognition'

export const PLAY_VOICE_COMMAND_KEY = 'everyen-play-voice-commands'

/** 「말해서 부르기」가 알아듣는 언어 */
export const VOICE_COMMAND_LANG = 'en-US'

/** 보호자 설정 화면에 보일 한 줄 — 이 기기가 기기 안 인식을 할 수 없을 때 */
export const VOICE_COMMANDS_ON_DEVICE_UNAVAILABLE = '이 기기는 음성을 기기 안에서 처리하지 못해 말해서 부르기를 쓸 수 없어요.'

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

/** 이 기기의 기기 안 영어 인식 상태 — 'available' 이 아니면 「말해서 부르기」를 쓰지 않는다. */
export function voiceCommandsOnDeviceStatus(): Promise<OnDeviceRecognitionStatus> {
  return onDeviceRecognitionAvailability(VOICE_COMMAND_LANG)
}

/** 기기 안 인식을 지금 바로 쓸 수 있을 때만 true. 판정 불가·실패는 false. */
export async function voiceCommandsOnDevice(): Promise<boolean> {
  try { return (await voiceCommandsOnDeviceStatus()) === 'available' } catch { return false }
}

/** 이 브라우저가 영어 음성 인식 팩을 받아 줄 수 있는지 — 보호자 화면의 「받기」 단추를 보일지. */
export function voiceCommandsInstallSupported(): boolean {
  try { return canInstallOnDeviceRecognition() } catch { return false }
}

export interface VoiceCommandsInstallResult {
  /** 브라우저가 설치 요청에 정확히 true 로 답했는지 */
  installed: boolean
  /** 설치 요청 뒤 다시 확인한 상태 — 'available' 일 때만 받기를 마쳤다고 말한다 */
  status: OnDeviceRecognitionStatus
}

/**
 * 영어 음성 인식 팩을 이 기기에 받는다. 보호자 화면의 클릭 처리기에서 곧바로 불러야 한다
 * (내려받기 시작에는 사용자 동작이 필요하다). 끝나면 상태를 다시 확인해 돌려준다.
 */
export async function installVoiceCommandsOnDevice(): Promise<VoiceCommandsInstallResult> {
  const installed = await installOnDeviceRecognition(VOICE_COMMAND_LANG)
  let status: OnDeviceRecognitionStatus
  try { status = await voiceCommandsOnDeviceStatus() } catch { status = 'unavailable' }
  return { installed, status }
}
