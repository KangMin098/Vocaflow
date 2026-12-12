// apps/web/src/components/kids/PlayAccessibilitySettings.tsx
'use client'
import { useEffect, useState } from 'react'
import { Hand, Mic, MicOff, Smartphone, SmartphoneNfc, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from '@/lib/play-device/haptics'
import { setSfxEnabled, sfx, sfxEnabled } from '@/lib/play-content/sfx'
import { setVoiceCommandsEnabled, voiceCommandsEnabled } from '@/lib/play-device/voice-commands'
import { applyMotionPreference, readMotionPreference, MOTION_CHANGE_EVENT, MOTION_STORAGE_KEY, type MotionPreference } from '@/components/layout/DevicePreferences'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { track } from '@/lib/analytics/client'
import { usePlayAccessibility, type PlayHand } from './PlayAccessibility'

/** Rendered only inside the existing guardian gate. Applies immediately and reports storage failures honestly. */
export function PlayAccessibilitySettings() {
  const { hand, ready, setHand } = usePlayAccessibility()
  const [effects, setEffects] = useState(true)
  const [buzz, setBuzz] = useState(true), [canBuzz, setCanBuzz] = useState(false)
  const [talk, setTalk] = useState(false)
  useEffect(() => { setEffects(sfxEnabled()); setBuzz(hapticsEnabled()); setCanBuzz(hapticsSupported()); setTalk(voiceCommandsEnabled()) }, [])
  function changeTalk(on: boolean) { const saved = setVoiceCommandsEnabled(on); setTalk(on); feedback(saved) }
  function changeEffects(on: boolean) { const saved = setSfxEnabled(on); setEffects(on); if (on) sfx('correct'); feedback(saved) }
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
      <button type="button" aria-pressed={effects} onClick={() => changeEffects(true)}><Volume2 aria-hidden />효과음 켜기</button>
      <button type="button" aria-pressed={!effects} onClick={() => changeEffects(false)}><VolumeX aria-hidden />효과음 끄기</button>
    </div><p>누를 때·맞힐 때·축하할 때 짧은 소리를 냅니다. 낱말 소리와 안내 음성은 그대로 나옵니다.</p></fieldset>
    <fieldset disabled={!ready}><legend>손끝 진동</legend><div className="play-accessibility-options" role="group" aria-label="진동 선택">
      <button type="button" aria-pressed={buzz} onClick={() => changeBuzz(true)}><SmartphoneNfc aria-hidden />진동 켜기</button>
      <button type="button" aria-pressed={!buzz} onClick={() => changeBuzz(false)}><Smartphone aria-hidden />진동 끄기</button>
    </div><p>{canBuzz ? '맞힐 때 톡톡, 축하할 때 두근두근 짧게 울립니다.' : '이 기기에서는 진동을 낼 수 없어요. 패드 앱에서는 진동이 함께 울립니다.'}</p></fieldset>
    <fieldset disabled={!ready}><legend>동료에게 말로 부르기</legend><div className="play-accessibility-options" role="group" aria-label="말로 부르기 선택">
      <button type="button" aria-pressed={!talk} onClick={() => changeTalk(false)}><MicOff aria-hidden />끄기</button>
      <button type="button" aria-pressed={talk} onClick={() => changeTalk(true)}><Mic aria-hidden />켜기</button>
    </div><p className="break-keep">켜면 동료 놀이에 「말해서 부르기」 단추가 생겨, 아이가 「Sit down!」처럼 영어로 말해 동료를 움직입니다. 이 기능은 브라우저의 음성 인식을 쓰며, 브라우저에 따라 아이 목소리가 브라우저 회사 서버로 보내져 글자로 바뀔 수 있습니다. everyEn은 목소리를 저장하지 않습니다. 기본은 꺼져 있고, 꺼 두어도 카드를 눌러 똑같이 놀 수 있습니다.</p></fieldset>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </details></section>
}
