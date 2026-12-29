// apps/web/src/components/kids/papercut/motion/pick/QuietWord.tsx
// 소리 파일이 없는 낱말(받아 적기에서 두 번 떨어진 thin · thank 같은 말)은 물음 자리에 글자를 보여 준다. 아이가 들리지 않는 물음 앞에 서 있지 않게.
// 소리가 있거나 아직 모르면 아무것도 그리지 않는다. 소리가 채워지면 저절로 사라진다.
'use client'
import { useEffect, useState } from 'react'
import { measureVoice } from '../voice-window'
import './quiet-word.css'

export function QuietWord({ word }: { word: { word: string; audio: string } }) {
  const [none, setNone] = useState(false)
  useEffect(() => { let live = true; setNone(false); if (word.audio) void measureVoice(word.audio).then(w => { if (live) setNone(!!w?.missing) }); return () => { live = false } }, [word.audio])
  return none ? <span className="pk-quiet" lang="en">{word.word}</span> : null
}
