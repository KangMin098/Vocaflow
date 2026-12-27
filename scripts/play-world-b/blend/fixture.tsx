// scripts/play-world-b/blend/fixture.tsx
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { meaningConnection } from '../../../apps/web/src/components/kids/papercut/motion/blend-b/SoundMeaning'
import {
  courseClip,
  lessonPairs,
  spelling,
  type Completion,
} from '../../../apps/web/src/components/kids/papercut/motion/blend-b/session'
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
    ask: {
      say: 'sing',
      clip: '/kids/media/phonics-island/words/sing.wav',
      goal: 's',
      contrast: 'r',
      tests: ['s'],
    },
    picked: params.has('wrong') ? 'r' : 's',
    firstTry: true,
    hinted: false,
    heardFull: true,
  },
}
if (params.has('kitchen')) {
  const wrong = params.has('wrong')
  event.course = 'i3-l14-u4-day-3'
  event.activity = event.course + '-activity-1'
  event.selectedWord = wrong ? 'book' : 'cook'
  event.selectedClip = wrong ? '/kids/media/curriculum/book.wav' : '/kids/media/phonics-island/words/cook.wav'
  event.attempt.ask = {
    say: 'cook',
    clip: '/kids/media/phonics-island/words/cook.wav',
    goal: 'c',
    contrast: 'b',
    tests: ['c'],
  }
  event.attempt.picked = wrong ? 'b' : 'c'
}
const id = params.get('pair')
if (id && Object.hasOwn(lessonPairs, id)) {
  const [from, to] = lessonPairs[id as keyof typeof lessonPairs]
  const at = from === 'ship' ? 1 : 0
  const letter = spelling[to][at]
  event.course = id
  event.activity = id + '-activity-1'
  event.selectedWord = to
  event.selectedClip = courseClip(to)
  event.attempt.ask = {
    say: to,
    clip: courseClip(to),
    goal: letter,
    contrast: spelling[from][at],
    tests: [letter],
  }
  event.attempt.picked = letter
}
const completedBefore = params.has('unknown')
  ? undefined
  : [
      { activity: 'i2-l07-u6-day-3-activity-5', revision: '1' },
      { activity: 'i3-l11-u4-day-1-activity-1', revision: '1' },
    ]
const connection = meaningConnection({
  ...event,
  completedBefore,
  pendingAssessment: params.has('assessment'),
})
function Harness() {
  const [reason, setReason] = useState('')
  if (!connection) return <output>unavailable</output>
  return reason ? (
    <output>{reason}</output>
  ) : (
    <connection.Meaning
      course={event.course}
      event={event}
      onExit={setReason}
      onPresentation={(value) => console.info('presentation', JSON.stringify(value))}
      onPlayback={(value) => console.info('playback', JSON.stringify(value))}
      onResponse={(value) => console.info('response', JSON.stringify(value))}
    />
  )
}
createRoot(document.querySelector('main')!).render(<Harness />)
