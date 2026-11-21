<!-- docs/lcp-story/MEMOIRS_OF_SHERLOCK_HOLMES_RIGHTS.md -->
# The Memoirs of Sherlock Holmes — 고정 원천·권리 자료 초안

작성 2026-11-19. 사용자 위임의 범위와 공개 1차 자료를 제작자가 기술적으로 기록한 **책 단위 초안**이다. 새로운 법률 결정, 사용자 편별 확인, 독립 콘텐츠 검수 승인, 사람·교사 검수나 학습자 시독 결과가 아니다. 이 자료 작성 작업자는 DB 쓰기·판본 제출·발행을 하지 않았다. 실제 원천별 권리 기록과 발행 결과는 담당 실행 단계의 영수증으로 확인한다.

## 위임과 대상 범위

근거는 `output/lcp-story-redesign-20261116/13_Codex_다음책_회상록.md`의 「권리」 절이다. 그 절은 사용자의 2026-11-19 04:28 위임과 검수 세션의 선정을 기록한다. DB 권리 기록에 사용할 근거 문구는 지시문 그대로 다음과 같다.

> 사용자의 2026-11-19 위임에 따라 검수 세션이 앞 책 상시 승인과 같은 조건으로 선택. AI가 기술적으로 기록. 사용자가 편별로 확인한 것은 아님.

