// apps/web/src/lib/library/__tests__/complete-chapter.test.ts
// completeChapter — texts.status='completed' 를 쓰는 유일한 경로의 계약 (T-0009)

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
type Call = { method: string; args: unknown[] };

interface Query {
  table: string;
  kind: 'select' | 'update';
  payload?: Row;
  calls: Call[];
}

const state: {
  user: { id: string } | null;
  current: Row | null;
  siblings: Row[] | null;
  authError: { message: string } | null;
  currentError: { message: string } | null;
  onCurrentRead: (() => void) | null;
  siblingsError: { message: string } | null;
  updateError: { message: string } | null;
  updateRows: Row[] | null | undefined;
  queries: Query[];
} = { user: null, current: null, siblings: [], authError: null, currentError: null, onCurrentRead: null, siblingsError: null, updateError: null, updateRows: undefined, queries: [] };

function makeBuilder(table: string) {
  const q: Query = { table, kind: 'select', calls: [] };
  state.queries.push(q);
  const b: Record<string, unknown> = {};
  const chain = (method: string) => (...args: unknown[]) => {
    q.calls.push({ method, args });
    return b;
  };
  b.select = chain('select');
  b.eq = chain('eq');
  b.order = (...args: unknown[]) => {
    q.calls.push({ method: 'order', args });
    return Promise.resolve({ data: state.siblings, error: state.siblingsError });
  };
  b.maybeSingle = () => { state.onCurrentRead?.(); return Promise.resolve({ data: state.current, error: state.currentError }); };
  b.update = (payload: Row) => {
    q.kind = 'update';
    q.payload = payload;
    return b;
  };
  b.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve({
      data: q.kind === 'update'
        ? state.updateRows === undefined
          ? state.current?.id ? [{ id: state.current.id }] : null
          : state.updateRows
        : null,
      error: q.kind === 'update' ? state.updateError : null,
    }).then(
      resolve,
      reject,
    );
  return b;
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user }, error: state.authError }) },
    from: (table: string) => makeBuilder(table),
  }),
}));

import { completeChapter } from '../complete-chapter';

const USER = { id: 'user-1' };
const updates = () => state.queries.filter((q) => q.kind === 'update');
const eqArgs = (q: Query) => q.calls.filter((c) => c.method === 'eq').map((c) => c.args);

const FAIL = { ok: false, alreadyCompleted: false, nextChapterTextId: null, bookCompleted: false };

beforeEach(() => {
  state.user = { ...USER };
  state.authError = null;
  state.currentError = null;
  state.onCurrentRead = null;
  state.current = null;
  state.siblings = [];
  state.siblingsError = null;
  state.updateError = null;
  state.updateRows = undefined;
  state.queries = [];
});

describe('completeChapter — [0] 거부 경로', () => {
  it('비로그인이면 ok:false 이고 texts 를 건드리지 않는다', async () => {
    state.user = null;
    expect(await completeChapter('t1')).toEqual(FAIL);
    expect(state.queries).toHaveLength(0);
  });

  it('남의 text·없는 text(조회 결과 없음)면 ok:false, update 없음 · 조회는 user_id 로 묶인다', async () => {
    state.current = null;
    expect(await completeChapter('t-other')).toEqual(FAIL);
    expect(updates()).toHaveLength(0);
    expect(eqArgs(state.queries[0])).toEqual([
      ['id', 't-other'],
      ['user_id', USER.id],
    ]);
  });

  it('update 오류면 ok:false', async () => {
    state.current = { id: 't1', library_book_id: null, chapter_idx: null, status: 'in_progress' };
    state.updateError = { message: 'boom' };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await completeChapter('t1')).toEqual(FAIL);
  });

  it.each([
    ['zero rows', null],
    ['empty rows', []],
    ['wrong row id', [{ id: 'other-text' }]],
    ['multiple rows', [{ id: 't1' }, { id: 't2' }]],
  ] as const)('returns failure and skips sibling lookup when UPDATE confirms %s', async (_label, rows) => {
    state.current = { id: 't1', library_book_id: 'book-1', chapter_idx: 1, status: 'in_progress' };
    state.siblings = [{ id: 't1', chapter_idx: 1, status: 'in_progress' }, { id: 't2', chapter_idx: 2, status: 'not_started' }];
    state.updateRows = rows as Row[] | null;

    expect(await completeChapter('t1')).toEqual(FAIL);
    expect(updates()).toHaveLength(1);
    expect(state.queries).toHaveLength(2);
    expect(updates()[0].calls.find((call) => call.method === 'select')?.args).toEqual(['id']);
    expect(eqArgs(updates()[0])).toEqual([['id', 't1'], ['user_id', USER.id]]);
  });
});

