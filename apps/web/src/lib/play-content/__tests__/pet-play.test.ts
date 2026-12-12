// apps/web/src/lib/play-content/__tests__/pet-play.test.ts
import { describe, expect, it } from 'vitest'
import { CARE_ITEMS } from '../pet-care'
import { COMPANIONS } from '../companions'
import {
  BALL_HOME, chaserX, clampPoint, COMMAND_WORDS, commandsFor, FAVOURITE_PHRASE, FETCH_STEPS, heardCommand, inZone, isHeard, isSnack, isToy, landingFor, listenTarget, nextPower, nextStar,
  matchesOrder, ORDER_PRAISE, PET_HOME, rolledOut, rollStep, rollTo, SNACK_PHRASES, snackPhrase, spokenWords, STAR_POINTS, starHit, throwLanding, TOY_GAMES, TOY_GOODBYE_MS, TOY_ORDERS, TOY_SESSION_MS, toyOrder, TUB,
  YARN_END, YARN_NEAR, YARN_START, yarnGoal, yarnSpin, type ToyId,
} from '../pet-play'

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

describe('영어로 부르기', () => {
  it('동료마다 명령 카드 여섯 장 — 나는 동료만 Fly, 나머지는 Run', () => {
    for (const companion of COMPANIONS) {
      const cards = commandsFor(companion.id)
      expect(cards).toHaveLength(6)
      expect(new Set(cards.map(card => card.action)).size).toBe(6)
    }
    expect(commandsFor('dragon').map(card => card.action)).toContain('fly')
    expect(commandsFor('sera').map(card => card.action)).toContain('run')
    expect(commandsFor('sera').map(card => card.action)).not.toContain('fly')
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
    const cards = commandsFor('dragon')
    expect(heardCommand('OK, JUMP please', cards)?.action).toBe('jump')
    expect(heardCommand('can you sit down now', cards)?.action).toBe('sit')
    expect(heardCommand('hi there', cards)?.action).toBe('hello')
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
  it('카드에 없는 명령은 고르지 않는다(Fly 가 없는 동료)', () => {
    expect(heardCommand('fly', commandsFor('sera'))).toBeNull()
    expect(heardCommand('fly', commandsFor('nova'))?.action).toBe('fly')
  })
  it('모든 동작에 핵심 낱말이 있고 서로 겹치지 않는다', () => {
    const all = Object.values(COMMAND_WORDS).flat()
    expect(new Set(all).size).toBe(all.length)
    for (const words of Object.values(COMMAND_WORDS)) expect(words.length).toBeGreaterThan(0)
  })
})
