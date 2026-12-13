# everyEN Play × StoryWeaver 활용 설계

작성: 2026-12-08 (3판) · 이 문서가 StoryWeaver 활용의 정본이다. 구현 지시는 `CLAUDE_CODE_STORYWEAVER_INSTRUCTION.md`.

## 1. 목적과 범위

StoryWeaver의 장점을 everyEN Play에서 아이와 보호자가 체감하는 기능으로 바꾸고, 그 콘텐츠를 everyEN 플랫폼 어드민이 공급하는 시스템을 만든다.

- 대상은 시스템이다. 지금 플랫폼에 들어와 있는 책이 아니라, StoryWeaver 전체에서 필요한 책을 그때그때 큐레이션해 Play에 넣는 구조를 설계한다.
- 역할: Play는 쓰는 곳, 플랫폼 어드민은 공급하는 곳이다. 수집·권리·연령·수준·제작·검수는 어드민이 하고, Play는 발행된 꾸러미를 받는다.

## 2. StoryWeaver의 장점과 Play에서의 쓰임

| StoryWeaver의 장점 | 내용(2026-12-08 조회) | Play에서의 쓰임 |
| --- | --- | --- |
| 수준별 그림책이 많다 | 영어 검색 결과 레벨 1 5,350 · 레벨 2 5,521 · 레벨 3 3,724 · 레벨 4 2,401권(번역·재레벨판 포함). 레벨 1 Emergent는 50단어 이하 | 30레벨 전체에 유닛마다 진짜 이야기책을 넣는다. 지금 Play의 책 활동은 낱말 그림 카드다 |
| 글 없는 책·숨은그림 책 | Wordless Stories 92, Spotting Books 180 | 영어를 못 읽는 첫 단계의 듣기·말하기 재료, 놀이터 I Spy |
| 고쳐 쓸 수 있다 | 책은 CC BY 4.0. 개작·번역·상업 이용 허용. StoryWeaver 자체가 Re-level 판을 운영한다 | 같은 이야기를 Play 수준별 판으로 만든다 |
| 같은 책이 여러 언어로 있다 | 한국어 996권 | 보호자가 한국어 판을 보며 함께 읽는다 |
| 분류가 잘 되어 있다 | 분류 38가지(Animal Stories, Family & Friends, STEM, Poems, SEL 등), 시리즈, 추천·읽음 수 | 유닛 주제에 맞는 책을 자동으로 찾고, 도서관 서가를 주제별로 짠다 |
| 책 중심 수업안이 있다 | STEM Literacy Programme(1~5학년). 배우는 것 → 여는 말 → 이야기 → 직접 해 보기 → 새 낱말 → 프로젝트 → 오개념 → 생활 속 예 | 이 구조를 모든 책의 「책 꾸러미」 틀로 쓴다. 과학 탐험 주간의 뼈대 |
| 여러 나라의 이야기 | 출판 단체 65곳(인도, 아프리카, 동남아 등) | 이야기 여권, 세계 지도 |
| 그림 품질 | 전문 삽화가의 쪽별 삽화 | 낱말 활동의 장면, 그림 보고 말하기 |

## 3. Play 설계

### 3.1 책 꾸러미 — 책 한 권을 일곱 가지로 쓴다

StoryWeaver 수업안의 구조를 Play에 맞게 줄여 모든 책에 적용한다. 책 한 권이 읽고 끝나지 않고 듣기·낱말·말하기·놀이·보호자 대화로 이어진다.

| 꾸러미 요소 | 수업안에서 온 칸 | Play 화면 | 측정 |
| --- | --- | --- | --- |
| 여는 장면 | Introduce the books | Pip가 책의 물건 하나를 가리고 보여 준다 | 없음 |
| 이야기 | Start with a story | 그림책 듣기. 읽는 낱말에 빛 표시, 그림 속 낱말 터치 | 노출 |
| 낱말 | New words | 책에 나온 낱말로 듣고 찾기·짝 맞추기 | 첫 응답 |
| 이해 질문 | Teacher notes의 질문 | 그림을 골라 답하는 질문 2~3개 | 첫 응답(이해 기록) |
| 해 보기 | Do & learn, Project | 숨은그림, 순서 놓기, 따라 말하기. STEM 책은 가상 실험 | 활동별 |
| 우리 집에서 | Look around you | 보호자 화면의 한 줄 미션 | 참여 |
| 대화 카드 | Let the story lead…, HOTS | 보호자용 한국어 질문과 아이가 답할 영어 한 문장 | 없음 |

