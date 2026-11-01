// apps/web/src/components/game/wordblitz/__tests__/rechoice-lifetime.test.tsx
import { describe, expect, it } from 'vitest';

import type { Word } from '@/components/game/_shared/gamekit';

import { addMiss } from '../WordBlitzMistakes';
import { advanceRechoiceMaterial, captureMissedQuestion, createRechoiceMaterial, isRechoiceMaterialCurrent, rechoiceFor, rechoiceIdentity, rechoiceMaterialKey, type RechoiceScope } from '../WordBlitzRechoice';

const words: Word[] = [{ en: 'reveal', ko: '드러내다', inflected: ['revealed'] }, { en: 'hide', ko: '숨기다' }, { en: 'travel', ko: '여행하다' }, { en: 'gather', ko: '모으다' }];
const scope: RechoiceScope = { kind: 'explicit', text: 'controlled-text', chapter: null };

describe('actual per-Game material ref operations', () => {
  it('equal values and unrelated bookkeeping retain the token', () => {
    const current = createRechoiceMaterial(scope, words), original = current.token!;
    advanceRechoiceMaterial(current, { ...scope }, structuredClone(words));
    expect(current.token).toBe(original); expect(current.epoch).toBe(0);
    advanceRechoiceMaterial(current, scope, words.map(w => ({ ...w, unrelatedSrsVersion: 2 })));
    expect(current.token).toBe(original); expect(isRechoiceMaterialCurrent(current, original)).toBe(true);
  });
  it('A -> B -> A never revives the original question or callback', () => {
    const current = createRechoiceMaterial(scope, words), original = current.token!;
    let calls = 0;
    const old = () => { if (isRechoiceMaterialCurrent(current, original)) calls++; };
    advanceRechoiceMaterial(current, { ...scope, text: 'B' }, words); old();
    advanceRechoiceMaterial(current, scope, words); old();
    expect(calls).toBe(0); expect(current.epoch).toBe(2); expect(current.token).not.toBe(original);
    expect(isRechoiceMaterialCurrent(current, current.token!)).toBe(true);
  });
  it('deactivation makes captured callbacks inert', () => {
    const current = createRechoiceMaterial(scope, words), token = current.token!;
    current.active = false;
    expect(isRechoiceMaterialCurrent(current, token)).toBe(false);
  });
  it('live handlers reject same-array mutation even before a parent render', () => {
    const pool = structuredClone(words), current = createRechoiceMaterial(scope, pool), token = current.token!;
    pool[0].inflected!.push('revealing');
    expect(isRechoiceMaterialCurrent(current, token)).toBe(false);
    advanceRechoiceMaterial(current, scope, pool);
    expect(current.token).not.toBe(token);
  });
  it.each(['text', 'meaning', 'order', 'example'] as const)('changes generation on %s material replacement', field => {
    const pool = structuredClone(words), current = createRechoiceMaterial(scope, pool), token = current.token!;
    if (field === 'text') pool[0].en += 'ed';
    if (field === 'meaning') pool[0].ko += ' 다른';
    if (field === 'order') pool.reverse();
    if (field === 'example') pool[0].example = 'Another context.';
    advanceRechoiceMaterial(current, scope, pool);
    expect(isRechoiceMaterialCurrent(current, token)).toBe(false); expect(current.epoch).toBe(1);
  });
  it('tracks all resolved scope fields and closes unknown/invalid scope', () => {
    const baseline = rechoiceMaterialKey(scope, words);
    expect(rechoiceMaterialKey({ kind: 'explicit', book: 'book', chapter: 2 }, words)).not.toBe(baseline);
    expect(rechoiceMaterialKey({ kind: 'explicit', set: 'set', chapter: null }, words)).not.toBe(baseline);
    expect(rechoiceMaterialKey({ kind: 'mine', chapter: null }, words)).not.toBe(baseline);
    expect(createRechoiceMaterial(undefined, words).token).toBeNull();
    expect(rechoiceMaterialKey({ kind: 'explicit', chapter: null }, words)).toBeNull();
  });
  it('snapshot identity is value based, while changed content and chosen/timeout stay distinct', () => {
    const current = createRechoiceMaterial(scope, words), q = captureMissedQuestion({ form: 'ko', promptText: '드러내다', target: words[0], options: words }, current.token)!;
    const miss = addMiss([], { target: words[0], chosen: words[1], form: q.form, prompt: q.prompt, question: q })[0];
    const clone = structuredClone(miss);
    expect(rechoiceIdentity(clone, clone.question!)).toBe(rechoiceIdentity(miss, miss.question!));
    clone.chosen = null;
    expect(rechoiceIdentity(clone, clone.question!)).not.toBe(rechoiceIdentity(miss, miss.question!));
    const cap = { key: current.token, canPractice: (token: string) => isRechoiceMaterialCurrent(current, token) };
    expect(rechoiceFor(miss, cap)).toBe(miss.question);
    advanceRechoiceMaterial(current, { ...scope, text: 'B' }, words);
    expect(rechoiceFor(miss, cap)).toBeNull();
  });
});
