# 사전 그림·음성 채우기 방법 조사 + 파일럿 (segment-design ④-3)

작성 2026-12-05. 숫자는 모두 이 세션에서 실제로 잰 값이다. 추정은 「추정」, 모르면 「미상」.

## 1. 현재 채움 수 (shared_dictionary, archived 제외, 읽기 전용 질의)

| v_level | 낱말 | image_url | audio_url | audio_url_us | audio_url_uk |
|---|---|---|---|---|---|
| V1 | 893 | 0 | 0 | 0 | 0 |
| V2 | 1,260 | 0 | 0 | 0 | 0 |
| V1~V2 | 2,153 | 0 | 0 | 0 | 0 |
| 전체 | 50,763 | 0 | 0 | 0 | 0 |

전 사전에서 네 컬럼이 모두 비어 있다. 이 컬럼에 쓰는 스크립트도 없다(scripts/ 의 `audio_url|image_url` 일치 15개는 도서 표지·만화·기사 등 다른 표의 컬럼).
스토리지 버킷: book-reader-assets · comic · video · vocab-sources-raw. 사전용 버킷은 없다.

## 2. 재사용 후보

### 음성
- `packages/video-factory/src/voice/edge-tts.ts` — `@andresaya/edge-tts`(^1.8.0), Microsoft Edge 읽어주기. 키 없음·무료. 현재는 한국어 나레이션 용도. 같은 문장·음성이면 해시 파일명으로 재실행 안전.
- `apps/web/src/lib/dictation/neural-voice.ts` — 받아쓰기용 신경망 음성(이 세션에서는 내용 미확인).
- 영어 us/uk 음성 후보: en-US-AriaNeural / en-GB-SoniaNeural (파일럿 스크립트에 사용).
- **파일럿 결과: 실패.** 30어 × 2악센트 = 60건 전부 `Unexpected server response: 403`(14.8초 소요, 생성 0건). Edge 서비스가 이 패키지 버전(설치본 1.8.x)의 요청을 거부한다. 우회·토큰 위조는 하지 않았다. 해결 후보: 패키지 최신판 확인, 또는 유료 TTS(OpenAI tts·Google·Azure 정식 키)로 교체 — 키 보유 여부 미상, 승인 필요.
- 법적 주의: Edge 읽어주기는 비공식 엔드포인트라 상용 서비스 약관 위험이 있다(검토 필요). 상용 배포 전 정식 TTS 계약 권장.

### 그림(라인아트)
- 기존 이미지 생성: `scripts/comic/gen-gptimage.mjs`, `scripts/comic/gen-openai.mjs`(기본 gpt-image-2, 조직 인증 필수·무료 구간 없음, 키는 `scripts/comic/.openai-token` 또는 환경변수). 만화 패널·캐릭터 참조 중심이라 낱말 그림에는 프롬프트를 새로 써야 한다.
- 라인아트 기준: 사전 그림 전용 기준 문서는 찾지 못했다. 만화 쪽 `scripts/comic/docs/AUTHORING_RULES.md`·`comic-prompt.mjs`(styleForLevel)만 있다. 지시함의 「기존 라인아트 기준」이 가리키는 문서가 따로 있으면 경로 확인이 필요하다.
- 스토리지 업로드 선례: `scripts/comic/pd/publish-upload.mjs`(버킷 `comic`, `upsert: true`).
- 로컬에 `.openai-token` 파일이 없다(존재 확인만, 내용 열람 없음). 환경변수 보유 여부는 .env 열람 금지 규칙에 따라 확인하지 않았다 → **그림 파일럿 미실행.**

## 3. 방법 제안

| 항목 | 음성 | 그림 |
|---|---|---|
| 도구 | edge-tts 래퍼 재사용(403 해결 시) 또는 정식 TTS | gen-openai.mjs 어댑터 + 낱말용 프롬프트(흰 배경 · 단일 대상 · 글자 없음 · 굵기 일정한 선) |
| 단위 | 낱말 1개 × us·uk = 2클립 | 낱말 1개 = 1장(구체 명사·동사 장면만) |
| 저장 | 새 공개 버킷 `dict-media`(승인 필요) `audio/{us,uk}/{word}.mp3` | `dict-media/img/{word}.png` |
| 기록 | `audio_url_us`·`audio_url_uk`, `audio_url` = us | `image_url` |
| 검수 | 사람 귀 표본 + 낱말 길이/무음 자동 검사(바이트·길이 하한) | 사람 눈 전수(2,153장 중 추상어는 그림 제외), 글자 포함·오브젝트 오인 반려 |
| 비용 | Edge: 0원(약관 위험). 유료 단가: 미상(repo 설정에 단가 없음) | gpt-image-2 단가: repo 어디에도 기재 없음 → 미상. 참고로 repo 문서에 있는 단가는 RunPod 4090 ~$0.69/h, 만화 복원 ~$1.3/호뿐이며 낱말 그림과 무관 |
| 소요 | 실측: 호출당 약 0.25초 수준에서 403 거절(성공 시 시간은 미측정) | 미측정 |

대상 범위 제안: 2,153어 전부가 아니라 구체 명사·동작 어휘만 그림(추정 수백 어; 개수는 미측정). 앞서 `docs/proposals/v0-fill.report.md` 의 그림 주제 84어(V1~V2)가 1차 후보다. 음성은 2,153어 전수.

## 4. 파일럿 30어 (V1, primary_pos=noun, frequency_rank 순, 기능어·추상어·동명사형 제외)

child, man, school, house, woman, book, hand, money, friend, building, student, room, head, car, person, city, train, water, mother, office, letter, food, eye, body, paper, computer, shop, father, table, bear

(순위 상위의 being·an·d·if·thinking·time 등은 품사 표기가 noun 이어도 기능어·추상어라 제외. family 는 추상 집단이라 제외. 품사 표기 자체가 부정확한 낱말이 V1 상위에 섞여 있다 — 별건.)

## 5. 파일럿 실행 결과

- 음성: 60건 시도, 0건 성공, 14.8초, 비용 0(과금 호출 없음). 원인 403(위 §2).
- 그림: 미실행. 부족한 것 — OpenAI 이미지 키(`scripts/comic/.openai-token` 없음, 환경변수는 미확인) 및 gpt-image-2 조직 인증, 낱말용 라인아트 프롬프트 기준 확정.
- DB·스토리지 쓰기 없음. `scripts/curriculum/dict-media-pilot/proposed-updates.json` 은 URL 이 모두 null 인 제안 틀이다.

## 6. 사용자 결정이 필요한 것
1. 정식 TTS 공급자·키(또는 Edge 패키지 갱신 시도 허가).
2. 그림 생성 키·모델·예산 상한, 라인아트 기준 문서 지정.
3. 버킷 `dict-media` 생성과 컬럼 쓰기(DB 승인 절차).

## 7. 권리
- AI 생성 이미지의 저작권·상업 이용은 공급자 약관 확인 필요(미검토). 학습자 대상 공개 전 사람 검수 필수.
- TTS 합성음은 공급자 약관의 재배포 조항 확인 필요. Edge 비공식 엔드포인트는 상용 부적합 가능.
