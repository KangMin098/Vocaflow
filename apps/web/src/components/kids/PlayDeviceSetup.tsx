// apps/web/src/components/kids/PlayDeviceSetup.tsx
'use client'

import { useEffect, useState } from 'react'
import { Check, Headphones, Mic, MoreVertical, Play, PlusSquare, Share, Square, Tablet, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { PLAY_APP_NAME } from '@/lib/brand'
import { useKidsAudio } from './useKidsAudio'
import { useVoiceRecorder } from './useVoiceRecorder'

type DeviceAction = 'device_open' | 'device_sound' | 'device_record' | 'device_replay' | 'device_install'
const report = (action: DeviceAction) => track({ name: 'kids_action', props: { action, activity: 'none' } })

/** Guardian-only checks. Nothing here writes learning outcomes, recordings or permission state. */
export function PlayDeviceSetup({ sampleAudio }: { sampleAudio: string }) {
  const [open, setOpen] = useState(false)
  return <section className="play-device-setup" aria-label="패드 준비 확인">
    <button type="button" className="play-device-toggle" aria-expanded={open} aria-controls="play-device-checks" onClick={() => {
      if (!open) report('device_open')
      setOpen(value => !value)
    }}><Tablet aria-hidden /><span><strong>패드 준비 확인</strong><small>소리 · 마이크 · 홈 화면</small></span>{open ? <X aria-hidden /> : <PlusSquare aria-hidden />}</button>
    {open && <DeviceChecks sampleAudio={sampleAudio} />}
  </section>
}

function DeviceChecks({ sampleAudio }: { sampleAudio: string }) {
  const audio = useKidsAudio()
  const voice = useVoiceRecorder()
  const [soundPlayed, setSoundPlayed] = useState(false)
  const [soundConfirmed, setSoundConfirmed] = useState(false)
  const [voicePlayed, setVoicePlayed] = useState(false)
  const [voiceConfirmed, setVoiceConfirmed] = useState(false)
  const [platform, setPlatform] = useState<'ipad' | 'android'>('ipad')
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(display-mode: standalone)')
    const update = () => setInstalled(query.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
    update(); query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (audio.playing && audio.activeSrc === sampleAudio) setSoundPlayed(true)
    if (voice.recording && audio.playing && audio.activeSrc === voice.recording) setVoicePlayed(true)
  }, [audio.playing, audio.activeSrc, sampleAudio, voice.recording])
  useEffect(() => { if (!voice.recording) { setVoicePlayed(false); setVoiceConfirmed(false) } }, [voice.recording])

  function record() {
    audio.stop(); setVoicePlayed(false); setVoiceConfirmed(false)
    report('device_record'); void voice.start()
  }
  const capturing = voice.status === 'recording' || voice.status === 'requesting' || voice.status === 'finalizing'
  return <div id="play-device-checks" className="play-device-checks">
    <p className="play-device-intro">보호자가 먼저 확인해 주세요. 확인 결과와 목소리는 저장하거나 전송하지 않습니다.</p>
    <section aria-labelledby="play-device-sound">
      <h3 id="play-device-sound"><Headphones aria-hidden />소리 듣기{soundConfirmed && <Check aria-label="직접 확인함" />}</h3>
      <div className="play-device-actions">
        <button type="button" disabled={capturing} onClick={() => { report('device_sound'); void audio.play(sampleAudio) }}><Play aria-hidden />안내 소리 듣기</button>
        <button type="button" disabled={!soundPlayed || capturing} aria-pressed={soundConfirmed} onClick={() => setSoundConfirmed(value => !value)}><Check aria-hidden />소리가 들려요</button>
      </div>
      <p>소리가 작으면 패드의 미디어 음량과 연결된 이어폰을 확인해 주세요.</p>
    </section>
    <section aria-labelledby="play-device-mic">
      <h3 id="play-device-mic"><Mic aria-hidden />내 목소리 듣기{voiceConfirmed && <Check aria-label="직접 확인함" />}</h3>
      <p>녹음을 눌러 짧게 말한 뒤 멈춰 주세요. 마이크는 이때만 요청하며, 최대 15초 뒤 멈춥니다.</p>
      <div className="play-device-actions">
        {voice.status === 'recording'
          ? <button type="button" onClick={voice.stopRecording}><Square aria-hidden />녹음 멈추기</button>
          : <button type="button" disabled={voice.status === 'requesting' || voice.status === 'finalizing'} onClick={record}><Mic aria-hidden />{voice.status === 'finalizing' ? '녹음 준비 중' : voice.status === 'requesting' ? '마이크 허용 기다리는 중' : voice.recording ? '다시 녹음하기' : '녹음하기'}</button>}
        {capturing && <button type="button" onClick={voice.cancel}><X aria-hidden />녹음 취소</button>}
        {voice.recording && !capturing && <button type="button" onClick={() => { report('device_replay'); void audio.play(voice.recording!) }}><Play aria-hidden />녹음 다시 듣기</button>}
        {voicePlayed && !capturing && <button type="button" aria-pressed={voiceConfirmed} onClick={() => setVoiceConfirmed(value => !value)}><Check aria-hidden />내 목소리가 들려요</button>}
      </div>
      <p role="status">{voice.status === 'recording' ? '녹음 중입니다. 멈추기를 눌러 주세요.' : voice.status === 'requesting' ? '브라우저의 마이크 허용 창을 확인해 주세요. 취소해도 학습할 수 있어요.' : voice.status === 'unavailable' ? voice.unavailableReason === 'unsupported' ? '이 브라우저는 녹음 기능을 제공하지 않아요. 패드의 최신 Safari 또는 Chrome에서 다시 열어 주세요. 여기서는 마이크 없이 듣기 활동을 할 수 있어요.' : voice.unavailableReason === 'permission' ? '마이크를 허용하지 않았어요. 브라우저의 사이트 마이크 권한을 확인한 뒤 다시 눌러 주세요. 마이크 없이도 듣기 활동을 할 수 있어요.' : '녹음하지 못했어요. 연결된 마이크를 확인한 뒤 다시 눌러 주세요. 마이크 없이도 듣기 활동을 할 수 있어요.' : voiceConfirmed ? '보호자가 목소리를 직접 확인했어요.' : '녹음은 이 창에서만 다시 들을 수 있어요. 확인을 닫으면 지워집니다.'}</p>
    </section>
    {audio.failed && <p role="alert">소리를 재생하지 못했어요. 음량과 연결 상태를 확인한 뒤 다시 눌러 주세요.</p>}
    <section aria-labelledby="play-device-install">
      <h3 id="play-device-install"><PlusSquare aria-hidden />홈 화면에서 열기</h3>
      {installed ? <p role="status">지금 {PLAY_APP_NAME}을 앱 화면으로 사용하고 있어요.</p> : <>
        <div className="play-device-platform" role="group" aria-label="설치할 기기">
          {(['ipad', 'android'] as const).map(value => <button type="button" key={value} aria-pressed={platform === value} onClick={() => { setPlatform(value); report('device_install') }}>{value === 'ipad' ? 'iPad · Safari' : 'Android · Chrome'}</button>)}
        </div>
        <ol className="play-device-install-steps">
          <li>{platform === 'ipad' ? <Share aria-hidden /> : <MoreVertical aria-hidden />}<span>{platform === 'ipad' ? 'Safari의 공유를 눌러요' : 'Chrome의 메뉴를 눌러요'}</span></li>
          <li><PlusSquare aria-hidden /><span>{platform === 'ipad' ? '홈 화면에 추가를 골라요' : '설치 및 바로가기 만들기를 골라요'}</span></li>
          <li><Check aria-hidden /><span>{platform === 'ipad' ? '추가를 눌러요' : '설치를 눌러요'}</span></li>
        </ol>
        <p>앱 이름은 {PLAY_APP_NAME}입니다. 설치한 뒤에도 인터넷 연결이 필요합니다.</p>
      </>}
    </section>
  </div>
}
