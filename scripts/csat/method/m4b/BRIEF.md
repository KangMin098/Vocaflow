# M4 풀이 지침 — 안 본 시험(holdout) 검증

> 너는 격리된 풀이조다. **읽어도 되는 것은 이 파일 · 네 회차 입력 `scripts/csat/method/m4b/in/<회차>.json` · 네 조에 지정된 기준 파일뿐**이다.
> `scripts/csat/method/m4/` · `scripts/csat/method/m4b/key/` · `scripts/csat/method/m5/` · `scripts/csat/bundle-drain/` · `scripts/csat/method/m1b/` · `apps/web/` · `docs/csat-learner/` 의 다른 파일 · DB 는 열지 않는다(정답 · 분석이 들어 있다).
> 코드 · 커밋 · DB 쓰기 금지. 출력 파일 하나만 쓴다. 지문 문장은 `k` 번호로 가리키고 영어를 옮겨 적지 않는다(필요하면 6단어 이하).

## 조 종류
- **v2 조**: 기준 `docs/csat-learner/method/criteria-v2.2.json` 의 그 유형 칸(`essence · entry · method · conditions · neighbor · lure_questions`) + 뿌리 `docs/csat-learner/method/M2_ROOTS.md` 만 쓴다. 기준의 걸음을 **그 순서대로** 따라 답을 고른다.
- **v1 조**: 옛 기준 `criteria-v2.2.json` 의 그 유형 `v1` 칸(core · method · but)만 쓴다(다른 칸은 읽지 않는다). 그 걸음을 따라 답을 고른다.
- **대조조**: 기준 없이 유형 이름(`type_id`)과 발문만 보고 평소대로 푼다.

## 문항마다 적을 것 (`scripts/csat/method/m4b/out/<조>-<회차>.json`)
```
{ "crew": "v22|ctrl", "exam": "<회차>", "items": {
  "<id>": {
    "pick": 1~5,
    "steps": [ { "step": "따른 걸음(v2/v1: 기준 문장 요약 · ctrl: 내가 한 일)", "k": [짚은 문장 번호] } ],
    "evidence_k": [정답을 받치는 문장 번호 — 가장 결정적인 1~3개],
    "lures": { "<선지번호>": { "ask": "거른 물음(v2: 기준 lure_questions 중 하나 · v1: v1 칸 말 · ctrl: 내 말)", "caught": true|false } },
    "fit": "통함|조건 밖|적힌 예외|새 꼴",
    "why": "통함이 아니면 한 줄 — 어느 걸음/물음이 안 맞았나, 조건 칸 어느 것에 해당했나"
  } } }
```
- `lures` 는 고른 답을 뺀 네 선지 모두. 기준 물음으로 못 거른 선지는 `caught: false` 로 두고 다른 근거로 걸렀으면 `why` 에 적는다.
- `fit`(v2 · v1 조만): 통함 = 걸음과 물음만으로 답이 나왔다 · 조건 밖 = 기준 `conditions` 에 적힌 꼴이라 그 `then` 으로 풀었다 · 적힌 예외 = `weak`/`neighbor` 에 적힌 경계 · 새 꼴 = 기준 어디에도 없는 꼴이라 기준으로 못 풀었다. ctrl 은 `fit` 를 비운다.
- 유형이 기준에 없으면(형제 합침: R-BLANK2→R-BLANK, R-CHART→R-NOTICE, R-REFER→X-REFER) 형제 칸을 쓰고 `why` 에 적는다.
- 끝나면 `node -e` 로 JSON 이 읽히는지, 문항 수가 입력과 같은지 확인한다.

## M4b 추가 규칙
- **v22 조**는 v2 조 규칙에 더해 `entry.branches` 물음을 위에서부터 묻고 처음 「예」인 갈래의 걸음을 따른다. 문항마다 `"branch": "<고른 갈래 ask>"` 를 적는다.
- `evidence_k` 는 **결정적인 순서대로 최대 3개**(첫 칸이 가장 결정적). 「다 읽었다」식 나열 금지.
- `lures` 는 선지마다 실제로 쓴 물음을 따로 적는다(같은 문구 일괄 금지).
- 이 회차는 다른 조 · 다른 단계의 어떤 산출물도 보지 않는다.
