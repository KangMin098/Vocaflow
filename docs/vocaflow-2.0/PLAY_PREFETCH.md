# 하루 미리 받기 (60차 5)

태블릿에서 소리가 멈추던 까닭: 클립을 틀 때마다 Storage 주소(cedar OpenAI TTS · `voice-openai-r37.json` · `voice-openai-g12.json`)를 그때그때 읽었다. 망이 잠깐 흔들리면 그 소리가 끊긴다.

## 어떻게 하나

- **언제** — 코스 화면(`PlayCourseView`)이 `player`(또는 옛 `legacy-player`)로 열리면 `useDayPrefetch` 가 한 번 돈다. 같은 아이 · 코스 · 판이면 다시 받지 않는다.
- **무엇을** — `dayManifest`(`apps/web/src/lib/play-device/day-prefetch.ts`, 순수)가 코스 자료 전체를 훑어 `/kids/media/...` 경로와 Supabase Storage 주소를 모은다. 소리 경로는 재생과 같은 길로 실제 주소를 정한다: 안내 자리 cedar 한마디(`guideLineSrc`) → `voiceSrc`(cedar · voice-g1 · 원래 녹음). 일부러 조용한 자리('')는 받지 않는다. 낱말 · 문장 · 안내 · 환영/마침 소리 · 그림이 모두 들어간다. 이어서 완료 화면의 오늘의 책 자리(`prefetchCourseFinish` — 원래 마지막 활동에서 묻던 것을 하루 들머리로 당김)를 받아 그 책의 쪽 낭독(`narration_v2` 문장 클립)과 쪽 그림도 받는다.
- **어디에** — `prefetchDay` 가 Cache API `everyen-play-day-v1` 에 넣고, 소리는 같은 바이트로 메모리 blob 주소를 만든다. Cache API 가 없거나 막히면 메모리 blob 만. 동시에 6개, 실패한 파일은 원래 주소로 틀린다(놀이를 막지 않는다).
- **틀 때** — `useKidsAudio` 가 `new Audio(dayClipUrl(voiced))` — 받아 둔 소리는 blob 이라 하루 도중 망이 끊겨도 끝까지 난다. 화면을 다시 열어도 캐시에서 blob 을 다시 만든다(망 없이).
- **그림** — 같은 캐시에 넣고, 서비스 워커(`public/everyen-play-sw.js`)가 `/kids/media` 그림을 이 캐시에서도 찾는다. Storage 그림(다른 곳 주소)은 브라우저 HTTP 캐시에 기댄다.
- **아이 화면** — 받는 동안에도 아무것도 띄우지 않는다(수 · 남은 개수 · 글 없음). CSP 설정은 없고 next 설정은 바꾸지 않았다.

## 잰 값 (2026-12-28)

조건: 이 PC(Windows 11) · 집 유선망 · 개발 Storage(`jajenrevcbmrpaliomxv` 공개 버킷) · 캐시 없이 처음 받기 · 동시 6개. 대표 하루 = 그 섬 가운데 유닛의 첫 코스 + 개발 책장에서 그 섬 수준의 첫 책(37차 cedar 낭독). 앱 경로(`/kids/media`)는 웹 서버가 주므로 디스크 크기로만 세고, 시간은 Storage 받기만. 다시 재기: `PLAY_PREFETCH_MEASURE=1 npx vitest run -c vitest.play.config.ts src/lib/play-device/__tests__/day-prefetch-measure.test.ts`.

| 섬 | 코스 | 책 | 소리 | 그림 | 앱 경로 파일 / 크기 | Storage 받음 / 크기 | 실패 | Storage 시간 |
|---|---|---|---|---|---|---|---|---|
| 1 | feelings-day-1 | 025bcea7 | 31 | 9 | 10 / 5.4 MB | 30 / 2.0 MB | 0 | 2.6 s |
| 2 | i2-l08-u4-day-1 | 0caeaf5b | 45 | 11 | 15 / 5.3 MB | 41 / 6.5 MB | 0 | 3.3 s |
| 3 | i3-l13-u4-day-1 | 3f4b342b | 47 | 12 | 18 / 4.9 MB | 41 / 10.9 MB | 0 | 3.5 s |
| 4 | i4-l18-u4-day-1 | 0d10a4e3 | 32 | 11 | 10 / 3.8 MB | 33 / 4.1 MB | 0 | 2.9 s |
| 5 | i5-l23-u4-day-1 | 04947f3b | 31 | 13 | 13 / 4.0 MB | 31 / 4.5 MB | 0 | 2.9 s |
| 6 | i6-l28-u4-day-1 | 0146d265 | 40 | 13 | 14 / 4.6 MB | 39 / 3.6 MB | 0 | 3.2 s |

하루는 대략 40~60 파일 · 8~16 MB · 처음 받기 3~4초(유선). 태블릿 와이파이에서는 더 걸리지만 첫 활동 소리보다 먼저 끝날 필요는 없다 — 받기 전 소리는 원래 주소로 틀린다.

## 남은 것

- 실제 태블릿에서 망을 끊고 하루를 끝까지 도는 확인은 하지 않았다(LIVE_UNVERIFIED).
- 캐시는 지우지 않고 쌓인다(하루 ~10 MB). 오래된 날을 비우는 정리는 아직 없다.