describe('completeChapter — [1] 완료 기록', () => {
  it('미완료 text 를 completed · progress 100 으로 user_id 조건과 함께 update', async () => {
    state.current = { id: 't1', library_book_id: null, chapter_idx: null, status: 'in_progress' };
    const r = await completeChapter('t1');
    expect(r).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: null, bookCompleted: false });
    const u = updates();
    expect(u).toHaveLength(1);
    expect(u[0].table).toBe('texts');
    expect(u[0].payload).toMatchObject({ status: 'completed', progress_percent: 100 });
    expect(typeof u[0].payload?.updated_at).toBe('string');
    expect(u[0].calls.find((call) => call.method === 'select')?.args).toEqual(['id']);
    expect(eqArgs(u[0])).toEqual([
      ['id', 't1'],
      ['user_id', USER.id],
    ]);
  });
});

describe('completeChapter — [2] 멱등', () => {
  it('conquered 장은 completed 로 덮어 내리지 않고 alreadyCompleted:true', async () => {
    state.current = { id: 't1', library_book_id: null, chapter_idx: null, status: 'conquered' };
    const r = await completeChapter('t1');
    expect(r).toEqual({ ok: true, alreadyCompleted: true, nextChapterTextId: null, bookCompleted: false });
    expect(updates()).toHaveLength(0);
  });
  it('이미 completed 면 update 를 다시 부르지 않고 alreadyCompleted:true', async () => {
    state.current = { id: 't1', library_book_id: null, chapter_idx: null, status: 'completed' };
    const r = await completeChapter('t1');
    expect(r).toEqual({ ok: true, alreadyCompleted: true, nextChapterTextId: null, bookCompleted: false });
    expect(updates()).toHaveLength(0);
  });
});

