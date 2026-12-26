// scripts/kids/voice/queue/__tests__/judge-norm.test.mjs
// 2026-12-19 실패 196 분석(queue/analysis/fail-20261219.json)의 판정 고침 회귀: N1 축약형·둥근 따옴표, N2 영미 철자,
// N3 고유명사 자음 뼈대(그 요청 대본 말뭉치), N4 늘인 글자·두 자리 수, J1 목소리별 흔들림. 진짜 오독은 여전히 실패해야 한다.
import test from 'node:test'
import assert from 'node:assert/strict'

import { consonantSkeleton, normalize, properNouns, sameSpeech } from '../../gemini-tts.mjs'
import { mergeConfig } from '../config.mjs'
import { drift, judgeSegment, verifyRequest } from '../verify.mjs'

const cfg = mergeConfig(null, null)

test('N1 축약형은 양쪽을 펼쳐 같은 말로 본다(둥근 따옴표 포함)', () => {
  assert.equal(sameSpeech('What is red in this picture?', "What's red in this picture?", 'en'), true)
  assert.equal(sameSpeech("What's orange in this picture?", 'What is orange in this picture?', 'en'), true)
  assert.equal(sameSpeech('Did you know, when you eat fruits you are eating colours?', 'Did you know when you eat fruits, you’re eating colors?', 'en'), true)
  assert.equal(sameSpeech('I don’t want to cross it anymore."', 'I do not want to cross it anymore.', 'en'), true)
  assert.equal(sameSpeech('Let us learn some new words.', "Let's learn some new words.", 'en'), true)
  assert.equal(sameSpeech('He can not swim.', "He can't swim.", 'en'), true)
  assert.equal(sameSpeech('They will win. I am here. We have it.', "They'll win. I'm here. We've it.", 'en'), true)
  assert.equal(sameSpeech('It will not stop.', "It won't stop.", 'en'), true)
  // 소유격은 is 로 펼치지 않는다 — 둥근/곧은 아포스트로피만 맞춘다
  assert.equal(sameSpeech('But whisper when we pass Mama’s room.', "But whisper when we pass Mama's room.", 'en'), true)
  assert.equal(normalize("Mama's room"), 'mamasroom')
  // 반례: 다른 낱말은 여전히 실패
  assert.equal(sameSpeech('What is red in this picture?', "What's blue in this picture?", 'en'), false)
  assert.equal(sameSpeech('You are eating colours.', 'You were eating colors.', 'en'), false)
  assert.equal(sameSpeech('I can swim.', "I can't swim.", 'en'), false)
})

test('N2 영미 철자 목록(cosy·centre·colour·-ise 등)', () => {
  const same = [['It is cosy in here.', 'It is cozy in here.'], ['Meet me at the centre.', 'Meet me at the center.'], ['What colour do you like?', 'What color do you like?'],
    ['I realise it now.', 'I realize it now.'], ['They organised a party.', 'They organized a party.'], ['My neighbour is kind.', 'My neighbor is kind.'],
    ['Ten metres long.', '10 meters long.'], ['We travelled far.', 'We traveled far.'], ['Her jewellery shines.', 'Her jewelry shines.'], ['Put on your pyjamas.', 'Put on your pajamas.'],
    ['The aeroplane flies.', 'The airplane flies.'], ['A flat tyre.', 'A flat tire.'], ['Practise every day.', 'Practice every day.'], ['That was humour.', 'That was humor.']]
  for (const [a, b] of same) assert.equal(sameSpeech(a, b, 'en'), true, `${a} ↔ ${b}`)
  // 반례: 철자 목록이 다른 낱말을 삼키지 않는다
  assert.equal(sameSpeech('I see four birds.', 'I see for birds.', 'en'), false)
  assert.equal(sameSpeech('The sun will rise.', 'The sun will rize.', 'en'), false)
  assert.equal(sameSpeech('It is our house.', 'It is or house.', 'en'), false)
  assert.equal(normalize('promise hour four'), 'promisehour4')
})

