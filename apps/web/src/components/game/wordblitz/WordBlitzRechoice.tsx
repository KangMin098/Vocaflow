// apps/web/src/components/game/wordblitz/WordBlitzRechoice.tsx
'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Word } from '@/components/game/_shared/gamekit';
import type { WordScope } from '@/lib/game/use-word-scope';

import type { MissEntry, MissForm } from './WordBlitzMistakes';
import { koAmbiguous } from './question-options';

export type RechoiceScope = Readonly<Pick<WordScope, 'kind' | 'set' | 'text' | 'book' | 'chapter'>>;
export interface MissedQuestion {
  form: MissForm;
  prompt: string;
  target: Word;
  options: Word[];
  materialKey: string;
}
export interface RechoiceCapability {
  key: string | null;
  canPractice: (key: string) => boolean;
}
export interface RechoiceMaterial {
  scope: RechoiceScope | undefined;
  words: readonly Word[];
  key: string | null;
  epoch: number;
  token: string | null;
  active: boolean;
}

function validWord(value: unknown): value is Word {
  if (!value || typeof value !== 'object') return false;
  const w = value as Record<string, unknown>;
  return typeof w.en === 'string' && !!w.en.trim() && typeof w.ko === 'string' && !!w.ko.trim()
    && ['pron', 'example', 'pos'].every(k => w[k] === undefined || typeof w[k] === 'string')
    && (w.inflected === undefined || (Array.isArray(w.inflected) && w.inflected.every(x => typeof x === 'string')));
}

export function copyMissWord(w: Word): Word {
  return { en: w.en, ko: w.ko, ...(w.pron !== undefined ? { pron: w.pron } : {}),
    ...(w.example !== undefined ? { example: w.example } : {}), ...(w.pos !== undefined ? { pos: w.pos } : {}),
    ...(w.inflected !== undefined ? { inflected: [...w.inflected] } : {}) };
}

function wordValues(w: Word) {
  return [w.en, w.ko, w.pron ?? null, w.example ?? null, w.pos ?? null, w.inflected ?? null];
}

/** Only the resolved source fields and ordered actual Word values; never a link or URL. */
export function rechoiceMaterialKey(scope: RechoiceScope | undefined, words: readonly Word[]): string | null {
  if (!scope || !['explicit', 'mine', 'bank'].includes(scope.kind) || !words.length || !words.every(validWord)) return null;
  if (![scope.set, scope.text, scope.book].every(x => x === undefined || (typeof x === 'string' && !!x.trim()))) return null;
  if (scope.chapter !== null && (!Number.isInteger(scope.chapter) || scope.chapter <= 0)) return null;
  if (scope.kind === 'explicit' && !scope.set && !scope.text && !scope.book) return null;
  return JSON.stringify([[scope.kind, scope.set ?? null, scope.text ?? null, scope.book ?? null, scope.chapter], words.map(wordValues)]);
}

export function createRechoiceMaterial(scope: RechoiceScope | undefined, words: readonly Word[]): RechoiceMaterial {
  const key = rechoiceMaterialKey(scope, words);
  return { scope, words, key, epoch: 0, token: key === null ? null : `0:${key}`, active: true };
}

/** Per-Game ref only. A -> B -> A never revives a question created in the earlier A epoch. */
export function advanceRechoiceMaterial(current: RechoiceMaterial, scope: RechoiceScope | undefined, words: readonly Word[]): void {
  const key = rechoiceMaterialKey(scope, words);
  if (current.key !== key) {
    current.epoch += 1;
    current.key = key;
    current.token = key === null ? null : `${current.epoch}:${key}`;
  }
  current.scope = scope;
  current.words = words;
}

export function isRechoiceMaterialCurrent(current: RechoiceMaterial, token: string): boolean {
  return current.active && current.token === token && current.key !== null
    && rechoiceMaterialKey(current.scope, current.words) === current.key;
}

function validQuestion(q: unknown): q is MissedQuestion {
  if (!q || typeof q !== 'object') return false;
  const x = q as MissedQuestion;
  if (!['ko', 'en', 'context'].includes(x.form) || typeof x.prompt !== 'string' || !x.prompt.trim()
    || typeof x.materialKey !== 'string' || !x.materialKey || !validWord(x.target)
    || !Array.isArray(x.options) || x.options.length < 4 || x.options.length > 6 || !x.options.every(validWord)) return false;
  const keys = x.options.map(w => w.en.trim().toLowerCase());
  if (new Set(keys).size !== keys.length || keys.filter(k => k === x.target.en.trim().toLowerCase()).length !== 1) return false;
  const target = x.options.find(w => w.en.trim().toLowerCase() === x.target.en.trim().toLowerCase());
  if (!target || JSON.stringify(wordValues(target)) !== JSON.stringify(wordValues(x.target))) return false;
  // Exactly the existing meaning-cue safety predicate; context keeps its existing eligibility.
  return x.form === 'context' || x.options.every(w => w.en === x.target.en || !koAmbiguous(w, x.target));
}

/** Capture the actual original board, without selecting, generating, sorting or shuffling anything. */
export function captureMissedQuestion(q: { form: string; promptText: string; target: Word; options: Word[] }, materialKey: string | null): MissedQuestion | undefined {
  const value = { form: q.form, prompt: q.promptText, target: q.target, options: q.options, materialKey };
  if (!validQuestion(value)) return undefined;
  return { form: value.form, prompt: value.prompt, target: copyMissWord(value.target), options: value.options.map(copyMissWord), materialKey: value.materialKey };
}

