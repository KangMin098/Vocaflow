import fs from 'node:fs'
const { buildLetterIsland } = await import('file://' + process.env.SRC + '/lib/play-content/letter-island.ts')
const m = buildLetterIsland(); fs.writeFileSync(process.env.OUT, JSON.stringify({ units: m.units, courses: m.courses, quizzes: m.quizzes })); console.log(m.units.length, m.courses.length, m.quizzes.length)
