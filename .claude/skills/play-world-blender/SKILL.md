---
name: play-world-blender
description: everyEn Play 「살아 있는 영어 세계」의 3D 자산(낱말 물건 · 핍 · 장면 세트)을 Blender headless 스크립트로 만들고 · 고치고 · 재고 · 내보낼 때 부른다. world-src/ 아래 조립 자료(JSON)·장면 자료·장부를 다루거나, glb·네 각도 렌더·낱말 카드·2.5D 조각을 뽑거나, 3D 자산이 「그 낱말로 보이는가」를 판정할 때 쓴다.
---

# play-world-blender — 세계 공장 실행 계약

설계 정본: `docs/vocaflow-2.0/PLAY_LIVING_WORLD_DESIGN.md`(§9 그림 · §10 제작 · §12 장면 자료 · §14 기준). 이 스킬은 그 설계를 **어떻게 실행하는가**만 적는다. 설계와 다르면 설계가 이긴다.
진행 기록: `docs/vocaflow-2.0/PLAY_WORLD_PROGRESS.md`. 조사 근거: `world-src/research/`.

## 1. 스크립트 규칙

- **실행 한 줄이 정본이다.** `node world-src/blender.mjs <명령> [인자]` → 내부에서
  `blender -b --factory-startup --python-exit-code 1 --python world-src/run.py -- <명령>` 을 부른다.
  MCP·GUI·뷰포트 상태에 기대는 결과는 정본이 아니다. 공식 Blender Lab MCP 는 장면을 들여다볼 때의 보조로만 쓴다.
- **판 고정.** `world-src/ENV.md` 의 빌드 해시와 다르면 `run.py` 가 시작에서 거부한다(종료 2). 판을 바꾸면 ENV.md·이 스킬 §1 「판이 바뀌면」을 함께 고친다.
- **데이터 API 먼저.** `bpy.data` · `bmesh` · 평가된 메시(`evaluated_get` → `bpy.data.meshes.new_from_object`). `bpy.ops` 는 대체가 없을 때만(굽기 `object.bake`, `uv.smart_project`, 내보내기), 그때는 `bpy.context.temp_override(...)`.
- **크게 실패.** 예외를 삼키지 않는다. 종료 코드: 0 통과 · 1 스크립트 오류 · 2 환경 거부 · 3 검사 불통과.
- **결과는 파이썬이 직접 쓴다.** 명령마다 마지막에 `RESULT {json}` 한 줄과 장부 파일. Blender 의 로그 줄은 파싱하지 않는다(5.0 에서 형식이 바뀜).
- **시드.** 난수는 조립 자료를 정규화한 JSON 의 sha256 앞 8바이트에서 만든다. `random.Random(seed)` 만 쓰고 전역 `random` 은 쓰지 않는다.
- **렌더 결정성.** 정본 렌더·굽기는 Cycles CPU · 샘플 고정 · 적응 샘플링 끔 · `seed` 고정 · 디노이즈 끔 · 뷰 변환 Standard · Look None. GPU·EEVEE 는 미리보기만(화면 없는 Windows 에서 EEVEE 미지원).
- **판이 바뀌면 달라지는 API**(4.x → 5.x): 엔진 `BLENDER_EEVEE_NEXT` → `BLENDER_EEVEE` · `scene.node_tree` 대신 `scene.compositing_node_group` · `use_nodes` 폐기 예고 · `ImageFormatSettings.media_type` 을 `file_format` 보다 먼저 · 렌더 패스 이름(`Z` → `Depth`) · `scene['cycles']` 같은 dict 접근 금지 · 4.4 부터 액션 슬롯(`action.slots`, `animation_data.action_slot`).

## 2. 재서 확인하기

스크립트가 돌았다는 것은 통과가 아니다. **평가된 장면의 세계 좌표와, 내보낸 glb 를 다시 들여온 값으로 잰다.**

| 검사 | 재는 법 | 심은 결함(먼저 실패해야 함) |
| --- | --- | --- |
| 자리(slot) | 물건 경계 상자 ↔ 자리 부피: in = 안쪽 부피에 바닥 중심이 듦 · on = 바닥이 받침 윗면 ±0.01 이고 중심이 윗면 안 · under = 꼭대기가 받침 아랫면 아래이고 중심이 발자국 안 | cup 을 box.on 에 두고 「box.in」 검사 |
| 뚫음 | BVH 겹침(서로 다른 물건 사이 삼각형 교차 0) | 두 물건을 같은 자리에 |
| 바닥 닿음 | 받침이 있는 물건의 최저점이 받침 면 ±0.01 | 0.2 띄움 |
| 카메라 | 네 각도 모두 경계 상자 8점이 화면 안(여백 4%) | 카메라를 바짝 당김 |
| 법선 | 면 법선이 몸 중심에서 바깥(닫힌 몸만) · 음수 스케일 0 | 면 하나 뒤집기 |
| 겹친 꼭짓점 | 같은 자리 꼭짓점(거리 < 1e-5) 0 | 꼭짓점 복제 |
| 예산 | 다시 들여온 glb 의 삼각형 · 텍스처 크기 · 파일 크기 | 삼각형 4천 물건 |

