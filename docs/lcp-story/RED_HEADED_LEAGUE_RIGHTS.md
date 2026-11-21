<!-- docs/lcp-story/RED_HEADED_LEAGUE_RIGHTS.md -->
# The Redheaded League — 고정 원천 권리 자료·선정 기록

작성 2026-11-16 · 제작 세션의 공개 1차 자료 조사다. 독립 콘텐츠 검수·사람 검수·학습자 시독 결과가 아니다. 이 문서 작성 시점에는 **원천·권리 DB 등록·판본 발행을 실행하지 않았다.** 실제 등록 결과는 별도 단계 보고로 확인한다. Blue Carbuncle의 권리 결정을 이 작품에 승계하지 않는다.

## 대상과 사용 범위

Arthur Conan Doyle의 영어 단편 **The Redheaded League**를 고정 Standard Ebooks(SE) 판본에서 추출해 Vocaflow 개발 DB의 `story-b2` 현대화 판과 `easy-b1` 쉬운 판 제작·영어 독서 제공에 사용한다. 일반적으로 쓰는 표제 The Red-Headed League와 같은 작품이며, 원천 표제와 파일명은 SE의 `Redheaded` 표기를 유지한다.

- 작품 키: `doyle-red-headed-league`; snapshot: `se-doyle-redheaded-league-r1`.
- 원작·원천 본문 언어 `en`, `translator=null`. 현대 번역을 가져오지 않는다.
- 권리 기록 대상은 이 **원천의 영어 본문과 SE 텍스트 편집 기여분 `source_text`**다. 원천 단위 결정은 이후 같은 원천의 두 판본에도 참조되지만 품질 검수·증인·발행을 대신하지 않는다.
- 텍스트만 사용한다. 표지·삽화·음원·폰트·로고·배포 웹 CSS는 사용 범위에 포함하지 않는다. SE 보증·제휴를 표시하지 않는다. 원저자·고정 출처·각색임을 표시한다.
- 한국 서비스에서 사용할 원작 기간과 판본 기여분을 분리해 검토했다. 아래 미국·영국 정보는 보조 근거이며 모든 나라·모든 자산의 일괄 허가가 아니다.

| 고정 항목 | 값 |
|---|---|
| SE revision | `60f53b2fc44178af326d56f45a5b6d02a8badd68` |
| 실제 고정 파일 | `src/epub/text/the-redheaded-league.xhtml` |
| 원문 raw SHA-256 | `151fd4a83cedcc63a314313b6fe80e508c0c2545c4cba15b8df0f5557d8ec314` |
| 원문 raw 크기 | 56,142 bytes |
| 정규화 본문 SHA-256 | `7464f2deed8e4fdce69edb232566f2a385ab744011c70afd8edd74eec7c8deff` |
| 원천 정체 SHA-256 | `33e16262afe78541e219a7a86a0bafc8e6ad09070b8dc8befce80cbcc04fd4a1` |
| 전문 범위 | 215문단(p0–214), Story 표면 계측 9,102단어·630문장·문장 평균 14.4단어 |

정체 해시는 `validateSnapshot`이 원천 메타와 계산 본문 해시에서 산출했다. CEFR·독자 이해도 실측을 뜻하지 않는다.

## 원작·판본별 권리 근거

