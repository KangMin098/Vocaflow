# Trees 기존 자료 문맥 의미·해설 보정 산출물 (T-0346)

- `correction-artifact.json`: 패치 5개(어휘 canopy·reap·override 의 `meaning_ko` 추가 뜻 3, 제목·주제 문항 `k.rationale_ko` 2). `build.mjs` 가 고정 입력에서 만든다.
- `validate.mjs` → `validator-output.txt`: 입력 해시, 행 존재, 패치 5개·허용 필드, before 일치, 깊은 사본 적용 후 나머지 무변경을 검사한다.

## 한계

- 입력은 2026-10-27 SELECT 결과의 **역사적 스냅샷**이다(`current_database_requeried=false`). 현재 DB 상태의 증거가 아니다.
- **DB 에 아무것도 적용하지 않았다.** SQL·Auth·권리·사진·발행·학습자 기록은 건드리지 않는다. 적용은 별도 SQL 승인 대상이다.
- **Trees 는 R0 적격이 아니다.** 이 산출물은 적격성·공급 수용을 바꾸지 않는다.
- grammar_fix `111eabb1-3796-4cb6-a9f6-93bdb16b102f` 의 'while' 해설 오류는 범위 밖이다. 고치지 않았고 검토하지 않았다. 다른 문항·어휘도 검토 대상이 아니다.
- review_status 는 제작자 AI 검토까지다. 독립 의미 검토는 아직이다.