test('N4 늘인 글자(shhh/shh)·두 자리 수(twenty-one↔21)', () => {
  assert.equal(sameSpeech('Shhh...', 'Shh.', 'en'), true)
  assert.equal(sameSpeech('Shhhhh! Hmmmm.', 'Shh. Hmm.', 'en'), true)
  assert.equal(sameSpeech('Sh!', 'Shhh!', 'en'), true)
  assert.equal(sameSpeech('twenty-one', '21', 'en'), true)
  assert.equal(sameSpeech('I have twenty one apples.', 'I have 21 apples.', 'en'), true)
  assert.equal(sameSpeech('Thirty birds.', '30 birds.', 'en'), true)
  // 반례: 201 과 맞지 않고, 붙은 낱말(someone)은 수로 바꾸지 않는다
  assert.equal(sameSpeech('twenty-one', '201', 'en'), false)
  assert.equal(sameSpeech('twenty-one', '22', 'en'), false)
  assert.equal(sameSpeech('Someone is here.', 'Some 1 is here.', 'en'), false)
  assert.equal(sameSpeech('Shhh...', 'Sush.', 'en'), false)
})

const FAMILY = ['Uncle Saroeun is a chef.', 'Sister Rany is a pediatrician.', 'Sister Tepy is a Tae Kwon Do athlete.', 'Brother Khiev is an engineer.', 'Uncle Socheat is an astronaut.', 'What do you do?', 'I am going to get a set of WHEELS to move faster!']

test('N3 고유명사 말뭉치: 첫머리 아닌 자리의 첫 대문자만, 소문자로도 나오면·전부 대문자·첫머리는 빼기', () => {
  const names = properNouns(FAMILY)
  for (const w of ['saroeun', 'rany', 'tepy', 'khiev', 'socheat', 'tae', 'kwon']) assert.ok(names.has(w), w)
  assert.ok(!names.has('do'), 'do 는 소문자로도 나온다')
  assert.ok(!names.has('uncle') && !names.has('sister'), '문장 첫머리 대문자는 이름으로 세지 않는다')
  assert.ok(!names.has('wheels'), '전부 대문자(강조)는 이름이 아니다')
  assert.ok(!names.has('i') && !names.has('what'))
  // 따옴표·문장 끝 뒤는 첫머리
  assert.deepEqual([...properNouns(['Firi added, "It should not be slippery."', '"We did it!" Esuuk cheered.', 'Then Esuuk drew a bridge.'])], ['esuuk'])
  assert.equal(consonantSkeleton('saroeun'), consonantSkeleton('sarun'))
  assert.notEqual(consonantSkeleton('socheat'), consonantSkeleton('soji'))
})

test('N3 이름 낱말만 자음 뼈대로 — 받아 적기 철자 차이는 통과, 진짜 오독(Socheat→Soji·Firi→Fifi)은 실패', () => {
  const names = properNouns(FAMILY)
  const ok = (a, b) => sameSpeech(a, b, 'en', { names })
  assert.equal(ok('Uncle Saroeun is a chef.', 'Uncle Sarun is a chef.'), true)
  assert.equal(ok('Sister Rany is a pediatrician.', 'Sister Rani is a pediatrician.'), true)
  assert.equal(ok('Brother Khiev is an engineer.', 'Brother Kiev is an engineer.'), true)
  assert.equal(ok('Sister Tepy is a Tae Kwon Do athlete.', 'Sister Teppy is a taekwondo athlete.'), true)
  // 반례
  assert.equal(ok('Uncle Socheat is an astronaut.', 'Uncle Soji is an astronaut.'), false)
  assert.equal(ok('Uncle Saroeun is a chef.', 'Uncle Sarun is a cook.'), false, '이름 밖 낱말은 그대로 엄격')
  assert.equal(ok('Uncle Saroeun is a chef.', 'Uncle Sarun is the chef.'), false)
  assert.equal(ok('Uncle Saroeun is a chef.', 'Uncle is a chef.'), false, '이름이 빠지면 실패')
  const story = properNouns(['Then Firi added a plank.', 'Later Firi ran.'])
  assert.equal(sameSpeech('Then Firi added a plank.', 'Then Fifi added a plank.', 'en', { names: story }), false)
  // 이름 목록이 없으면(한 클립 길) 지금처럼 엄격
  assert.equal(sameSpeech('Uncle Saroeun is a chef.', 'Uncle Sarun is a chef.', 'en'), false)
  // 이름이 아닌 일반 낱말 철자 차이는 이름 관용을 받지 않는다
  assert.equal(ok('Sister Rany is a pediatrician.', 'Sister Rany is a pediatrishan.'), false)
})

