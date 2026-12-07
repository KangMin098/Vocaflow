# Kids V0 네 유닛 콘텐츠

`catalog.ts`의 직접 편성한 20코스와 서버 전용 `quiz-catalog.ts`의 4×5문항을 위한 로컬 제작 자료다. 낱말은 하늘·생활 물건, 색, 수, 동물의 기본 뜻으로 제한한다. V-Level은 모두 V0이며 유닛·날짜 번호는 새 수준 체계가 아니다.

## 재생성

저장소 루트에서 실행한다. DB·Storage·외부 공개는 하지 않는다.

```powershell
python scripts/kids/curriculum/encode-images.py
powershell -NoProfile -File scripts/kids/curriculum/generate-audio.ps1
powershell -NoProfile -File scripts/kids/curriculum/publish-quiz-prompts.ps1
```

- 그림 원본은 `output/kids/curriculum/`에 보존한다. Codex 내장 이미지 생성 도구로 만든 자체 원화이며 정확한 프롬프트·제공용 경로·해시는 `illustrations.json`에 있다. WebP 변환은 인코딩만 한다.
- 사전 생성 음원 대본 122개는 `media.json`에 있다(기존 116개 + B5 방·시간 안내 6개). 그림책 각 쪽은 그 쪽의 V0 영어 낱말 두 개를 그대로 읽으며 한국어 안내와 분리한다. 기존 유효 WAV는 보존한다. 현재 초안의 특정 녹음만 교체하려면 `-ForceClip <id>`를 명시한다.
- 학습용 영어 화자는 Microsoft Zira, 안내와 퀴즈의 다른 화자는 Microsoft Heami다. Heami는 이중 언어 시스템 화자이며 원어민 교사·어린이가 발음 품질을 검증한 음원은 아니다. 유료 API 키나 브라우저 음성 합성을 요구하지 않는다.
- 퀴즈 단어명 원본은 공개 경로 밖 `output/kids/curriculum/audio-source/`에 보존한다. 공개 파일은 문항 ID만 사용하며 정답 낱말이 파일명에 없다. 선택지 비교 소리는 학습 화자이고, 퀴즈 질문은 다른 화자다. 답·정오 피드백은 다섯 응답 제출 전에는 전달하지 않는다.
- 색과 수는 원래의 SVG를 재사용한다. 퀴즈에서는 색 표면 모양·수량 배치를 바꾼다. 사물·동물은 학습/퀴즈 두 원화의 고정 아틀라스 칸을 사용한다. 그림책의 실제 낱말 단추 두 개는 동일 검토 그림을 크게 보여 주며 생성 배경의 임의 위치나 수량을 정답으로 쓰지 않는다.

## 수용 경계

`kid_safe=true`·V0 소속·모든 실제 미디어 파일이 확인돼야 열린다. 20일은 직접 편성한 20회분이며 실제 어린이의 회당 15분 사용을 입증한 숫자가 아니다. 코스·책 노출과 지원 연습은 FSRS·숙달을 갱신하지 않는다. 퀴즈도 이 단계에서는 유닛 진행용 평가 영수증이며 전역 숙달로 승격하지 않는다. 다섯 응답을 제출한 시도와 지원 단계의 서버 진행은 DB에 남는다.
