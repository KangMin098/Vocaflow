// apps/web/src/components/game/wordblitz/__tests__/game-rechoice.test.tsx
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Word } from '@/components/game/_shared/gamekit';

import { MistakeCompare, addMiss } from '../WordBlitzMistakes';
import { WordBlitzRechoice, captureMissedQuestion, createRechoiceMaterial, isRechoiceMaterialCurrent } from '../WordBlitzRechoice';
import { buildQuestionOptions } from '../question-options';

const words: Word[] = [{ en: 'reveal', ko: '드러내다' }, { en: 'hide', ko: '숨기다' }, { en: 'travel', ko: '여행하다' }, { en: 'gather', ko: '모으다' }, { en: 'calm', ko: '평온한' }, { en: 'arrive', ko: '도착하다' }];

describe('original safe-board capture -> actual recap composition', () => {
  it('retains the actual safe builder order and original missed/timeout independently of a new choice', () => {
    const material = createRechoiceMaterial({ kind: 'explicit', set: 'controlled-set', chapter: null }, words);
    const options = buildQuestionOptions(words, words[0], 4, 0, 'ko', false, { shuffle: ws => [...ws].reverse(), clamp: (x, min, max) => Math.max(min, Math.min(x, max)), nearness: () => 0, koNearness: () => 0 });
    const originalQuestion = { form: 'ko', target: words[0], promptText: words[0].ko, options };
    const snapshot = captureMissedQuestion(originalQuestion, material.token)!;
    const chosen = options.find(w => w.en !== words[0].en)!;
    const misses = addMiss([], { target: originalQuestion.target, chosen, form: snapshot.form, prompt: snapshot.prompt, question: snapshot });
    const capability = { key: material.token, canPractice: (key: string) => isRechoiceMaterialCurrent(material, key) };
    const before = structuredClone(misses);
    const initial = renderToStaticMarkup(<MistakeCompare misses={misses} practice={capability} />);
    expect(initial).toContain('wbz-mx-item'); expect(initial).not.toContain('wbz-rechoice-panel');
    const pending = renderToStaticMarkup(<WordBlitzRechoice miss={misses[0]} question={misses[0].question!} capability={capability} formLabel="뜻을 보고 단어 고르기" onClose={() => {}} />);
    expect(pending.match(/data-testid="wbz-rechoice-option"/g)).toHaveLength(options.length);
    let at = -1;
    for (const option of options) { const next = pending.indexOf(option.en, at + 1); expect(next).toBeGreaterThan(at); at = next; }
    expect(pending).not.toContain('wbz-mx-list'); expect(pending).not.toContain('등록된 답'); expect(pending).not.toContain('당시 내 선택');
    expect(misses).toEqual(before); expect(misses[0].times).toBe(1); expect(misses[0].chosen).toEqual(chosen);
    expect(addMiss([], { target: words[0], chosen: null, form: snapshot.form, prompt: snapshot.prompt, question: snapshot })[0].chosen).toBeNull();
  });
});