test('N3 judgeSegment 는 names 를 받아 이름 철자 차이만 통과시킨다', () => {
  const m = { seconds: 2, perWord: 0.4, loudness: -20, pitch: 200, endRise: 0 }
  const names = properNouns(FAMILY)
  assert.equal(judgeSegment({ text: 'Uncle Saroeun is a chef.', kind: 'narration_clear', m, heard: 'Uncle Sarun is a chef.', names }, cfg).pass, true)
  assert.deepEqual(judgeSegment({ text: 'Uncle Saroeun is a chef.', kind: 'narration_clear', m, heard: 'Uncle Sarun is a chef.' }, cfg).reasons, ['transcript_mismatch'])
  assert.deepEqual(judgeSegment({ text: 'Uncle Socheat is an astronaut.', kind: 'narration_clear', m, heard: 'Uncle Soji is an astronaut.', names }, cfg).reasons, ['transcript_mismatch'])
})

test('J1 흔들림은 목소리별: 다른 목소리끼리 크기 차는 흔들림이 아니다(문턱 그대로)', () => {
  const loud = { loudness: -18, pitch: 200, perWord: 0.4 }, quiet = { loudness: -26, pitch: 200, perWord: 0.4 }
  const list = [loud, quiet, loud, quiet]
  const ok = [true, true, true, true]
  assert.ok(drift(list, cfg, ok).some((r) => r.length), '목소리를 안 가르면 섞인 기준이 흔들림을 만든다')
  assert.deepEqual(drift(list, cfg, ok, ['Leda', 'Zephyr', 'Leda', 'Zephyr']), [[], [], [], []])
  // 반례: 같은 목소리 안의 튀는 조각은 여전히 흔들림
  const odd = [loud, loud, loud, { ...loud, loudness: -30 }, quiet, quiet]
  const r = drift(odd, cfg, [true, true, true, true, true, true], ['Leda', 'Leda', 'Leda', 'Leda', 'Zephyr', 'Zephyr'])
  assert.ok(r[3].some((x) => x.startsWith('drift_loudness')))
  assert.deepEqual([r[0], r[1], r[2], r[4], r[5]], [[], [], [], [], []])
  // ok 없이(앞 조각 기준)도 같은 목소리만
  assert.deepEqual(drift([loud, quiet], cfg, null, ['A', 'B']), [[], []])
  assert.ok(drift([loud, quiet], cfg)[1].some((x) => x.startsWith('drift_loudness')))
  assert.equal(cfg.drift_db, 4.5) // 8차 ④(2026-12-23) 표본 20 뒤 3 → 4.5
})

// 합성 소리: 낱말당 0.4초 200Hz.
const RATE = 24000
const tone = (words, amp) => { const n = Math.round(words * 0.4 * RATE); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = Math.sin(2 * Math.PI * 200 * i / RATE) * amp; return s }

test('verifyRequest: 요청 대본에서 이름을 모으고 흔들림을 목소리별로 본다', () => {
  const segs = [
    { id: 'a', n: 1, text: 'Esuuk asked the class.', voice: 'Leda', kind: 'narration_story' },
    { id: 'b', n: 2, text: 'We can fix it!', voice: 'Zephyr', kind: 'narration_story' },
    { id: 'c', n: 3, text: 'Then Esuuk smiled at them.', voice: 'Leda', kind: 'narration_story' },
    { id: 'd', n: 4, text: 'Yes we can do it!', voice: 'Zephyr', kind: 'narration_story' },
  ]
  const pieces = [tone(4, 0.5), tone(4, 0.12), tone(5, 0.5), tone(5, 0.12)]
  const heard = ['Isuk asked the class.', 'We can fix it.', 'Then Isuk smiled at them.', 'Yes, we can do it.']
  const v = verifyRequest({ segments: segs }, pieces, RATE, heard, cfg)
  assert.deepEqual(v.map((x) => x.reasons), [[], [], [], []])
  // 반례: 이름 오독(Esuuk→Sue)은 실패
  const bad = verifyRequest({ segments: segs }, pieces, RATE, ['Isuk asked the class.', 'We can fix it.', 'Then Sue smiled at them.', 'Yes, we can do it.'], cfg)
  assert.deepEqual(bad[2].reasons, ['transcript_mismatch'])
})

