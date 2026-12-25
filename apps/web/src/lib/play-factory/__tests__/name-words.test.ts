// apps/web/src/lib/play-factory/__tests__/name-words.test.ts
import { describe, expect, it } from 'vitest'

import { isContraction, isStretchedSound, judgeNameList, judgeNames, nameEvidence, nameKey, nameTokens, nameWhere, normalizeNameText } from '../name-words'

const initialOf = (text: string) => Object.fromEntries(nameTokens(text).map((t) => [t.raw, t.initial]))

describe('§33 문장 첫머리', () => {
  it('쪽·줄 처음 · . ! ? … : 뒤 · 여는 따옴표 뒤는 첫머리', () => {
    expect(initialOf('Ammachi ran.\nBina sat. Chiru hid! Dev ran? Ekta… Farai: Gogo')).toEqual({ Ammachi: true, ran: false, Bina: true, sat: false, Chiru: true, hid: false, Dev: true, Ekta: true, Farai: true, Gogo: true })
    expect(initialOf('He said, “Hello Tom.” And ‘Bye’ said Kavya')).toMatchObject({ Hello: true, Tom: false, And: true, Bye: true, said: false, Kavya: false })
  })
  it('대시·쉼표·닫는 따옴표 뒤는 문장 가운데', () => {
    expect(initialOf('It was big — Sooraj saw it, Meera too. "Run," Arjun said')).toMatchObject({ Sooraj: false, Meera: false, Run: true, Arjun: false })
  })
  it('열쇠 = 소문자 + 끝 \'s 뗌 · 어퍼스트로피 꼴 정리', () => {
    expect(nameKey("Anansi's")).toBe('anansi')
    expect(nameTokens('Anansi’s pot').map((t) => t.key)).toEqual(['anansi', 'pot'])
    expect(normalizeNameText('“A” ‘b’')).toBe('"A" \'b\'')
  })
})

describe('§33 증거 · 판정', () => {
  it('모두 대문자 꼴은 증거가 아니다(대문자도 소문자도)', () => {
    const e = nameEvidence(['STOP the bus. We STOP.'])
    expect(e.get('stop')).toMatchObject({ caps: 2, midCap: 0, initCap: 0, midLower: 0 })
    expect(nameWhere(e.get('stop')!)).toBeNull()
    expect(judgeNames(['Then MOMO came to Momo.']).get('momo')).toBe('mid')
  })
  it('① 가운데 대문자 · 소문자 0 · 사전 밖 → mid, ② 첫머리에만 · 사전 밖 → initial_only', () => {
    const pages = ['One day Ammachi met Sooraj.', 'Dhimi ran. The Cube is big.', 'Look at the cube. Look!']
    const inDict = (w: string) => ['look', 'cube', 'one', 'the', 'ran', 'day', 'met', 'is', 'big', 'at'].includes(w)
    expect(Object.fromEntries(judgeNames(pages, inDict))).toEqual({ ammachi: 'mid', sooraj: 'mid', dhimi: 'initial_only' })
    // 사전을 모르면 ①만
    expect([...judgeNames(pages).keys()].sort()).toEqual(['ammachi', 'sooraj'])
  })
  it('소문자가 한 번이라도 있으면 이름 아님 · I 꼴 · 한 글자는 빼다', () => {
    expect(judgeNames(['Then Bear came.', 'The bear sat.']).has('bear')).toBe(false)
    expect([...judgeNames(['So I ran and I\'m here, I\'ll go. A cat.']).keys()]).toEqual([])
  })
})

// 22차-3 보완(NAME_RULE_PROPOSAL 수락 2026-12-25) — 쪽 글은 개발 DB 꾸러미 page_words 그대로(읽기만 · 2026-12-25)
const HOW_MANY = ['2 snails hear a croak,', '1 snail tells them a joke. How many snails can you see?', '1 + 2 = 3 snails', '2 fish in the pool, 3 more fish make it a school. How many fish?',
  '3 pigs playing in the sun, 4 pigs join the fun! How many pigs can you see?', '4 butterflies flit and fly, 5 butterflies wave bye-bye. How many butterflies can you see?',
  '5 worms slip and slide, How many worms can you see? 5 more worms join the ride.', '10 ants all in a row, Look, here come 2 more. How many ants can you see?',
  'How many creatures can you count? Snail + Fish + Butterfly + Pig + Ant + Worm', '1 +1 +1 +1 +1 +1 =6']
const HOW_SLEEP = ['How do you sleep, bird? I fly in my sleep.', 'How do you sleep, meerkat? We sleep in a heap.', 'How do you sleep, Pula? Goodnight! Sleep tight']
const MR_SLOTH = ['One day, Mr Sloth came to visit. He said: I’m sleepy! I need a good branch for a bed!', 'Oh no, Mr Sloth! A giraffe’s eating there!',
  'Oh no, Mr Sloth, that’s a snake over there! Not a branch! Poor old snake.', 'Try climb one more branch, Mr Sloth! they all said.', 'The bird and the snake, the giraffe and each bee were happy to have Mr Sloth in their tree.']
const PIP_BAG = ['I see the sun.', 'Here is Pip with a yellow bag.', 'I see three cups.', 'Pip can see the rain.', 'Pip is at the door.', 'One, two, three, four, and one yellow bag!']
const PIP_PINK = ['I see red, blue, and yellow.', 'I see green, orange, and pink.', 'The sun is yellow.', 'And Pip is pink!']
const PIP_SNACK = ['Here is the bread. Here is the cup.', 'Here is the milk. Dad is happy.', 'We eat the bread.', 'We drink the milk.']
const CUBE_CAT = ['Cat on a TRIANGLE roof', 'Cat in an OVAL mirror', 'Ice CUBE on a shi-ver-ing cat Meoww... brrr... brrr', 'Meoww... scratch... scratch A tree trunk CYLINDER for a H-A-P-P-Y cat',
  'Meoww... slurp... slurp An ice cream CONE for a S-U-N-N-Y cat', 'A samosa PYRAMID for a hun-gry cat Meoww... crunch... munch']
