# LCP 소싱 P2 — 권리 게이트 영향 측정 (2026-12-04)

> 설계 [lcp-sourcing-request.md §5.2 · §8 P2](./lcp-sourcing-request.md) · SQL 초안 [lcp-sourcing-p2-rights-gate.sql](./lcp-sourcing-p2-rights-gate.sql)(미적용).
> 측정은 vocaflow-dev `library_books` 전량에 대한 SELECT 만. 현재 published 는 **255권**(§8 의 「312권」은 낡은 수치).

## 규칙

- 현재 `lb_compute_kr_safe`: license 가 `%public domain%` · `PD%` · `CC%` 이면 true (NC/ND·사망연도 무관).
- 제안: CC0/CC BY → free · CC BY-SA → hold · NC/ND → restricted · PD → 사망연도 ≤1962 또는 사망+70 < 올해(now())면 free, 연도 없음 → unknown, 그 밖 → restricted · 라이선스 없음 → restricted.

## 결과 — 백필 전 (상태 × 분류, 현재 값 → 제안)

| status | 분류 | n | 현재 | 제안 |
|---|---|---:|---|---|
| published | CC BY/CC0 | 25 | true | free (유지) |
| published | PD + 사망 ≤1962 | 12 | true | free (유지) |
| published | **PD + 사망연도 없음** | **215** | true | **unknown (true→false)** |
| published | **CC BY-SA** | **3** | true | **hold (true→false)** |
| ready | PD + 사망연도 없음 | 73 | true | unknown |
| ready | PD + 사망 ≤1962 | 1 | true | free |
| curating | PD + 사망 ≤1962 | 3 / 1 | false / true | **false→true 3** · 유지 1 |
| curating | CC BY-SA | 1 | true | hold |
| archived | PD + 사망연도 없음 / ≤1962 | 82 / 1 | true | unknown / free |
| failed | PD + 사망연도 없음 | 1 | true | unknown |

- 전체 true→false: **373**(사망연도 없음 371 · SA 4). 사망 1963 이후(within 70y) **0**, NC **0**, ND **0** — 지금 DB 에 사망연도가 채워진 행은 25행뿐이라 이 열들이 0 이다.
- false→true: **3**(curating — Little Women, Japanese Fairy Tales, The Worm Ouroboros. 현재 false 인 이유는 license 문구가 PD 로 시작하지 않는 자유 서술이라서. 제안 규칙의 `%public domain%` 도 같은 문구를 잡는다).
- 근본 원인: `standard_ebooks` 373행 중 371행이 `author_death_year` 미입력. **게이트를 바꾸기 전에 사망연도 백필이 먼저다.**

## 백필 뒤 재측정 (2026-12-04, 사망연도 드레인 `scripts/lcp/death-year` 적용 후)

> 드레인: Wikidata P570 → Open Library 저자 기록, 동명이인은 대표작(P800)·작가 직업·위키 문서 수로 구분. 대상 373행 → **344행 채움**, 15행은 근거(번역자 등)만 기록, 27행 미확정. 근거 URL 은 각 행 `curation_metadata.death_year_evidence`.
> 미확정 사유(행): 동명이인 미해소 9 · 필명 5 · 익명/저자 없음 4 · Wikidata 인물 불일치 3 · P570 없음 3 · 검색 결과 없음 2 · 사망연도 상충 1.

| status | 분류 | 백필 전 | 백필 후 | 제안 규칙 결과 |
|---|---|---:|---:|---|
| published | CC BY/CC0 | 25 | 25 | free |
| published | PD + 사망 ≤1962 또는 만료 | 12 | **185** | free |
| published | **PD + 사망 1963 이후(KR 보호기간 내)** | 0 | **30** | **restricted** → [목록](./lcp-sourcing-p2-kr-restricted.md) |
| published | PD + 사망연도 없음 | 215 | **15** | unknown |
| published | CC BY-SA | 3 | 3 | hold |
| ready | PD 만료 / 보호기간 내 / 없음 | 4 / 0 / 73 | 58 / **9** / 7 | free / restricted / unknown |
| curating | PD 만료 · CC BY-SA | 4 · 1 | 4 · 1 | free · hold |
| archived | PD 만료 / 보호기간 내 / 없음 | 1 / 0 / 82 | 66 / 12 / 5 | |
| failed | PD 만료 / 없음 | 0 / 1 | 1 / 0 | |

- 측정 사이 ready 3권이 published 로 올라갔다(P2 1번 예시 3권 발행, 다른 작업) — published 255→258, ready 77→74.
- published true→false(제안 규칙 적용 시): **48** = 보호기간 내 30 · 사망연도 없음 15 · SA 3 (백필 전 218).
- 번역자: SE 경로 기여자로 확인된 발행본 24권은 번역자 사망연도 최댓값 1961 — 번역자 때문에 보호기간 내인 발행본은 **0**. 번역자 미확정 발행본 4권(The Golden Ass — William Adlington P570 없음 · The Three Musketeers — William Robson 동명이인 · The Decameron — John Payne 동명이인 · The Proposal — 번역자 정보 없음). SE 가 아닌 소스의 번역서는 번역자 메타가 없어 이 드레인이 잡지 못한다.
- 사망연도 없음 발행본 15권: Carolyn Keene(1)·Franklin W. Dixon(3) 필명 · Samuel Butler(3, 동명이인) · Maurice Leblanc(2, 동명이인) · Homer · Plato(고대, P570 없음) · J. P. Jacobsen · Ethel Voynich · Ronald A. Knox(Wikidata 라벨 불일치) · Robert Derby Holmes(검색 없음). 측정자 일반 지식상 필명 둘(Stratemeyer Syndicate 대필자 일부는 1963 이후 사망) 외에는 만료로 보이나 DB 근거가 아니므로 수동 확인 대상.

