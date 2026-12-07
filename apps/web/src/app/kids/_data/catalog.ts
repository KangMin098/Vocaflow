// apps/web/src/app/kids/_data/catalog.ts
import type { KidsCourse } from '@/components/kids/contracts'

// Content review, voice transcripts and regeneration: scripts/kids/sun-moon/media.json.
// Dictionary membership, kid_safe approval and local asset existence remain runtime gates.
const media = '/kids/media/sun-moon'
const sun = { word: 'sun', ko: '해', kind: 'shape' as const, value: 'sun', audio: `${media}/sun.wav` }
const moon = { word: 'moon', ko: '달', kind: 'shape' as const, value: 'moon', audio: `${media}/moon.wav` }

export const KIDS_COURSES: readonly KidsCourse[] = [{
  id: 'sun-moon-v0-01', revision: '1', title: '핍과 해와 달',
  welcomeAudio: `${media}/welcome.wav`, completeAudio: `${media}/complete.wav`,
  activities: [
    { id: 'listen-sun', kind: 'listen', instruction: '소리를 듣고 맞는 그림을 골라요.', instructionAudio: `${media}/listen.wav`, target: sun, choices: [moon, sun] },
    { id: 'trace-s', kind: 'trace', instruction: '위에서 아래로 S를 따라 그려요.', instructionAudio: `${media}/trace.wav`, letter: 'S', letterAudio: `${media}/letter-s.wav` },
    { id: 'initial-s', kind: 'initial', instruction: '해의 첫소리와 맞는 글자를 골라요.', instructionAudio: `${media}/initial.wav`, target: sun, choices: [{ letter: 'M', audio: `${media}/letter-m.wav` }, { letter: 'S', audio: `${media}/letter-s.wav` }], answer: 'S' },
    { id: 'repeat-sun', kind: 'repeat', instruction: '소리를 듣고 따라 말해요.', instructionAudio: `${media}/repeat.wav`, target: sun },
    { id: 'book-sky', kind: 'book', instruction: '해와 달을 누르며 이야기를 들어요.', instructionAudio: `${media}/book.wav`, pages: [{ image: `${media}/story.png`, imageAlt: '낮의 해와 밤의 달을 가리키는 핍', audio: `${media}/story.wav`, words: [sun, moon], hotspots: [{ wordIndex: 0, x: 25, y: 25 }, { wordIndex: 1, x: 78, y: 25 }] }] },
  ],
}]