// 사전 — 이 책들의 낱말은 모두 사전 낱말로 둔다(pula · pip · sloth 포함 · meoww 만 사전 밖)
const allDict = (k: string) => k !== 'meoww'
const keysOf = (pages: string[], inDict?: (k: string) => boolean) => [...judgeNames(pages, inDict).keys()].sort()

describe('22차-3 R1 사전 낱말이라도 가운데 대문자 · 소문자 0 이면 이름', () => {
  it('Pula(쉼표 뒤라도 자주 쓰는 낱말이 아니면) · Pip ×2 를 잡는다', () => {
    expect(judgeNameList(HOW_SLEEP, allDict)).toEqual([{ key: 'pula', where: 'mid', form: 'Pula', rule: 'dict_mid' }])
    expect(keysOf(PIP_BAG, allDict)).toEqual(['pip'])
    expect(keysOf(PIP_PINK, allDict)).toEqual(['pip'])
    // 사전을 몰라도 같은 결과
    expect(keysOf(HOW_SLEEP)).toEqual(['pula'])
    expect(keysOf(PIP_PINK)).toEqual(['pip'])
  })
  it('소문자로 한 번이라도 나오면 · 첫머리에만 나오는 사전 낱말은 이름 아님', () => {
    expect(judgeNames(['Look at the Moon.', 'The moon is big.'], allDict).has('moon')).toBe(false)
    expect(judgeNames(['Sleep tight. Goodnight!'], allDict).size).toBe(0)
  })
  it('가족 호칭(Mom · Dad …) · 전부 대문자(CUBE) 는 이름 아님', () => {
    expect(keysOf(['Here is Mom and Dad.', 'Then Grandma came. I see Baby.', 'I like the CUBE. A big CUBE.'], allDict)).toEqual([])
    expect(keysOf(['Here is Mom and Dad.', 'I like the CUBE.'])).toEqual([])
    expect(keysOf(PIP_SNACK, allDict)).toEqual([])
  })
})

describe('22차-3 R2 호칭 + 대문자 낱말 = 한 덩어리', () => {
  it('Mr Sloth 를 한 이름으로 잡고 Sloth · Mr 혼자는 넣지 않는다', () => {
    expect(judgeNameList(MR_SLOTH, allDict)).toEqual([{ key: 'mr sloth', where: 'mid', form: 'Mr Sloth', rule: 'title' }])
    expect(keysOf(MR_SLOTH)).toEqual(['mr sloth'])
  })
  it('마침표 붙은 호칭(Mr.)은 쪽 글 꼴 그대로 · 호칭 혼자는 이름 아님', () => {
    expect(judgeNameList(['Mr. Tumble said hi to Mrs Lee.'], allDict).map((j) => [j.key, j.form, j.where])).toEqual([['mr tumble', 'Mr. Tumble', 'initial_only'], ['mrs lee', 'Mrs Lee', 'mid']])
    expect(keysOf(['Then Mr came.', 'Hi, Dr.'], allDict)).toEqual([])
  })
})

describe('22차-3 거르기 g1~g3', () => {
  it('How Many? — How · Look(g3 쉼표 뒤 자주 쓰는 말) · Butterfly · Pig · Ant · Worm(g2 + 목록)은 빠진다', () => {
    expect(keysOf(HOW_MANY, allDict)).toEqual([])
    expect(keysOf(HOW_MANY)).toEqual([])
  })
  it('g1 늘인 소리말 Meoww · brrr 는 사전 밖이라도 이름 아님', () => {
    expect(keysOf(CUBE_CAT, allDict)).toEqual([])
    expect(['meoww', 'brrr', 'shh', 'hmm', 'ahh'].every(isStretchedSound)).toBe(true)
    expect(['pula', 'pip', 'ammachi', 'anna', 'bella', 'otto'].some(isStretchedSound)).toBe(false)
  })
  it('g2 쉼표 목록은 이웃도 가운데 대문자일 때만 — 첫머리 인사 뒤 이름은 남는다', () => {
    expect(keysOf(['I see a Pig, Ant, Worm here.'], allDict)).toEqual([])
    expect(keysOf(['Hello, Pip! We play.'], allDict)).toEqual(['pip'])
  })
  it('g3 부르는 쪽 common 을 합친다', () => {
    expect(keysOf(['We sat, Bread was hot.'], allDict)).toEqual(['bread'])
    expect([...judgeNames(['We sat, Bread was hot.'], allDict, { common: (k) => k === 'bread' }).keys()]).toEqual([])
  })
  it('23차 보충 — 줄임말 · 하이픈 낱말 뒷조각은 이름 아님(We Play to Learn · Sleepy Mr Sloth 실측)', () => {
    const notDict = (k: string) => allDict(k) && !/'/.test(k)
    expect(keysOf(['I think I’ll sleep here. And you? Don’t you think so?', 'Oh no! You’ll never get sleep!'], notDict)).toEqual([])
    expect(keysOf(['T-Shirt.', 'See-Saw.', 'We play.'], allDict)).toEqual([])
    expect(["don't", "you'll", "we're", "they've", "she'd", "i'm"].every(isContraction)).toBe(true)
    expect(isContraction("o'neil")).toBe(false)
  })
  it('제목에만 있는 이름(Pip Snack)은 쪽 글에 없으므로 판정하지 않는다', () => {
    expect(judgeNames(PIP_SNACK, allDict).has('pip')).toBe(false)
  })
})
