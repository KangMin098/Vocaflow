# 섬 4~6 원화 — D2(움직임) → D1(원화) 넘기는 것 · 2026-12-27

**그림체는 펠트 입체다.** 사용자 지시(12-27 「그래픽 퀄리티 최소 이정도」, 15:55 「현재 작업의 수준은 많이 낮은거 같음」). 납작한 그림은 쓰지 않는다. 기준: `docs/vocaflow-2.0/PLAY_DESIGN_BASELINE.md`(feat/play-world), `art-src/game/quality-r41/QUALITY_FLOOR.md`.
**도구:** ChatGPT 웹 한 대화에서 이어 그리기. 낱말 그림 한 장 9칸(3×3) 투명 바탕. 16칸은 결이 뭉개진다. 다시 견주지 않는다.

## 된 것
- 낱말 그림 173 가운데 161(`apps/web/public/kids/media/word-island/pics/<낱말>.webp` 480², 묶음 시트 `words-01…11.webp` 800² 칸 200).
- 지도 `island4·5·6-level-map.webp`(길 모양 셋이 같다 — 자리를 한 번만 재면 된다), 무대 `stage-desk·cave·stump-island4·5·6.webp`(글자판·돌 무대·그루터기 자리는 섬 3 과 같다), 첫 화면 땅 `home4·5·6-mid.webp`(투명). 모두 1536×1024.
- 자동 검사(빈 칸 · 옆 칸 침범 · 크기 · 투명) 통과. **다른 모델 판정은 하지 않았다. 앱 화면에 넣어 보지 않았다.**

## 남은 것 — 다음 한 걸음부터
1. 낱말 12: alien electricity villager tasty naughty rectangle papaya beak spider thirsty yam cloth. **alien 은 눈 셋에 초록 몸으로 나와 기존 영화 캐릭터를 닮아 뺐다**(raw/f14 의 아홉째 칸, 쓰지 말 것). 연보라 둥근 몸 · 긴 눈자루 둘 · 다리 넷으로 다시.
2. 다시 그릴 것 5: present(손만 떠 있다) · toe(발이 잘려 보인다) · little(코끼리 발이 주인공처럼 크다) · mat(문이 더 크다) · f01 의 아홉 낱말 break…basketball(흰 바탕으로 받아 그림자에 흰 테가 남았다 → 투명으로 다시).
3. 대조 장면 37(`contrast.txt`) → `media/word-island/contrast/<장면>.webp` 640². 상자·빨간 공·주황 고양이가 칸마다 같아야 한다.
4. 다른 모델 판정 한 번 → 구현 세션이 자산 표에 올린다.

## 이어 그리는 말(낱말 시트)
첫 장은 `ref/s1.jpg s2.jpg s3.jpg` 를 붙이고: handmade needle-felt and thick cut-paper miniatures, real volume and fibres, warm key light from the upper left, NOT flat vector, NOT glossy plastic. 그 다음 장마다:

