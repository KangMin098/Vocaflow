# 섬 1 자체 이야기 조사 — 읽어 줄 책 원천 (2026-12-21)

행 자료: [island1-own-stories-20261221.json](./island1-own-stories-20261221.json) (이야기 하나 = 한 행, 쪽·글·그림·녹음·해시 포함).
기준: `PLAY_METHOD_ALIGNMENT_DESIGN.md` 「보완 (2026-12-21 저녁)」 2·3 — 읽어 줄 책은 **쪽마다 한두 문장 + 낭독(모든 문장에 또렷한 벌)**. 글 없는 책은 그림 산책이며 세지 않는다.
조사만 했다. 코드·DB·커밋은 바꾸지 않았다.

## 1. 무엇을 셌나

섬 1 = `sound-island` 31유닛(`letter-island-release.bundle.json`). 책 활동이 155개 있고, 고유 책은 32권이다. 그중 1권(The Race)은 외부 책이라 뺐다. 극장 이야기 2편을 더했다.

| 종류 | 수 | 쪽 | 그림 | 쪽 글(낭독 대본) |
| --- | --- | --- | --- | --- |
| 유닛 첫날 이야기 `sun-moon-story`(sky-things, book-sky) | 1 | 1 | 원화 1장(낮·밤 두 칸) | `Sun. Moon. Sun. Moon.` |
| 유닛 그림책 `curriculum-{things,colors,numbers,animals}` | 4 | 5 | 책마다 원화 1장을 5쪽이 함께 씀 + 낱말 카드 | 쪽마다 `Sun. Moon.`처럼 낱말 둘 |
| 테마 유닛 그림책 `island-one-<unit>`(my-room … island-review) | 26 | 3 | 26권 모두 공용 `book-stage.webp` + 낱말 카드. 장면 원화 없음 | 쪽마다 `bag. bed.`처럼 낱말 둘 |
| 극장 `pip-picnic`(PlaySpaces theater) | 1 | 4 | 원화 아틀라스(2×2, 장면마다 다른 그림) | 화면 `Sun. Bag.` / 녹음은 한국어 서술 두 문장 + 영어 낱말 둘 |
| 극장 `pip-snack` v1 | 1 | 4 | 원화 아틀라스(2×2) | 화면·녹음 모두 `Bread. Cup.` |
| **합계** | **33** | **107** | | |

제외한 것:
- `the-race-b0cfe86a`(colors-race-01 유닛): StoryWeaver CC BY 4.0 책이다. 「공개 라이선스 책」 원천으로 따로 센다. 이미 꾸러미 7419994a rev 1이 있다.
- 노래(chant 66곡)는 이야기가 아니라서 뺐다.
- island3 읽기 책과 섬 2 책은 대상 섬이 아니라서 뺐다.

## 2. 판정

- **쪽마다 영어 한두 문장이 있는 이야기: 0편.** 33편 모두 쪽 글이 낱말 둘을 마침표로 끊은 조각이다. 극장 소풍 이야기의 문장은 한국어뿐이다.
- **새 낭독만 더해서 읽어 줄 책이 되는 이야기: 0편.** 낭독보다 본문이 먼저 모자란다.
- **새 영어 본문 + 또렷한 벌 낭독이면 지금 원화로 읽어 줄 책이 되는 이야기: 2편** — `pip-picnic`, `pip-snack`. 장면 4개에 각각 다른 원화가 있고, 출발→끝의 흐름이 있다.
- **조건부 4편**(`curriculum-*`): 5쪽이 같은 그림을 쓴다. 되풀이 문형 책(예: `I see the sun.`)으로 다시 쓰고, 쪽 그림을 잘라 내거나 새로 그려야 한다.
- **책이 아님 27편**:
  - 1쪽뿐인 sun-moon 1편
  - 공용 무대 그림을 쓰는 낱말 카드 책 26권. 그림과 본문이 모두 새로 필요해서 사실상 「새 본문」 원천이다.

## 3. 녹음

- 녹음 파일은 고유 96개다(쪽 참조 107). 모두 **SAPI 설치 음성**이다.
  - 영어: Microsoft Zira Desktop
  - 소풍 이야기의 한국어 섞인 녹음: Microsoft Heami Desktop
- **Gemini 또렷한 벌(clear)·이야기 벌(story)은 0개**다.
- 해시:
  - 95개는 `audio-hashes.json`·`read-along.json`·`story-snack-v1.review.json`에 적힌 해시와 파일 바이트가 일치한다(불일치 0).
  - `sun-moon/story.wav`는 해시 기록 자체가 없다. 파일 해시는 JSON에 적었다.
