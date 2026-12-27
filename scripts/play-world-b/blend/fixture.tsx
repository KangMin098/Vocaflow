// scripts/play-world-b/blend/fixture.tsx
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import {
  SoundMeaning,
  meaningConnection,
} from '../../../apps/web/src/components/kids/papercut/motion/blend-b/SoundMeaning'
import type { Completion } from '../../../apps/web/src/components/kids/papercut/motion/blend-b/session'
const params = new URLSearchParams(location.search)
const review = params.has('review')
const course = review ? 'i3-l11-u6-day-4' : 'i3-l11-u4-day-3'
const event: Completion = {
  course,
  revision: '1',
  activity: course + '-activity-' + (review ? 2 : 1),
  replays: review ? 1 : 0,
  selectedWord: params.has('wrong') ? 'ring' : 'sing',
  selectedClip: params.has('wrong')
    ? '/kids/media/letter-island/words/ring.wav'
    : '/kids/media/phonics-island/words/sing.wav',
  selectedClipEnded: true,
  completed: !params.has('wrong'),
  demonstration: params.has('demo'),
  interrupted: false,
  pendingAssessment: false,
  attempt: {
    ask: { say: 'sing', clip: '/kids/media/phonics-island/words/sing.wav', goal: 's', contrast: 'r', tests: ['s'] },
    picked: params.has('wrong') ? 'r' : 's',
    firstTry: true,
    hinted: false,
    heardFull: true,
  },
}
const connection = meaningConnection({ ...event, pendingAssessment: params.has('assessment') })
function Harness() {
  const [reason, setReason] = useState('')
  if (!connection) return <output>unavailable</output>
  return reason ? (
    <output>{reason}</output>
  ) : (
    <SoundMeaning
      course={course}
      event={event}
      onExit={setReason}
      onResponse={(value) => console.info('response', JSON.stringify(value))}
    />
  )
}
createRoot(document.querySelector('main')!).render(<Harness />)