- 새 검사는 `world-src/fixtures/` 의 결함 자료에서 **먼저 종료 3 으로 떨어지는 것을 본 뒤에만** 정상 자산에 쓴다. `node world-src/blender.mjs selftest` 가 이것을 돈다.
- skip · 미실행은 통과로 적지 않는다(장부의 판정은 PASS · FAIL · BLOCKED 셋).

## 3. 종이 공예 문법

- 재료는 넷뿐: `paper`(얇은 결 · 접힌 자리) · `card`(골판지, 단면 물결) · `felt`(보풀 결) · `thread`(실밥·바느질 띠). 절차식 결 → 512 한 장으로 굽는다.
- 기본 조각(`world-src/lib/prims.py`): `plate`(두께 있는 판, 외곽선 점 또는 원) · `box` · `cylinder`(위·아래 반지름 따로 = 원뿔대) · `cone` · `strip`(접힌 띠, 접는 자리 수) · `blob`(펠트 덩어리, 축별 크기) · `ring`(손잡이·고리) · `thread`(곡선 위 가는 관). 조각마다 `bevel`(모서리 굴림) · `thick`(두께) · `seg`(분할) 매개변수.
- 물건 하나 = 조립 자료 `world-src/things/<word>.json`: `parts[]` 각각 `prim · size · at · rot · mat · color · (layer25)`. 손으로 조각하지 않는다. 사람이 손대지 않아도 같은 결과.
- 색은 팔레트 이름으로만(`world-src/palette/island1-dawn.json`). 색 낱말(red · blue)은 물건이 아니라 재질 색.
- 보는 각: 앞(방위 0) · 옆(90) · 위 비스듬(앞 위 55°) · 뒤(180). 정사영, 경계 상자에서 `ortho_scale` 계산.
- 금지: 글자·숫자·기호를 면이나 텍스처에 굽기 · 사람·아이 얼굴 · 다른 게임·만화·상표를 닮은 모양·이름(파일 이름·주석 포함) · 무서운 것.
- 2D 원화와 같은 세계: 그래픽 세션 원화(`Vocaflow-play-papercut/art-src/game/story/masters/`)의 색·모양을 첫 기준으로 읽는다(읽기만). 굽기 뒤 `project.py` 가 원화 정면 그림을 보이는 면에 입히고, 칸마다 원화 평균색으로 옮긴다(조립 자료 `"paint": false` 로 끔).

## 4. 웹으로 내보내기

- Blender 내장 exporter 하나로 끝낸다(5.3 에 meshopt · WebP · KTX2 가 들어 있음, 바깥 실행 파일 불필요):
  `export_format=GLB · export_apply=True · export_yup=True · export_meshopt_compression_enable=True(EXT_meshopt_compression) · export_image_format=WEBP · export_draco_mesh_compression_enable=False`.
- 한 묶음 안에서 압축을 섞지 않는다(meshopt 만, Draco 끔). 웹은 `MeshoptDecoder`(three/examples/jsm/libs) 를 쓰고 CDN 디코더를 부르지 않는다.
- 재질은 웹에서 살아남는 것만: Principled 의 Base Color 텍스처 하나 + 거칠기 상수. 절차식 노드는 굽고 나서 버린다.
- 뼈는 변형 뼈만(`export_def_bones=True`), 동작은 액션마다 한 클립(`export_animation_mode=ACTIONS`), 입 모양은 셰이프 키(모프 타깃).
- 예산(넘으면 내보내기 실패, 종료 3): 낱말 물건 삼각형 3,000 · 텍스처 512 한 장 · glb 300KB / 핍 삼각형 12,000 · 텍스처 1024 한 장 · 뼈 40 / 장면 그리기 호출 100 · 삼각형 15만.

## 5. 장부와 판정

- 장부 `world-src/ledger/assets.jsonl` — 자산마다 한 줄: `id · kind · spec_sha · blender · build_hash · engine · samples · seed · tris · tex · glb_bytes · glb_sha · renders{angle: sha} · bbox · tries · secs · verdict`.
- 판정 JSON `world-src/review/<id>.json` — `{ id, renders:[sha], reviewer:{model, kind:"ai_review"}, items:{word_ok, papercraft_ok, distinct_ok, safe_ok, same_world_ok}, notes }`. 그리지 않은 모델 둘(서로 다른 회사 권장). 사람 검수로 세지 않는다. Codex 는 주간 사용량 80% 에서 멈춘다.
- 통과시키려고 판정 지침을 느슨하게 고치지 않는다. 지침을 고치면 고치기 전 판정을 남긴다.

