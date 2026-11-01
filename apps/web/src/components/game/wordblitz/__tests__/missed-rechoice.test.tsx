// apps/web/src/components/game/wordblitz/__tests__/missed-rechoice.test.tsx
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { Word } from '@/components/game/_shared/gamekit';

import { addMiss, type MissForm } from '../WordBlitzMistakes';
import { WordBlitzRechoice, captureMissedQuestion, rechoiceFor, rechoiceMaterialKey, type RechoiceScope } from '../WordBlitzRechoice';

const words: Word[] = [
  { en: 'reveal', ko: '드러내다', example: 'The letter may reveal a clue.', inflected: ['revealed'] },
  { en: 'hide', ko: '숨기다' }, { en: 'travel', ko: '여행하다' }, { en: 'gather', ko: '모으다' },
];
const scope: RechoiceScope = { kind: 'explicit', set: 'controlled-set', chapter: null };
const materialKey = rechoiceMaterialKey(scope, words)!;
const capability = { key: materialKey, canPractice: (key: string) => key === materialKey };
const board = (form: MissForm = 'ko') => ({ form, promptText: form === 'en' ? 'reveal' : form === 'context' ? 'The letter may ____ a clue.' : '드러내다', target: words[0], options: words });

describe('the first actual missed board snapshot', () => {
  it('deep copies ordered options, target, chosen and inflected, then preserves first miss while incrementing times', () => {
    const original = structuredClone(board());
    const q = captureMissedQuestion(original, materialKey)!;
    let misses = addMiss([], { target: original.target, chosen: original.options[1], form: q.form, prompt: q.prompt, question: q });
    original.target.en = 'MUTATED'; original.target.inflected!.push('MUTATED'); original.options.reverse(); q.options[1].ko = 'MUTATED';
    expect(misses[0].target.en).toBe('reveal'); expect(misses[0].target.inflected).toEqual(['revealed']);
    expect(misses[0].chosen?.en).toBe('hide');
    expect(misses[0].question?.options.map(w => w.en)).toEqual(['reveal', 'hide', 'travel', 'gather']);
    expect(misses[0].question?.options[1].ko).toBe('숨기다');
    const later = captureMissedQuestion({ ...board('en'), options: [words[2], words[0], words[3], words[1]] }, materialKey)!;
    misses = addMiss(misses, { target: words[0], chosen: null, form: 'en', prompt: 'reveal', question: later });
    expect(misses[0]).toMatchObject({ form: 'ko', chosen: words[1], times: 2 });
    expect(misses[0].question?.form).toBe('ko');
  });
  it.each(['ko', 'en', 'context'] as const)('retains exact %s prompt and option order', form => {
    const q = captureMissedQuestion(board(form), materialKey)!;
    expect(q.form).toBe(form); expect(q.prompt).toBe(board(form).promptText);
    expect(q.options.map(w => w.en)).toEqual(words.map(w => w.en));
  });
  const unsafe: [string, () => unknown][] = [
    ['unknown material', () => captureMissedQuestion(board(), null)],
    ['empty prompt', () => captureMissedQuestion({ ...board(), promptText: ' ' }, materialKey)],
    ['other form', () => captureMissedQuestion({ ...board(), form: 'other' }, materialKey)],
    ['three options', () => captureMissedQuestion({ ...board(), options: words.slice(0, 3) }, materialKey)],
    ['seven options', () => captureMissedQuestion({ ...board(), options: [...words, ...words.slice(0, 3)] }, materialKey)],
    ['duplicate normalized English', () => captureMissedQuestion({ ...board(), options: [words[0], { ...words[1], en: ' REVEAL ' }, ...words.slice(2)] }, materialKey)],
    ['blank option', () => captureMissedQuestion({ ...board(), options: [words[0], { ...words[1], ko: ' ' }, ...words.slice(2)] }, materialKey)],
    ['missing target', () => captureMissedQuestion({ ...board(), target: { en: 'absent', ko: '없는' } }, materialKey)],
    ['mismatched target face', () => captureMissedQuestion({ ...board(), target: { ...words[0], ko: '다른 뜻' } }, materialKey)],
    ['ambiguous cue', () => captureMissedQuestion({ ...board(), options: [words[0], { ...words[1], ko: words[0].ko }, ...words.slice(2)] }, materialKey)],
  ];
  it.each(unsafe)('falls back without inventing a %s board', (_label, run) => { expect(run()).toBeUndefined(); });
  it('uses the existing ambiguity rule in reverse and leaves context unchanged', () => {
    const options = [words[0], { ...words[1], ko: words[0].ko }, ...words.slice(2)];
    expect(captureMissedQuestion({ ...board('en'), options }, materialKey)).toBeUndefined();
    expect(captureMissedQuestion({ ...board('context'), options }, materialKey)).toBeDefined();
  });
  it('accepts an actual six-option safe board without dropping or reordering faces', () => {
    const options = [...words, { en: 'calm', ko: '평온한' }, { en: 'arrive', ko: '도착하다' }];
    expect(captureMissedQuestion({ ...board(), options }, materialKey)?.options).toEqual(options);
  });
});

describe('real original-board recap render', () => {
  it.each(['ko', 'en', 'context'] as const)('uses original %s faces only while choosing; render calls no external callbacks', form => {
    const q = captureMissedQuestion(board(form), materialKey)!;
    const miss = addMiss([], { target: words[0], chosen: words[1], form, prompt: q.prompt, question: q })[0];
    const close = vi.fn(), next = vi.fn(), before = structuredClone(miss);
    const html = renderToStaticMarkup(<WordBlitzRechoice miss={miss} question={miss.question!} capability={capability} formLabel="Controlled original form" onClose={close} onNext={next} />);
    expect(html.match(/data-testid="wbz-rechoice-option"/g)).toHaveLength(4);
    let at = -1;
    for (const w of words) { const found = html.indexOf(form === 'en' ? w.ko : w.en, at + 1); expect(found).toBeGreaterThan(at); at = found; }
    expect(html).not.toContain('당시 내 선택'); expect(html).not.toContain('등록된 답'); expect(html).not.toContain('단어 예문');
    expect(html).not.toContain('wbz-mx-list'); expect(html).not.toContain('wbz-rechoice-result');
    expect(close).not.toHaveBeenCalled(); expect(next).not.toHaveBeenCalled(); expect(miss).toEqual(before);
  });
  it('legacy/no-options snapshots keep the existing comparison, without a fake exercise', () => {
    const miss = addMiss([], { target: words[0], chosen: null, form: 'ko', prompt: '드러내다' })[0];
    expect(rechoiceFor(miss, capability)).toBeNull();
  });
});