꾸러미의 글(질문, 미션, 카드)은 모두 자체 집필한다. 수업안 문장은 가져오지 않는다(5장).

### 3.2 Play의 다섯 공간

| 공간 | StoryWeaver 재료 | 기능 |
| --- | --- | --- |
| 하루 코스 | 유닛 주제에 맞는 책 | 코스의 book 활동이 이야기책이 된다. 유닛 5일 가운데 책 3~4권 |
| 도서관 | 레벨별·주제별 책, 시리즈 | 섬별 서가, 「함께 읽기」 서가(보호자와), 검색·즐겨찾기·읽은 횟수, 같은 주인공 서가 |
| 놀이터 | Spotting Books, Wordless Stories, 읽은 책의 장면 | I Spy 숨은그림, 그림 보고 말하기, 장면 순서 놓기 |
| 과학 탐험 주간 | STEM·Science & Nature·Math 책 | 레벨마다 한 유닛. 5일 탐험, 가상 실험, 집 실험, 과학 수첩 |
| 보호자 | 한국어 판, 책 정보 | 함께 읽기(한국어 문장 나란히), 대화 카드, 읽은 책 목록과 출처, 인쇄 활동지 |

### 3.3 수준 맞춤 — 한 이야기, 여러 판

StoryWeaver의 Re-level 방식을 Play 안에서 쓴다. 한 작품에 판을 여러 개 두고, 아이 레벨에 맞는 판을 준다.

| 판 | 글 | 쓰는 곳 |
| --- | --- | --- |
| 그림 산책 | 글 없음. 자체 낭독과 듣고 찾기 질문 | 섬 1~2, 놀이터 |
| Play 판 | Play 핵심 낱말과 그 유닛 낱말로 다시 쓴 쪽당 한 문장 | 코스 책(섬 1~4) |
| 원문 | StoryWeaver 원문 | 수준이 맞으면 코스 책(섬 3~6), 그 밖에는 도서관·함께 읽기 |

- 어느 판을 쓸지는 시스템이 잰다. 책의 낱말을 Play 핵심 낱말·그 레벨까지 배운 낱말과 대조해 「아는 낱말 비율」을 내고, 기준을 넘으면 원문, 못 넘으면 Play 판을 주문한다. 기준값은 시범 운영에서 정한다.
- Play 핵심 낱말은 레벨이 오르며 늘어난다. 같은 책이 섬 2에서는 Play 판, 섬 5에서는 원문으로 다시 나온다.
- 개작에는 CC BY 책만 쓴다. CC BY-SA 책은 원문으로만 쓴다.

### 3.4 아이와 보호자를 끄는 장치

기존 보상 규칙(별·스티커·방 가구, 쉰 날 벌점 없음) 안에서 만든다.

| 장치 | 아이 | 보호자 |
| --- | --- | --- |
| 진짜 이야기책 | 코스마다 새 그림책 | 오늘 읽은 책, 작가, 출처 |
| 다시 만나는 이야기 | 레벨이 오르면 Pip가 예전 책의 더 긴 판을 가져온다. 다 읽으면 「이야기 졸업」 스티커 | 같은 책을 더 긴 영어로 읽게 된 변화 |
| 이야기 여권 | 책을 끝내면 세계 지도에 그 이야기의 나라 도장 | 아이가 만난 나라 |
| 숨은그림 놀이 | 읽은 책의 장면이 놀이터에 열린다 | — |
| 내 책장 | 내 방 책꽂이에 읽은 책 표지 | 인쇄용 활동지 |
| 함께 읽기 | 보호자 목소리로 듣는 책 | 한국어 문장 나란히, 대화 질문 한 개 |
| 과학 탐험 주간 | 5일 탐험과 집 실험 | 준비물, 실험 가이드, 과학 수첩 |

측정 원칙: 책 듣기·함께 읽기·여권·실험은 노출과 참여다. 숙달 근거는 낱말·듣기·이해 질문의 첫 응답뿐이다. 보호자 리포트에서 둘을 따로 보여 준다. 계산값은 저장하지 않는다.

## 4. 공급 시스템 — 플랫폼 어드민

### 4.1 흐름: Play의 수요가 큐레이션을 끈다