## (백필 전) 발행본 뒤집힘 목록 (published 218권)

**CC BY-SA → hold (3)**: Do Not Feed The Troll! (Ryan P. Cartwright) · SCP-1730 — What Happened to Site-13? (djkaktus) · There Is No Antimemetics Division (qntm).

**PD + 사망연도 없음 → unknown (215권, 저자 165명)** — 아래 ⚠ 는 측정자 일반 지식상 **1963 이후 사망으로 보여 KR 보호기간 내일 가능성이 높은** 저자(DB 근거 아님, 백필로 확인 필요):

- ⚠ Agatha Christie(4: The Big Four · The Murder of Roger Ackroyd · The Murder on the Links · The Mysterious Affair at Styles) · ⚠ P. G. Wodehouse(6: Mike · Piccadilly Jim · Psmith in the City · The Head of Kay's · The Pothunters · The White Feather) · ⚠ T. S. Eliot(Poetry) · ⚠ Philip K. Dick(Short Fiction) · ⚠ Fritz Leiber(The Big Time) · ⚠ Andre Norton(Ralestone Luck · Star Born) · ⚠ Robert Sheckley(Short Fiction) · ⚠ Tom Godwin(The Survivors) · ⚠ H. Beam Piper(Four-Day Planet · Little Fuzzy) · ⚠ E. E. Smith(Triplanetary) · ⚠ Frank Belknap Long(Short Fiction) · ⚠ Anita Loos(Gentlemen Prefer Blondes) · ⚠ Hope Mirrlees(Lud-in-the-Mist) · ⚠ George Schuyler(Black No More) · ⚠ William Gerhardie(Futility) · ⚠ Anthony Berkeley(The Poisoned Chocolates Case) — **약 31권**.
- ⚠ 필명(실제 집필자 확인 필요): Carolyn Keene(The Bungalow Mystery) · Franklin W. Dixon(3: Hunting for Hidden Gold · The Mystery of Cabin Island · The Secret of the Old Mill).
- 번역서(원작 비영어, 번역자 사망연도 필요 — 열 없음): Dumas · Apuleius · Cicero · Zola · Salten(Bambi) · Pessoa · Nietzsche · Dostoevsky · Boccaccio · Sienkiewicz · Homer · Balzac(3) · Turgenev · Jacobsen · Grimm · Tolstoy · Wittgenstein · Leblanc(2) · Cervantes · Gogol · Plato · Descartes · Lagerlöf · Hugo(2) · Pedro Carolino(포르투갈어 회화집) — 약 30권.
- 나머지는 대부분 1962 이전 사망이 분명한 고전(Shakespeare 20 · Austen · Dickens · Hardy 3 · Twain · Wilde 4 · Montgomery 3 · Nesbit 3 · Milne 3(1956) · Woolf 3(1941) 등)으로, 사망연도만 채우면 free 로 돌아올 것이다.

전체 215권 목록은 아래 질의 ②로 재현한다(저자별 묶음).

## 한계

- `language` 가 전 행 `en` 이고 번역자 열이 없어 **번역서를 DB 로 판별할 수 없다**(`curation_metadata`/제목/저자에 「translat」 단서 28행 — 확정 아님). 번역자 규칙은 열 추가 전까지 수동 검토.
- 공저(「Susan Glaspell; George Cram Cook」)는 `author_death_year` 하나로 저장 — 마지막 사망자 기준인지 확인 필요(현재 1948, 둘 다 만료라 영향 없음).
- 삽화가 권리는 측정하지 않았다.

## 권고 순서

1. ~~`author_death_year` 백필~~ — 2026-12-04 완료(344/373, 위 재측정).
2. 백필 뒤 이 측정을 다시 돌려 restricted 로 바뀌는 발행본(⚠ 약 31권+필명)을 사용자 판단 목록으로 올린다.
3. 그다음 SQL 초안 적용(기존 published 는 내리지 않고 `library_books_rights_review` 뷰로 검토, 새 발행 전이만 차단). 적용 직후에는 ready 74권 중 73권이 사망연도 없이는 발행 불가가 된다 — 1번이 선행 조건인 이유.

## 질의

```sql
-- ① 분류 집계
with b as (
 select status, copyright_safe_in_kr cur,
 case
  when license is null then 'no_license'
  when license ~* '^cc' and license ~* 'nc' then 'NC'
  when license ~* '^cc' and license ~* 'nd' then 'ND'
  when license ~* '^cc' and license ~* 'sa' then 'SA'
  when license ~* '^cc' then 'cc_ok'
  when license ilike '%public domain%' or license ilike 'PD%' then
    case when author_death_year is null then 'pd_death_null'
         when author_death_year <= 1962 or author_death_year+70 < extract(year from now()) then 'pd_ok'
         else 'pd_within70' end
  else 'other' end cls
 from library_books)
select status, cls, cur, count(*) from b group by 1,2,3 order by 1,2,3;

-- ② 발행본 사망연도 없음 목록
select coalesce(author,'(null)') author, count(*) n, string_agg(title, ' | ' order by title) titles
from library_books
where status='published' and author_death_year is null
  and (license ilike '%public domain%' or license ilike 'PD%')
group by 1 order by 1;
```
