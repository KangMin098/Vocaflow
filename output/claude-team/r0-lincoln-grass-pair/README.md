# R0 Lincoln / Grass 제목 문항 후보 비교 (T-0351)

- `comparison.json` — 두 문항의 식별·출처·구성개념 가설·오답 실패 이유·차이·판정(`CANDIDATE_ONLY`).
- `observation-prompts.json` — 학습자 화면용(지문·발문·선택지만). `observation-review-keys.json` — 검토 전용(정답·해설). 두 파일은 분리돼 있고 화면에 키 파일을 넣지 않는다.
- `inputs.mjs` · `build.mjs` 가 고정 입력 6개에서 만든다. `validate.mjs` → `validator-output.txt`.

## 한계

- 입력은 2026-10-27~28 역사적 스냅샷이다(`current_database_requeried=false`). 현재 DB 증거가 아니다.
- Grass 문항은 미적용 SQL 제안 파일에서 **문자열로만** 꺼냈다. SQL 은 실행하지 않았고 Grass 문항은 DB 에 없을 수 있다.
- 판정은 후보일 뿐이다. 난이도 동등·미노출·효과 PASS·독립 전이 평가를 주장하지 않는다. 장르·관용 지식·길이·추론 방향 차이로 사전/사후 비교는 성립하지 않는다.
- 관찰 필드는 설계 서술이며 DB enum·엔진이 아니다. 값은 모두 UNKNOWN/NOT_RUN 이다. 학습자 관찰·연구·새 문항·권리·발행 변경은 없다.