```
Play 유닛 명세(주제·낱말·레벨)            /admin/play
   ▼ 선반이 조건을 만든다(레벨·분류·낱말)
StoryWeaver 카탈로그에서 후보 찾기        /admin/curation 카탈로그
   ▼ 운영자가 고른다 → 주문(/book-source)
수집 → 권리·출처 → 연령 → 삽화 보관       기존 도서 공정
   ▼
수준 측정 → 판 결정(원문 / Play 판 / 그림 산책)   /admin/vocabulary + LCP Story
   ▼
책 꾸러미 제작(질문·낱말·놀이·대화 카드)   /admin/play 꾸러미 편집
   ▼ 검수 게이트                          /admin/quality
콘텐츠 은행 ──id 참조──▶ Play 꾸러미 발행 / 초등 도서관 / 교재 공장
```

플랫폼의 기존 방침(목록을 먼저 확보하고 요청이 있을 때 본문을 가져온다)을 그대로 쓴다. 전체를 미리 가져오지 않는다.

### 4.2 화면별로 더할 것

| 기능 | 화면 | 내용 |
| --- | --- | --- |
| 카탈로그 동기화 | `/admin/curation`(기존) | StoryWeaver 목록의 레벨·분류·출판사·Original/Translation/Re-level·읽음 수·그림 작가를 저장. 한국어 판을 같은 작품으로 묶음. 주 1회, 속도 제한 |
| 후보 찾기 | `/admin/play` 도서 선반(새 탭) | 유닛을 고르면 그 주제·낱말·레벨에 맞는 후보를 카탈로그에서 보여 준다. 정렬: 낱말 겹침, 읽음 수, Original 우선 |
| 주문 | 기존 `/book-source` 주문 | 선반에서 고른 책을 주문 목록에 넣는다 |
| 수집·권리·출처 | 기존 수집기·rights | 책 뒷장 라이선스 판정(기존). 출처 문구 자동 생성, 삽화 자체 보관(추가) |
| 연령 판정 | `/admin/curriculum/age-band`(기존) | StoryWeaver 필터. Scary·Created by Children은 기본 제외 |
| 수준 측정 | `/admin/vocabulary`(기존) + 선반 | 아는 낱말 비율로 판을 추천 |
| 판 제작 | LCP Story(기존) | 「Play 판」「그림 산책」 프로필 추가. 낱말 범위 관문은 기존 것 |
| 책 꾸러미 편집 | `/admin/play`(새 화면) | 3.1의 일곱 요소를 책마다 편집. 초안은 AI가 만들고 사람이 검수 |
| STEM 색인 | `/admin/curation` 탭 | 수업안의 주제·학년·과목·연결 책·URL. 과학 탐험 주간 기획의 출발점 |
| 검수 | `/admin/quality`(기존) | 출처 있음, 외부 음성 없음, 삽화 보관, 판의 낱말 범위, 그림·문장 일치, 꾸러미 문장의 수업안 유사도 |
| 발행 | `/admin/play`(기존) | 유닛 명세의 `sourceRefs`에 책·판 id. 본문 복사 없음. 개정 번호 |
| 할 일 | 작업 홈(기존) | 책이 없는 유닛, 검수 대기, 게이트 실패 |

새로 만드는 화면은 `/admin/play`의 도서 선반과 책 꾸러미 편집 둘이다. 나머지는 기존 화면에 더한다.

### 4.3 이미 있는 토대

- StoryWeaver 수집기와 책별 라이선스 판정(`packages/library-pipeline/src/ingest/storyweaver.ts`), 카탈로그·dedupe·rights.
- Play 공장의 `sourceRefs`와 `platform-sources.ts`: 플랫폼 자산을 id로 참조하고 연령·수준·권리를 매번 확인한다.
- LCP Story의 계획·측정·낱말 범위 관문.
- Play의 book 활동 틀, 음성 공정, 오프라인(해시 검증된 자체 파일만 캐시).

### 4.4 데이터 변경(승인 대상, SQL을 한 번에)

1. 판(edition): 한 작품의 Play 판·그림 산책을 원문 책에 묶는다.
2. 책 꾸러미: 책(또는 판)에 붙는 일곱 요소.
3. Play 책 식별자: 읽기 기록·즐겨찾기가 도서관의 책도 가리킬 수 있게 넓힌다(지금은 유닛 id).

### 4.5 도서 외 학습자료 — 소스 GET 전략과 Play 활용

StoryWeaver에는 책 말고도 수업안, 부교재로 분류된 책, 메타데이터가 있다. 권리에 따라 "그대로 가져오는 것"과 "구조만 참고해 새로 쓰는 것"으로 나눈다.