- 저자: **Arthur Conan Doyle**. 같은 저자임은 고정 OPF의 `dc:creator`로 확인했다. 사망일 `1930-07-07`은 앞 책의 선정 조건이며, 이번에도 [미국 의회도서관 전거 JSON](https://id.loc.gov/authorities/names/n79082292.madsrdf_raw.json)을 원천 증거로 보존했다.
- 제공처: **Standard Ebooks**. [공식 책 페이지](https://standardebooks.org/ebooks/arthur-conan-doyle/the-memoirs-of-sherlock-holmes)가 같은 Git 저장소와 아래 고정 커밋을 연결한다.
- 용도: 고정 원천의 **영어 본문과 그 수준별 영어 판본**(`easy-b1`, `story-b2`) 제작·영어 독서 제공. 원어 영어, 본문 메타 언어 `en-US`, 번역자 `null`. OPF에서 번역자 역할 `trl`은 없다.
- 제외: 번역·삽화·표지·음성·서체·상표·로고·배포용 CSS·보증·제휴. 원작자와 고정 출처, 수준별 편집 사실을 구분해 표시한다. 책 메타 XHTML의 그림 참조를 보존한 것은 그림 파일이나 그림의 사용 권한을 제품에 포함한 것이 아니다.
- 앞 책의 DB 권리 행을 이 책에 그대로 붙이는 것이 아니다. 이 고정 출처의 각 원천에 위임 근거를 기술적으로 별도 기록한다. 범위가 달라지면 이 초안을 확대 적용하지 않는다.

## 고정한 판본

| 항목 | 값 |
|---|---|
| 작품집 | The Memoirs of Sherlock Holmes |
| 공식 저장소 | [standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes](https://github.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes) |
| 고정 Git revision | `c66ec0e4e37f65e71bab4600d496b77388bdbc51` |
| revision label | `se-git-c66ec0e4e37f65e71bab4600d496b77388bdbc51` |
| HEAD 확인 자료 | [공식 저장소 기본 브랜치 커밋 API](https://api.github.com/repos/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/commits?per_page=1), 현지 보존 `evidence/github-head-commit.json` |
| 파일 목록 증거 | [고정 tree API](https://api.github.com/repos/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/git/trees/c66ec0e4e37f65e71bab4600d496b77388bdbc51?recursive=1), `truncated=false` |
| 본문 구성 | 목차·OPF spine의 원래 순서가 일치하는 단편 **12편** |
| Cardboard Box | **포함**: `src/epub/text/the-cardboard-box.xhtml` |
| 추출 합계 | **2,188문단**, Story 표면 규칙 **95,405낱말**; 독자 수준·CEFR 계측이나 이해도 결과가 아님 |
| 인용 블록·목록 | blockquote 안의 **90문단**, 번호 목록의 **6문단**을 빠짐없이 포함 |
| 원천 파일 보존 | 텍스트 XHTML·목차·OPF·LICENSE 19개. raw 바이트와 SHA-256은 `capture-manifest.json`에 고정 |

지시문은 작품집에 `(1894)`를 붙이지만, [동일 revision colophon](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/src/epub/text/colophon.xhtml)은 출판 연도를 **1893**으로 적는다. 이 차이를 숨기거나 원문을 정정하지 않는다. 이 문서는 실제 사용 대상을 위 저장소·revision·12편 목차로 식별하며, 두 연도를 구별해 기록한다. 출판 연혁을 새로 확정하는 법률 판단은 하지 않는다.

## 원작·전사·편집 기여분의 근거 구분

| 구분 | 고정·공식 1차 자료 | 이 초안에서 기록하는 범위 |
|---|---|---|
| 저자 식별 | [LOC 전거](https://id.loc.gov/authorities/names/n79082292.madsrdf_raw.json), [고정 OPF](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/src/epub/content.opf) | 같은 저자·영어 원작이라는 선정 조건을 확인하는 자료다. 다른 저자·현대 번역자의 권리로 확대하지 않는다. |
| 전사 계보 | [고정 colophon](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/src/epub/text/colophon.xhtml) | SE 제작자는 David Grigg. 1997·2000년 전사와 Project Gutenberg 834, 디지털 스캔에 기초한다고 기록한다. 실제 사용하는 것은 아래에 고정한 SE 텍스트이며 다른 PG 판으로 교체하지 않는다. |
| 기반 원문과 미국 상태에 대한 출처의 주장 | [고정 LICENSE](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/LICENSE.md), [고정 Uncopyright](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/src/epub/text/uncopyright.xhtml) | 출처는 기반 원문·그림이 미국 퍼블릭 도메인이라고 믿는다고 밝히며, 미국 외 관할은 별도로 확인해야 한다고 구분한다. 이를 모든 나라·모든 자산의 일괄 허가로 바꾸지 않는다. |
| SE 기여분 | 같은 LICENSE·Uncopyright, [CC0 1.0 법률문](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en) | SE 제작자·기여자의 기여분에 대한 세계적 CC0 헌정과 기반 원작의 지위를 분리해 기록한다. CC0를 상표·제휴·보증이나 범위 밖 자산의 허가로 처리하지 않는다. |
| 기존 저자·기간 조사와 이번 실행 근거 | [앞 책 권리 자료](./RED_HEADED_LEAGUE_RIGHTS.md), 위 13번 지시문의 권리 위임 | 앞 책의 조사와 사용자 위임을 참조한다. 이번 작업자가 새로운 관할별 법률 결론을 내렸거나 사용자가 편별로 법률 확인을 했다고 기록하지 않는다. |

스냅숏의 출처 주장과 DB의 권리 결정을 구별한다. 원천 자료의 `claimed_by_source`와 실제 admin의 위임 근거 기술 기록을 혼동하지 않으며, 이 문서만으로 `confirmed`·검수 적격·증인·발행을 만들지 않는다. 원천 등록·정상 인증 계정의 권리 기록·독립 검수·검증 증명·별도 발행은 각각의 기존 계약을 따른다.

## 실제 목차와 파일

아래 순서는 [고정 목차](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-memoirs-of-sherlock-holmes/c66ec0e4e37f65e71bab4600d496b77388bdbc51/src/epub/toc.xhtml)의 본문 단편 순서이며 OPF spine과도 같다. The Reigate Squires로 알려진 작품의 이 원천 표제는 **The Reigate Puzzle**이다.

| 순서 | 원천 표제 | source_stem / XHTML 파일명 | 문단 |
|---:|---|---|---:|
| 1 | Silver Blaze | `silver-blaze.xhtml` | 233 |
| 2 | The Cardboard Box | `the-cardboard-box.xhtml` | 137 |
| 3 | The Yellow Face | `the-yellow-face.xhtml` | 152 |
| 4 | The Stockbroker’s Clerk | `the-stockbrokers-clerk.xhtml` | 191 |
| 5 | The Gloria Scott | `the-gloria-scott.xhtml` | 145 |
| 6 | The Musgrave Ritual | `the-musgrave-ritual.xhtml` | 137 |
| 7 | The Reigate Puzzle | `the-reigate-puzzle.xhtml` | 190 |
| 8 | The Crooked Man | `the-crooked-man.xhtml` | 128 |
| 9 | The Resident Patient | `the-resident-patient.xhtml` | 177 |
| 10 | The Greek Interpreter | `the-greek-interpreter.xhtml` | 180 |
| 11 | The Naval Treaty | `the-naval-treaty.xhtml` | 378 |
| 12 | The Final Problem | `the-final-problem.xhtml` | 140 |

`source_stem`은 위 파일명에서 `.xhtml`을 뺀 값이다. 제작 순서는 지시대로 Silver Blaze → Musgrave Ritual → Reigate Puzzle → Naval Treaty → Final Problem을 먼저 하고 나머지를 원래 목차 순서로 이어 간다. 원래 목차와 제작 우선순위는 `book-manifest.json`의 `original_toc_order`와 `production_priority_order`에 따로 남겼다. 이 기술 준비가 시리즈 배열을 DB에 기록한 것은 아니다.

## 원천 파일·해시·추출 검증

보존 폴더는 `work/lcp-story-redesign-20261116/memoirs-20261119/source-book/`다. 원문 전문과 raw 자료는 Git 문서에 복사하지 않는다.

- `fixed-revision/`: 고정 raw XHTML·TOC·OPF·LICENSE. 기존 파일이 다르면 덮어쓰지 않고 캡처 도구가 중단한다.
- `capture-manifest.json`: 고정 revision, 파일별 공식 raw URL·raw SHA-256·바이트 수.
- `book-manifest.json`: 원래 목차·제작 우선순위, 12편별 raw/정규화 본문 SHA-256·문단 수·추출 파일 경로.
- `stories/<source_stem>/extracted.json`: `title`, `filename`, `source_stem`, `fixed_revision`, `source_url`, `raw_sha256`, `normalized_body_sha256`, `paragraphs[]`와 UTF-16 반열린 범위·인용 블록/목록 메타.
- `stories/<source_stem>/source.body.txt`: 같은 문단을 빈 줄 하나로 잇는 정규화 전문. 맨 끝에 원천에 없던 줄바꿈을 붙이지 않는다.
- `evidence/`: 공식 책 페이지, LOC 전거, CC0 법률문 및 다운로드 URL·SHA-256·크기 영수증. 최초 HEAD 응답과 고정 tree도 보존한다.

추출은 각 `article#<source_stem>`의 모든 `p`를 문서 순서대로 읽는다. 인라인 글자·꼬리, `br`의 낱말 경계를 보존하며, 제목은 `separated_headings`, 장면 장식은 `scene_breaks`로 분리한다. 번호 목록의 표시는 별도 메타로 남기고 그 안의 실제 문단 글자는 전문에 포함한다. 형식 정리는 앞 책 방식과 같다: 조판용 U+2060/U+200A 제거, NBSP를 공백으로 매핑, XML 배치 공백 접기, NFC, 문단 사이는 `\n\n`. 문장을 삭제·고쳐 쓰거나 사실·날짜·철자를 맞추지 않는다.

모든 12편에서 XML `p` 수와 추출 문단 수가 일치하며, 제목·문단 밖에 빠져나온 보이는 글자 노드는 **0개**다. 인용문·편지·대사·의식문답과 Silver Blaze의 경주마 목록도 포함했다. 12편 본문 기사에는 이미지·SVG·음성·영상 노드가 없고, 표지·로고·서체 파일은 다운로드·본문 편입하지 않았다. 이는 **기술적 완전성 검사**이며 전체 작품의 내용·교육적 적합성·판본 품질을 독립 검수한 결과가 아니다.

## 이후 단계와 철회 추적

편별 자체 점검·민감 사안 기록·독립 판본 검수는 제작 단계에서 수행한다. The Yellow Face의 인종, The Cardboard Box의 신체 훼손, The Crooked Man의 식민지 인도, The Greek Interpreter의 민감 사안을 이 초안이 승인하지 않는다. 주석은 해당 회차까지 읽은 독자의 지식만 사용하며 결말·정체·해결 방법을 앞에서 말하지 않는 기준을 그대로 유지한다.

사용자가 뜻을 바꾸면 이 책의 발행분을 추적해 철회할 수 있도록 최종 실행 보고에 **이 책의 release_key 목록**을 남겨야 한다. 이 원천 준비 작업자가 만든 발행 키는 없으며, 빈 목록을 실제 전체 발행이 없다는 DB 판정으로 쓰지 않는다. 실제 목록은 발행 담당자가 결과 영수증에서 모은다.
