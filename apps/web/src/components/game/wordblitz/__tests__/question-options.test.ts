// apps/web/src/components/game/wordblitz/__tests__/question-options.test.ts
import { describe, expect, it } from 'vitest';
import type { Word } from '@/components/game/_shared/gamekit';
import { buildQuestionOptions, hasSafeReverseBoard, koAmbiguous } from '../question-options';

const word = (en: string, ko: string): Word => ({ en, ko });
const target = word('target', '고요한');
const safePool = (size: number): Word[] => Array.from({ length: size }, (_, i) => word(`safe-${i}`, String.fromCodePoint(0xac00 + i).repeat(3)));
const ambiguousPool = (size: number): Word[] => Array.from({ length: size }, (_, i) => word(`ambiguous-${i}`, '고요한'));
const poolForTarget = (safe: number): Word[] => [target, ...ambiguousPool(7), ...safePool(safe)];
const tools = {
  shuffle: (words: Word[]) => [...words],
  clamp: (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)),
  nearness: () => 0,
  koNearness: () => 0,
};
const options = (pool: readonly Word[], tiles = 6, form: 'en' | 'ko' | 'context' = 'en') => buildQuestionOptions(pool, target, tiles, 2, form, true, tools);

describe('unchanged Korean ambiguity predicate', () => {
  it.each(['고요한', '고 요 한', '고요한 마음', '고요', '고요함'])('excludes equal/whitespace/contained/near meaning: %s', (ko) => {
    expect(koAmbiguous(word('candidate', ko), target)).toBe(true);
  });
  it('keeps genuinely different and empty-string behavior unchanged', () => {
    expect(koAmbiguous(word('candidate', '반짝이는 보석'), target)).toBe(false);
    expect(koAmbiguous(word('candidate', ''), target)).toBe(false);
  });
});

describe('reverse card availability', () => {
  it.each([60, 61])('rejects an indistinguishable pool of %i words with no size bypass', (size) => {
    expect(hasSafeReverseBoard(ambiguousPool(size), 6)).toBe(false);
  });
  it.each([60, 61])('retains reverse for a safe %i-word control pool', (size) => {
    expect(hasSafeReverseBoard(safePool(size), 6)).toBe(true);
  });
  it('checks every target, not only a first target with enough safe distractors', () => {
    const pool = [word('first', '반짝이는 보석'), ...ambiguousPool(8)];
    expect(pool.filter((w) => w.en !== pool[0].en && !koAmbiguous(w, pool[0]))).toHaveLength(8);
    expect(hasSafeReverseBoard(pool, 4)).toBe(false);
  });
  it.each([4, 6])('requires immediately-below versus exact maximum board %i', (tiles) => {
    expect(hasSafeReverseBoard(poolForTarget(tiles - 2), tiles)).toBe(false);
    expect(hasSafeReverseBoard(poolForTarget(tiles - 1), tiles)).toBe(true);
  });
  it('stops inspecting each target once the required safe candidates are found', () => {
    let meaningReads = 0;
    const pool = safePool(61).map((w) => ({ en: w.en, get ko() { meaningReads += 1; return w.ko; } }));
    expect(hasSafeReverseBoard(pool, 6)).toBe(true);
    expect(meaningReads).toBe(61 * 5 * 2);
  });
  it('cannot guarantee a board larger than the pool', () => {
    expect(hasSafeReverseBoard(safePool(3), 4)).toBe(false);
    expect(hasSafeReverseBoard([], 4)).toBe(false);
  });
});