| 자료 | 권리 | 어드민이 가져오는 것 | Play에서의 쓰임 |
| --- | --- | --- | --- |
| 수업안 본문(What will the child learn, Teacher Say, Expected Outcome, Teacher Notes, 활동, 프로젝트, HOTS, 오개념, 생활 속 예) | All rights reserved | 본문은 가져오지 않는다. 주제·학년·과목·연결 책 id·URL만 STEM 색인에 저장 | 책 꾸러미의 틀, 과학 탐험 주간의 기획 출발점. 글은 자체 집필 |
| 수업안의 새 낱말 | 위와 같음(뜻풀이 문장) | 낱말만 후보로 기록. 뜻풀이는 가져오지 않는다 | 플랫폼 사전의 낱말에 연결해 낱말 활동에 쓴다. 범위 밖 낱말은 상위 판·보호자 카드에만 |
| 플래시카드·스토리 카드·활동책·시(StoryWeaver가 책으로 분류) | 책과 같음. 뒷장 표기로 판정 | 도서와 같은 경로로 주문·수집 | 낱말 카드 활동, 챈트 가사 재료, 인쇄 활동지 |
| 글 없는 책·숨은그림 책 | 책과 같음 | 도서와 같은 경로 | 놀이터 I Spy, 그림 보고 말하기 |
| 분류·레벨·시리즈·읽음 수·추천 표시 | 메타데이터 | 카탈로그 동기화로 전부 | 유닛 후보 추천, 도서관 서가 구성 |
| 한국어 판 | 책과 같음 | 영어 책의 짝으로 수집 | 보호자 함께 읽기 |
| Readalong 낭독·영상 | CC BY-NC-ND | 가져오지 않는다 | 음성은 자체 TTS |
| 교사 연수 자료·STEM 성취 틀 | 확인하지 못함 | 가져오지 않는다. 내부 기획 참고만 | 없음 |

수업안의 칸이 Play에서 가는 자리(글은 모두 자체 집필):

| 수업안의 칸 | Play에서 |
| --- | --- |
| What will the child learn? | 보호자 화면 「이번 주에 배우는 것」 |
| Introduce the books (Teacher Say / Do) | 코스 첫 장면(여는 장면) |
| Activity · Start with a story | 이야기 듣기와 그림으로 고르는 이해 질문 |
| Activity · Do & learn, Project Idea | 가상 실험, 집 실험 카드, 관찰 프로젝트 |
| Expected Outcome | 활동별 완료 기준, 보호자 리포트의 「해 봤어요」 |
| Teacher Notes | 보호자 진행 안내(어른이 할 일, 아이에게 시킬 일) |
| What new words will the child discover? | 낱말 활동, 내 단어 사전 |
| Watch out for… | 퀴즈 오답 설계, 보호자 「헷갈리는 생각」 카드 |
| Let the story lead…, HOTS | 보호자 대화 카드 |
| Look around you | 「우리 집에서」 미션 |
| Keep reading… | 도서관의 다음 책 추천 |

제작 방식: 책 꾸러미 편집 화면이 연결된 수업안 URL을 참고 링크로 띄운다(본문을 불러와 붙여넣는 기능은 두지 않는다). AI가 책 본문과 색인의 주제만으로 초안을 쓰고 사람이 검수한다. 검수 게이트는 검수 시점에만 수업안을 불러와 문장 유사도를 보고, 높으면 반려한다. 수업안이 없는 책은 같은 틀로 책 본문만 보고 만든다.

약한 고리: 수업안 글을 못 가져오므로 꾸러미의 질과 제작 시간이 자체 집필에 달려 있다. Pratham Books에서 수업안 이용 허락을 받으면 Teacher Say·Teacher Notes를 번역해 보호자 안내로 쓸 수 있다. 허락 여부를 색인의 한 칸으로 두어, 받은 뒤에는 같은 화면에서 본문 가져오기를 켤 수 있게 한다.

## 5. 권리 규칙

| 자산 | 라이선스 | 시스템의 처리 |
| --- | --- | --- |
| 책 글·그림 | 책마다 뒷장 표기. 대부분 CC BY 4.0 | 수집·개작·상업 이용. 출처와 변경 사실을 책 끝 화면과 보호자 화면에 표기 |
| CC BY-SA 책 | 뒷장 표기 | 원문으로만 사용. 개작 배정을 막는다 |
| NC·ND·표기 없음 | — | 수집하지 않는다 |
| STEM 수업안 글 | © Pratham Books, All rights reserved | 메타데이터만 색인. 본문 미저장. 꾸러미 글은 자체 집필 |
| Readalong 낭독·영상·GIF | CC BY-NC-ND 4.0 | 수집하지 않는다. 음성은 자체 TTS |

