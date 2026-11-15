// scripts/csat/__tests__/stem-headers.test.mjs
//
// 학평 추출기의 두 결함(S14 §1-5) 고정:
//   ① 묶음 발문 괄호의 반각 · 전각 혼용(`[31~34］`) — 묶음 발문을 놓쳐 8문항의 유형이 비었다(2019년 6월 고1).
//   ② 지문 속 「숫자.」 를 문항 번호로 읽음 — 18번 지문의 「…by April ↵ 20. The rental fee…」 가 20번이 됐다(2024년 3월 고2).
// 실행: node --test scripts/csat/__tests__/stem-headers.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { RE_SET, isInPassageNumber, stemsOf } from '../lib-mock-parse.mjs'

test('묶음 머리글 — 괄호가 섞여 있어도 읽는다', () => {
  for (const l of ['[31~34] 다음 빈칸에', '[31~34］다음 빈칸에', '［31～34］ 다음 빈칸에', '［36~37] 주어진 글']) assert.ok(RE_SET.test(l), l)
  const text = ['[36~37］주어진 글 다음에 이어질 글의 순서로 가장 적절한 것을', '고르시오.', '36.', 'In 1824, Peru won its freedom from Spain.', '① (A) - (C) - (B)', '', '37.', 'The next time you are out under a clear sky, look up.'].join('\n')
  const stems = new Map(stemsOf(text).map((s) => [s.no, s.stem]))
  assert.match(stems.get(36), /순서로 가장 적절한 것을 고르시오/)
  assert.match(stems.get(37), /순서로 가장 적절한 것을 고르시오/)
})

test('지문 속 숫자 — 앞줄이 문장 도중에 끝난 영어 줄이면 문항 머리가 아니다', () => {
  const ls = ['18. 다음 글의 목적으로 가장 적절한 것은?', 'Please reserve the hall by April', '20. The rental fee is $50.', '① 대관을 문의하려고', '', '20. 다음 글에서 필자가 주장하는 바로 가장 적절한 것은?', 'Too many times people expect things to happen overnight.']
  assert.equal(isInPassageNumber(ls, 2, 'The rental fee is $50.'), true)
  assert.equal(isInPassageNumber(ls, 5, '다음 글에서 필자가 주장하는 바로 가장 적절한 것은?'), false)
  const stems = new Map(stemsOf(ls.join('\n')).map((s) => [s.no, s.stem]))
  assert.match(stems.get(20), /필자가 주장하는 바/)
})

test('지문 속 숫자가 아닌 것 — 선지 · 각주 · 문장 끝 · 빈 줄 뒤의 번호는 문항 머리다', () => {
  // 선지가 두 줄로 이어진 뒤의 문항(2018년 3월 고1 34번)
  const a = ['⑤ The best means of destroying an enemy is to make him', 'your friend', '34. Just think for a moment of all the people']
  assert.equal(isInPassageNumber(a, 2, 'Just think for a moment of all the people'), false)
  assert.equal(isInPassageNumber(['* constitution: 헌법', '37. The next time'], 1, 'The next time'), false)
  assert.equal(isInPassageNumber(['He was eliminated after all.', '39. Instead of that, say'], 1, 'Instead of that, say'), false)
  assert.equal(isInPassageNumber(['', '31. People often'], 1, 'People often'), false)
  assert.equal(isInPassageNumber(['anything', '36.'], 1, ''), false)
})