describe('completeChapter — [3] 도서 챕터', () => {
  it.each([true, false])('다음 extracted 장을 건너뛰지 않는다 — 그 뒤 미시작 장 %s', async (hasLaterChapter) => {
    state.current = { id: 'c1', library_book_id: 'b1', chapter_idx: 1, status: 'in_progress' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'in_progress' },
      { id: 'c2', chapter_idx: 2, status: 'extracted' },
      ...(hasLaterChapter ? [{ id: 'c3', chapter_idx: 3, status: 'not_started' }] : []),
    ];
    expect(await completeChapter('c1')).toEqual({
      ok: true, alreadyCompleted: false, nextChapterTextId: 'c2', bookCompleted: false,
    });
    expect(updates()).toHaveLength(1);
    expect(updates()[0].payload).toMatchObject({ status: 'completed', progress_percent: 100 });
    expect(eqArgs(updates()[0])).toEqual([['id', 'c1'], ['user_id', USER.id]]);
  });

  it.each(['not_started', 'in_progress', 'extracted'])('완료·보관 상태를 제외하고 기존 장 순서의 %s 장을 선택한다', async (status) => {
    state.current = { id: 'c1', library_book_id: 'b1', chapter_idx: 1, status: 'completed' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'completed' },
      { id: 'c2', chapter_idx: 2, status: 'completed' },
      { id: 'c3', chapter_idx: 3, status: 'conquered' },
      { id: 'c4', chapter_idx: 4, status: 'archived' },
      { id: 'c5', chapter_idx: 5, status },
      { id: 'c6', chapter_idx: 6, status: 'in_progress' },
    ];
    expect(await completeChapter('c1')).toEqual({
      ok: true, alreadyCompleted: true, nextChapterTextId: 'c5', bookCompleted: false,
    });
    expect(updates()).toHaveLength(0);
  });

  it('완료한 현재 extracted 장은 다시 선택하지 않고 완료 기록은 한 번만 쓴다', async () => {
    state.current = { id: 'c1', library_book_id: 'b1', chapter_idx: 1, status: 'extracted' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'extracted' },
      { id: 'c2', chapter_idx: 2, status: 'not_started' },
    ];
    expect(await completeChapter('c1')).toEqual({
      ok: true, alreadyCompleted: false, nextChapterTextId: 'c2', bookCompleted: false,
    });
    expect(updates()).toHaveLength(1);
    expect(eqArgs(state.queries.at(-1)!)).toEqual([['user_id', USER.id], ['library_book_id', 'b1']]);
  });

  it('다른 장이 완료·보관 상태뿐이면 다음 장을 만들지 않고 완료 산입도 바꾸지 않는다', async () => {
    state.current = { id: 'c1', library_book_id: 'b1', chapter_idx: 1, status: 'completed' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'completed' },
      { id: 'c2', chapter_idx: 2, status: 'conquered' },
      { id: 'c3', chapter_idx: 3, status: 'archived' },
    ];
    expect(await completeChapter('c1')).toEqual({
      ok: true, alreadyCompleted: true, nextChapterTextId: null, bookCompleted: false,
    });
    expect(updates()).toHaveLength(0);
  });

  it('다음 미완료 챕터 id 를 돌려주고 남은 챕터가 있으면 bookCompleted:false', async () => {
    state.current = { id: 'c2', library_book_id: 'b1', chapter_idx: 2, status: 'in_progress' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'completed' },
      { id: 'c2', chapter_idx: 2, status: 'in_progress' },
      { id: 'c3', chapter_idx: 3, status: 'not_started' },
    ];
    const r = await completeChapter('c2');
    expect(r).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: 'c3', bookCompleted: false });
    const sib = state.queries[state.queries.length - 1];
    expect(eqArgs(sib)).toEqual([
      ['user_id', USER.id],
      ['library_book_id', 'b1'],
    ]);
    expect(sib.calls.find((c) => c.method === 'order')?.args).toEqual([
      'chapter_idx',
      { ascending: true },
    ]);
  });

  it('형제 목록의 자기 status 가 아직 낡아도 마지막 챕터면 bookCompleted:true', async () => {
    state.current = { id: 'c3', library_book_id: 'b1', chapter_idx: 3, status: 'in_progress' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'completed' },
      { id: 'c2', chapter_idx: 2, status: 'completed' },
      { id: 'c3', chapter_idx: 3, status: 'in_progress' },
    ];
    expect(await completeChapter('c3')).toEqual({
      ok: true,
      alreadyCompleted: false,
      nextChapterTextId: null,
      bookCompleted: true,
    });
  });

  it('다른 장이 conquered(정복) 뿐인 마지막 장을 완료하면 bookCompleted:true — 정복한 장을 미완료로 세지 않는다', async () => {
    state.current = { id: 'c3', library_book_id: 'b1', chapter_idx: 3, status: 'in_progress' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'conquered' },
      { id: 'c2', chapter_idx: 2, status: 'completed' },
      { id: 'c3', chapter_idx: 3, status: 'in_progress' },
    ];
    expect(await completeChapter('c3')).toEqual({
      ok: true,
      alreadyCompleted: false,
      nextChapterTextId: null,
      bookCompleted: true,
    });
    expect(updates()).toHaveLength(1);
  });

  it('extracted(단어 추출) 장은 읽기 완료가 아니라 도서 완료로 세지 않는다', async () => {
    state.current = { id: 'c2', library_book_id: 'b1', chapter_idx: 2, status: 'in_progress' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'extracted' },
      { id: 'c2', chapter_idx: 2, status: 'in_progress' },
    ];
    expect(await completeChapter('c2')).toEqual({
      ok: true,
      alreadyCompleted: false,
      nextChapterTextId: 'c1',
      bookCompleted: false,
    });
  });

  it('이미 완료한 챕터를 다시 열어도 앞쪽 미완료 챕터를 다음으로 준다', async () => {
    state.current = { id: 'c3', library_book_id: 'b1', chapter_idx: 3, status: 'completed' };
    state.siblings = [
      { id: 'c1', chapter_idx: 1, status: 'not_started' },
      { id: 'c2', chapter_idx: 2, status: 'completed' },
      { id: 'c3', chapter_idx: 3, status: 'completed' },
    ];
    expect(await completeChapter('c3')).toEqual({
      ok: true,
      alreadyCompleted: true,
      nextChapterTextId: 'c1',
      bookCompleted: false,
    });
    expect(updates()).toHaveLength(0);
  });

  it('형제 챕터 조회 실패면 완료 기록(ok)은 유지하되 bookCompleted:false · next null (T-0012)', async () => {
    state.current = { id: 'c2', library_book_id: 'b1', chapter_idx: 2, status: 'in_progress' };
    state.siblingsError = { message: 'siblings boom' };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await completeChapter('c2')).toEqual({
      ok: true,
      alreadyCompleted: false,
      nextChapterTextId: null,
      bookCompleted: false,
    });
    expect(updates()).toHaveLength(1);
  });
});