시스템을 만들며 함께 고칠 기존 동작 세 가지: 수집기가 Readalong 음성 주소를 저장하고 읽기 화면이 재생하는 것, 출처 문구(그림 작가·출판사 포함)를 만들지 않는 것, 삽화를 StoryWeaver 저장소에서 직접 불러오는 것. 셋 다 수집기에서 한 번 고치면 이후 모든 책에 적용된다.

출처 서식 예: `<제목> (English), written by <글>, illustrated by <그림>, published by <출판사>, relevelled by everyEN, under a CC BY 4.0 license, first released on StoryWeaver.`

## 6. 도입 순서

| 단계 | 내용 | 완료 기준 |
| --- | --- | --- |
| 1. 공급 토대 | 수집기 보정(음성 제외, 출처, 삽화 보관), 카탈로그 동기화 확장, 게이트 | 새로 주문한 책 한 권이 출처·자체 삽화를 갖고 은행에 들어온다 |
| 2. 선반과 판 | 도서 선반(후보 찾기·주문·수준 측정), Play 판·그림 산책 프로필, 판 저장 | 유닛 하나를 고르면 후보가 나오고, 고른 책의 판이 만들어진다 |
| 3. 책 꾸러미와 Play 화면 | 꾸러미 편집, book 활동 어댑터, 책 끝 출처 화면 | 유닛 하나가 책 꾸러미와 함께 패드에서 끝까지 동작한다(오프라인 포함) |
| 4. 도서관·놀이터·보호자 | 서가, 함께 읽기와 한국어 판, I Spy | 코스 밖 읽기 기록이 코스 진행과 섞이지 않는다 |
| 5. 과학 탐험 주간·여권 | STEM 색인, 시범 유닛, 이야기 여권 | 시범 유닛 5일이 동작한다 |
| 6. 생산 | 섬 1의 30유닛부터 유닛마다 책 3~4권 | 단계별 통과율과 책당 작업 시간이 기록된다 |

재는 것: 후보 → 주문 → 권리 → 연령 → 판 → 꾸러미 → 발행의 단계별 통과율, 책당 제작 시간, 코스 책 끝까지 듣기, 도서관 자발 읽기, 함께 읽기 사용, 책 낱말의 첫 응답 정답률.

## 7. 사용자 확인이 필요한 일

- 4.4의 SQL, 운영 DB 반영.
- Pratham Books에 대량 이용을 알릴지, 수업안 이용 허락을 요청할지.
- 이야기 여권의 나라 기준(출판 단체의 나라 / 이야기 배경).

## 8. 2026-12-13 현황과 학습 내용 활용 방안

### 8.1 실측(개발 DB, 2026-12-13)

| 단계 | 수 | 뜻 |
| --- | --- | --- |
| 카탈로그(`library_seed_catalog`) | 19,828권 — Emergent 2,856 · Level 1 5,331 · 은행 적재 50 | 목록은 충분하다. Play V0 원천 레벨(Emergent·1)만 8천 권 남짓 |
| 은행(`library_books` StoryWeaver) | 발행 20 · 대기 26 — **전부 book_v_level 2~5**, V0~1 은 0권 | 은행의 책은 도서관용으로 골라 들였다. Play 아이(V0)가 원문으로 읽을 책은 아직 없다 |
| Play 판(`play_book_editions`) | 1(검수 대기) | 판 공정은 있으나 처리량이 1 |
| 책 꾸러미(`play_book_bundles`) | 1(승인) | 꾸러미 틀은 동작한다 |
| 카탈로그 권리 보류 | 288행 「본문 접근 인증 필요(/read 401)」 | 수집기는 `?embed=true` 로 본문을 읽는다(`ingest/storyweaver.ts`). 낡은 사유일 수 있어 재판정 대상(카탈로그 쓰기라 별도 작업) |

관찰: Play 「원작 그림책」(`kids/_data/original-books.ts`)은 발행된 StoryWeaver 책을 수준 판정 없이 모두 낸다. 지금 20권은 V2~5라 V0 아이에게는 「보호자와 함께 읽기」 수준이다. 코스 책 활동은 판(그림 산책·Play 판)으로만 간다.

### 8.2 활용 방안 — 출구별, 우선순위 순

Admin 의 「Play 발행 가능 원천·목록」(PLAY_VIDEO_SOURCES §7)에서 StoryWeaver 는 **원작 그림책 · Play 판·책 꾸러미(살아 있음) · 움직이는 그림책 영상(도구 없음)** 세 출구를 갖는다.

