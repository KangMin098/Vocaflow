// apps/web/src/lib/play-content/__tests__/josa.test.ts
import { describe, expect, it } from 'vitest'
import { eul, eun, euro, iga, josa } from '../josa'

describe('josa', () => {
  it('picks the particle by the last syllable\'s final consonant', () => {
    expect(eul('영어 드래곤')).toBe('영어 드래곤을')
    expect(eul('모모')).toBe('모모를')
    expect(iga('키코')).toBe('키코가')
    expect(iga('노을')).toBe('노을이')
    expect(eun('구름 침대')).toBe('구름 침대는')
    expect(eun('창문')).toBe('창문은')
    expect(josa('Lumi', '과', '와')).toBe('와')
  })
  it('uses 로 after no final or ㄹ, 으로 otherwise', () => {
    expect(euro('노래 마을')).toBe('노래 마을로')
    expect(euro('이야기 성')).toBe('이야기 성으로')
    expect(euro('글자 산')).toBe('글자 산으로')
    expect(euro('별빛 하늘')).toBe('별빛 하늘로')
    expect(euro('소리 바닷가')).toBe('소리 바닷가로')
  })
})
