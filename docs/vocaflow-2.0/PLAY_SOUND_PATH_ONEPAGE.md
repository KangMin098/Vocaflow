# 소리 길 한 장 — 2분에 읽고 고르기

> 36차 콘텐츠(2026-12-28). 근거: `feat/play-method-admin` 의 `docs/vocaflow-2.0/PLAY_TTS_OPTIONS_R35.json`(약관 원문 발췌 · 2026-12-28 읽음) · 음원 장부 `scripts/play/sound/r35/audio-ledger-summary.json`.
> 법률 자문이 아니다. 인용 일부는 긴 페이지 요약을 거친 문장이라 계약 전에 원문을 다시 본다. **모르는 것은 「모름」으로 적었다.**
> 어느 길이든 한국 AI 기본법 제31조(AI 생성 표시)는 앱 안 표시로 따로 해야 한다.

## 고를 표

| 길 | 어린이 앱에 미리 만든 음원을 싣나 | 근거 문장(짧게) · 약관 | 4,677줄 어림 | 걸리는 날(어림) |
|---|---|---|---|---|
| **Amazon Polly Neural** | **예** | FAQ: COPPA 대상 아이 앱에서 쓰나 → "Yes, subject to your compliance with the Amazon Polly Service Terms" · "You can cache and replay … generated speech" · 산출물은 Your Content — [polly/faqs](https://aws.amazon.com/polly/faqs/) · [service-terms](https://aws.amazon.com/service-terms/) | $5.28(첫 12개월 무료 한도면 $0) | 4~5일 |
| Google Cloud TTS **Neural2·WaveNet** | **예** | TTS 는 「Generative AI Services」 목록 밖 · "You can use the audio data files you create … in your applications or media" — [quotas](https://cloud.google.com/text-to-speech/quotas) · [service-terms §20(d)](https://cloud.google.com/terms/service-terms) | $0(월 무료 한도 안) · 없으면 $5.28 | 4~5일 |
| Google Cloud TTS Chirp 3 HD · Gemini-TTS | **모름** | §20(d) 18세 미만 조항이 "generative AI features or functionality of a Service" 까지 넓힘 — 해당하는지 문서로 안 갈림 | $9.90 / 약 $5.5 | 답 기다림 + 4~5일 |
| Azure AI Speech (유료 S0) | **예** | "For Customers of the paid tier TTS Service only, Customer may use the audio output … including for commercial purposes" · 아동 금지 조항 못 찾음 — [MCA Product Terms](https://www.microsoft.com/licensing/terms/productoffering/MicrosoftAzure/MCA) | **모름**(가격 페이지가 금액을 가림 · 옛 단가면 약 $4.95) | 5~6일 |
| OpenAI TTS (tts-1-hd · gpt-4o-mini-tts) | **예**(보호자 동의 조건) | §3.3(c) "allow minors to use OpenAI Services without consent from their parent or guardian" 금지 · 산출물 소유 고객 · AI 음성 공개 의무 — [services-agreement](https://openai.com/policies/services-agreement/) | $4.95~9.90 | 4~5일 (tts-1 계열은 2027-01-06 끝) |
| ElevenLabs 유료 | **아니오** | "Apps … directed at individuals under 18 are prohibited unless we have assessed and approved them in writing" — [use-policy](https://elevenlabs.io/use-policy) | $13.20~26.40 | 서면 승인 뒤(모름) |
| 사람 녹음(전문 성우) | **예**(약관 연령 조항 없음 · 권리는 계약으로) | 매절·편집·영구 앱 사용을 계약서에 적어야 함 — [GVAA](https://globalvoiceacademy.com/gvaa-rate-guide-2/) | 약 $11,000~30,000 + 매절료(제3자 자료 · 미확인) | 3~6주 |
| 지금 Gemini 음원을 그대로(구글 서면 확인) | **모름** | Gemini API 18세 미만 조항 — 미리 만든 파일 배포가 조항 밖인지 문서로 안 갈림 | $0(다시 만들지 않음) | 답 오는 날(모름) |

## 다시 만들 것(어느 TTS 길이든 같다)

- 글 **4,677줄**(같은 글은 한 번 · 약 33만 자 · 약 367분) — 지금 앱에서 소리 나는 글 전부.
- 지금 음원: Gemini 4,130 클립(낭독 2,884 · 낱말 880 · 안내 257 · 문장 109) + 곁말 1,872 + 이야기 영상 낭독 78 · 영상 6편, 그리고 SAPI 1,014(R34 「모름」 — 같은 길로 바꾸는 것이 간단). 쪽 낭독 2,320 은 클립을 이어 붙인 것이라 클립을 바꾸면 다시 묶기만 한다.
- 날 어림(콘텐츠 세션 의견): 계정·결제 1일 · 생성 1일 · 다시 묶기와 영상 소리 갈기 1일 · 듣고 고르기(틀린 발음·속도) 1~2일.

## 권고

**Amazon Polly Neural** — 약관(FAQ)이 「아이 대상 앱에서 써도 된다」와 「만든 소리를 저장해 다시 틀어도 된다」를 둘 다 글로 적은 유일한 길이다(어린이 음성 Ivy · Kevin · Justin 도 있다). 차점은 Google Neural2(값 $0 · 같은 정도로 분명하나 아이 앱을 직접 말하지는 않음). 고르기 전에 듣고 고를 견본 20줄(`feat/play-method-admin` 의 `scripts/play/sound/r36/voice-sample-20.json` · 섬 1·3·6 · 787자)을 길마다 만들어 들어 본다 — 길마다 요청 파일(`request-<길>.json` · 목소리 셋 × 20줄)이 준비돼 있고 값은 길마다 3센트 안쪽. **만들지는 않았다.**

## 구글에 물을 문장(그대로 보내면 된다)

> We are building a children's English-learning app (learners aged roughly 5–11; all accounts are created and held by parents). We would like to use the Gemini API (Gemini TTS models, paid tier) only offline, during development, to pre-generate a fixed set of audio files (word clips, sentences and story narration, about 6 hours in total) and then ship those files as static assets inside the app; children would never send prompts to or receive live responses from the Gemini API. Could you confirm whether this use falls within the Gemini API Additional Terms restriction on services "directed towards or likely to be accessed by individuals under the age of 18", or whether distributing previously generated output in this way is outside that clause? If it is restricted, could you also tell us whether the same answer applies to the Gemini-TTS and Chirp 3 HD voices offered through Google Cloud Text-to-Speech under the Google Cloud Service Specific Terms?