1. **은행 46권 → 판 우선.** 삽화 보관·출처 문구가 이미 끝나 권리 작업이 없다. 도서 선반의 아는 낱말 비율로 판(그림 산책 / Play 판)을 정하고, 유닛 4개(하늘과 물건·색깔·숫자·동물)마다 1권씩 판을 만든다. 3.3의 「한 이야기, 여러 판」을 가장 싸게 시작하는 길이다.
2. **Emergent·Level 1 주문.** 선반은 이미 레벨 5·1·2 후보만 낱말 겹침·주제·Original 순으로 뽑는다(`book-shelf.ts`). 유닛 낱말과 겹치는 Emergent 책을 주문하면 원문이 V0~1 에 가까워 원작 그림책 출구와 코스 원문이 함께 산다. 주문은 기존 `/book-source` 경로.
3. **책 꾸러미로 학습 내용을 쓴다.** 3.1의 일곱 요소(여는 장면·이야기·낱말·이해 질문·해 보기·우리 집에서·대화 카드)가 StoryWeaver 학습 내용 활용의 본체다. 질문·미션·카드 글은 자체 집필하고, STEM 수업안 본문은 가져오지 않는다(4.5 · 5장). 숙달 근거는 낱말·듣기·이해 질문의 첫 응답뿐이다.
4. **움직이는 그림책 영상(다음 구현).** Play 판 한 쪽 = 장면 자막 하나, 쪽의 낱말 = 멈춤 질문 보기로 열린 영상 수업 계약(PLAY_VIDEO_SOURCES §6)을 그대로 쓴다. 영상은 보관 삽화(줌·이동) + 자체 TTS 낭독으로 렌더러가 만든다. Readalong 음성·영상(CC BY-NC-ND)은 쓰지 않는다. 결속은 원본 영상 SHA 대신 판 SHA·삽화 SHA 로 바꿔야 해 수령증 계약 확장이 필요하다.
5. **놀이터 재료.** Wordless·Spotting 책(3장)은 그림 산책·I Spy 재료로 같은 판 경로를 쓴다.

### 8.3 책 하나를 큐레이션할지 — 판정 기준

| 칸 | 통과 | 막힘 |
| --- | --- | --- |
| 권리 | 책 뒷장 CC BY 4.0 | NC·ND·표기 없음은 받지 않음 · CC BY-SA 는 원문만(판 금지) |
| 아이 적합 | 전 쪽 삽화·글 확인 | Scary 분류는 기본 제외 · Created by Children 은 기본 제외(4.2 연령 판정) |
| 수준 | Emergent·Level 1·2 + 아는 낱말 비율로 판 결정 | 레벨 3·4 는 원문 코스 불가 — 도서관·함께 읽기만 |
| 유닛 맞춤 | 제목 낱말 겹침 또는 유닛 주제 분류 | 둘 다 없으면 선반에 안 나옴 |
| 출구 | 원작·판·꾸러미(살아 있음) | 영상은 렌더러가 생길 때까지 보류 |

### 8.4 StoryWeaver 학습 자료 — 쓸 수 있나, 큐레이션하나(2026-12-13 조사)

근거: 이용약관(구판 서버 렌더 `/v0/terms_and_conditions`) — 책은 CC BY 4.0, **「CC BY-NC-ND 4.0 … shall apply only to the Read Along Feature including all videos showcased on YouTube and the Story Weaver website」**. 현행 사이트 문구도 같다(「The Readalongs and videos … are licensed under the CC BY-NC-ND 4.0 license」). 별도 라이선스 표시가 없는 문서는 「informational or personal use only … no modifications」. 출처 표기는 저자·그림 작가·번역자·출판사·후원처 + StoryWeaver + 라이선스(`/attributions`).