export function rechoiceFor(miss: MissEntry, capability?: RechoiceCapability): MissedQuestion | null {
  const q = miss.question;
  if (!q || !validQuestion(q) || !capability || capability.key !== q.materialKey
    || q.form !== miss.form || q.prompt !== miss.prompt
    || JSON.stringify(wordValues(q.target)) !== JSON.stringify(wordValues(miss.target))) return null;
  try { return capability.canPractice(q.materialKey) ? q : null; } catch { return null; }
}

/** One form renderer shared by the old comparison and this original-board recap. */
export function missedFace(w: Word, form: MissForm): { main: string; sub: string } {
  return form === 'en' ? { main: w.ko, sub: w.en } : { main: w.en, sub: w.ko };
}

export function rechoiceIdentity(miss: MissEntry, q: MissedQuestion): string {
  return JSON.stringify([q.materialKey, q.form, q.prompt, wordValues(q.target), q.options.map(wordValues), miss.chosen ? wordValues(miss.chosen) : null]);
}

const useRechoiceLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function WordBlitzRechoice({ miss, question, capability, formLabel, onClose, onNext }: {
  miss: MissEntry; question: MissedQuestion; capability: RechoiceCapability; formLabel: string;
  onClose: () => void; onNext?: () => void;
}) {
  const boundary = rechoiceIdentity(miss, question);
  const live = useRef(boundary);
  live.current = boundary;
  const active = useRef(true);
  const picked = useRef<number | null>(null);
  const [state, setState] = useState<{ boundary: string; choice: number | null }>({ boundary, choice: null });
  const firstOption = useRef<HTMLButtonElement>(null);
  const resultHead = useRef<HTMLHeadingElement>(null);
  const focus = useRef<'choice' | 'result' | null>('choice');
  useRechoiceLayout(() => { active.current = true; return () => { active.current = false; }; }, []);
  let current = state;
  if (state.boundary !== boundary) {
    current = { boundary, choice: null };
    picked.current = null;
    setState(current);
  }
  useRechoiceLayout(() => {
    if (focus.current === 'choice') firstOption.current?.focus();
    if (focus.current === 'result') resultHead.current?.focus();
    focus.current = null;
  }, [current.choice, boundary]);
  const allowed = () => active.current && live.current === boundary
    && rechoiceIdentity(miss, question) === boundary && rechoiceFor(miss, capability) !== null;
  const choose = (index: number) => {
    if (!allowed() || picked.current !== null) return;
    picked.current = index;
    focus.current = 'result';
    setState({ boundary, choice: index });
  };
  const practice = current.choice === null ? null : question.options[current.choice];
  return (
    <section className="wbz-mx-detail wbz-rx" aria-label="같은 질문 다시 고르기" data-testid="wbz-rechoice-panel">
      <p className="wbz-mx-lead">앞서 답을 본 뒤 다시 고르는 안내 연습이에요. 새 점수나 학습 기록은 남기지 않아요.</p>
      {!practice ? <>
        <p className="wbz-mx-q"><span className="wbz-mx-label">{formLabel}</span><span className="wbz-mx-prompt">{question.prompt}</span></p>
        <div className="wbz-rx-options" role="group" aria-label="그때의 선택지">
          {question.options.map((w, i) => <button key={w.en} ref={i === 0 ? firstOption : undefined} type="button"
            className="wbz-mx-btn wbz-rx-option" data-testid="wbz-rechoice-option" onClick={() => choose(i)}>
            <span aria-hidden="true">{i + 1}</span> {missedFace(w, question.form).main}
          </button>)}
        </div>
      </> : <div data-testid="wbz-rechoice-result">
        <h3 ref={resultHead} tabIndex={-1} className="wbz-rx-result-title">{practice.en === question.target.en ? '이번 선택은 등록된 답과 같아요.' : '이번 선택은 등록된 답과 달라요.'}</h3>
        <div className="wbz-mx-pair wbz-rx-results">
          {([{ label: '당시 내 선택', word: miss.chosen }, { label: '이번 연습 선택', word: practice }, { label: '등록된 답', word: question.target }]).map(x =>
            <div key={x.label} className="wbz-mx-side wbz-rx-side"><span className="wbz-mx-label">{x.label}</span>
              {x.word ? <><b className="wbz-mx-main">{missedFace(x.word, question.form).main}</b><span className="wbz-mx-sub">{missedFace(x.word, question.form).sub}</span></>
                : <b className="wbz-mx-main wbz-mx-none">선택하지 못함 · 시간 초과</b>}
            </div>)}
        </div>
      </div>}
      <div className="wbz-mx-nav">
        {practice && <button type="button" className="wbz-mx-btn" data-testid="wbz-rechoice-retry" onClick={() => {
          if (!allowed()) return; picked.current = null; focus.current = 'choice'; setState({ boundary, choice: null });
        }}>선택지 다시 보기</button>}
        {practice && onNext && <button type="button" className="wbz-mx-btn" onClick={() => { if (allowed()) onNext(); }}>다음 단어</button>}
        <button type="button" className="wbz-mx-btn" data-testid="wbz-rechoice-close" onClick={() => { if (allowed()) onClose(); }}>연습 닫기</button>
      </div>
    </section>
  );
}
