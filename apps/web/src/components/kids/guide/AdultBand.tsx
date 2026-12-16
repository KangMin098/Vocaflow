// apps/web/src/components/kids/guide/AdultBand.tsx
// A1 어른 띠(학습자 §4.4) — 한국어 대본·도움말·영어 한 문장 「듣기」. 띠가 있을 때 핍은 말하지 않는다.
// 화면 위 핍 단추를 누르면 그 자리부터 핍이 잇는다(onHandToPip).
// 꾸러미의 핍 한국어 대사(pipKo)는 아이에게 들려주지 않고 「이렇게 말해 주세요」 보기로 어른에게만 보인다(보완 「핍이 이끄는 방식」).
'use client'
import { Volume2 } from 'lucide-react'
import type { AdultBandProps } from './guide-types'
import './guide.css'

export function AdultBand({ moment, play, onHandToPip, korean }: AdultBandProps) {
  return <aside className="guide-band" aria-label="어른 안내">
    <button type="button" className="guide-band-pip" onClick={onHandToPip} aria-label="핍에게 넘기기">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/kids/pip-guide.svg" alt="" />
    </button>
    {moment && korean && <p className="guide-band-script">{moment.parentKo}</p>}
    {moment && <p className="guide-band-tip">{moment.parentTipKo}</p>}
    {moment && korean && moment.pipKo && <p className="guide-band-say break-keep"><b>이렇게 말해 주세요</b> {moment.pipKo}</p>}
    {moment && <p className="guide-band-en" lang="en">
      <span>{moment.en}</span>
      <button type="button" disabled={!moment.clip} onClick={() => { if (moment.clip) play(moment.clip) }}><Volume2 aria-hidden="true" /><span>듣기</span></button>
    </p>}
  </aside>
}