describe('safe question options', () => {
  it.each([0, 1, 2, 3, 4])('fails closed with %i safe distractors instead of restoring unsafe candidates or shrinking six tiles', (count) => {
    expect(options(poolForTarget(count))).toEqual([]);
  });
  it('fills the exact six-tile board with target and five safe distractors', () => {
    const result = options(poolForTarget(5));
    expect(result).toHaveLength(6);
    expect(result.filter((w) => w.en === target.en)).toHaveLength(1);
    expect(result.filter((w) => w.en !== target.en).every((w) => !koAmbiguous(w, target))).toBe(true);
    expect(new Set(result.map((w) => w.en)).size).toBe(6);
  });
  it('also refuses two safe distractors for a four-tile board', () => {
    expect(options(poolForTarget(2), 4)).toEqual([]);
    expect(options(poolForTarget(3), 4)).toHaveLength(4);
  });
  it('excludes all current ambiguity variants even when enough other candidates exist', () => {
    const excluded = ['고요한', '고 요 한', '고요한 마음', '고요함'].map((ko, i) => word(`excluded-${i}`, ko));
    const result = options([target, ...excluded, ...safePool(8)]);
    expect(result).toHaveLength(6);
    expect(result.some((w) => w.en.startsWith('excluded-'))).toBe(false);
  });
  it('preserves the existing cloze candidate behavior where sentence context is present', () => {
    const result = options(poolForTarget(0), 4, 'context');
    expect(result).toHaveLength(4);
    expect(result).toContain(target);
  });
  it('does not mutate frozen input words or the pool while ranking/selecting', () => {
    const pool = Object.freeze([target, ...safePool(8)].map((w) => Object.freeze({ ...w })));
    const before = pool.map((w) => ({ ...w }));
    expect(options(pool)).toHaveLength(6);
    expect(pool).toEqual(before);
  });
  it('retains a safe large-pool board at its maximum offered size', () => {
    const pool = safePool(61), chosen = pool[37];
    const result = buildQuestionOptions(pool, chosen, 6, 4, 'en', true, tools);
    expect(result).toHaveLength(6);
    expect(result).toContain(chosen);
    expect(result.filter((w) => w !== chosen).every((w) => !koAmbiguous(w, chosen))).toBe(true);
  });
});

describe('ordinary Korean cue safety', () => {
  it('rejects the exact eight-word same-cue fixture, not a fabricated word shortage', () => {
    const pool = ['calm', 'quiet', 'silent', 'still', 'peaceful', 'serene', 'tranquil', 'placid']
      .map((en) => ({ en, ko: '고요한', pos: 'adj' }));
    expect(pool).toHaveLength(8);
    expect(buildQuestionOptions(pool, pool[0], 4, 2, 'ko', false, tools)).toEqual([]);
  });
  it.each([0, 1, 2])('never restores ambiguous English distractors with only %i safe candidates', (count) => {
    expect(options(poolForTarget(count), 4, 'ko')).toEqual([]);
  });
  it.each([4, 6])('retains exact %i-choice ordinary boards only with enough distinct meanings', (tiles) => {
    expect(options(poolForTarget(tiles - 2), tiles, 'ko')).toEqual([]);
    const result = options(poolForTarget(tiles - 1), tiles, 'ko');
    expect(result).toHaveLength(tiles);
    expect(result.filter((w) => w.en === target.en)).toHaveLength(1);
    expect(result.filter((w) => w.en !== target.en).every((w) => !koAmbiguous(w, target))).toBe(true);
  });
  it('filters equal, whitespace, contained and current-near meanings in the ordinary direction', () => {
    const ambiguous = ['고요한', '고 요 한', '고요한 마음', '고요', '고요함'].map((ko, i) => word(`excluded-${i}`, ko));
    const result = options([target, ...ambiguous, ...safePool(8)], 6, 'ko');
    expect(result).toHaveLength(6);
    expect(result.some((w) => w.en.startsWith('excluded-'))).toBe(false);
  });
  it('keeps safe ordinary and reverse boards alongside unchanged cloze behavior', () => {
    const pool = Object.freeze(safePool(8).map((w) => Object.freeze({ ...w }))), chosen = pool[2];
    for (const form of ['ko', 'en', 'context'] as const) {
      const result = buildQuestionOptions(pool, chosen, 6, 2, form, true, tools);
      expect(result).toHaveLength(6);
      expect(result).toContain(chosen);
    }
    expect(pool.map((w) => w.en)).toEqual(safePool(8).map((w) => w.en));
  });
});
