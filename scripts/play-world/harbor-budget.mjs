// scripts/play-world/harbor-budget.mjs
// node scripts/play-world/harbor-budget.mjs walk.json courses.json compare.txt
// 앞 두 입력은 walk-150.ts · export-courses.ts, 마지막은 compare-crane.mjs 표준 출력.
// 시간표에 적힌 길이와 정답 한 판 실측을 합친 모의 계산. 실제 아이의 이용 시간은 아니다.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const repo = file => read(new URL('../../' + file, import.meta.url))
const cache = new Map()
function duration(group, key) {
  if (!cache.has(group)) cache.set(group, repo('apps/web/src/components/kids/papercut/motion/' + group + '/' + group + '-sequences.json'))
  const ms = cache.get(group)[key]?.ms
  assert(ms > 0, group + '/' + key)
  return ms
}

function meaning({ scene, word }) {
  const n = 'zero one two three four five six seven eight nine ten'.split(' ').indexOf(word)
  const entry = {
    weather: ['weather', word], item: ['machine', 'item'], color: ['color', 'paint'],
    food: ['home', ['milk', 'water'].includes(word) ? 'drink' : word],
    count: ['market', 'count-' + n], number: ['home', 'eggs-' + n],
    animal: ['animals', 'meet'], home: ['home', word], door: ['thing', 'door'],
    body: ['body', 'show'], family: ['life', word === 'family' ? word : 'member'],
    oven: ['market', 'bake'], do: ['life', word], crane: ['machine', 'crane-' + word],
    size: ['state', 'size'], feel: ['state', word],
  }[scene]
  assert(entry, 'unknown scene ' + scene)
  return duration(...entry) + 500 // useWordScenes REST_MS
}

function model(days, courses, words) {
  const books = repo('scripts/play/own-stories/unit-fit-passed-20261223.json').stories
  const videos = repo('apps/web/src/lib/play-content/watch-stories.json').stories
  const first = {}
  assert.equal(days.length, 150)
  const rows = days.map((day, i) => {
    assert.equal(day.n, i + 1)
    const { plan, activities } = courses[day.unit + '/' + day.dayInUnit]
    assert.equal(day.planned, plan.length)
    assert.equal(day.sceneWords.length, day.shown)
    // 보기만으로는 인정하지 않는다. 활동의 목표·제시 낱말·순서에 있었는지만 확인.
    for (const a of activities) {
      for (const w of [a.target, ...(a.words ?? []), ...(a.sequence ?? [])]) {
        if (words.has(w?.word)) first[w.word] ??= day.n
      }
    }
    const left = plan.slice()
    let watch = (activities.length - 1) * 800 // TRANSITION_S.cover + open
    for (const word of day.sceneWords) {
      const j = left.findIndex(p => p.word === word)
      assert(j >= 0, day.course + '/' + word)
      watch += meaning(left.splice(j, 1)[0])
    }
    if (day.piece !== null) {
      assert(day.piece > 0 && day.piece <= 30)
      const key = day.piece % 6 ? 'symbol-unit' : 'symbol-level'
      watch += duration('symbol', key + (day.storyDay ? '-short' : '')) + 700 // UnitEndGate REST_MS
    }
    if (day.storyDay) {
      assert.equal(day.shown, 0)
      const title = books.find(b => b.id === day.book)?.title
      const story = videos.find(v => v.title === title)
      assert(story?.durationMs > 0, day.book)
      watch += story.durationMs
    }
    return { n: day.n, watch, activities: activities.length, eligible: day.pieces >= 11 && Object.keys(first).length === words.size }
  })
  assert.equal(Object.keys(first).length, words.size)
  return { first, rows }
}

// 25% 경계는 반올림 전에 비교한다. 영어 질문·확인·복습과 응답은 학습에 포함한다.
export function shares(active, watch, gameMs = 0, passive = 0) {
  assert(active > 0 && watch >= 0 && passive >= 0 && passive <= gameMs)
  const viewing = watch + passive, learning = active + gameMs - passive
  return { strict: viewing / learning, total: viewing / (viewing + learning) }
}
// 같은 날에 관측한 어느 한 판을 붙여도 넘지 않을 때만 후보로 남긴다.
// 실제 운영에서는 현재까지 쌓인 학습·연출 시간이 별도로 필요하다.
export function fits(day, seconds, games) {
  const active = day.activities * seconds * 1000
  return games.length > 0 && games.every(({ ms, lifts, sailing }) =>
    shares(active, day.watch, ms, lifts + sailing).strict <= .25)
}

// 비교용으로 자동 복습까지 모두 보는 시간에 넣는다. 옛 로그는 복습 시간이 없어 산출하지 않는다.
export function fitsWithReview(rows, seconds, games) {
  if (!games.length || games.some(g => g.review === undefined)) return null
  const withReview = games.map(({ ms, lifts, sailing, review }) => {
    assert(Number.isFinite(review) && review >= 0 && lifts + sailing + review <= ms)
    return { ms, lifts: lifts + review, sailing }
  })
  return rows.filter(day => fits(day, seconds, withReview)).length
}

