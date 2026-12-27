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
