// apps/web/src/lib/play-factory/__tests__/name-words.test.ts
import { describe, expect, it } from 'vitest'

import { judgeNames, nameEvidence, nameKey, nameTokens, nameWhere, normalizeNameText } from '../name-words'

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
