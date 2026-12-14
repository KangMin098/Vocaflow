// apps/web/src/components/kids/PlayAccessibilitySettings.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Download, Hand, Mic, MicOff, Smartphone, SmartphoneNfc, Sparkles, Volume1, Volume2, VolumeX } from 'lucide-react'
import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from '@/lib/play-device/haptics'
import { setSfxLevel, sfx, sfxLevel, type SfxLevel } from '@/lib/play-content/sfx'
import { installVoiceCommandsOnDevice, setVoiceCommandsEnabled, voiceCommandsEnabled, voiceCommandsInstallSupported, voiceCommandsOnDeviceStatus, VOICE_COMMANDS_ON_DEVICE_UNAVAILABLE } from '@/lib/play-device/voice-commands'
import type { OnDeviceRecognitionStatus } from '@/lib/workspace/speech-recognition'
import { applyMotionPreference, readMotionPreference, MOTION_CHANGE_EVENT, MOTION_STORAGE_KEY, type MotionPreference } from '@/components/layout/DevicePreferences'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { track } from '@/lib/analytics/client'
import { usePlayAccessibility, type PlayHand } from './PlayAccessibility'

/** Rendered only inside the existing guardian gate. Applies immediately and reports storage failures honestly. */
export function PlayAccessibilitySettings() {
  const { hand, ready, setHand } = usePlayAccessibility()
  const [effects, setEffects] = useState<SfxLevel>('on')
  const [buzz, setBuzz] = useState(true), [canBuzz, setCanBuzz] = useState(false)
  const [talk, setTalk] = useState(false), [onDevice, setOnDevice] = useState<OnDeviceRecognitionStatus | null>(null)
  const [canInstall, setCanInstall] = useState(false), [pack, setPack] = useState<'idle' | 'working' | 'done' | 'failed'>('idle')
  const live = useRef(true)
  // 기기 안 인식 확인(SpeechRecognition.available)은 보호자가 「이 기기에서 확인」을 눌렀을 때만 한다 — 일부 Chromium 에서
  // 이 호출이 렌더러를 멈추게 해(2026-12-14 패드 점검 「Target crashed」) 마운트·펼치기만으로는 절대 부르지 않는다.
  const [probe, setProbe] = useState<'idle' | 'checking' | 'done'>('idle')
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  function checkOnDevice() {
    if (probe === 'checking') return
    setProbe('checking'); setCanInstall(voiceCommandsInstallSupported())
    voiceCommandsOnDeviceStatus().then(status => { if (live.current) { setOnDevice(status); setProbe('done') } }, () => { if (live.current) { setOnDevice('unavailable'); setProbe('done') } })
  }
  /** 보호자의 클릭 안에서 곧바로 설치를 요청한다(내려받기에는 사용자 동작이 필요). 다시 확인한 상태가 'available' 일 때만 받았다고 말한다. */
  function installPack() {
    if (pack === 'working') return
    setPack('working')
    installVoiceCommandsOnDevice().then(({ installed, status }) => {
      if (!live.current) return
      setOnDevice(status); setPack(installed && status === 'available' ? 'done' : status === 'downloading' ? 'idle' : 'failed')
    }, () => { if (live.current) setPack('failed') })
  }
  useEffect(() => { setEffects(sfxLevel()); setBuzz(hapticsEnabled()); setCanBuzz(hapticsSupported()); setTalk(voiceCommandsEnabled()) }, [])
  function changeTalk(on: boolean) { const saved = setVoiceCommandsEnabled(on); setTalk(on); feedback(saved) }
  function changeEffects(level: SfxLevel) { const saved = setSfxLevel(level); setEffects(level); if (level !== 'off') sfx('correct'); feedback(saved) }
  function changeBuzz(on: boolean) { const saved = setHapticsEnabled(on); setBuzz(on); if (on) haptic('correct'); feedback(saved) }
  const [motion, setMotion] = useState<MotionPreference>('system'), [message, setMessage] = useState(''), [error, setError] = useState('')
  const osReduced = useReduceMotion()
  useEffect(() => {
    const sync = () => setMotion(readMotionPreference())
    const storage = (event: StorageEvent) => { if (event.key === MOTION_STORAGE_KEY || event.key === null) { applyMotionPreference(readMotionPreference()); sync() } }
    sync(); window.addEventListener(MOTION_CHANGE_EVENT, sync); window.addEventListener('storage', storage)
    return () => { window.removeEventListener(MOTION_CHANGE_EVENT, sync); window.removeEventListener('storage', storage) }
  }, [])
  function feedback(saved: boolean) {
    setMessage(saved ? '이 기기에 저장하고 바로 적용했어요.' : '')
    setError(saved ? '' : '지금 화면에는 적용했지만 이 기기에 저장하지 못했어요. 다시 열면 설정을 확인해 주세요.')
    track({ name: 'kids_action', props: { action: 'guardian_accessibility', activity: 'none' } })
  }
  function changeHand(next: PlayHand) { feedback(setHand(next)) }
  function changeMotion(next: 'system' | 'on') { const saved = applyMotionPreference(next); setMotion(next); feedback(saved) }
  return <section className="play-accessibility-settings" aria-label="손과 움직임 설정"><details onToggle={event => { if (event.currentTarget.open) track({ name: 'kids_action', props: { action: 'guardian_accessibility', activity: 'none' } }) }}>
    <summary><Hand aria-hidden /><span>손에 맞는 배치와 움직임</span><span className="play-accessibility-disclosure" aria-hidden><span className="play-accessibility-expand">펼치기</span><span className="play-accessibility-collapse">접기</span></span></summary>
    <p>이 기기를 함께 쓰는 아이에게 적용됩니다. 글자와 답 그림의 순서는 그대로 두고, 활동의 듣기·도움 단추를 손 가까이 옮깁니다.</p>
    <fieldset disabled={!ready}><legend>활동에서 편한 손</legend><div className="play-accessibility-options" role="group" aria-label="도움 단추 위치">
      <button type="button" aria-pressed={hand === 'left'} onClick={() => changeHand('left')}><Hand aria-hidden /><span>왼손 가까이</span><span className="play-hand-preview" data-side="left" aria-hidden><i /><b /></span></button>
      <button type="button" aria-pressed={hand === 'right'} onClick={() => changeHand('right')}><Hand aria-hidden /><span>오른손 가까이</span><span className="play-hand-preview" data-side="right" aria-hidden><i /><b /></span></button>
    </div></fieldset>
    <fieldset disabled={!ready}><legend>화면 움직임</legend><div className="play-accessibility-options" role="group" aria-label="움직임 선택">
      <button type="button" aria-pressed={motion !== 'on'} onClick={() => changeMotion('system')}>기기 설정 따르기</button>
      <button type="button" aria-pressed={motion === 'on'} onClick={() => changeMotion('on')}><Sparkles aria-hidden />움직임 더 줄이기</button>
    </div><p>{motion === 'on' || osReduced ? '이동·회전·확대를 줄이고 부드러운 밝기 변화는 남깁니다.' : '기기의 움직임 줄이기 설정을 따릅니다.'} 움직임 설정은 이 기기의 everyEn 화면에 함께 적용됩니다.</p></fieldset>
    <fieldset disabled={!ready}><legend>놀이 효과음</legend><div className="play-accessibility-options" role="group" aria-label="효과음 선택">
      <button type="button" aria-pressed={effects === 'on'} onClick={() => changeEffects('on')}><Volume2 aria-hidden />효과음 켜기</button>
      <button type="button" aria-pressed={effects === 'soft'} onClick={() => changeEffects('soft')}><Volume1 aria-hidden />작게</button>
      <button type="button" aria-pressed={effects === 'off'} onClick={() => changeEffects('off')}><VolumeX aria-hidden />효과음 끄기</button>
    </div><p className="break-keep">맞힐수록 정답 소리가 한 칸씩 높아져 아이가 귀로 흐름을 느끼고, 틀리면 벌주는 소리 대신 부드럽게 「한 번 더」를 알립니다. 낱말 소리·안내 음성이 나올 때는 효과음이 저절로 작아져 영어 소리를 가리지 않습니다. 「작게」는 함께 있는 공간에서 쓰기 좋습니다.</p></fieldset>
    <fieldset disabled={!ready}><legend>손끝 진동</legend><div className="play-accessibility-options" role="group" aria-label="진동 선택">
      <button type="button" aria-pressed={buzz} onClick={() => changeBuzz(true)}><SmartphoneNfc aria-hidden />진동 켜기</button>
      <button type="button" aria-pressed={!buzz} onClick={() => changeBuzz(false)}><Smartphone aria-hidden />진동 끄기</button>
    </div><p>{canBuzz ? '맞힐 때 톡톡, 축하할 때 두근두근 짧게 울립니다.' : '이 기기에서는 진동을 낼 수 없어요. 패드 앱에서는 진동이 함께 울립니다.'}</p></fieldset>
    <fieldset disabled={!ready}><legend>동료에게 말로 부르기</legend><div className="play-accessibility-options" role="group" aria-label="말로 부르기 선택">
      <button type="button" aria-pressed={!talk} onClick={() => changeTalk(false)}><MicOff aria-hidden />끄기</button>
      <button type="button" aria-pressed={talk} onClick={() => changeTalk(true)}><Mic aria-hidden />켜기</button>
    </div><p className="break-keep">켜면 동료 놀이에 「말해서 부르기」 단추가 생겨, 아이가 「Sit!」처럼 영어로 말해 동료를 움직입니다. 음성은 이 기기 안에서만 글자로 바뀌고, 기기 안 인식을 쓸 수 없는 기기에서는 단추가 나타나지 않습니다. everyEn은 목소리를 저장하거나 보내지 않습니다. 기본은 꺼져 있고, 꺼 두어도 카드를 눌러 똑같이 놀 수 있습니다.</p>
      <div className="play-accessibility-options"><button type="button" className="play-voice-probe" onClick={checkOnDevice} disabled={probe === 'checking'} aria-busy={probe === 'checking'} data-voice-probe={probe}><Mic aria-hidden />{probe === 'checking' ? '확인하는 중' : '이 기기에서 확인'}</button></div>
      {probe === 'idle' && <p className="break-keep" data-voice-probe-note="unchecked">이 기기에서 영어를 기기 안에서 알아들을 수 있는지 아직 확인하지 않았어요. 「이 기기에서 확인」을 눌러 주세요.</p>}
      {probe === 'checking' && <p className="break-keep" role="status">이 기기에서 확인하고 있어요.</p>}
      {onDevice === 'available' && <p className="break-keep" role={pack === 'done' ? 'status' : 'note'} data-voice-on-device="available">{pack === 'done' ? '영어 음성 인식 팩을 받았어요. 이제 이 기기 안에서 인식해요.' : '이 기기 안에서 인식해요.'}</p>}
      {onDevice === 'downloadable' && <div data-voice-on-device="downloadable">
        <p className="break-keep">{canInstall ? '영어 음성 인식 팩(약 60MB)을 이 기기에 받으면 쓸 수 있어요. 받을 때 마이크는 쓰지 않아요.' : '이 기기에 영어 음성 인식 팩이 아직 없어 지금은 쓸 수 없어요.'}</p>
        {canInstall && <div className="play-accessibility-options"><button type="button" onClick={installPack} disabled={pack === 'working'} aria-busy={pack === 'working'}><Download aria-hidden />{pack === 'working' ? '받는 중' : '받기'}</button></div>}
        {pack === 'working' && <p className="break-keep" role="status">영어 음성 인식 팩을 받고 있어요. 다 받을 때까지 이 화면을 열어 두세요.</p>}
      </div>}
      {onDevice === 'downloading' && <p className="break-keep" role="note" data-voice-on-device="downloading">영어 음성 인식 팩을 이 기기에 받는 중이에요. 다 받으면 이 화면을 다시 열어 확인해 주세요.</p>}
      {onDevice === 'unavailable' && <p className="break-keep" role="note" data-voice-on-device="unavailable">{VOICE_COMMANDS_ON_DEVICE_UNAVAILABLE}</p>}
      {pack === 'failed' && <p className="break-keep" role="alert" data-voice-pack="failed">영어 음성 인식 팩을 받지 못했어요. 인터넷 연결과 저장 공간을 확인한 뒤 다시 받아 주세요.</p>}
    </fieldset>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </details></section>
}
