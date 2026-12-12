-- supabase/migrations/20261205265000_coverage_cap_cefrj.sql
-- 승인 대기 — 적용하지 않음. 판정 「자를 더 구부리지 않는다」 1 (docs/proposals/segment-design.inbox.md).
-- 커버리지 계산에서만 계산용 칸 = min(v_level, 상한). shared_dictionary.v_level 은 바꾸지 않는다.
--   상한 1) CEFR-J 목록(shared_dictionary.cefrj_wordlist_band) A1→2 · A2→3 (자동 분류 cefr_level 은 쓰지 않음)
--   상한 2) kid_core 독립 목록 371어(Dolch 289 + 분산 빈도 82 · scripts/segment/kid-core/kid-core.candidates.json) → 층 0/1/2
--   dictionary_kid_core 의 picture_book_audit · v0_fill_report 행과 hand_picked 는 쓰지 않는다(독립 목록이 그 표에 없음).
-- 전후 측정: scripts/segment/cefrj-cap/report.md
-- 되돌리기: 백업표 _readable_backup_20261205 에서 lexical_coverage 를 되쓰고(트리거가 두 칸을 다시 계산) 아래 두 함수를 이전 정의로 되돌린다.

-- (a) 백업
create table if not exists public._readable_backup_20261205 (
  id uuid not null, kind text not null, lexical_coverage jsonb, readable_from_v smallint, comfortable_from_v smallint,
  backed_up_at timestamptz not null default now(), primary key (kind, id)
);
alter table public._readable_backup_20261205 enable row level security;
insert into public._readable_backup_20261205 (id, kind, lexical_coverage, readable_from_v, comfortable_from_v)
  select id, 'book', lexical_coverage, readable_from_v, comfortable_from_v from public.library_books where lexical_coverage is not null
  on conflict do nothing;
insert into public._readable_backup_20261205 (id, kind, lexical_coverage, readable_from_v, comfortable_from_v)
  select id, 'article', lexical_coverage, readable_from_v, comfortable_from_v from public.library_articles where lexical_coverage is not null
  on conflict do nothing;

-- 독립 목록(계산 전용)
create table if not exists public.coverage_kid_core_independent (
  word text primary key, tier smallint not null check (tier between 0 and 2),
  source text not null default 'kid_core_independent_20261205'
);
alter table public.coverage_kid_core_independent enable row level security;
insert into public.coverage_kid_core_independent (word, tier) values ('a',0),('about',0),('after',0),('again',0),('all',0),('always',0),('am',0),('an',0),('and',0),('any',0),('apple',0),('are',0),('around',0),('as',0),('ask',0),('at',0),('away',0),('baby',0),('back',0),('ball',0),('be',0),('bear',0),('because',0),('bed',0),('been',0),('before',0),('bell',0),('best',0),('better',0),('big',0),('bird',0),('birthday',0),('black',0),('blue',0),('boat',0),('both',0),('box',0),('boy',0),('bread',0),('bring',0),('brother',0),('brown',0),('but',0),('buy',0),('by',0),('cake',0),('call',0),('can',0),('car',0),('carry',0),('cat',0),('chair',0),('chicken',0),('child',0),('clean',0),('coat',0),('cold',0),('come',0),('corn',0),('could',0),('cow',0),('cut',0),('day',0),('did',0),('do',0),('does',0),('dog',0),('doll',0),('done',0),('door',0),('down',0),('draw',0),('drink',0),('duck',0),('eat',0),('egg',0),('eight',0),('every',0),('eye',0),('fall',0),('far',0),('farm',0),('farmer',0),('fast',0),('father',0),('find',0),('fire',0),('first',0),('fish',0),('five',0),('floor',0),('flower',0),('fly',0),('foot',0),('for',0),('four',0),('from',0),('full',0),('funny',0),('game',0),('garden',0),('gave',0),('get',0),('girl',0),('give',0),('go',0),('goes',0),('good',0),('goodbye',0),('grass',0),('green',0),('ground',0),('grow',0),('had',0),('hand',0),('has',0),('have',0),('he',0),('head',0),('help',0),('here',0),('hill',0),('hold',0),('home',0),('horse',0),('hot',0),('house',0),('how',0),('hurt',0),('i',0),('if',0),('in',0),('into',0),('is',0),('it',0),('jump',0),('just',0),('keep',0),('kind',0),('kitty',0),('know',0),('laugh',0),('leg',0),('let',0),('letter',0),('light',0),('like',0),('little',0),('live',0),('long',0),('look',0),('make',0),('man',0),('many',0),('may',0),('milk',0),('money',0),('morning',0),('mother',0),('much',0),('must',0),('myself',0),('name',0),('nest',0),('never',0),('new',0),('night',0),('no',0),('not',0),('now',0),('of',0),('off',0),('old',0),('on',0),('once',0),('one',0),('only',0),('open',0),('or',0),('out',0),('over',0),('own',0),('paper',0),('party',0),('pick',0),('picture',0),('pig',0),('play',0),('please',0),('pretty',0),('pull',0),('put',0),('rabbit',0),('rain',0),('read',0),('red',0),('ride',0),('right',0),('ring',0),('robin',0),('round',0),('run',0),('saw',0),('say',0),('school',0),('see',0),('seed',0),('seven',0),('shall',0),('she',0),('sheep',0),('shoe',0),('show',0),('sing',0),('sister',0),('sit',0),('six',0),('sleep',0),('small',0),('snow',0),('so',0),('some',0),('song',0),('soon',0),('squirrel',0),('start',0),('stick',0),('stop',0),('street',0),('sun',0),('table',0),('take',0),('tell',0),('ten',0),('thank',0),('that',0),('the',0),('then',0),('there',0),('they',0),('thing',0),('think',0),('this',0),('three',0),('time',0),('to',0),('today',0),('together',0),('too',0),('top',0),('toy',0),('tree',0),('try',0),('two',0),('under',0),('up',0),('upon',0),('use',0),('very',0),('walk',0),('want',0),('warm',0),('was',0),('wash',0),('watch',0),('water',0),('way',0),('we',0),('well',0),('were',0),('what',0),('when',0),('where',0),('which',0),('white',0),('who',0),('why',0),('will',0),('wind',0),('window',0),('wish',0),('with',0),('wood',0),('work',0),('would',0),('write',0),('yellow',0),('yes',0),('you',0),('air',1),('book',1),('bus',1),('busy',1),('clever',1),('climb',1),('family',1),('friend',1),('fun',1),('happy',1),('join',1),('leave',1),('love',1),('mango',1),('medicine',1),('need',1),('oh',1),('outside',1),('sky',1),('tired',1),('village',1),('wing',1),('wrong',1),('allow',2),('angry',2),('arm',2),('brave',2),('building',2),('butterfly',2),('change',2),('choose',2),('city',2),('class',2),('count',2),('cry',2),('different',2),('disappear',2),('dry',2),('easy',2),('explore',2),('face',2),('feel',2),('follow',2),('food',2),('forest',2),('furry',2),('giggle',2),('grumpy',2),('hard',2),('healthy',2),('hear',2),('hide',2),('high',2),('hug',2),('idea',2),('journey',2),('lunch',2),('miss',2),('near',2),('nose',2),('park',2),('pass',2),('place',2),('reason',2),('room',2),('said',2),('set',2),('share',2),('shop',2),('short',2),('slide',2),('smile',2),('stay',2),('stomach',2),('story',2),('strong',2),('sweet',2),('talk',2),('tiger',2),('truck',2),('visit',2),('worry',2)
on conflict (word) do update set tier = excluded.tier;

