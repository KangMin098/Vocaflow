// apps/web/src/lib/play-content/__tests__/pet-play.test.ts
import { describe, expect, it } from 'vitest'
import { CARE_ITEMS } from '../pet-care'
import { COMPANIONS } from '../companions'
import {
  BALL_HOME, chaserX, clampPoint, COMMAND_WORDS, commandsFor, FAVOURITE_PHRASE, FETCH_STEPS, freshTrick, heardCommand, inZone, isHeard, isSnack, isToy, landingFor, LISTEN_MIN_TRICKS, listenTarget, nextPower, nextStar, nextTrick,
  matchesOrder, ORDER_PRAISE, PET_HOME, rolledOut, rollStep, rollTo, SNACK_PHRASES, snackPhrase, spokenWords, STAR_POINTS, starHit, throwLanding, TOY_GAMES, TOY_GOODBYE_MS, TOY_ORDERS, TOY_SESSION_MS, toyOrder, toySessionMs, TRICKS, tricksFor, TUB,
  WORD_ACTIONS, wordAct, YARN_END, YARN_NEAR, YARN_START, yarnGoal, yarnSpin, type ToyId,
  HEAD_LINE, IDLE_ACT_MS, IDLE_MAX_MS, IDLE_MIN_MS, IDLE_TALK, idleAct, idleDelay, KEY_STROKE_STEP, keyStrokeReaction, STROKE_MIN, STROKE_AXIS_SLOP, STROKE_PHRASES, STROKE_STEPS, strokeAxis, strokeDistance, strokeReaction, type Point,
} from '../pet-play'
import { PLAY_WORDS } from '../words'