## 6. 하지 않는 것

외부 3D 자산·HDRI·텍스처 내려받기(CC0 도 먼저 묻는다) · 생성형 3D 서비스 · 결제 · 로그인 · 클라우드 렌더 · DB·Storage 쓰기 · 운영 반영 · push · 텔레메트리가 켜진 MCP · 사용자 애드온 · 고정되지 않은 판 · 정본에서 GPU/EEVEE · Rigify 와 자동 가중치에 통째로 기대기 · 바깥 스킬 통째 설치·딸린 스크립트 실행 · 품질이나 학습 효과를 사람 확인 없이 주장.

## 고친 기록(차례마다 한 줄)

- 2026-12-25 1차: 판 5.3.1(6dba84d904e6). exporter 에 meshopt·WebP·KTX2 내장 확인 → glTF-Transform·ktx 실행 파일 없이 간다.
- 2026-12-25 2차: bevel 이 짧은 모서리를 접으면 겹친 꼭짓점이 남는다 → `prims._finish` 가 bevel 뒤 `remove_doubles(1e-5)` (물건 여러 개·핍 34점에서 같은 결함).
- 2026-12-25 2차: 핍 동작은 클립마다 action 하나 + 모양 키 action 이 따로 생긴다 → 내보내기 `export_animation_mode="NLA_TRACKS"` 로 트랙 이름 기준 합친다(안 하면 sleep.001 같은 반쪽 클립).
- 2026-12-25 2차: 뼈 회전은 뼈대 축으로 주고 `bq.inverted() @ rw @ bq` 로 바꾼다. 「포즈가 이상하다」면 먼저 팔 길이·머리 크기 비례를 본다(cheer 가 볼 만지기로 읽힌 원인은 회전이 아니라 짧은 팔).
- 2026-12-25 2차: 한 프로세스에서 불투명 렌더 뒤 조각을 찍으면 RGB 설정이 남아 조각이 불투명해진다 → 조각 전 `setup_render(transparent=True)` 다시. 배경 조각은 불투명으로(투명이면 합성에서 빈칸).
- 2026-12-25 2차: glTF 들여오기는 뼈 모양용 메시를 따로 만든다 → 뼈대 자식 메시만 몸으로 센다. 장면에서 물건은 놓기 전 모두 방 밖에(원점에 겹쳐 두면 서로 받쳐 뜬다).
- 2026-12-25 2차: 판정 기준 원화는 `story/masters`(지시 §0-4) — `W/words` 로 잘못 비교한 판정은 지우고 다시. Codex 주간 사용량은 exec 출력에 없다 → `CODEX_HOME/sessions/**/rollout-*.jsonl` 의 `rate_limits`(window 10080분)로 읽고 80% 에서 멈춘다.
- 2026-12-25 3차: 원화 입히기(`lib/project.py`) — Gemini 분할 마스크는 3분 넘게 걸린다 → 상자(`box_2d`)만 받고 배경색 군집 + 바깥에서 채우기로 로컬 오려내기(`review/segment.mjs`). sharp 에서 문턱 뒤 알파는 3채널이 된다 → `.extractChannel(0)`.
- 2026-12-25 3차: Blender `image.pixels` 는 0 행 = 아래 = UV v 0 이다. 원화는 위아래를 뒤집어 읽되 구운 화소는 뒤집지 않는다(둘 다 뒤집으면 엉뚱한 자리에 20%만 칠해진다 — 자홍 디버그 렌더로 찾음). 면 방향은 조각마다 뒤집혀 있으니 `|n·c|` 로 보고 보임은 광선으로만.
- 2026-12-25 3차: 맞춤이 조금만 어긋나도 옆 부분 색·눈코가 겹쳐 그려진다(침대 기둥에 담요 파랑, 개 얼굴 두 개) → 칸 설계 색과 색도가 먼 화소·어두운 잉크 선은 칠하지 않고, 실루엣 iou < 0.8 이면 그림을 옮기지 않는다. 고운 결(0.3mm)은 카드 크기에서 사라진다 → 4mm 얼룩결 한 겹(`mottle`).

## 빌린 생각

- EL4CTEO/blender-skills(MIT, v2.1.2 · 본문 미감사): 종료 코드 계약, 내보낸 glb 를 다시 들여와 재기 — 생각만, 코드 복사 없음.
- 「보이지 않는 장면을 재서 확인」·「데이터 API 먼저, 크게 실패」: 조율 세션이 든 aaddrick/scripting-blender-scenes · MartinRapcan/blender-claude-skill 의 요지(이 세션은 본문 미확인) — 생각만.
- glTF-Transform·meshoptimizer 문서(MIT)의 압축 선택 근거.
