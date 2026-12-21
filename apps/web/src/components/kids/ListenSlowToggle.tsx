// apps/web/src/components/kids/ListenSlowToggle.tsx
'use client'
// 거북이 단추: 켜면 영어 소리를 천천히 듣는다. 켠 상태는 기기에 기억한다(다음 코스에도 그대로).
import { Turtle } from 'lucide-react'
import { useListenSlow } from '@/lib/play-device/listen-speed'
import { usePaperScreen } from './papercut/screen-context'
import { PaperSlowToggle } from './papercut/PaperFrame'

export function ListenSlowToggle() {
  const [slow, setSlow] = useListenSlow()
  const paper = usePaperScreen() !== null
  if (paper) return <PaperSlowToggle slow={slow} onToggle={() => setSlow(!slow)} />
  return <button type="button" className="kids-button kids-listen-slow" data-on={slow} aria-pressed={slow} aria-label={slow ? '천천히 듣기 끄기' : '천천히 듣기 켜기'} onClick={() => setSlow(!slow)}><Turtle size={36} aria-hidden /></button>
}