describe('user book completion continuity', () => {
  it('two-chapter user group returns the next owned chapter', async () => {
    state.current = { id: 'g1', library_book_id: null, user_book_group_id: 'group-1', chapter_idx: 1, status: 'in_progress' };
    state.siblings = [{ id: 'g1', chapter_idx: 1, status: 'in_progress' }, { id: 'g2', chapter_idx: 2, status: 'not_started' }];
    expect(await completeChapter('g1')).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: 'g2', bookCompleted: false });
    expect(eqArgs(state.queries.at(-1)!)).toEqual([['user_id', USER.id], ['user_book_group_id', 'group-1']]);
  });
  it('final user group chapter reports completion', async () => {
    state.current = { id: 'g2', library_book_id: null, user_book_group_id: 'group-1', chapter_idx: 2, status: 'in_progress' };
    state.siblings = [{ id: 'g1', chapter_idx: 1, status: 'completed' }, { id: 'g2', chapter_idx: 2, status: 'in_progress' }];
    expect(await completeChapter('g2')).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: null, bookCompleted: true });
  });
});


describe('completion continuity failure and scope boundaries', () => {
  const current = { id: 'g1', library_book_id: null, user_book_group_id: 'group-1', chapter_idx: 1, status: 'in_progress' };
  const siblings = [{ id: 'g1', chapter_idx: 1, status: 'in_progress' }, { id: 'g2', chapter_idx: 2, status: 'not_started' }];
  it('captures primitive owner before awaits and scopes current, update and group reads exactly', async () => {
    state.current = { ...current }; state.siblings = siblings;
    state.onCurrentRead = () => { if (state.user) state.user.id = 'other-user'; };
    expect((await completeChapter('g1')).nextChapterTextId).toBe('g2');
    for (const q of state.queries) expect(eqArgs(q)).toContainEqual(['user_id', USER.id]);
    const query = state.queries.at(-1)!;
    expect(eqArgs(query)).toEqual([['user_id', USER.id], ['user_book_group_id', 'group-1']]);
    expect(query.calls.find(c => c.method === 'select')?.args).toEqual(['id, chapter_idx, status']);
    expect(query.calls.find(c => c.method === 'order')?.args).toEqual(['chapter_idx', { ascending: true }]);
    expect(state.queries[0].calls.find(c => c.method === 'select')?.args).toEqual(['id, library_book_id, user_book_group_id, chapter_idx, status']);
  });
  it('library book takes precedence when both IDs exist', async () => {
    state.current = { ...current, library_book_id: 'library-1' }; state.siblings = siblings;
    expect((await completeChapter('g1')).nextChapterTextId).toBe('g2');
    expect(eqArgs(state.queries.at(-1)!)).toEqual([['user_id', USER.id], ['library_book_id', 'library-1']]);
  });
  it('already-completed group is idempotent and still finds unfinished sibling', async () => {
    state.current = { ...current, status: 'completed' }; state.siblings = siblings;
    for (let i = 0; i < 2; i++) expect(await completeChapter('g1')).toEqual({ ok: true, alreadyCompleted: true, nextChapterTextId: 'g2', bookCompleted: false });
    expect(updates()).toHaveLength(0);
  });
  it('Auth error with nonnull user does not read or write texts', async () => {
    state.current = { ...current }; state.authError = { message: 'auth failure' };
    expect(await completeChapter('g1')).toEqual(FAIL); expect(state.queries).toHaveLength(0);
  });
  it('current lookup error with nonnull row cannot write or navigate', async () => {
    state.current = { ...current }; state.currentError = { message: 'lookup failure' };
    expect(await completeChapter('g1')).toEqual(FAIL); expect(updates()).toHaveLength(0); expect(state.queries).toHaveLength(1);
  });
  it.each([null, [], [{ id: 'g2', chapter_idx: 2, status: 'not_started' }]])('unknown sibling coverage %j cannot invent navigation or completion', async rows => {
    state.current = { ...current }; state.siblings = rows;
    expect(await completeChapter('g1')).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: null, bookCompleted: false });
    expect(updates()).toHaveLength(1);
  });
  it('nonnull sibling data plus error preserves save but cannot navigate', async () => {
    state.current = { ...current }; state.siblings = siblings; state.siblingsError = { message: 'unconfirmed' };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await completeChapter('g1')).toEqual({ ok: true, alreadyCompleted: false, nextChapterTextId: null, bookCompleted: false });
    expect(updates()).toHaveLength(1);
  });
});
