// apps/web/src/components/game/wordblitz/question-options.ts
import type { Word } from '@/components/game/_shared/gamekit';

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** Existing WordBlitz ambiguity predicate, unchanged. */
export function koAmbiguous(cand: Word, target: Word): boolean {
  const a = cand.ko.replace(/\s+/g, '');
  const b = target.ko.replace(/\s+/g, '');
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  return levenshtein(a, b) <= 1;
}

/** Every possible target must support the largest offered reverse board. */
export function hasSafeReverseBoard(pool: readonly Word[], maxTiles: number): boolean {
  if (maxTiles < 2 || pool.length < maxTiles) return false;
  const need = maxTiles - 1;
  return pool.every((target) => {
    let safe = 0;
    for (const candidate of pool) {
      if (candidate.en !== target.en && !koAmbiguous(candidate, target)) {
        safe += 1;
        if (safe >= need) return true;
      }
    }
    return false;
  });
}

interface OptionTools {
  shuffle(words: Word[]): Word[];
  clamp(value: number, min: number, max: number): number;
  nearness(candidate: Word, target: Word): number;
  koNearness(candidate: Word, target: Word): number;
}

/** Existing ranking/selection algorithm with fail-closed meaning-cue candidates. */
export function buildQuestionOptions(
  pool: readonly Word[], target: Word, tiles: number, hardness: number,
  form: 'ko' | 'en' | 'context', forceNearest: boolean, tools: OptionTools,
): Word[] {
  const { shuffle, clamp, nearness, koNearness } = tools;
  const all = pool.filter((w) => w.en !== target.en);
  const meaningCue = form === 'en' || form === 'ko';
  const others = meaningCue ? all.filter((w) => !koAmbiguous(w, target)) : all;
  // Plain meaning cues need a full safe board in either direction; cloze stays unchanged.
  if (meaningCue && others.length < tiles - 1) return [];
  const n = clamp(Math.min(tiles, others.length + 1), 2, tiles);
  if (others.length <= n - 1) return shuffle([target, ...others]);
  const want = clamp(hardness, 0, n - 1);
  let similar: Word[] = [];
  if (want > 0) {
    const near = form === 'en' ? koNearness : nearness;
    const ranked = [...others].sort((a, b) => near(b, target) - near(a, target));
    const bandCap = Math.max(want + 1, others.length - 1);
    const bandSize = clamp(Math.min(Math.ceil(want * 1.5) + 1, bandCap), want + 1, others.length);
    const band = ranked.slice(0, bandSize);
    const forced = forceNearest ? band.slice(0, 1) : [];
    similar = [...forced, ...shuffle(band.slice(forced.length)).slice(0, want - forced.length)];
  }
  const chosenSet = new Set(similar.map((w) => w.en));
  const rest = shuffle(others.filter((w) => !chosenSet.has(w.en))).slice(0, n - 1 - similar.length);
  return shuffle([target, ...similar, ...rest]);
}