| 자료 | 이용 | 큐레이션 | 이유 · 방법 |
| --- | --- | --- | --- |
| 그림책 본문·삽화 | **가능**(CC BY 4.0, 상업·개작 허용) | **한다** — 8.3 기준으로 책마다 | 지금 도서 공정이 들이는 것. 출처 5요소 표기 |
| Readalong 낭독 음성·글자 강조 | **불가**(CC BY-NC-ND) | 하지 않음 | 상업 서비스·편집·우리 영상 혼합 모두 금지. 같은 책 글에 **자체 TTS 낭독**을 새로 입힌다(`scripts/kids/book-adapter.mts` 방식). 2026-12-13 실측: StoryWeaver 책 51권 `audio_url` 0건 — 들인 낭독 없음 |
| StoryWeaver 영상(사이트·YouTube) | **불가**(CC BY-NC-ND) | 하지 않음 | 영상 원천 레지스트리의 StoryWeaver 는 `remake`(삽화로 우리가 만드는 것)만 둔다 |
| 우리가 만드는 움직이는 그림책 | **조건부 가능** | 렌더러가 생기면 | CC BY 본문·삽화만 원료로, 변경 사실과 출처를 표기. 낭독은 자체 음성 |
| 수업 계획·워크시트(Foundational / STEM Literacy Programme) | **보류**(라이선스 미표시 → 「개인용·수정 금지」 문서 조항에 걸릴 수 있음, 로그인 필요) | 하지 않음 | 인도 NIPUN Bharat 교육과정 기준이라 한국 초급 영어와도 거리가 있다. **구조만 참고**해 꾸러미 일곱 요소를 자체 집필(4.5 · 5장 그대로) |
| Early Learning Resources(대화 포스터 등) | 미확인 | 보류 | 라이선스 확인 전 쓰지 않음 |
| 기관 Lists(큐레이션 목록 236개) | 메타데이터 | **선정 신호로만** | 목록을 복제하지 않고 책 고르기의 참고 신호로 쓴다 |
| 삽화 라이브러리 | CC BY 4.0 | 책 단위로만 | `robots.txt` 가 `/illustrations/` 크롤링을 막는다 — 책 API 로 받은 삽화만 보관 |
| 읽기 레벨 정의 | 참고 | — | Emergent(Level 1 표기): 50어 이하·쪽당 낱말 몇 개 → **V0**. Level 1(0–250어) → **V1**. Level 2(250–600) 부터는 Play 판 대상 |

남은 확인: 조사 중 `stories/{slug}/read?embed=true` 가 비로그인 401 을 돌려준 기록이 있다(수집기 주석은 2026-09-24 에 embed 로 통과했다고 적는다). 다음 주문 전에 수집기 한 권 dry-run 으로 확인하고, 막혔으면 카탈로그 288행 「/read 401」 보류와 함께 다룬다.

### 8.5 은행 책 46권 책 단위 판정과 책 속 학습 쪽(2026-12-13 실측)

은행 StoryWeaver 46권 = **Pratham Books 21 + StoryWeaver Community 25**. Community 25권은 전부 StoryWeaver 레벨 4, 대다수가 Created by Children 이고 본문에 죽음·피·칼·총·전쟁·위저보드가 나오는데도 `age_band=kids` 로 들어와 있다. 「kids 라서 통과」를 막으려고 책 작업대가 책마다 출판사·원천 레벨·분류·본문 신호를 겹쳐 판정한다(`apps/web/src/lib/play-factory/book-curation.ts`, 조회 때 계산·저장 없음).

| 판정 | 기준 | 은행 46권 적용 |
| --- | --- | --- |
| Play 제외 | Scary · 커뮤니티 Created by Children · 서로 다른 부적합 신호 2+ · 개작 불가 라이선스 + 높은 원문 수준 | 커뮤니티 21권 |
| 내용 확인 후 | 부적합 신호 1(문맥 확인) · 분류 없는 커뮤니티 원고 · kids 판정 전 | Pratham 1(「dead」 — 물 없는 식물) + 커뮤니티 4 |
| 큐레이션 진행 | 그 밖 | Pratham 20 |

(적용 열은 같은 규칙을 2026-12-13 DB 본문에 SQL 로 대 본 값이다.) Play 판 재고는 사실상 Pratham 21권이다. `age_band` 를 바꾸는 것은 도서관 전체에 걸리는 데이터 쓰기라 이 판정이 하지 않는다 — 커뮤니티 25권의 연령 재판정은 별도 작업으로 남긴다.

**책 속 학습 쪽** — 책 본문에 들어 있는 만들기·사실 상자·해 보기 쪽은 책 글이라 CC BY 4.0 이다(Readalong·수업안과 다르다). 은행에서 4권: A Butterfly Smile(나비 쉼터 만들기) · Angry Akku(화날 때 할 일 10가지) · The Night the Moon Went Missing(빛을 내는 동물 사실 상자) · When Will Amma Be Back?(내 하루 그려 보기). 작업대는 이 쪽을 판에 넣지 않고 **꾸러미 「해 보기」 재료**로 표시한다. 카탈로그에는 「Activity Books」 분류가 1,392권(그중 Emergent·Level 1 909권), Science & Nature Emergent·Level 1 497권 — 다음 주문에서 학습 쪽이 있는 V0~1 책을 고를 신호다.