// 2026-12-20 실패 230(queue/analysis/fail-20261220.json) 판정 고침 회귀.
test('N3b 뼈대: ph→f · e·i·y 앞 c→s 만 같은 소리로 — 다른 자음은 여전히 다르다', () => {
  assert.equal(consonantSkeleton('lirafi'), consonantSkeleton('lirophy'))
  assert.equal(consonantSkeleton('selemeng'), consonantSkeleton('celeming'))
  assert.notEqual(consonantSkeleton('lirafi'), consonantSkeleton('giraffy'), 'L→G 는 오독')
  assert.notEqual(consonantSkeleton('cara'), consonantSkeleton('sara'), 'a 앞 c 는 k 소리')
  assert.notEqual(consonantSkeleton('socheat'), consonantSkeleton('soji'))
})

test('N3b 책 말뭉치: 이름이 이 요청에서 늘 문장 첫머리여도 같은 책 다른 문장에서 이름이면 이름으로 본다', () => {
  const segs = [
    { id: 'a', n: 1, text: 'Selemeng loves cats.', voice: 'V', kind: 'narration_clear' },
    { id: 'b', n: 2, text: 'Selemeng has one fat cat.', voice: 'V', kind: 'narration_clear' },
  ]
  const pieces = [tone(3, 0.5), tone(5, 0.5)]
  const heard = ['Selaming loves cats.', 'Celeming has one fat cat.']
  assert.deepEqual(verifyRequest({ segments: segs }, pieces, RATE, heard, cfg).map((x) => x.reasons), [['transcript_mismatch'], ['transcript_mismatch']], '요청 대본만이면 첫머리 이름은 모른다')
  const book = ['How many cats does Selemeng have?', ...segs.map((s) => s.text)]
  assert.deepEqual(verifyRequest({ segments: segs }, pieces, RATE, heard, cfg, book).map((x) => x.reasons), [[], []])
  // 반례: 이름이어도 일반 낱말 오독은 실패
  assert.deepEqual(verifyRequest({ segments: segs }, pieces, RATE, ['Selaming loves dogs.', 'Celeming has one fat cat.'], cfg, book)[0].reasons, ['transcript_mismatch'])
})

test('J2 흔들림 빠르기: 낱말당 길이와 글 길이 무게당 길이가 둘 다 넘어야 — 문턱 그대로', () => {
  // 낱말 길이 구성 차(긴 낱말 둘) — 낱말당은 1.7배지만 글자당은 같다
  const norm = { loudness: -20, pitch: 200, pitchLow: 180, perWord: 0.4, perWeight: 0.1 }
  const longWords = { ...norm, perWord: 0.68, perWeight: 0.1 }
  assert.deepEqual(drift([norm, norm, norm, longWords], cfg, [true, true, true, true])[3], [])
  // 진짜 느려짐 — 두 잣대 모두 1.7배
  const slow = { ...norm, perWord: 0.68, perWeight: 0.17 }
  assert.ok(drift([norm, norm, norm, slow], cfg, [true, true, true, true])[3].some((x) => x.startsWith('drift_pace')))
  // 지표가 없던 옛 꼴은 예전처럼 낱말당만
  const old = (pw) => ({ loudness: -20, pitch: 200, perWord: pw })
  assert.ok(drift([old(0.4), old(0.4), old(0.4), old(0.68)], cfg, [true, true, true, true])[3].some((x) => x.startsWith('drift_pace')))
  assert.equal(cfg.drift_pace_ratio, 1.35)
})

test('J2 흔들림 높이: 중앙값과 아래 4분위가 둘 다 넘어야 — 억양만 오른 물음은 통과, 목소리 높이가 통째로 바뀌면 실패', () => {
  const norm = { loudness: -20, pitch: 200, pitchLow: 180, perWord: 0.4, perWeight: 0.1 }
  const question = { ...norm, pitch: 260, pitchLow: 185 } // 중앙 +4.5반음, 바닥 그대로
  assert.deepEqual(drift([norm, norm, norm, question], cfg, [true, true, true, true])[3], [])
  const shifted = { ...norm, pitch: 280, pitchLow: 250 } // 통째로 +5.8·+5.8 반음
  assert.ok(drift([norm, norm, norm, shifted], cfg, [true, true, true, true])[3].some((x) => x.startsWith('drift_pitch')))
  assert.equal(cfg.drift_semitones, 5) // 8차 ④ 3 → 5
})

test('J2 metrics 는 perWeight·pitchLow 를 낸다', () => {
  const m = verifyRequest({ segments: [{ id: 'a', n: 1, text: 'Hello there.', voice: 'V', kind: 'narration_clear' }] }, [tone(2, 0.5)], RATE, ['Hello there.'], cfg)[0].m
  assert.ok(m.perWeight > 0 && Number.isFinite(m.pitchLow))
})