function summarize(rows, seconds, gameMs = 0, passive = 0) {
  const samples = rows.map(d => shares(d.activities * seconds * 1000, d.watch, gameMs, passive))
  const metric = key => {
    const ratios = samples.map(s => s[key])
    const over = rows.filter((_, i) => ratios[i] > .25)
    const added = over.filter(d => shares(d.activities * seconds * 1000, d.watch)[key] <= .25)
    return { over: over.length, added: added.length, firstAdded: added[0]?.n ?? null,
      maxPct: +(100 * Math.max(...ratios)).toFixed(2) }
  }
  return { days: rows.length, strict: metric('strict'), total: metric('total') }
}

// 오답을 설명하며 재생한 다른 낱말은 목표 낱말 수에 보태지 않는다.
export function targetCount({ heard, byRole }) {
  const contrast = byRole.contrast ?? 0
  const total = byRole.prompt + byRole.confirmation + byRole.review
  assert([byRole.prompt, byRole.confirmation, byRole.review, contrast].every(n => Number.isInteger(n) && n >= 0))
  assert.equal(heard, total + contrast)
  return total
}

// 첫 선택·재시도 횟수는 5분 전체다. 시간 비교는 마지막 조작까지 끝난 판만 쓴다.
// 브라우저에 손짓을 보낸 시각과 실제로 손이 닿은 시각을 섞지 않는다.
export function gestureBreakdown({ timings, games }) {
  if (timings === undefined) return null
  assert(timings.length && games.length)
  const sums = {}
  let waits = 0
  for (const { input, escort, wrong, dispatch, holding, wait } of timings) {
    assert(input === 'tap' || input === 'drag')
    assert(typeof escort === 'boolean' && typeof wrong === 'boolean')
    assert([dispatch, holding, wait].every(ms => Number.isInteger(ms) && ms >= 0))
    const key = [input, escort ? 'escort' : 'cargo', wrong ? 'miss' : 'hit'].join('-')
    const row = sums[key] ??= { count: 0, dispatch: 0, holding: 0, wait: 0 }
    row.count++
    row.dispatch += dispatch
    row.holding += holding
    row.wait += wait
    waits += wait
  }
  // 조작별 밀리초 반올림과 판별 반올림의 최대 오차만 허용한다.
  assert(Math.abs(waits - games.reduce((sum, g) => sum + g.lifts, 0)) <= (timings.length + games.length) / 2)
  return sums
}

export function report(walk, courses, log) {
  const results = log.split(/\r?\n/).map(s => s.trim()).filter(s => s.startsWith('{')).map(s => JSON.parse(s))
  assert.equal(results.length, 2)
  const crane = results.find(r => r.mode === 'crane'), listen = results.find(r => r.mode === 'listen')
  assert(crane.ms >= 300000 && listen.ms >= 300000)
  assert(crane.words.length && listen.words.length)
  const common = Math.min(crane.words.length, listen.words.length)
  assert.deepEqual(crane.words.slice(0, common), listen.words.slice(0, common))
  const words = new Set(crane.words)
  assert.deepEqual(words, new Set(['red', 'blue', 'one', 'two', 'big', 'small']))
  assert(crane.games.length > 0 && crane.games.length === crane.rounds)
  const out = { m6: targetCount(crane) >= targetCount(listen), games: crane.games,
    gestures: gestureBreakdown(crane) }
  for (const rate of ['all', 'half', 'low']) {
    const { first, rows } = model(walk[rate].days, courses, words)
    const days = rows.filter(d => d.eligible)
    assert(days.length)
    out[rate] = { first, fromDay: days[0].n, base: summarize(rows, walk.assumptions.ACTIVITY_SEC),
      scenarios: [15, 20, 25].map(seconds => ({
        seconds, without: summarize(days, seconds),
        fitsAllGames: days.filter(d => fits(d, seconds, crane.games)).length,
        fitsCountingReviewAsViewing: fitsWithReview(days, seconds, crane.games),
        // 같은 날을 여러 판으로 더하지 않는다. 각 판을 한 번씩 별도 대입한다.
        games: crane.games.map(({ ms, lifts, sailing }) => {
          assert(lifts > 0 && sailing > 0 && ms > lifts + sailing)
          return { allMotion: summarize(days, seconds, ms, lifts + sailing),
            // 느린 자동 입력이 학습 시간을 부풀리지 않았는지 놀이의 학습 시간을 모두 뺀 경우도 본다.
            withoutGameCredit: summarize(days, seconds, lifts + sailing, lifts + sailing),
            departureOnly: summarize(days, seconds, ms, sailing) }
        }),
      })) }
  }
  return out
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [walk, courses, log] = process.argv.slice(2)
  const bytes = readFileSync(log)
  const result = report(read(walk), read(courses), bytes.toString(bytes[0] === 255 ? 'utf16le' : 'utf8'))
  console.log(JSON.stringify(result, null, 2))
}