- Gemini WIP:
  - `voice-g1.json`은 이 worktree와 main HEAD 모두 빈 맵이다.
  - main-serving 작업 트리에는 **미커밋 WIP**(다른 세션)가 있다. picnic-2·3과 snack-1~4를 Gemini로 바꾼 것으로, 목소리는 Leda와 Sulafat이다.
  - 이 WIP는 같은 글(낱말 둘·한국어 섞임)을 다시 읽은 것이다. 그래서 읽어 줄 책 낭독(새 본문의 clear 벌)으로는 쓸 수 없다. 통합된 것도 아니다.
- `pip-snack` r2(`content/play-story-assets/pip-snack/r2`): `awaiting_review` 상태이고 발행 기록이 없다. 녹음은 v1과 바이트가 같은 Zira 녹음이다.

## 4. 꾸러미로 만들려면

`play_book_bundles.book_id`는 `library_books(id)` NOT NULL FK다. 자체 이야기에는 지금 자리가 없다.

1. **책 자리**: `library_books`에 `source='manual'` 행을 하나 넣는다(이야기마다 하나). source CHECK에 이미 있는 값이라 DDL은 필요 없다. 다만 DB 쓰기이므로 SQL·SHA를 보여 주고 승인받아야 한다.
2. **본문**: 쪽마다 영어 한두 문장을 새로 쓴다.
   - 섬 1 낱말 안에서 쓰고, 두 AI 검수를 거친다.
   - 꾸러미 `story.source`는 `'original'`이다. 이 「원문」이 새로 쓴 자체 본문이라는 점을 attribution(자체 제작, 원화 출처 = 기존 산출물 경로·해시)에 적는다.
3. **쪽 그림**:
   - Play 원작 책 투영(`projectPlayOriginalBook`)은 `book-reader-assets` 보관 주소만 받는다.
   - 아틀라스를 장면 4장으로 잘라 **새 파일로 올린다**(새 해시). 원본 `story-picnic.webp`·`story-snack-v1.webp`는 그대로 둔다.
4. **낭독**:
   - `narration_v2`의 clear 벌을 모든 문장에 Gemini(`gemini-3.8-flash-tts`)로 새로 만든다.
   - 주소는 `play-book-audio/<bookId>/clear/<sha256>.wav`이고, `narration_sets:['clear']`(해시 제외 칸)로 적는다.
   - story 벌은 열린 뒤에 채운다.
5. **꾸러미 요소**: opening, words(3~6), questions(2~3), try, home_mission_ko, talk_card, `level:1`을 채운다. narrationGate(연출표 확정, 섬 1~2에 강한 연출 없음)도 통과해야 한다.

## 5. 해시 계약을 지키는 방법 — 참조와 복사만, 덮어쓰기 금지

- **바꾸지 않을 것**:
  - 코드·데이터: `stories.ts`의 PLAY_STORIES, `catalog.ts`, `island-one.ts`, `letter-island-release.bundle.json`, `island-one.bundle.json`
  - 소리·그림: `/kids/media/{sun-moon,curriculum,expansion}/*.wav|webp`
  - 해시 기록: `audio-hashes.json`, `read-along.json`
  - 극장 v1
- 발행된 섬 1~2 코스는 지금 경로·해시 그대로 옛 SAPI 녹음을 재생한다. 읽어 줄 책은 **새 id의 별도 산출물**이다(예: `own:pip-picnic@1`).
- 원화는 경로와 sha256으로 **참조**하고, 쪽 그림은 **잘라 낸 복사본**을 새 주소에 올린다.
- 낭독은 **새 주소**에만 쓴다. 옛 `/kids/media/expansion/story-*.wav`를 Gemini 파일로 덮지 않는다.
- `voice-g1` swap에 읽어 줄 책 clip을 넣지 않는다. swap은 발행된 코스의 재생 소리를 바꾸는 장치다.
- 새 꾸러미 행은 자기 `elements_sha256`만 갖는다. 기존 꾸러미 해시에는 영향이 없다.
- `narration_sets`·`word_count`는 `BUNDLE_HASH_EXCLUDED_KEYS`라서 나중에 더해도 해시가 바뀌지 않는다.
- 극장 v1을 고치려면 story-publication 경로에서 새 revision으로 발행한다. 그렇게 해도 읽어 줄 책은 그와 독립이다.
