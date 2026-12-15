// apps/web/src/lib/wordvault/__tests__/export-csv.test.ts
import { describe, expect, it } from 'vitest'

import { wordsToCsv } from '../export-csv'

describe('wordsToCsv', () => {
  it('BOM·머리줄·CRLF 를 붙인다', () => {
    const csv = wordsToCsv([{ word: 'run', pos: 'v.', meaning: '달리다', exampleEn: 'I run.', level: 'A1' }])
    expect(csv.startsWith('﻿word,pos,meaning,example,level\r\n')).toBe(true)
    expect(csv).toContain('run,v.,달리다,I run.,A1\r\n')
  })
  it('쉼표·따옴표·줄바꿈을 감싼다', () => {
    const csv = wordsToCsv([{ word: 'a', pos: '', meaning: '하나, 일', exampleEn: 'say "hi"\nok', level: 'B1' }])
    expect(csv).toContain('a,,"하나, 일","say ""hi""\nok",B1')
  })
  it('빈 목록은 머리줄만', () => {
    expect(wordsToCsv([])).toBe('﻿word,pos,meaning,example,level\r\n')
  })
})