describe('간식·장난감 구분과 영어 한 마디', () => {
  it('돌봄 아이템 8종이 간식 4 · 장난감 4 로 빠짐없이 나뉜다', () => {
    for (const item of CARE_ITEMS) {
      expect(isSnack(item.id)).toBe(item.kind === 'snack')
      expect(isToy(item.id)).toBe(item.kind === 'toy')
    }
    expect(Object.keys(SNACK_PHRASES)).toHaveLength(4)
    expect(Object.keys(TOY_GAMES)).toHaveLength(4)
  })
  it('간식 말은 영어와 한국어 뜻이 모두 있고, 제일 좋아하는 간식이면 따로 말한다', () => {
    for (const phrase of Object.values(SNACK_PHRASES)) {
      expect(phrase.en).toMatch(/^[A-Za-z ,.!']+$/)
      expect(phrase.ko.length).toBeGreaterThan(0)
    }
    expect(snackPhrase('cookie', false)).toBe(SNACK_PHRASES.cookie)
    expect(snackPhrase('cookie', true)).toBe(FAVOURITE_PHRASE)
  })
})

describe('장난감 놀이 길이', () => {
  it('끝 인사까지 10초를 넘지 않는다', () => {
    expect(TOY_SESSION_MS + TOY_GOODBYE_MS).toBeLessThanOrEqual(10_000)
  })
  it('공 한 번 던지기는 한 판 안에 정한 횟수만큼 들어간다', () => {
    const one = FETCH_STEPS.fly + FETCH_STEPS.chase + FETCH_STEPS.back + 700
    expect(one * TOY_GAMES.ball.rounds).toBeLessThanOrEqual(TOY_SESSION_MS)
  })
  it('키보드·스위치로 열었거나 보호자 접근성 설정(움직임 줄이기·편한 손)이 있으면 시간 제한이 없다', () => {
    expect(toySessionMs()).toBe(TOY_SESSION_MS)
    expect(toySessionMs({ keyboard: false, motionReduced: false, handSet: false })).toBe(TOY_SESSION_MS)
    expect(toySessionMs({ keyboard: true })).toBeNull()
    expect(toySessionMs({ motionReduced: true })).toBeNull()
    expect(toySessionMs({ handSet: true })).toBeNull()
  })
})

describe('공 물어 오기', () => {
  it('앞으로 길게 끌수록 멀리 떨어진다', () => {
    const near = throwLanding(BALL_HOME, { x: BALL_HOME.x + 0.06, y: BALL_HOME.y })
    const far = throwLanding(BALL_HOME, { x: BALL_HOME.x + 0.4, y: BALL_HOME.y })
    expect(far.landing.x).toBeGreaterThan(near.landing.x)
    expect(far.power).toBe('far')
    expect(near.power).toBe('near')
  })
  it('거의 안 끌었거나 뒤로 끌면(탭) 중간 거리로 던진다', () => {
    expect(throwLanding(BALL_HOME, BALL_HOME)).toEqual({ landing: landingFor('mid'), power: 'mid' })
    expect(throwLanding(BALL_HOME, { x: 0.05, y: 0.7 }).power).toBe('mid')
  })
  it('떨어지는 곳은 언제나 마당 안이다', () => {
    const wild = throwLanding(BALL_HOME, { x: 50, y: -3 })
    expect(wild.landing.x).toBeLessThanOrEqual(0.92)
    expect(throwLanding(BALL_HOME, { x: Number.NaN, y: 0 }).landing.x).toBeGreaterThanOrEqual(0.45)
  })
  it('키보드 거리 고르기는 끝에서 멈춘다', () => {
    expect(nextPower('mid', 1)).toBe('far')
    expect(nextPower('far', 1)).toBe('far')
    expect(nextPower('near', -1)).toBe('near')
  })
  it('마당 밖 좌표는 안으로 자른다', () => {
    expect(clampPoint({ x: -1, y: 2 })).toEqual({ x: 0.06, y: 0.94 })
  })
})

describe('털실 굴리기', () => {
  it('오른쪽으로 굴리면 끝에 닿고, 끝에 닿아야 성공이다', () => {
    let x = YARN_START
    let steps = 0
    while (!rolledOut(x) && steps < 20) { x = rollStep(x, 1); steps += 1 }
    expect(rolledOut(x)).toBe(true)
    expect(steps).toBeLessThanOrEqual(5)
    expect(rolledOut(YARN_END - 0.01)).toBe(false)
  })
  it('굴린 만큼 돌고, 동료는 털실 뒤를 쫓되 마당을 벗어나지 않는다', () => {
    expect(yarnSpin(YARN_START)).toBe(0)
    expect(yarnSpin(0.6)).toBeGreaterThan(yarnSpin(0.4))
    expect(chaserX(0.2)).toBe(PET_HOME.x)
    expect(chaserX(0.92)).toBeLessThanOrEqual(0.78)
    expect(rollTo(5)).toBe(0.92)
  })
})

describe('장난감 놀이 영어 지시', () => {
  const toys: ToyId[] = ['ball', 'yarn', 'duck', 'wand']
  it('놀이마다 짧은 영어 지시와 한국어 뜻이 있다(이모지 없음)', () => {
    for (const toy of toys) {
      expect(TOY_ORDERS[toy].length).toBeGreaterThanOrEqual(2)
      for (const order of TOY_ORDERS[toy]) {
        expect(order.en).toMatch(/^[A-Za-z ,.!?']+$/)
        expect(order.en.split(' ').length).toBeLessThanOrEqual(6)
        expect(order.ko).toMatch(/[가-힣]/)
      }
    }
    for (const praise of Object.values(ORDER_PRAISE)) expect(praise.en).toMatch(/^[A-Za-z ,.!?']+$/)
  })
  it('지시는 차례 번호로만 정하고, 한 판 안에서 바로 앞 차례와 같은 지시가 이어지지 않는다', () => {
    for (const toy of ['ball', 'yarn', 'wand'] as const) {
      expect(toyOrder(toy, 4)).toBe(toyOrder(toy, 4))
      for (let round = 1; round < TOY_GAMES[toy].rounds; round += 1) expect(toyOrder(toy, round).en).not.toBe(toyOrder(toy, round - 1).en)
    }
    expect(toyOrder('ball', Number.NaN)).toBe(toyOrder('ball', 0))
    expect(toyOrder('ball', -2)).toBe(toyOrder('ball', 0))
  })
  it('공: 지시마다 목표 거리가 다르고, 한 판(3번) 동안 먼·가까운·가운데가 한 번씩', () => {
    const targets = Array.from({ length: TOY_GAMES.ball.rounds }, (_, round) => toyOrder('ball', round).target)
    expect(new Set(targets)).toEqual(new Set(['far', 'near', 'mid']))
    const far = toyOrder('ball', 0)
    expect(far.en).toBe('Throw it far!')
    expect(matchesOrder(far, 'far')).toBe(true)
    expect(matchesOrder(far, 'near')).toBe(false)
    expect(matchesOrder(TOY_ORDERS.duck[0], 'far')).toBe(false)
  })
  it('털실: 「조금」 지시면 가운데 선, 「멀리」 지시면 끝 선까지 굴려야 성공', () => {
    const near = TOY_ORDERS.yarn.find(order => order.target === 'near')!
    const far = TOY_ORDERS.yarn.find(order => order.target === 'far')!
    expect(yarnGoal(near.target)).toBe(YARN_NEAR)
    expect(yarnGoal(far.target)).toBe(YARN_END)
    expect(YARN_NEAR).toBeGreaterThan(YARN_START)
    expect(rolledOut(0.7, yarnGoal('near'))).toBe(true)
    expect(rolledOut(0.7, yarnGoal('far'))).toBe(false)
  })
  it('오리: 물에 넣기 전에는 「물에 넣어」, 뜬 뒤에는 「꽥 울려」', () => {
    expect(toyOrder('duck', 0, false).en).toMatch(/water/)
    expect(toyOrder('duck', 1, true).en).toMatch(/quack/)
  })
})

describe('오리 목욕', () => {
  it('물통 안에 놓아야 뜬다', () => {
    expect(inZone({ x: 0.75, y: 0.7 }, TUB)).toBe(true)
    expect(inZone({ x: 0.3, y: 0.7 }, TUB)).toBe(false)
  })
})

describe('별 그리기 마법', () => {
  const none = STAR_POINTS.map(() => false)
  it('꼭짓점 가까이 지나가면 그 별이 켜지고, 이미 켠 별은 다시 켜지지 않는다', () => {
    expect(starHit(STAR_POINTS[2], none)).toBe(2)
    const lit = none.map((_, index) => index === 2)
    expect(starHit(STAR_POINTS[2], lit)).toBeNull()
  })
  it('먼 곳은 아무 별도 켜지 않는다', () => {
    expect(starHit({ x: 0.5, y: 0.55 }, none)).toBeNull()
  })
  it('키보드 안내는 아직 안 켠 첫 별을 가리키고, 다 켜면 없다', () => {
    expect(nextStar(none)).toBe(0)
    expect(nextStar([true, false, true, true, true])).toBe(1)
    expect(nextStar(STAR_POINTS.map(() => true))).toBeNull()
  })
})

describe('영어 재주 — 말하기 누적으로 배운다', () => {
  it('재주 표는 말하기 0·10·30·60·100·160번 문턱에 영어 명령 여섯 개(순서 고정, 이모지 없음)', () => {
    expect(TRICKS.map(trick => trick.at)).toEqual([0, 10, 30, 60, 100, 160])
    expect(TRICKS.map(trick => trick.en)).toEqual(['Sit!', 'Spin!', 'Jump high!', 'Bow!', 'Wave hello!', 'Dance!'])
    for (const trick of TRICKS) {
      expect(trick.ko.trim()).not.toBe('')
      expect(trick.en).not.toMatch(/\p{Extended_Pictographic}/u)
    }
  })
  it('지금 말하기 횟수까지 배운 재주만 카드가 된다 — 첫 재주는 처음부터', () => {
    expect(commandsFor('sera', 0).map(card => card.en)).toEqual(['Sit!'])
    expect(commandsFor('sera', 9).map(card => card.en)).toEqual(['Sit!'])
    expect(commandsFor('sera', 10).map(card => card.en)).toEqual(['Sit!', 'Spin!'])
    expect(commandsFor('sera', 59)).toHaveLength(3)
    expect(commandsFor('sera', 160)).toHaveLength(6)
    expect(commandsFor('sera', 9999)).toHaveLength(6)
    // 이상한 값은 0으로 본다
    expect(commandsFor('sera', Number.NaN)).toHaveLength(1)
    expect(commandsFor('sera', -5)).toHaveLength(1)
  })
  it('다음 재주와 남은 말하기 횟수를 알려 주고, 다 배우면 null', () => {
    expect(nextTrick('sera', 0)).toMatchObject({ trick: { en: 'Spin!' }, left: 10 })
    expect(nextTrick('sera', 25)).toMatchObject({ trick: { en: 'Jump high!' }, left: 5 })
    expect(nextTrick('dragon', 25)).toMatchObject({ trick: { en: 'Fly high!' }, left: 5 })
    expect(nextTrick('sera', 160)).toBeNull()
  })
  it('새 재주 축하는 이 기기에서 본 재주 수보다 많이 배웠을 때 가장 최근 것 한 번', () => {
    // 처음 보는 기기: Sit 만 본 것으로 친다
    expect(freshTrick('sera', 0, null)).toEqual({ trick: null, next: 1 })
    expect(freshTrick('sera', 35, null)).toMatchObject({ trick: { en: 'Jump high!' }, next: 3 })
    // 이미 본 수와 같으면 축하하지 않는다
    expect(freshTrick('sera', 35, 3)).toEqual({ trick: null, next: 3 })
    expect(freshTrick('sera', 65, 3)).toMatchObject({ trick: { en: 'Bow!' }, next: 4 })
    // 저장값이 깨졌으면 1로 본다 · 본 수는 줄이지 않는다
    expect(freshTrick('sera', 12, Number.NaN)).toMatchObject({ trick: { en: 'Spin!' }, next: 2 })
    expect(freshTrick('sera', 12, 5)).toEqual({ trick: null, next: 5 })
  })
  it('재주 표 전체: 동료마다 여섯 장 — 나는 동료는 Jump high 대신 Fly high', () => {
    for (const companion of COMPANIONS) {
      const cards = commandsFor(companion.id)
      expect(cards).toHaveLength(6)
      expect(new Set(cards.map(card => card.action)).size).toBe(6)
      expect(tricksFor(companion.id).map(trick => trick.at)).toEqual([0, 10, 30, 60, 100, 160])
    }
    expect(commandsFor('dragon').map(card => card.action)).toContain('fly')
    expect(commandsFor('sera').map(card => card.action)).toContain('jump')
    expect(commandsFor('sera').map(card => card.action)).not.toContain('fly')
  })
  it('듣고 맞히기는 재주가 셋 이상일 때만, 카드 수가 몇이든 그만큼의 문제 동안 모두 한 번씩 나온다', () => {
    expect(LISTEN_MIN_TRICKS).toBe(3)
    for (const total of [30, 60, 100]) {
      const cards = commandsFor('momo', total)
      const targets = Array.from({ length: cards.length }, (_, turn) => listenTarget(turn, cards).action)
      expect(new Set(targets).size).toBe(cards.length)
      for (let turn = 1; turn < 12; turn += 1) expect(listenTarget(turn, cards)).not.toBe(listenTarget(turn - 1, cards))
    }
    expect(listenTarget(4, commandsFor('momo', 0)).action).toBe('sit')
  })
  it('듣고 맞히기 문제는 여섯 번 동안 모든 카드가 한 번씩, 바로 앞 문제와 겹치지 않게 나온다(무작위 없음)', () => {
    const cards = commandsFor('lumi')
    const targets = Array.from({ length: 6 }, (_, turn) => listenTarget(turn, cards).action)
    expect(new Set(targets).size).toBe(6)
    for (let turn = 1; turn < 12; turn += 1) expect(listenTarget(turn, cards)).not.toBe(listenTarget(turn - 1, cards))
    expect(listenTarget(3, cards)).toBe(listenTarget(3, cards))
    expect(listenTarget(-2, cards)).toBe(listenTarget(0, cards))
  })
  it('고른 카드가 들은 말과 같아야 맞다', () => {
    const cards = commandsFor('momo')
    const target = listenTarget(0, cards)
    expect(isHeard(target, target)).toBe(true)
    expect(isHeard(target, cards.find(card => card.action !== target.action)!)).toBe(false)
  })
})

describe('말해서 부르기 — 인식된 글에서 명령 낱말 찾기(채점 아님)', () => {
  it('카드의 영어를 그대로 말하면 그 명령으로 알아듣는다', () => {
    for (const id of ['dragon', 'sera'] as const) {
      const cards = commandsFor(id)
      for (const card of cards) expect(heardCommand(card.en, cards)?.action).toBe(card.action)
    }
  })
  it('대소문자·문장부호·앞뒤 말이 섞여도 핵심 낱말만 있으면 된다', () => {
    const cards = commandsFor('sera')
    expect(heardCommand('OK, JUMP please', cards)?.action).toBe('jump')
    expect(heardCommand('can you sit down now', cards)?.action).toBe('sit')
    expect(heardCommand('hi there', cards)?.action).toBe('wave')
    expect(heardCommand('Wave hello', cards)?.action).toBe('wave')
    expect(heardCommand('take a bow', cards)?.action).toBe('bow')
    expect(heardCommand('turn around', cards)?.action).toBe('spin')
    expect(heardCommand('let’s dance', cards)?.action).toBe('dance')
  })
  it('여러 명령이 들리면 먼저 말한 것', () => {
    expect(heardCommand('dance and then jump', commandsFor('lumi'))?.action).toBe('dance')
  })
  it('낱말 일부만 겹치는 다른 말이나 빈 글은 알아듣지 않는다', () => {
    const cards = commandsFor('momo')
    expect(heardCommand('this is a jumper', cards)).toBeNull()
    expect(heardCommand('high', cards)).toBeNull()
    expect(heardCommand('', cards)).toBeNull()
    expect(spokenWords(undefined as unknown as string)).toEqual([])
  })
  it('인식된 글의 굽은 따옴표(’ ‘ ʼ)는 곧은 따옴표와 같다 — 명령 찾기용 겉 낱말이라 줄임꼴은 풀지 않는다', () => {
    expect(spokenWords('Let’s spin! Donʼt jump‘')).toEqual(spokenWords("Let's spin! Don't jump'"))
    expect(spokenWords('Let’s spin!')).toEqual(["let's", 'spin'])
  })
  it('카드에 없는 명령은 고르지 않는다(Fly 가 없는 동료 · 아직 배우지 않은 재주)', () => {
    expect(heardCommand('fly', commandsFor('sera'))).toBeNull()
    expect(heardCommand('fly', commandsFor('nova'))?.action).toBe('fly')
    expect(heardCommand('dance', commandsFor('sera', 20))).toBeNull()
    expect(heardCommand('spin', commandsFor('sera', 20))?.action).toBe('spin')
  })
  it('모든 동작에 핵심 낱말이 있고 서로 겹치지 않는다', () => {
    const all = Object.values(COMMAND_WORDS).flat()
    expect(new Set(all).size).toBe(all.length)
    for (const words of Object.values(COMMAND_WORDS)) expect(words.length).toBeGreaterThan(0)
  })
})

describe('낱말 몸짓(기억 놀이 반응)', () => {
  it('몸짓 낱말은 모두 검토된 놀이 낱말 사전에 있고, 동작은 재주 표의 동작만 쓴다', () => {
    const actions = new Set([...TRICKS.map(trick => trick.action), 'fly'])
    for (const [word, action] of Object.entries(WORD_ACTIONS)) {
      expect(PLAY_WORDS[word]?.ko, word).toBeTruthy()
      expect(actions.has(action)).toBe(true)
    }
  })
  it('표의 낱말이면 재주 동작과 영어 한 마디, 아니면 null(무작위 없음)', () => {
    expect(wordAct('bed')).toEqual({ word: 'bed', action: 'sit', phrase: { en: 'Bed! Sit!', ko: '앉아!' } })
    expect(wordAct(' Hand ')).toMatchObject({ word: 'hand', action: 'wave', phrase: { en: 'Hand! Wave hello!' } })
    expect(wordAct('red')).toBeNull()
    expect(wordAct('constructor')).toBeNull()
    expect(wordAct(42)).toBeNull()
    expect(wordAct('bird')).toEqual(wordAct('bird'))
  })
  it('나는 동료는 하늘 낱말을 날아서, 날지 못하는 동료는 높이 뛰어서 흉내 낸다', () => {
    expect(wordAct('bird', 'dragon')).toMatchObject({ action: 'fly', phrase: { en: 'Bird! Fly high!' } })
    expect(wordAct('bird', 'sera')).toMatchObject({ action: 'jump', phrase: { en: 'Bird! Jump high!' } })
    expect(wordAct('bird')!.action).toBe('fly')
  })
})

describe('문질러 쓰다듬기 — strokeReaction(path)', () => {
  /** y 높이에서 x 를 0.2 ↔ 0.8 로 n 번 오가는 문지르기(한 번 = 0.6) */
  const rub = (y: number, moves: number): Point[] => Array.from({ length: moves + 1 }, (_, index) => ({ x: index % 2 === 0 ? 0.2 : 0.8, y }))
  it('거의 안 움직이면 탭(지금처럼 한 번 반응) — 단계 0', () => {
    expect(strokeReaction([{ x: 0.5, y: 0.3 }])).toMatchObject({ kind: 'tap', level: 0, part: 'head' })
    expect(strokeReaction([{ x: 0.5, y: 0.7 }, { x: 0.55, y: 0.72 }])).toMatchObject({ kind: 'tap', level: 0, part: 'body' })
    expect(strokeReaction([])).toMatchObject({ kind: 'tap', level: 0, distance: 0 })
  })
  it('끈 거리(포인터 이동 거리)가 문턱을 넘으면 쓰다듬기로 인식한다', () => {
    expect(STROKE_MIN).toBe(STROKE_STEPS[0])
    expect(strokeReaction([{ x: 0.3, y: 0.6 }, { x: 0.3 + STROKE_MIN - 0.01, y: 0.6 }]).kind).toBe('tap')
    expect(strokeReaction([{ x: 0.3, y: 0.6 }, { x: 0.3 + STROKE_MIN, y: 0.6 }])).toMatchObject({ kind: 'stroke', level: 1 })
  })
  it('머리(위쪽)와 몸(아래쪽)은 다른 부위로 반응하고, 부위마다 다른 영어 한 마디', () => {
    expect(strokeReaction(rub(HEAD_LINE - 0.2, 1)).part).toBe('head')
    expect(strokeReaction(rub(HEAD_LINE + 0.2, 1)).part).toBe('body')
    for (const level of [1, 2, 3] as const) expect(STROKE_PHRASES.head[level].en).not.toBe(STROKE_PHRASES.body[level].en)
  })
  it('계속 문지르면 단계가 오른다: 눈 감기(1) → 하트(2) → 뒹굴기(3)', () => {
    expect(strokeReaction(rub(0.2, 1))).toMatchObject({ kind: 'stroke', level: 1 })
    expect(strokeReaction(rub(0.2, 2))).toMatchObject({ level: 2 })
    expect(strokeReaction(rub(0.2, 3))).toMatchObject({ level: 3 })
    expect(strokeReaction(rub(0.2, 30))).toMatchObject({ level: 3 })
    expect(strokeReaction(rub(0.8, 40))).toMatchObject({ part: 'body', level: 3 })
  })
  it('칸 밖으로 나간 점은 칸 끝으로 잘라 재고, 깨진 점은 버린다(무작위 없음)', () => {
    expect(strokeDistance([{ x: 0, y: 0.5 }, { x: 5, y: 0.5 }])).toBeCloseTo(1)
    expect(strokeDistance([{ x: 0.2, y: 0.5 }, { x: Number.NaN, y: 0.5 }, { x: 0.6, y: 0.5 }])).toBeCloseTo(0.4)
    expect(strokeReaction(rub(0.3, 3))).toEqual(strokeReaction(rub(0.3, 3)))
  })
  it('방향: 조금 움직이면 아직 모름, 주로 위아래면 스크롤, 옆이면 쓰다듬기', () => {
    expect(strokeAxis([])).toBe('pending')
    expect(strokeAxis([{ x: 0.5, y: 0.5 }])).toBe('pending')
    expect(strokeAxis([{ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 + STROKE_AXIS_SLOP - 0.01 }])).toBe('pending')
    expect(strokeAxis([{ x: 0.5, y: 0.2 }, { x: 0.53, y: 0.4 }, { x: 0.55, y: 0.7 }])).toBe('scroll')
    expect(strokeAxis([{ x: 0.5, y: 0.7 }, { x: 0.52, y: 0.3 }])).toBe('scroll')
    expect(strokeAxis([{ x: 0.2, y: 0.5 }, { x: 0.4, y: 0.55 }])).toBe('across')
    expect(strokeAxis([{ x: 0.8, y: 0.5 }, { x: Number.NaN, y: 0.9 }, { x: 0.6, y: 0.52 }])).toBe('across')
  })
  it('키보드는 Enter 반복: 첫 번은 탭, 그 뒤로 누를수록 눈 감기 → 하트 → 뒹굴기', () => {
    expect(keyStrokeReaction(1)).toMatchObject({ kind: 'tap', level: 0 })
    expect(keyStrokeReaction(2)).toMatchObject({ kind: 'stroke', level: 1, part: 'head' })
    expect(keyStrokeReaction(3)).toMatchObject({ level: 2 })
    expect(keyStrokeReaction(Math.ceil(STROKE_STEPS[2] / KEY_STROKE_STEP) + 1)).toMatchObject({ level: 3 })
    expect(keyStrokeReaction(0).kind).toBe('tap')
    expect(keyStrokeReaction(Number.NaN).kind).toBe('tap')
  })
})

describe('혼자 사는 동료 — idleAct(turn, owned, tricks)', () => {
  const tricks = commandsFor('dragon', 30)
  it('조용히 기다리는 시간은 8 · 10 · 12초를 차례로(8~12초 안)', () => {
    expect([0, 1, 2, 3].map(idleDelay)).toEqual([8_000, 10_000, 12_000, 8_000])
    for (let turn = 0; turn < 30; turn++) {
      expect(idleDelay(turn)).toBeGreaterThanOrEqual(IDLE_MIN_MS)
      expect(idleDelay(turn)).toBeLessThanOrEqual(IDLE_MAX_MS)
    }
    expect(idleDelay(-3)).toBe(IDLE_MIN_MS)
    expect(IDLE_ACT_MS).toBeLessThan(IDLE_MIN_MS)
  })
  it('장난감 놀기 → 재주 연습 → 영어 혼잣말을 차례로, 같은 종류 안에서는 다음 것으로', () => {
    const owned = ['ball', 'duck'] as const
    expect(idleAct(0, owned, tricks)).toEqual({ kind: 'toy', toy: 'ball', phrase: TOY_GAMES.ball.cheer })
    expect(idleAct(1, owned, tricks)).toMatchObject({ kind: 'trick', action: 'sit', phrase: { en: 'Sit!' } })
    expect(idleAct(2, owned, tricks)).toEqual({ kind: 'talk', phrase: IDLE_TALK[0] })
    expect(idleAct(3, owned, tricks)).toMatchObject({ kind: 'toy', toy: 'duck' })
    expect(idleAct(4, owned, tricks)).toMatchObject({ kind: 'trick', action: 'spin' })
    expect(idleAct(5, owned, tricks)).toEqual({ kind: 'talk', phrase: IDLE_TALK[1] })
    expect(idleAct(7, owned, tricks)).toMatchObject({ kind: 'trick', action: 'fly', phrase: { en: 'Fly high!' } })
  })
  it('가진 장난감만 꺼내고(간식은 장난감이 아니다), 없으면 그 차례는 재주로 넘어간다', () => {
    expect(idleAct(0, ['cookie', 'milk'], tricks)).toMatchObject({ kind: 'trick', action: 'sit' })
    expect(idleAct(0, new Set(['yarn', 'cake'] as const), tricks)).toMatchObject({ kind: 'toy', toy: 'yarn' })
    // 저장 순서와 상관없이 장난감 표 순서로 고른다
    expect(idleAct(3, ['wand', 'ball'], tricks)).toMatchObject({ toy: 'wand' })
    expect(idleAct(0, ['wand', 'ball'], tricks)).toMatchObject({ toy: 'ball' })
  })
  it('배운 재주만 연습한다 — 재주가 없으면 혼잣말, 혼잣말은 늘 있다', () => {
    expect(idleAct(1, [], [])).toMatchObject({ kind: 'talk' })
    expect(idleAct(0, [], [])).toMatchObject({ kind: 'talk' })
    const sitOnly = commandsFor('sera', 0)
    for (let turn = 0; turn < 12; turn++) {
      const act = idleAct(turn, [], sitOnly)
      if (act.kind === 'trick') expect(act.action).toBe('sit')
      expect(act.kind).not.toBe('toy')
    }
  })
  it('무작위 없음: 같은 차례 · 같은 기록이면 늘 같은 행동, 깨진 차례 번호는 0번으로', () => {
    for (let turn = 0; turn < 20; turn++) expect(idleAct(turn, ['ball'], tricks)).toEqual(idleAct(turn, ['ball'], tricks))
    expect(idleAct(-1, ['ball'], tricks)).toEqual(idleAct(0, ['ball'], tricks))
    expect(idleAct(1.5, ['ball'], tricks)).toEqual(idleAct(0, ['ball'], tricks))
  })
})