-- 계산용 칸
create or replace function public.coverage_calc_v(p_word text, p_v smallint, p_band text)
returns smallint language sql stable set search_path to 'public' as $$
  select least(p_v,
               case p_band when 'A1' then 2 when 'A2' then 3 end,
               (select k.tier from coverage_kid_core_independent k where k.word = p_word))::smallint
$$;

-- (b) 도서
CREATE OR REPLACE FUNCTION public.compute_book_coverage(p_book_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_cov jsonb;
BEGIN
  WITH toks AS (
    SELECT v.frequency_in_book::numeric AS f, coverage_calc_v(sd.word, sd.v_level, sd.cefrj_wordlist_band) AS vl
    FROM library_book_vocabularies v
    JOIN shared_dictionary sd ON sd.word = v.lemma
    WHERE v.library_book_id = p_book_id
      AND v.lemma IS NOT NULL AND sd.v_level IS NOT NULL
  )
  SELECT jsonb_object_agg(g::text, pct) INTO v_cov FROM (
    SELECT g,
      round(100.0 * coalesce(sum(f) FILTER (WHERE vl <= g), 0) / nullif(sum(f), 0), 1) AS pct
    FROM toks CROSS JOIN generate_series(1, 10) AS g
    GROUP BY g
  ) x;
  UPDATE library_books SET lexical_coverage = v_cov WHERE id = p_book_id;
END $function$;

-- (b) 글 (compute_article_coverage 가 부르는 함수)
CREATE OR REPLACE FUNCTION public.article_coverage_from_words(p_words text[], p_freqs integer[])
 RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
  with w as (
    select lower(trim(x)) as word, f::numeric as f
    from unnest(p_words, p_freqs) as u(x, f)
  ),
  r as (
    select w.f, coalesce(
      (select coverage_calc_v(d.word, d.v_level, d.cefrj_wordlist_band) from shared_dictionary d
        where d.word = w.word and d.v_level is not null and d.classified_by is not null
          and d.meaning_ko is not null and length(d.meaning_ko) > 0),
      (select coverage_calc_v(id2.word, id2.v_level, id2.cefrj_wordlist_band) from unnest(en_inflection_bases(w.word)) cand(c)
         join shared_dictionary id2 on id2.word = cand.c
        where id2.v_level is not null and id2.classified_by is not null
          and id2.meaning_ko is not null and length(id2.meaning_ko) > 0
          and en_negation_preserved(w.word, id2.word)
          and coalesce(id2.word_register, 'standard') <> 'abbreviation'
        order by id2.frequency_rank nulls last, length(id2.word) desc, id2.word
        limit 1)
    ) as v
    from w
  ),
  h as (select v, sum(f) as n from r where v is not null group by v),
  t as (select sum(n) as total from h)
  select jsonb_object_agg(g::text,
           round(100.0 * coalesce((select sum(n) from h where h.v <= g), 0) / t.total, 1))
  from t cross join generate_series(1, 10) g
  where t.total > 0
$function$;

-- (c) 재계산 — 어휘 자료가 있는 모든 도서·글. readable_from_v · comfortable_from_v 는 트리거가 채운다.
do $$
declare r record;
begin
  for r in select id from public.library_books where lexical_coverage is not null loop
    perform public.compute_book_coverage(r.id);
  end loop;
  for r in select id from public.library_articles where lexical_coverage is not null loop
    perform public.compute_article_coverage(r.id);
  end loop;
end $$;
