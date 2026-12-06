# HathiTrust 641행의 기존 본문 경로 대조 — 2026-12-06

`library_seed_catalog` 18,321행과 `library_books` 457행의 서지·출처·권리 메타데이터를 읽어 HathiTrust 원본 641행 전부를 대조했다. HathiTrust의 권리 pass는 0이며 모든 원본의 `body_source=null`을 유지했다. DB·기존 파일 변경, 본문 열 조회, 외부 HTTP 요청은 하지 않았다.

| 결과 | HathiTrust 작품 수 |
|---|---:|
| 기존 지원 수집 경로와 대상 판본의 권리 pass 확인 | 13 |
| 동일 서지이나 대상 판본 권리 hold/reject | 7 |
| 현재 저장된 서지에서 식별된 적격 경로 없음 | 621 |
| 합계 | 641 |

13작품에 대응하는 경로는 15판본이다. 이 중 3작품은 published 보유, 2작품은 archived 보유이며 미보유는 8작품이다. archived의 복구나 보유 작품 재수집은 수행하지 않았다.

15판본의 지역 조건은 global 13개, **kr_only 2개**다. Golden Peacock(`faded_page:20260105`)와 The Kingdom in the Sky(`faded_page:20251211`)는 한국 전용이며 미국에서는 보호 중이라는 기존 판정을 그대로 보존한다.

| HathiTrust source_id | 작품 | 기존 지원 경로 | 보유 |
|---|---|---|---|
| 006058694 | Ethan Frome | standard_ebooks:edith-wharton/ethan-frome | archived |
| 102087014 | Mosquitoes | faded_page:20191201 | 미보유 |
| 008521292 | Three Lives | standard_ebooks:gertrude-stein/three-lives | 미보유 |
| 001113480 | The House at Pooh Corner | standard_ebooks:a-a-milne/the-house-at-pooh-corner · faded_page:20250118 | published |
| 001113138 | Death Comes for the Archbishop | standard_ebooks:willa-cather/death-comes-for-the-archbishop | published |
| 004493697 | The Power-House | faded_page:20201109 | 미보유 |
| 100217333 | The Dark Forest | standard_ebooks:hugh-walpole/the-dark-forest | 미보유 |
| 000387980 | Golden Peacock | faded_page:20260105 | 미보유 |
| 004544797 | Memoirs of a Midget | standard_ebooks:walter-de-la-mare/memoirs-of-a-midget | 미보유 |
| 006060766 | The Return of Don Quixote | faded_page:20240115 | 미보유 |
| 001417659 | The Age of Innocence | standard_ebooks:edith-wharton/the-age-of-innocence | published |
| 000281831 | The Kingdom in the Sky | faded_page:20251211 | 미보유 |
| 000005193 | Whose Body? | standard_ebooks:dorothy-l-sayers/whose-body · faded_page:20080401 | archived |

권리 때문에 제외한 7작품은 The Great Days, Cup of Gold, A High Wind in Jamaica, London Pride, The Girl Who Sat by the Ashes, The Mother, The Candle’s Glory다. 세부 판정과 근거 URL은 `all-641.json`의 각 대상 판본 `rights`에 보존했다.

판정은 출처가 붙은 식별자와 기존 work.alternates, 제목+저자, 명시된 대체 표제, 현재 `WORK_ALIASES`를 대조했다. 출처가 다른 숫자 ID를 같은 것으로 취급하지 않는다. HathiTrust/OCLC 식별자를 인용하는 다른 목록 행은 없었다. 제목의 대소문자·구두점·인용된 저자·명시된 서지 부제를 정규화하되 볼륨 충돌은 합치지 않았다. 저자의 이름/이니셜과 성을 함께 확인했다.

동명 작품의 저자가 다른 14쌍을 전부 확인해 제외했다(`identity-conflicts.json`). 예를 들어 Ruth Stephan의 The Flight와 Walter White의 Flight, Philip Barry의 War in Heaven과 Charles Williams의 동명 소설은 서로 다르다. 같은 저자에서 낱말 겹침이 있는 느슨한 제안도 전체 10행/32쌍을 눈으로 확인했으며 모두 다른 작품이었다(`alias-review.json`). 이 제안은 확정 후보에 자동 반영하지 않는다.

`candidates.json`은 **현재 메타데이터의 대상 판본 권리 pass + 영어 + 기존 지원 어댑터**를 충족하는 경로 후보만 담는다. 본문을 가져오거나 현재 URL의 응답을 확인한 결과는 아니다. 대상 판본의 권리·지역 조건은 HathiTrust 원본에 전이되지 않는다. 원본을 pass로 바꾸거나 본문 경로를 연결한 것은 없다. 621행의 결론도 현재 저장된 메타데이터 범위이며, 외부 전체 도서관에 본문이 없다는 뜻이 아니다.

재현: `snapshot.mjs`와 `books-snapshot.mjs`는 명시된 개발 DB에 SELECT만 하며 자체 폴더의 메타데이터 파일만 쓴다. 기존 스냅샷으로 `pnpm.cmd exec tsx scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/audit.mjs`를 실행하면 외부 요청 없이 같은 결과를 재생성한다. 원본·스냅샷 SHA-256과 세부 계수는 `report.json`에 있다. 두 DB 조회는 순차 실행이며 같은 트랜잭션의 스냅샷은 아니다.

검증: `node --test scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/core.test.mjs scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/audit.test.mjs`. 본문 수집·실환경 URL 검증은 요청 범위 밖으로 미실행했다.