### 8.6 StoryWeaver 밖의 그림책 원천(2026-12-13 실측 · 정본 코드 `lib/play-factory/book-sources.ts`)

Play 도서 큐레이션 대상은 StoryWeaver 만이 아니다. 판·그림 산책은 「쪽 = 그림 + 글」이 단위라 **입고기가 쪽 그림을 저장하는가**가 먼저 갈린다.

| 원천 | 라이선스 | 입고기 | 은행(쪽 그림) | 카탈로그(권리 보류·거부) | Play 에서 |
|---|---|---|---|---|---|
| StoryWeaver | CC BY 4.0(책마다) | 쪽 그림+글 — **12-13 본문 401 전면**(로그인 세션 필요) | 51(46) | 19,828(288) | 작업대에서 판·꾸러미 · 새 입고는 막힘 — 같은 Pratham 책은 Let's Read·GDL 판으로 |
| Book Dash | CC BY 4.0 전권 | 쪽 그림+글(e-book PDF 쪽 WebP 렌더 · 그림 안에 글 인쇄) | 5(0) | 214(0) | 원문·그림 산책 · 옛 5권은 다시 처리 |
| African Storybook | CC BY 3.0/4.0 | 쪽 그림+글(리더 HTML · 뒷표지 라이선스 재확인) | 0 | 994(73) | 카탈로그 CC BY 3.0 일부가 실제 NC — 입고기가 거부 |
| Let's Read Asia | CC BY · 일부 NC | 쪽 그림+글(공개 API) | 0 | 1,287(758) | CC BY 만 |
| Global Digital Library | CC BY·NC 섞임 | 쪽 그림+글(EPUB 안 그림을 바이트로 보관) | 0 | 1,313(376) | 옛 입고본은 다시 처리 |
| Bloom Library | CC BY/SA·NC 섞임 | **글만** | 0 | 0 | 카탈로그 없음 |
| Room to Read | StoryWeaver 판권 | 쪽 그림+글(StoryWeaver 입고기) | 0 | 192(192) | 권리 판정 보류 해제가 먼저 |
| Gutenberg 아동 그림책 | 퍼블릭 도메인 | **글만** | 0(kids·그림책 표시분만) | — | 쪽 그림 입고 필요 |

- 허브 「그림책·Play 판·꾸러미」 탭 맨 위 **그림책 원천** 표가 이 수를 조회 때 센다. 작업대·보드는 위 원천 전부의 은행 책을 다루고, 쪽 그림이 없는 책은 「쪽 그림 없음 — 판 불가」로 표시한다(내용 판정과 별개).
- 원천 레벨이 없는 책은 V 레벨로 쓰임을 정한다: V0~1 원문 · V2 Play 판 · V3+ 그림 산책.
- 2026-12-13 쪽 그림 입고기 4종을 더했다(`packages/library-pipeline/src/ingest/` lets-read · african-storybook · gdl · book-dash). 모두 StoryWeaver 와 같은 계약 — 쪽 하나 = 문단 하나, `illustrations[].idx` = 문단 번호, 그림만 있는 쪽은 `' '` 자리 — 이고 `book-reader-assets` 에 SHA-256 내용 주소로 보관한다(`ARCHIVED_IMAGE_SOURCES`). GDL 은 EPUB 안 그림이라 `RawBook.image_bytes` 로 바이트를 넘기고, Book Dash 는 PDF 쪽 렌더를 `data:` URL 로 넘긴다(원천 주소로 남기지 않음).
- 같은 날 Play 도서 슬레이트(밴드 V0·V1·V1~V2 × 24권)를 이 원천들로 골랐다 — `scripts/lcp/sourcing/runs/20261213-play-slate/report.md`.

## 출처

- https://storyweaver.org.in/v0/terms_and_conditions · https://storyweaver.org.in/attributions · https://storyweaver.org.in/open_content · https://storyweaver.org.in/reading_levels · https://storyweaver.org.in/robots.txt
- https://storyweaver.org.in/en/stem-literacy-programme?language=en
- https://storyweaver.org.in/en/stem-literacy-programme/science/lesson-plan/375?language=en
- https://storyweaver.org.in/en/reading-levels
- https://storyweaver.org.in/attributions
- https://storyweaver.org.in/open_content
- https://storyweaver.org.in/en/terms-and-conditions
- StoryWeaver API `books-search`, `books/filters` 응답(2026-12-08)