> Create the next sheet with exactly the same style, needle-felt material, volume, light and otter as the last one, same rules (no text, no humans, no scenery or grass patches, nothing flat). One square 1:1 image, 3x3 equal cells, each picture centred and filling about 88% of its cell, wide empty gutters, nothing crosses into another cell. OTTER COLOUR: keep the clean medium cobalt blue of the FIRST sheet (about #3566B0), never violet or purple; neutral daylight. BACKGROUND: fully transparent (real alpha channel), no white backing, no halo. CELLS, left to right, top to bottom: 1. … 9. …

칸의 말은 `scenes.txt`. 대화: 낱말 https://chatgpt.com/c/6b30b6e2-ff24-83ec-8221-38de5c24b0aa · 지도와 무대 https://chatgpt.com/c/6b30b846-a870-83ee-a0e8-81e6e7775846 (사용자 계정)

## 받아서 오리는 법
화면에 그림을 꽉 채워 위 반·아래 반·투명도(밝기로) 석 장을 찍어 `raw/<시트>-0 · -1 · -m.jpg` → `python3 cut_felt.py raw cells-felt.json scenes.txt <출력>`. 배경은 `wide.py`, 투명한 땅은 `home.py`. 내려받기가 되면 원본 PNG 를 바로 쓰는 편이 낫다.

## D1 진행 기록 (2026-12-27 오후 · Claude)
- 모델·설정: ChatGPT Astra 6.3 · 생각 가벼움(Light). 시트 한 장 약 5~8분(스스로 고쳐 다시 그림). 내려받기는 blob 앵커로 되고 .tmp 가 완전한 PNG 다(이름 바뀌기 전에도 복사 가능). 오리기는 `cut_png.py`(원본 알파) · 시트 재조립은 `rebuild_sheets.py`. opencv-python-headless 가 필요하다.
- 1번 끝: 낱말 12 + 다시 그림 5 + f01 아홉 → 173/173 (`0d05f78f10`). 다른 모델(Opus) 판정 19/25 = 76%.
- 3번 진행: 대조 장면 1묶음 9/37 (`3919305336`). 프롬프트는 `r58-contrast-prompts.json`(2~5묶음). 2묶음 생성 중이었다.
- 탈락 6 (한 번 다시 그릴 것): villager(곰 → 수달로) · tasty(수달 전체, 팔 안 잘리게) · beak(부리가 크게 보이게) · little(코끼리 발이 칸 안에) · mat(바닥·문 빼고 매트만) · church(뾰족탑·작은 십자).
- 섬 5·6 낱말·쪽·지도·조각은 아직 시작 못 했다. 섬 3 의 빠진 그림 70은 납작한 그림체 기준의 `words-isl3/r58-list.mjs`(커밋 안 함)를 만들었으나 기준이 펠트로 바뀌어 쓰지 않는다 — 펠트로 새로 만들어야 한다.

### D1 진행 기록 2 (2026-12-27 저녁)
- 섬 3: 61/61 그림(phonics-island/pics) 커밋. 판정(Opus) 51/61 통과 → 탈락 10 중 8 다시 그림 커밋, textbook·thank 는 마지막 시트 대기.
- 섬 4 대조 장면 37/37 완료(contrast/). 낱말 탈락 6(villager·tasty·beak·little·mat·church)은 마지막 시트로 한 번 다시 그림.
- 설정: ChatGPT 6.3 Astra Light · 장당 5~8분 · 섬 3 첫 시도 통과율 84%(51/61) — Light 로 낮춘 뒤에도 10%p 하락 없음.
- 아직: 섬 5·6 낱말(유닛 목록 대기) · 섬 6 상징물 조각 30.
- (18:25) 멈춘 까닭: 브라우저 확장 연결 끊김(두 번 재시도 실패) → Codex CLI 그림 생성으로 전환(`art-src/game/words-isl3/_codex-sheet.sh`, 생성 그림은 `$CODEX_HOME/generated_images`). 탈락 낱말 8 다시 그림 커밋. 섬 3 61/61 · 섬 4 낱말 173 · 대조 37/37 완료.

### D1 기록 (2026-12-27 18:45) — 14:57 이후 묶음
1. 만든 수: 섬 4 낱말 173/173(새 25 + 다시 6) · 대조 장면 37/37 · 섬 3 빈 칸 낱말 61 + 다시 10 = 61장 · 시트 PNG 원본 18장 보관.
2. 장당 시간: ChatGPT 웹 시트 5~8분(자체 검수 재생성 포함) · Codex CLI 시트 약 1분.
3. 첫 시도 통과율: 섬 4 새 낱말 19/25=76% · 섬 3 51/61=84% (다른 모델=Opus 1회).
4. 커밋: 0d05f78f10 · 3919305336 · 4d15f4e5bf · c6bee76705 · fa27142b6d · 92eada9fb9 · 42ce8e9c80 · 31dc8c4c35 · 4cc6ded123 · 3a00d8298d · 80d01ff4bb · 9f9accf635 · d06a13fdfe · 7d69cdae23
5. 도구: ChatGPT 웹 6.3 Astra Light(낮춘 뒤 통과율 하락 10%p 넘지 않음) · 확장 끊긴 뒤 Codex CLI 6.3 astra medium · 자르기 cut_png.py · 판정 Opus 서브에이전트.
6. 다시 그림 후 판정: 섬 3·4 다시 그린 16장은 내 눈 확인만 — 다른 모델 재판정은 아직 없음.
7. 낱말 그림 경로: 섬 3=papercut/phonics-island/pics · 섬 4=media/word-island/pics. 섬 3 은 검토 표 등록 전(요청 1번 진행 중).
8. 남은 것: 섬 3 나머지 빈 칸(195−61) · 섬 6 낱말 · 섬 2 이야기 쪽 그림 · 섬 1 옛 쪽.
9. 막힌 것: 없음(확장 끊김은 Codex 로 우회).
10. 지시 18:40: 검토 표 등록은 register-reviewed 규칙(서로 다른 두 모델 판정 영수증)을 따른다.

### D1 기록 (2026-12-27 19:20)
1. 18:20 이후 시트: 섬 6 낱말 시트 12장 + 다시 그림 3장 + 섬 3 다시 그림 1장 = 16장 (Codex CLI) 을 만들어 커밋했다 — 게시판에 적지 않아 안 보였을 뿐.
2. 섬 6 낱말 그림 106/106 완료(`media/story-island/pics/`) · 판정 Opus 96/106=91% 통과, 탈락 10 은 다시 그려 눈 확인.
3. 섬 3: 62낱말 그림 · 검토 표 묶음 r58 = 60낱말(Opus+Sonnet 두 모델 통과) · believe·money 는 두 번째 탈락이라 PLAY_LATER.
4. 커밋: eeef2bd366 · b671b99668 · 29ba570727 · 18dde62b3a · 95a41578dd · a095ce5684
5. 도구: Codex CLI gpt-6.3-astra(`words-isl6/run-sheet.sh`) · 시트 1장 약 1분 · ChatGPT 웹은 확장 끊김으로 못 씀(재시도 실패 뒤 전환).
6. 섬 6 은 106 전부 이 세션이 냈다 — D3 이 이을 나머지 없음.
7. 섬 3 남은 빈 칸은 D3(words-isl3b) 몫 — 이 세션은 더 안 그림.
8. 이제: 섬 2 유닛 맞춤 이야기 16편(first-picnic · everyday-review · animal-homes · garden-trip · outside-review · look-listen · night-day · snack-party · together-review · color-room · count-picnic · family-trip · animal-sounds · opposite-play · island-review · colors-race-01) 쪽 그림 — 첫 쪽 기준으로 인물·무대·빛을 맞춰 한 편씩.
9. 그다음 섬 3 이야기 · 섬 1 옛 쪽.
10. 막힌 것: 없음.
