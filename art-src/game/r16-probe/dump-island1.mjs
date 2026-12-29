import fs from 'node:fs'
const S = process.env.SRC
const { buildIslandOne } = await import('file://' + S + '/lib/play-content/island-one.ts')
const m = buildIslandOne()
fs.writeFileSync(process.env.OUT, JSON.stringify({ units: m.units, courses: m.courses, quizzes: m.quizzes }))
console.log(m.units.length, m.courses.length, m.quizzes.length, Object.keys(m.courses[0]), Object.keys(m.quizzes[0]))