| 구분 | 직접 확인한 1차 자료 | 적용 범위와 한계 |
|---|---|---|
| 저자 사망 | [미국 의회도서관 전거 JSON](https://id.loc.gov/authorities/names/n79082292.madsrdf_raw.json)의 `madsrdf:deathDate` = `1930-07-07` | 식별 가능한 원저자 영어 저작물의 기간 계산. 다른 번역자·각색가의 기간으로 확대하지 않는다. |
| 사용 원천의 확보 | [고정 XHTML](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-adventures-of-sherlock-holmes/60f53b2fc44178af326d56f45a5b6d02a8badd68/src/epub/text/the-redheaded-league.xhtml) | 이 고정 파일 전체를 내려받아 p0–214를 모두 읽었다. 표제가 같은 다른 SE/PG 판을 바꿔 넣지 않는다. |
| 단행본·전사 계보 | [고정 colophon](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-adventures-of-sherlock-holmes/60f53b2fc44178af326d56f45a5b6d02a8badd68/src/epub/text/colophon.xhtml): 1892년 단행본, 1999년 PG1661 전사와 1892년 스캔 기초, David Grigg의 SE 제작 | 이 문서는 1892년 단행본 이전 잡지 초출일을 따로 확정하지 않는다. 사용 본문은 초출 스캔의 철자·구두점 그대로가 아닌 SE 편집판이다. |
| 한국 원저작물 기간 | [국가법령정보센터 저작권법 본문](https://www.law.go.kr/LSW/lsInfoR.do?lsiSeq=283335&efYd=20260811&chrClsCd=010202&urlMode=lsInfoP) 제39조·제44조; [한국저작권위원회 만료저작물 안내](https://gongu.copyright.or.kr/gongu/main/contents.do?menuNo=200091) | **추론:** 사망 다음 해부터 사후 70년을 보수적으로 계산해도 1931–2000년이다. 이 원작의 최초 만료일·과거 경과 규정 연혁 전체를 확정하지 않는다. 법령 페이지가 미래 시행판을 기본 선택할 수 있어 확인 본문 버전과 날짜를 명시했다. |
| 미국 원저작물 기간 | [미국 저작권법 chapter 3 §304](https://www.copyright.gov/title17/92chap3.html), SE 고정 LICENSE의 미국 PD 주장 | **추론:** 1892년 단행본에 95년의 보수적 상한을 놓아도 1987년 말까지다. 실제 갱신·최초 만료일을 판정한 주장은 아니다. |
| 영국 보조 근거 | [CDPA 1988 §12의 공식 XML](https://www.legislation.gov.uk/ukpga/1988/48/section/12/data.xml) | **추론:** 사후 70년의 달력연도 말 계산을 보수적으로 적용해도 2000년 말까지다. 최초 만료 연혁·모든 관할에 대한 판단은 아니다. |
| SE 텍스트 기여분 | [동일 revision LICENSE](https://raw.githubusercontent.com/standardebooks/arthur-conan-doyle_the-adventures-of-sherlock-holmes/60f53b2fc44178af326d56f45a5b6d02a8badd68/LICENSE.md) | 기반 원문·그림의 미국 PD 주장과 SE 제작자·기여자의 세계적 CC0 헌정을 구분한다. 기반 원작의 한국 상태는 별도 사망·기간 근거로 검토한다. |
| CC0의 범위 | [CC0 1.0 법률문](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en) | 권리자가 가진 권리의 헌정·대체 허락이며 상표·제휴·보증 권한을 부여하는 것으로 처리하지 않는다. 외부 표지·삽화·현대 번역은 포함하지 않는다. |

원문 스냅숏의 `rights.status`는 원천 주장인 `claimed_by_source`로 유지한다. 실제 `confirmed`는 이 자료의 특정 원천·사용 범위를 밝힌 뒤 정상 인증 admin의 별도 `story_admin_record_rights` 호출로 기록해야 한다. 현재 사용자 지시의 즉시 적용 범위 안에서 진행하되 DB 기록의 행위자를 실제 사람 콘텐츠 검수자로 바꾸지 않는다.

## 추출·결속과 남은 원천 주의

작업 폴더 `work/lcp-story-redesign-20261116/red-headed-league/`에 raw XHTML·LICENSE·colophon·LOC·법령·CC0 응답과 `source.snapshot.json`, `source-manifest.json`, 문단별 열람본을 둔다. 원문 전문은 Git에 싣지 않는다.

- 기존 `story-text-v1` 정규화·본문 해시·`validateSnapshot`을 재사용했다. XML의 `article#the-redheaded-league` 안 모든 p의 인라인 글자·꼬리를 순서대로 합쳤다. 조판용 U+2060/U+200A 제거·U+00A0 공백·문단 내부 공백 접기·NFC/LF만 수행했다.
- 이 단편은 기존 Blue 추출기와 달리 인라인 `time`과 장면 경계 `hr`가 있다. `time`은 보이는 글자를 보존하고 속성으로 날짜를 교정하지 않는다. `hr`는 p205 앞의 장면 경계로 기록한다. 인용 블록의 광고(p28)와 폐쇄 통지(p92)도 독립 문단이다.
- p31의 광고 날짜·두 달 전, p92의 폐쇄 날짜, p128의 요일 사이에는 원천의 시간 불일치가 있다. 또한 p92 `time`의 속성과 보이는 월이 다르다. 임의로 날짜를 맞추거나 새로운 사건을 만들지 않는다. 쉬운 판에서는 사건 인과에 불필요한 정확 날짜를 생략한 경우 그 내용을 따로 기록한다.
- source/source_identity 기술 검증은 독립 의미 검수나 권리 DB 기록을 대신하지 않는다.

## D2 §4.2의 선정 판단

독서 상황은 Blue Carbuncle 이후 같은 화자·인물을 다시 만나는 한국 고등학생~성인의 선택형 영어 단편 독서다. 아래 점수는 `source_inspection / ai_editorial`이며 독립 검수·실제 독자 선호 점수가 아니다. 총점 평균으로 발행을 승인하지 않는다.

| 차원 | 점수·상태 | 직접 본문 근거와 보완 |
|---|---|---|
| 1 흥미·주제 | 3 | 빨간 머리이기만 하면 백과사전을 베껴 쓰고 주급 £4를 받는 광고(p28), 갑자기 닫힌 사무실(p92): 무엇을 위해 돈을 줬는가라는 질문이 구체적이다. Blue와 달리 유급 일자리 사기라는 시작점을 제공한다. |
| 2 서사 매력·완성 | 3 | Wilson의 수입 필요(p50)→일자리 조건(p78–82)→폐쇄→집 주변 관찰(p137–150)→지하실 잠복(p173–193)→범행 목적과 타이밍 설명(p205–210)이 이어진다. 마지막 설명이 길어 쉬운 판에서 근거–결론 짝을 유지하며 나눠야 한다. |
| 3 영어 이해 가능성 | 2 | 9,102단어의 원천에는 고어·금융·전당포·당시 사진 현상·유럽어 인용이 있다. 직접 대화로 시작하는 문단은 188/215개(87.4%, 대화 **단어** 비율 아님). 쉬운 판은 용어를 필요한 자리에서 풀고 현대화 판은 문장 호흡·고어를 보정한다. CEFR 실측은 미실행이다. |
| 4 언어/사고 균형 | 3 | 반값 임금(p33)·지하실 사진 현상(p37)·바지 무릎(p144/208)·옆 은행(p150/208)이 독자도 되짚을 수 있는 단서다. 원문 설명 순서와 왓슨의 제한된 지식을 유지한다. |
| 5 연령·내용 | 2 | 머리를 잡아당기는 신체 고통(p61), 총기 위협·사격 지시와 손목 타격(p160/184/193), 흡연·음주, 민족 비하어(p123), 성별·계급 고정관념(p190/200/207)이 있다. 화면 사전 주의와 해당 회차 맥락이 필요하다. 동물 위해 장면은 없다. |
| 6 자발적 지속 | 3 | 광고·절대 자리를 비우지 말라는 조건·폐쇄 통지·무릎만 본 이유·불 꺼진 금고의 틈이 원작의 자연스러운 끊김이다. 결론을 선노출하거나 새 cliffhanger를 만들 필요가 없다. 실제 자발 지속은 미관찰이다. |
| 7 독해 교육 가치 | 3 | 보이는 사실과 해석의 시차, 거짓 명분과 실제 목적, 범행 타이밍을 따라가는 인과가 본문에 있다. 필수 퀴즈 없이 읽을 수 있다. |
| 8 판본/각색 품질 | U | 원천 전체를 읽었지만 아직 새 판본 독립 검수가 없다. 쉬운 판과 현대화 판을 따로 검수한다. 이번 Blue 검수에서 나온 6개 작법 보완을 제작 지시에 적용한다. |
| 9 원천/권리 | 자료 준비 | 위 고정 원천별 근거와 자산 범위 확보. DB 권리 기록·판본 등록·발행은 이 문서 작성만으로 완료되지 않는다. |
| 10 운영 가능성 | 3 | 기존 영어 SourceSnapshot·두 ProductionItem·선택형 맥락·회차·시리즈 편성으로 표현 가능하다. 재서사·새 enum·오디오·Books 라인 변경이 필요하지 않다. |

편집 결론은 **비교 검증 우선**이다. 권리 자료·내용 주의가 마련된 범위에서 기존 시리즈의 다음 작품으로 제작하고, 독립 검수 전에는 발행하지 않는다. 실제 독자가 원작의 유머·긴 설명·계급 풍자를 즐기는지는 미검증이다.
