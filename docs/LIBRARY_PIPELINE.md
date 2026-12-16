# Library Pipeline

삽화 작업 기록의 인물 저장·백업 파서는 공통 64명 상한을 사용한다. 기존 52명 규모의 도서도 ID·castVersion·검수 키를 자르지 않고 왕복 보존하며, 과거 `readerView`·`paintingContinuity` 불리언은 당시 검수 메모로만 유지한다. 인물별 나이대 참조는 계속 최대 6개이고, 백업을 불러오는 행위는 원문 복구·새 시각 검수·발행 승인이 아니다. 원문 해시가 달라지면 기존 검수 키와 Reader 범위를 자동 승계하지 않는다.

비로그인 첫 장 미리보기는 호출자의 RLS를 유지한다. DB가 본문을 제공하지 않을 때만 `public-book-sample.ts`의 닫힌 검수 샘플판 목록을 사용하며, 본문 SHA와 실제 도서 ID를 확인한다. 《주홍색 연구》·Ozma of Oz·The Magic City 외 신규 검수 12편, 발행된 SCP 15권, 2026-12-06에 검수한 현대 도서 5권의 첫 장을 제공하며, 상세 화면의 초기 HTML과 공개 API가 같은 검수 샘플을 사용한다. 샘플 목록과 별개로 현재 `published`·권리 안전 상태를 먼저 확인하므로 `curating` 도서는 계속 404다. Sugar는 인용 권리 보류로 샘플판 목록에서도 제외한다. 이 준비는 DB 발행·권리 HOLD 해제·임의 도서나 개인 text ID의 우회 조회가 아니다.

검수한 로컬 전체 작품 입력은 `@vocaflow/library-pipeline/reviewed-local`의 순수 함수 `prepareReviewedLocalBook`을 사용한다. 실제 취득 시각·부모 출처 ID·원본/선택 작품 SHA와 작품 전체를 덮는 장/쪽 UTF-16 범위를 받으며, 기존 `normalizeBook`·문단/문장 offset 계약으로 변환한다. 단위 사이 비공백 누락, 오래된 SHA, Unicode 분할, 전체 본문 재현 실패는 거부한다. 부모 선집이 같아도 `manual`의 `reviewed-local:<작품>:<전체 SHA>`로 입력을 구분하며 Gutenberg ID나 fragment를 꾸미지 않는다. 이 함수는 네트워크·DB·등록 UUID 생성·발행을 수행하지 않는다. 기존 원격 수집 `/api/lcp/process`에는 manual 처리 분기가 없으므로 이 결과를 큐에 넣어 자동 재수집시키지 않는다. 반환한 `ChapterSegment`·쪽 결속은 별도 승인한 실제 콘텐츠 저장/장 등록에서 사용하고, 분석·권리·발행 게이트는 그대로 유지한다. 같은 입력의 변환은 재실행 가능하며 DB 재적재·복구의 안전성은 별도 SQL 계약으로 검증한다.

삽화 보류 쪽은 닫힌 검수 판본의 장 정의에 `textOnlyPageNumbers`와 `imageBase: null`, `textOnlyReason: 'held-scene'`를 함께 기록할 때만 원문 쪽으로 연결한다. 실제 도서 ID·장·원문 SHA가 일치해야 하며 일반 resolver는 이 허용 목록 없이 그림 없는 정의를 수용하지 않는다. 이 쪽도 같은 문장 ID·본문 범위·듣기·이전/다음 순서를 유지하고 이미지와 이전 그림의 넘김 복제본을 생성하지 않는다. 혼합 장은 `basis: 'partial'`이며 삽화 완료로 계산하지 않는다. 위대한 유산 영화판 1장 2쪽·37장 5쪽은 이 경로를 유지한다. 오디세이아 영화판 21장 4쪽은 기존에 거부된 신원 공개 사건을 재현하지 않는 별개 원문 사건인 멜란티오스의 불·양털 준비 삽화를 독립 검수하여 연결했다. 24권·207구간과 전체 본문 범위는 그대로다.

《잃어버린 환상》 영화판은 기존 저장 원문 50구간의 SHA에 연결한 381컷과 원문 복구 대기 11쪽으로 구성한다. 이 11쪽에는 기존 원문 전용 쪽 계약을 적용하고, 복구 영향 구간은 `basis: 'partial'`로 둔다. 복구 영향 쪽의 검수 삽화 3컷은 누락 위치를 가로지르지 않는 `sceneEvidence` 범위만 출처와 대조된 독립 장면이며, `sourceRecoveryRequired`·도서 `sourceCompleteness: 'stored-source-unrepaired'`를 보존한다. 이는 누락 서명·추신의 복구나 전권 원문 완성을 뜻하지 않는다. Reader의 닫힌 JSON 수용은 원문 SHA·고정 이미지·장면 검수 결속을 사용하며 Admin 체크포인트 파서에 의존하지 않는다. 인물 52명의 원래 체크포인트와 검수 이력은 유지하고, 현 Admin의 40명 제한과 품질 버전 수용은 별도 미해결 상태로 남긴다.

《마법의 도시》의 ch08-p08·ch08-p09·ch09-p01은 원문 전체성과 양 크기 실물 검수는 확인됐지만 생성 당시 기준 이미지 전달 기록이 미확인이다. 기존 PNG/WebP는 보존하고 위 원문 전용 계약으로 연결하며, 나머지 98컷과 전체 101쪽 본문을 유지한다. 현재 기준 이미지와 다시 대조하는 검사만으로 원래 생성 때 참조 전달 증거가 복원됐다고 기록하지 않는다.

여러 원본 페이지로 이루어진 전체 작품은 로컬 입력의 `provenance.rawSources`에 각 원본의 URL·실제 원본 SHA·취득 시각을 따로 전달한다. 전체 취득 시각은 마지막 원본의 실제 취득 시각과 같아야 한다. 여러 HTTP 응답을 한 번에 받은 것처럼 가짜 단일 원본 SHA를 만들지 않는다. 원래 첫 5편으로 한정한 작품은 그 범위와 다섯 원본 결속을 보존하며 다른 개정판이나 후속편을 섞지 않는다.

CC BY·CC BY-SA 작품의 공개 출처 표시는 실제 판본의 `curation_metadata.publication_attribution`(`schema: vocaflow/book-attribution@1`, `credit`, `license`, `changes`, `sources`의 제목/공개 URL, 필요한 경우 `illustrationLicense`)를 사용한다. 표시 가능한 버전은 CC BY 3.0·4.0과 CC BY-SA 2.5·3.0·4.0이며, 원문과 새 삽화에 해당하는 버전을 각각 정확히 기록한다. 여러 저자가 집필한 판본에는 장별 저작자와 원문 링크를 최대 48개까지 기록할 수 있다. 상세·본문 미리보기·학습 리더는 공개 출처 표시 필드만 받는다. 발행 전에는 원문의 실제 판본과 이용허락, 변경 범위를 별도로 검수한다.

Story 제작 공정(2026-11-16): 새 easy_reader 과제에 충실한 압축·대화/단서/시점 보존·자연스러운 회차 기준을 포함한다. `story measure`는 기존 WLP·사전 V-Level을 재사용해 편집 목표와 분리한 판본 해시 결속 보고를 생성한다. 새 과제는 독자 관점 검수 profile을 요구하고 기존 검수 결속을 유지한다. 관리자에서 등록 후 계측을 자동 생성하며 실패는 본문 제출과 구분해 재시도한다. 시리즈·첫 회차 공개·활동 목록·판본 전환은 [LCP_STORY](./LCP_STORY.md)의 2026-11-16 개정이 정본이다. 독립 콘텐츠 검수 없는 발행은 계속 거부한다.

> D3 W1~W4(T-0189, 2026-10-27): 기존 Story 제작·검수·발행 체계를 재사용했다. C01 R2 u08의 로컬 S2/S3 비교와 비제작 Codex 검수, W2 기존 민감 맥락 전달(승인 dev 원장20261026235109)을 수용했다. C06은 특정 권리 결정이 제작용 정규화/snapshot/앵커/policy/export/각색보다 선행하며, 현재는 기존 원문 조사 위치표와 비실행 편집·검수 계획까지만 완료했다. 새 Story·권리 결정·발행·개인 진도 변경은 없다. [D3 결과·D4 인계](lcp-story/D3_FOLLOWUP.md).

LCP-D2 큐레이션 감사·설계(2026-10-26): 실제 코드·dev SELECT·공개1440/1280 화면을 대조해 [학습자 가치 중심 원천 선정·15후보·우선 비교5·최소 구현 계획](lcp-story/LCP_D2_CURATION.md)을 정리했다. 기존 Books·Story 제작/검수/발행 경로를 보존한다. 일반 `copyright_safe_in_kr`의 현재 의미는 소스 라이선스 휴리스틱이며 Story의 개별 source 권리 확인과 다르다. 인기 값 단위·선택 정보·실제 독서 반응의 공백은 후속 변경으로 분리했고 이번 감사에서 DB·발행·계정은 변경하지 않았다. 실제 흥미·수준 적합성·교육 효과는 미검증이다.

PDCP 단계 연결 보완(2026-10-21): hOCR CLI의 기본 출력 `bubbles.manifest.json`을 정제 CLI가 받지 못하던 단절을 수정했다. 자체 OCR 결과가 있으면 우선하고, 없으면 기본 hOCR 결과를 사용한다. intake·정제 manifest는 실제 입력 파일명을 보존한다. 격리 원본 이미지의 복원·3컷 분할과 직접 작성한 hOCR의 좌표 배분 후 정제·현대화 CLI를 검증한다. 외부 OCR 엔진의 인식 정확도를 검증했다는 뜻은 아니다.

기사 재분석 저장 보완(2026-10-21): 기존 어휘를 선삭제하지 않고 새 분석을 `(library_article_id, word)` upsert로 모두 저장한 뒤 이전 불필요 어휘만 정리한다. 실제 INSERT/UPDATE 실패를 주입해 기존 50행 보존과 오류 제거 후 동일 입력 재실행을 확인했다. 조회·정리 오류도 실패로 전달한다. 여러 HTTP 요청 전체의 원자성이나 동시 재분석 직렬화를 보장하는 변경은 아니다. 같은 글의 병렬 재분석은 피하고 실패 후 동일 입력으로 재처리한다. DB 스키마 변경 없음.

격리 실테스트 보완(2026-10-21): TCP는 실패 후 claim 복구 RPC 오류를 배치 실패로 반환하고, 이미 수확한 문서를 재처리할 때 현재 claim을 완료로 닫는다. 화면은 실패가 있으면 자동 반복을 멈춰 즉시 재요청으로 재시도 횟수를 소모하지 않는다. 응답 파싱/통신 예외로 처리 여부를 모르는 경우에도 큐 상태를 다시 읽는다. VCB는 보강 저장 오류를 성공으로 반환하지 않으며, 발행 시작 상태의 조건부 전이가 확인돼야 커밋한다. 재발행 실패는 기존 공개 상태를 보존하고 상태 복구 오류를 별도로 알린다. 공유 DB 변경 없이 실제 스키마를 복원한 격리 PostgreSQL에서 실패 주입·복구와 50단어의 전체 발행을 실행했다. [단계별 검증과 남은 범위](admin-restructure/pipeline-depth-audit.md).

도서 큐의 초기 상태 조회와 폴링은 관리자 GET `/api/admin/library/curation-jobs?kind=voice|quiz|review`를 사용한다. 기존 세션/RLS·큐 조회 함수·응답 형식을 유지하며, 읽기 Server Action과 URL 선택이 겹쳐 목록·상세가 재마운트되던 경합을 제거한다. 적재·삭제 등 변경 액션은 그대로다.

기출 소재 집계 보완(2026-10-20): 요약 16개·사유 12개 count는 각각 순차 조회하고 실패를 0건으로 대체하지 않는다. 공정은 요약 후 사유 집계를 시작하며 두 조회가 끝나기 전에는 미측정 상태다. 무거운 요약의 자동 재시도·창 포커스 재요청은 끄고 수동 재시도를 제공한다. 실제 전체 요약 지연은 [사용성 점검](admin-restructure/usability-audit.md)에 공개한다. DB 함수·인덱스·정책 변경 없음.

ACP 목록 조회 보완(2026-10-20): 검수 목록의 실제 statement timeout을 조사하고, 관리자/큐레이터의 신원·계정 상태 확인 뒤 기존 서버 전용 관리자 조회를 사용하도록 했다. 원래 상태·소스·페이지·정렬과 조회 실패 전파는 유지한다. RLS 정책·DB 스키마·콘텐츠 상태는 바꾸지 않는다. [전수 사용성 점검·실행 증거](admin-restructure/usability-audit.md).

최종 계보 실행 검증(2026-10-20): 기존 계획/수요/주문 RPC와 관리자 API를 실제 프로덕션 실행에서 통제된 합성 계정으로 연결했다. 등록/연결/개정/철회/개인 변경의 실제 DB 및 화면이 통과했다. 검증 전용 현재 주문·Workspace·권한은 종료했고 생산·발행·개인 납품은 수행하지 않았다. [최종 구성·프로세스·정리 결과](admin-restructure/final-acceptance.md).

Factory 주문 계보(2026-10-20, 사용자 승인 후 개발 DB 적용): 안정 커밋 `663f2eee8`의 정본 봉인/기획 5파일을 재사용한다. 별도 registry envelope로 개인 수요 서명·조건과 정확한 주문 판/해시·계획 문항을 결속한다. 등록/철회/요청 영수증은 추가 전용이며, 공용 자료는 학습자 간 재사용한다. 기존 후보 crosswalk·환산표·실제 생성/검수/출시/D2 납품 게이트는 유지한다. 후속 합성 주문 검증과 실제 생산/납품은 구분한다. [계약 및 기존 대비](admin-restructure/product-order-lineage.md) · [적용·사후 검증](admin-restructure/product-order-lineage-deployment.md).

관리자 v2.1(2026-10-19)은 콘텐츠·교재·사전·관측의 작업 공간을 재배치하고 Compose·CCP·PDCP 내부 탭을 URL에 보존한다. CCP의 초안·보관 포함 목록은 제작본으로 표시한다. 실행 주체·발행/RPC·재수집 보호·외부 드레인은 기존 계약을 유지한다. Compose 17개 서버 액션은 입력·외부 조회·DB 접근 전 공통 관리자 검사를 수행한다. 새 큐·엔진·DB 변경은 없다. [구현·지원 범위](admin-restructure/v21-delivery.md).

## CSAT 파생 콘텐츠의 원문 정책 v3 (2026-09-18)

최종 판정은 `source-eligibility.ts:evaluateSource` 한 벌이다. `judgeSource`는 기존 7축 진단이며 사용 허가에는 쓰지 않는다.
조판·감사·스냅샷·관리자 재검증은 같은 함수를 호출하고 학습자 RPC는 동일 판정의 DB 캐시와 revision을 검증한다.
reject·분석 누락·CEFR 초과는 사용 차단. 발췌 위치만 있으면 후보이며 승인된 지문이 아니다.

운영 순서(저장소 루트):

1. `SELECT ref_id, count(*) AS items FROM csat_dcp_items WHERE kind='article' GROUP BY ref_id ORDER BY ref_id`를 JSON으로 내보낸다.
2. `pnpm exec tsx scripts/textbook/source-policy-refresh.mjs --item-counts <JSON> --output <JSONL>` — 읽기 전용 dry run.
3. `--plan <JSONL> --limit 100`으로 실제 캐시와 비교한 필드·전후 값·연결 문항 영향 manifest를 확인하고 DB checkpoint before를 남긴다. 좁은 대상은 `--ids-file <UUID 목록> --output <JSONL>`로 내보내면 문항 수도 실시간으로 센다(최대 100편).
4. `--commit <JSONL> --limit 1`로 소량 검증 후 `--commit <JSONL> --limit 500 --all`로 적재한다. 유효한 과거 24시간 내 측정만 허용하며 최신 원문 revision·문항 수·canonical 입력을 대조한다. 동일 입력 재실행은 변경 0. 실패 시 출력된 nextOffset과 백업으로 범위를 확인한다. 동시 원문 갱신은 revision 불일치로 사용 차단되므로 최신 입력으로 다시 내보낸다.
5. checkpoint after/diff, `source-eligibility-scan.mjs`, `source-inventory-scan.mjs`, `scripts/audit/csat-sources-audit.mjs --check`로 확인한다. 스캔은 DB 읽기만 하며 UI JSON을 갱신한다. 한 원문은 관리자 inspector에서 재검증할 수 있다.

배치 전 캐시 백업은 `.agent-logs`에 기록한다. 복구는 해당 배치의 이전 값만 복원하며 원문/정답을 덮지 않는다.
원문 수정은 별도 revision 조건·본문 해시·앵커 영향 검증이 필요하다. 캐시 재검증은 내용 AI 판정을 대신하지 않는다.
VOA ingestion은 관측된 댓글 안내 문단 제거 후 최소 길이를 검사한다. 기존 450편은 문항 100개(4편)의 위치 영향 때문에 보존한다.
미판정 raw 는 **보관 판정 → 발췌 → 발췌 판정** 순서다(2026-09-24). 보관 판정은 **전문**을 읽는다(`plos-raw-triage-export` · 기준 `docs/source-check/criteria.md` · 절차 `scripts/csat/plos-raw-triage-brief.md`) — 30편 대조에서 앞 800어 판정은 보관할 17편 중 12편을 버렸고 서론·고찰 판정은 버릴 5편을 남겼다. 판정자 흔들림은 이중 판정 κ 로 관리한다. 길이·어휘·V-Level 은 순서에만 쓰고 버리는 데 쓰지 않는다. 결과는 `csat_fit.gate.retain` 에만 쓰이고 게시 적격은 열지 않는다. `plos-extract` 는 보관 판정된 원본만 자르고, 발췌본에 판정을 스스로 붙이지 않는다(판정 드레인이 읽는다).

**권리 표지 · PLOS 일괄 표기(DD-75 · 2026-09-24).** 라이선스로 원문을 버리지 않는다 — 적재기는 찾은 표기를 `license` 에 그대로 적고(없으면 `unknown`), 원문마다 `csat_fit.rights`(`rights-tag.ts`: class · evidence · attribution · needsResolution)를 붙인다. 서비스 차단은 여전히 `acp_classify_license` 트리거 → `copyright_safe_in_kr` 와 발행 적격 법적 축이 맡는다. ⚠️ 기존 PLOS 원본 **47,938행**은 수확기가 글마다 확인하지 않고 `CC BY 4.0` 을 일괄로 박은 것이다 — Solr `copyright` 필드로 보면 공유저작물 선언 글이 섞여 있다(`q=copyright:"public domain"` 18,185편). 이 행들은 원문 단위 확인이 필요하며 백필하지 않았다. 새 수확(`harvest-plos`)은 `copyright` 문장에서 license 를 읽고(evidence `api`), 발췌(`plos-extract`)는 원본 표지를 물려받되 없으면 `collection-default` 로 적는다.

**VOA 통신사 기반 각색(2026-10-27).** 공식 정책(voanews.com/p/5338)상 VOA 단독 제작물만 PD 다. 적재기(`voa.ts` → `voa-credit.ts`)는 본문 끝 작성 크레딧 **문장**(작성·보도·각색 동사가 이 글 — this story · the report · it — 을 대상으로 함)에 닫힌 통신사 목록(AP · Reuters · AFP)이 같은 문장으로 있으면 `PD-Government`·`collection-default` 대신 원문 단위 표기(`Third-party-based VOA adaptation (credit: …) — reuse not verified`, evidence `page`)를 적는다 → `rightsTag` 는 `unknown`·해소 필요, 트리거는 `restricted`. 원문(본문·저자·날짜·오디오·source_id)은 그대로 보존한다. 같은 줄에 함께 있는 것만으로는 세지 않는다 — 본문 속 통신사 보도(「Reuters reported that …」)·사진 크레딧(「Photo: Associated Press.」)은 출처가 아니다. 한계: 목록 밖 매체(BBC 등)만 출처인 글, 「This report combines two stories from the AP」·「… contributed to this report」 같은 드문 형태는 잡지 않는다. 전량 실측(읽기 전용) VOA 10,663행 중 3,547행이 이 표기에 해당한다(ready 3,530 · published 10 · queued 3 · archived 4). **기존 행은 백필하지 않았다** — published 10편은 후속 권리 검수 대상이다.

일일 읽기 전용 workflow `csat-source-audit.yml`은 DB/cache/snapshot drift와 모순을 exit 1로 알린다.
기본 브랜치 반영 및 기존 Supabase secrets 설정 후 일정 실행이 활성화된다. 자동 데이터 수정은 없다.
상세: [Gate 기록](./reports/csat-sources-normalization-20260918.md).

2026-09-19 운영 보강: 전수 감사는 등급뿐 아니라 입력·결과 전체 계약과 고아 참조를 검증하고, `work`에 A–D 후보 ID·원인·우선순위를 남긴다. [기존 자산·실행 기록](./reports/csat-source-batch-discovery-20260919.md). 내용 판정은 `gate-mixed-import.mjs --input <JSON>`으로 UUID/revision/본문 SHA256을 검증한 후 `--commit`한다. JSON의 다른 키와 발행 상태를 보존하고 동일 판정은 건너뛴다. 과거 무범위 mixed `--commit`은 중지되며 dry-run과 결과 파일은 보존한다. 제목만 연결하는 legacy gate-import는 새 corpus 판정 적재에 사용하지 않는다.

> 라이브러리 도서·짧은 글·공용 단어장·어휘 분류 — 4 개 큐레이션 파이프라인.
> 작성 시점: 2026-06-08 (v06.34).

---

## 파이프라인 4종 개요

별도 연구 지식층(2026-09-19): [영어교육 Methodology](./methodology/README.md)는 source→claim→evidence→method를 검증하는 초기 연구 파이프라인이다. LCP/ACP 원문이나 학습자 콘텐츠로 발행하지 않으며, 전체 자막도 저장하지 않는다. 기존 스크립트 클라이언트와 에이전트 드레인 방식을 재사용한다. DB 적재는 SQL 승인 대기, 추천 자동 연결 없음.

| 파이프라인 | 약어 | 입력 | 출력 | 주요 테이블 |
|---|---|---|---|---|
| **Library Curation Pipeline** | **LCP** | 외부 소스(Lit2Go 2026-12-04 제거) → 도서 | `library_books` + `chapters_master` + `chapter_word_sets` (자동 발행) | `library_*` |
| **Article Curation Pipeline** | **ACP** | **15 소스 · 38 피드** (실측 2026-08-21) | `library_articles` + `shared_word_sets`(library_article, 발행 시 자동) | `library_articles` |
| **Vocabulary Curation Build** | **VCB** | seed 단어 list | `shared_words` enriched | `vocab_*` |
| **Vocabulary Reading Level** | **VRL** | 사전 → 분류 | `shared_dictionary.v_level` 4축 (level/track/domain/skill) | `vocaflow_*` + `vrl_*` |

---

## LCP — Library Curation Pipeline v2.0

### 본문 삽화 저장 및 전환

이미지 파일은 R2 또는 Supabase Storage에서 제공하고, 기존 도서 행의 `curation_metadata.reader_illustration_assets`에 Reader 경로와 해시를 기록한다. 480·720 WebP 한 쌍의 해시로 오브젝트 주소를 고정하므로 보정본은 새 주소를 받고 같은 파일 쌍은 재사용한다. 해당 주소가 확인된 장면은 CDN URL을 사용하며, 미전환 장면은 기존 정적 이미지 경로를 사용한다.

1. 각 도서 제작 세션에서 권리와 독립 검수가 확인된 본문 컷의 Reader 매니페스트를 기준으로 `node scripts/books/reader-illustration-storage.mjs prepare <reader-manifest.json> <public-dir> <release.json>`을 실행한다. 제작 폴더에서는 `bookId`와 `imageBases` 배열이 있는 JSON과 `reading-illustrations` 트리의 상위 경로를 사용할 수 있다.
2. AWS SigV4를 지원하는 curl과 `READER_ILLUSTRATION_R2_ENDPOINT`, `READER_ILLUSTRATION_R2_BUCKET`을 사용해 `upload <release.json> <public-dir>`을 실행한다. 쓰기 대상 버킷 전용 자격 증명은 실행 환경의 `READER_ILLUSTRATION_R2_ACCESS_KEY_ID`, `READER_ILLUSTRATION_R2_SECRET_ACCESS_KEY`에 넣는다. 운영 앱과 검증 명령에 동일한 HTTPS 커스텀 도메인 `READER_ILLUSTRATION_CDN_ORIGIN`을 설정하고 `verify <release.json> <receipt.json>`으로 모든 파일의 공개 응답과 SHA-256을 대조한다. 파일은 덮어쓰지 않으며, 재실행 시에도 모든 대상은 다시 검증한다.
   Supabase Storage로 전송할 때는 연결된 웹 앱의 서버 환경에서 `transfer-supabase <release.json> <public-dir> <receipt.json> <project-ref>`를 실행한다. 이 명령은 발행된 권리 확인 도서의 WebP를 전용 `book-reader-assets` 버킷에 올리고, 공개 응답과 해시를 검증한 뒤 `reader_illustration_provider: "supabase"`를 포함한 영수증을 만든다.
3. 단일 통합 담당자가 영수증의 도서 ID와 SHA를 실제 판본·원문·승인 범위에 대조한다. 해당 키만 기존 JSONB에 병합하는 정확한 SQL과 원복 SQL을 승인받아 적용하고, 실제 Reader에서 480·720 제공, 장면 위치와 원문을 확인한다.
4. 원본과 채택된 제공 파일을 별도 보존한 뒤, 실제 전환 확인을 받은 제작 세션이 자기 경로의 중복 이미지 파일만 정리한다. 공유 main의 정적 이미지 삭제는 단일 통합 담당자가 모든 사용처와 롤백 경로를 확인하고 처리한다. 장면 모션 데모나 인물 소개 등 정적 URL을 사용 중인 자산은 해당 사용처 전환도 확인해야 한다. 표지와 미검수 원본은 이 절차의 대상에서 제외한다.

### 독립 도서의 최소 분량

본문이 중심인 신규 단독 도서는 정규화한 전체 영어 본문 **3,000단어 이상**이어야 한다. 모음집은 완결된 작품을 실제로 묶은 한 판본의 본문 합계로 판단한다. 표지·소개·학습 자료·반복 본문으로 분량을 채우지 않는다. 3,000단어 미만은 짧은 글 경로 또는 별도로 검수할 모음집 후보로 분류한다.

그림책 소스(StoryWeaver, GDL, Book Dash, Bloom, Let's Read, African Storybook)의 실제 본문과 원천 본문 그림이 있는 판본은 그림책 공정을 따른다. 일반 도서에 새 삽화를 추가하는 행위는 그림책 판정 근거가 아니다. 확인된 부족 분량은 카탈로그의 단독 도서 후보에서 제외하고, 단어 수가 없는 카탈로그 행은 취득 후 실측한다. 게시 시 단어 수 미확인도 차단한다. DB 발행 게이트는 신규 게시 전이에만 적용한다.

### LCP 도서 소싱 (정본)

2026-12-04 사용자 지시 ①–⑦로 완성하고 2026-12-05 ⑧–⑩(2축 권리·새 소스·기사형)으로 넓힌 구조다. 설계 근거는 [proposals/lcp-sourcing-request](./proposals/lcp-sourcing-request.md)에, 지시 원문은 `proposals/archive/`에 있다. 절차는 [RUNBOOK](../scripts/lcp/sourcing/RUNBOOK.md)을 따르고, 코드는 `apps/web/src/lib/library/{catalog,sourcing}/`에 있다.

**흐름 — 목록 확보 → 주문 → 확정분만 소스 get → 발행**
1. **목록 확보**(비정기 — `/book-catalog` · Codex `book-catalog` → `catalog.mjs harvest|enrich|rights|dedupe|report`)
   - 본문 없이 소스 목록·인기 백분위·매력/대상/주의·권리 사전 판정·대표 판본을 `library_seed_catalog.curation_meta`에 쌓는다.
   - 계약은 `catalog/contract.ts`. 단계마다 자기 키만 읽고 고쳐 쓰고, 재실행하면 변경 0이다.
2. **주문**(`/book-source`): `plan`은 카탈로그만 SELECT 한다(외부 호출 0 · `catalog-plan.ts`).
   - 「추천해줘/뭐가 있어」 → `candidates_only`. 목록만 보여 주고 받기·적재는 0이다.
   - 「큐레이션해줘/가져와」 → 에이전트가 `selection.json`(근거 URL 필수)을 쓰고 `commit`이 확정분만 `library_books` queued로 적재한다.
3. **처리·발행**: `reprocess-book.mjs`(LCP) → `publish`.
   - 권리·번역·콘텐츠 게이트를 다시 확인한다. 번역서는 S5에서 근거 URL과 함께 확인한 번역자 사망연도로 판정한다.
   - 장이 많은 책은 RUNBOOK의 SQL 폴백으로 올린다.

**SE 우선**
- 같은 작품에 Standard Ebooks 판본이 있으면 대표 판본은 항상 SE다. Project Gutenberg는 `work.alternates`로만 붙는다.
- 긴 원제·다른 표제·공저 표기는 `work-key.ts`의 접두·별칭 규칙으로 묶는다.
- PG 다운로드 수는 SE 대표 행의 인기 신호로 쓴다. Open Library want_to_read·ratings는 신호가 없는 행만 보강한다.
- 발행본은 PG→SE로 바꾸지 않는다.

**권리 — 2축 판정(⑧ 2026-12-05)**
- 카탈로그 사전 판정(`rights`)은 한국·미국을 따로 본다: `kr_status`·`us_status`(pd|protected|licensed|unknown)·`basis`(kr_death_rule · origin_expired_us · license_cc · us_government_work)·`territory`(global|kr_only).
  - 한국 PD(사망 ≤1962 또는 사후 70년 경과) + 미국 보호 → 통과 + `territory=kr_only`(해외 공개 전 지역 제한 필요).
  - 본국 미국 + 미국 PD(1930 이전 발행, 또는 PG 「갱신 누락」 판정) → 사망연도와 무관하게 통과 + `basis=origin_expired_us` · `needs_legal_check`(저작권법 제3조 제4항). PG 갱신 누락 근거는 `takedown_on_request`.
  - CC BY-SA → 통과 + `share_alike`(개작본도 같은 라이선스 표시). NC·ND → 거절. 미국 정부 저작물 → 보류.
  - 미국 보호 + 한국 미상(사망연도 모름) → 거절이 아니라 보류. 사유 첫 줄은 한국 기준이다.
- 사망연도 조회는 저자 이름 정규화(`sourcing/author-name.ts`: 괄호 본명·경칭·이니셜 변형)를 거치고, 공동 필명(Carolyn Keene 등)은 조회하지 않고 보류한다.
- 새 발행은 DB 게이트 `lb_publish_rights_gate`(새로 published 로 바뀔 때만 · `20261205120000`)가 막는다. 발행본의 권리 재검토는 `rights_review` 표지로만 남긴다.
- **본문 접근이 막힌 소스**는 권리가 통과여도 `hold`(`SOURCE_ACCESS_HOLD`).
- 작품이 아닌 행(공지·명단)은 `curation_meta.value.not_a_work` 로 표시해 내보내기·주문 후보에서 뺀다(행은 남긴다).

**기사형(⑨)** — `content_type` article·chapter 행은 도서가 아니라 `library_articles` 로 간다(`kind=article` 주문 → `article-commit.ts`). 출처 표시는 `library_articles.attribution`(마이그레이션 `20261205150000` · 2026-12-05 적용)에 두고 공개 짧은 글 상세(`/library/scripts/[id]`)와 로그인 리더(`/text/[id]`, `article:<uuid>` 글) 하단 `ArticleAttributionBlock` 이 출력한다. SCP 는 teen 이상 주문만. 본문 수집: OWID · Simple Wikipedia · Wikinews · SCP · Global Voices(WordPress REST, Crawl-delay 10초). 처리는 `process-queue.mjs --keep-vocab` — 빠지면 어휘 행이 걷혀 발행이 「추출 0단어」 게이트에 막힌다.

**원문 언어** — 소스가 언어를 주지 않는 행(Faded Page 등)은 `tools/detect-language.mjs` 가 제목·소개·출판사 기능어로 다시 판별하고(`curation_meta.language_evidence`), `language≠en`(English·en-* 는 영어)은 `hold`「영어 원문 아님」.

**큰 책 발행** — 장이 많은 책(약 8만 어 이상)은 발행 트리거의 챕터 단어장 생성이 service-role 연결의 문장 시간 제한에 걸린다(`canceling statement due to statement timeout`). 같은 게이트 조건(`status='ready'` · `copyright_safe_in_kr` · `content_gate_publishable`)으로 `statement_timeout` 을 늘린 연결에서 UPDATE 한 뒤 `request.mjs publish` 를 다시 돌려 단어장·노출을 확인한다.

**소스별 현재 상태(2026-12-06 DB 실측 · 18,284행)**

표지의 KR/SA/법은 각각 `kr_only`·`share_alike`·`needs_legal_check`의 전체 행 수(보류 포함)다. 본문 경로는 명시적 `body_source` 객체 수이며, 0은 원문 URL이나 수집기까지 없다는 뜻은 아니다. 후보는 권리 통과·대표 판본·미보유·비작품 제외 수다. 본문 수집기 없는 소스는 후보 제시까지만 가능하며 도서 commit은 적재 전에 거부한다.

| 소스 | 행 | pass / hold / reject | KR / SA / 법 | 본문 경로 | 후보 | 상태 |
|---|---:|---|---|---:|---:|---|
| african_storybook | 994 | 921 / 73 / 0 | 0 / 0 / 0 | 0 | 897 | CC BY · 본문 수집기 필요 |
| backrooms_wiki | 360 | 0 / 360 / 0 | 0 / 360 / 0 | 0 | 0 | Wikidot 자동열람 약관 · 항목별 검증 전 보류 |
| book_dash | 214 | 214 / 0 / 0 | 0 / 0 / 0 | 0 | 209 | 본문 수집 가능 |
| eff | 200 | 198 / 2 / 0 | 0 / 0 / 0 | 0 | 176 | 별도 표기 2 보류 · 본문 수집기 필요 |
| faded_page | 1,500 | 907 / 61 / 532 | 452 / 0 / 0 | 0 | 797 | 본문 수집 가능 · 한국 전용 표지 유지 |
| frym | 1,000 | 1000 / 0 / 0 | 0 / 3 / 0 | 0 | 1000 | 청소년 과학 글 · 본문 수집기 필요 |
| futurity | 800 | 0 / 800 / 0 | 0 / 0 / 0 | 0 | 0 | 개별 항목 근거 미확인 600 + 삭제 승인 대기 중복 200 |
| gdl | 1,313 | 937 / 7 / 369 | 0 / 20 / 0 | 0 | 811 | 책별 라이선스 · 본문 수집 가능 |
| global_voices | 400 | 307 / 93 / 0 | 0 / 0 / 0 | 0 | 302 | 본문 수집 가능 · 제휴 전재 보류 |
| gutenberg | 241 | 203 / 16 / 22 | 86 / 0 / 101 | 0 | 131 | SE 우선 · 갱신 누락분 법률 확인 |
| gutenberg_au | 700 | 0 / 700 / 0 | 582 / 0 / 0 | 0 | 0 | 사이트 수준 근거 · 개별 항목 확인 전 보류 |
| hathitrust | 641 | 0 / 424 / 217 | 12 / 0 / 0 | 0 | 0 | 본국·저자 국적 미확인 · 본문 경로 없음 · API 추가 수확 중단 |
| info360 | 400 | 364 / 36 / 0 | 0 / 0 / 0 | 0 | 364 | 별도 표기 36 보류 · 본문 수집기 필요 |
| lets_read | 1,287 | 529 / 71 / 687 | 0 / 0 / 0 | 0 | 485 | NC 687 제외 · 본문 수집기 필요 |
| librivox | 1,029 | 0 / 969 / 60 | 747 / 0 / 0 | 0 | 0 | 텍스트 URL 없는 큐레이션 완료 37행 삭제 · pending 오디오 전용 72행은 후보 제외 |
| nasa | 157 | 0 / 157 / 0 | 0 / 0 / 0 | 0 | 0 | 미국 정부물 한국 내 지위 미확정 |
| oecd | 200 | 0 / 200 / 0 | 0 / 0 / 0 | 0 | 0 | 항목별 라이선스 미확인 |
| open_newswire | 300 | 0 / 300 / 0 | 0 / 124 / 0 | 0 | 0 | 발견용 · 원 매체별 항목 확인/소스 분리 전 보류 |
| open_textbook_library | 30 | 2 / 0 / 28 | 0 / 1 / 0 | 0 | 2 | 책별 라이선스 · 본문 수집기 필요 |
| openstax | 518 | 41 / 0 / 477 | 0 / 0 / 0 | 0 | 3 | 장 단위 · NC/ND 제외 · 기사 수집기 필요 |
| owid | 450 | 450 / 0 / 0 | 0 / 0 / 0 | 0 | 440 | 기사형 본문 수집 가능 |
| pepper_carrot | 39 | 0 / 39 / 0 | 0 / 0 / 0 | 0 | 0 | 만화 표시 형식 미지원 |
| pressbooks | 59 | 54 / 5 / 0 | 0 / 2 / 0 | 0 | 32 | 영어 책 55건 추가 · 장 단위 기사 수집기 별도 |
| room_to_read | 192 | 0 / 192 / 0 | 0 / 0 / 0 | 0 | 0 | 라이선스 확인 필요 |
| roy_glashan | 700 | 0 / 700 / 0 | 223 / 0 / 0 | 700 | 0 | 표본 수준 근거 · 개별 항목 확인 전 보류 |
| scidev | 500 | 500 / 0 / 0 | 0 / 0 / 0 | 0 | 479 | 과학 뉴스 · 본문 수집기 필요 |
| scp_wiki | 480 | 480 / 0 / 0 | 0 / 480 / 0 | 0 | 479 | teen 이상 · 기사형 본문 수집 가능 |
| simple_wikipedia | 414 | 414 / 0 / 0 | 0 / 414 / 0 | 0 | 413 | 기사형 본문 수집 가능 |
| standard_ebooks | 1,560 | 1185 / 157 / 218 | 0 / 0 / 0 | 0 | 874 | 기본 본문 판본 |
| storyweaver | 288 | 0 / 288 / 0 | 0 / 0 / 0 | 0 | 0 | 본문 /read 인증 필요 |
| voa_learning | 200 | 0 / 200 / 0 | 0 / 0 / 0 | 0 | 0 | 미국 정부물 한국 내 지위 미확정 |
| wanderers_library | 360 | 0 / 360 / 0 | 0 / 360 / 0 | 0 | 0 | Wikidot 자동열람 약관 · 항목별 검증 전 보류 |
| wikibooks | 8 | 8 / 0 / 0 | 0 / 8 / 0 | 0 | 8 | 본문 수집 가능 |
| wikinews | 450 | 450 / 0 / 0 | 0 / 0 / 0 | 0 | 433 | 기사형 본문 수집 가능 |
| zen_habits | 300 | 300 / 0 / 0 | 0 / 0 / 300 | 0 | 295 | 저자 포기 선언 · 법률 확인 · 본문 수집기 필요 |
| bloom | 0 | — | — | 0 | 0 | API 키 없음 |
| digital_comic_museum | 0 | — | — | 0 | 0 | Cloudflare·robots 차단, 우회 없음 |
| lit2go | — | — | — | — | — | 20261204180000 제거 |

⑫ 재개: 매력 드레인 97청크에서 5,560행을 작성했고 정보 부족·언어 문제 220행은 비워 두었다. 전체 import 8,848행 반영 후 재실행 변경 0이다. 과거 누락을 포함한 미보강 284행은 chunk-310~314로 다시 내보냈으며 통과로 세지 않았다. 본문 수집·적재·발행은 0, Futurity 중복 200행 삭제는 승인 대기 상태다.

고전/현대 비교는 현재 판정 기준으로 ⑫ 확장 소스 집합(Pressbooks 보강 포함)을 제외한 기존 집합 → 전체를 재계산한 값이다(과거 시점 스냅샷과 구분). 고전은 발행연도 <1931, 현대는 ≥1931, 미상은 별도다. 도서류(그림책·오디오 포함)는 고전 455→455 · 현대 1,720→3,217 · 연도 미상 2,014→2,017이고, 기사·장은 고전 0→0 · 현대 1,725→4,066 · 미상 413→413이다. 현대 도서 증가에는 그림책이 포함되며 새 현대 픽션 소스의 보류를 통과 수로 세지 않는다.

⑫ 후보 실증(전부 `candidates_only`, 외부 본문 호출·적재 0): 중학생 과학 글은 통과 1,010·보류 2(상위 10 모두 FYM), 백룸 이야기는 통과 0·보류 110(동일조건·Wikidot 약관 표시), 1950년대 미국 발행 소설은 통과 50·보류 78(HathiTrust 78 본문 경로 없음·전체 법률 확인 48·한국 전용 2). 실행 기록은 `scripts/lcp/sourcing/runs/20261206-12-{science,backrooms,1950}/`.

⑭ 장르 다양성 기준(2026-12-06, LibriVox 오디오 전용 37행 삭제 후): 총 18,284행 중 SE 중복을 제외한 18,224행을 같은 순수 판정기로 전량 재집계했다. 「받을 수 있는 통과 후보」는 영어·권리 pass·지원되는 **텍스트** 본문 경로·분류 완료·대표 작품 조건을 모두 만족하는 행이다. 오디오만 있고 텍스트 원문 경로가 없는 LibriVox 행은 제외한다. 청소년 픽션 목표(책+단편+연작 150)는 판타지 117, 모험 206, 추리 181, SF 184, 공포 58, 로맨스 80, 유머 65, 동화 21, 신화·민담 4, 학교·가족 37, 동물 10, 역사소설 29다. 12개 중 9개가 목표 미달이며 전후 기준선은 동일하다. 전량 분모·장르×대상×형태 값은 `scripts/lcp/sourcing/runs/20261206-genre-map-baseline/baseline.json`.

⑭ 신규 조사 결과: Free Kids Books 256개 목록에서 25개만 심사 대상으로 추렸으나 접근 503으로 전부 hold; Unglue.it은 비영리·비상업 조건으로 적격 0; SCP 연작 60개와 SCP-INT 40개는 개별 저자·번역·순서 권리 미완료로 hold; Creepypasta·RPC Authority는 원작자/항목별 라이선스 근거가 부족해 0; Comic Book Plus는 robots 403이라 생략; Sxlaris·Wayward 후보는 원작성 또는 Wikidot 수집 경로가 확인되지 않아 0. PG Canada는 robots가 공개 랜딩·일부 메타데이터 경로만 허용하고 나머지를 로그인 도서관 회원 영역으로 명시해 신규 후보 0으로 제외했다(ebooks·본문 요청 0). Wikisource 메타데이터 195행은 영어·본문 경로가 있어도 한국 내 권리를 확정하지 못해 전부 hold이며, source CHECK 변경은 별도 migration SHA 승인 훅이 거부해 DB에 넣지 않았다. HathiTrust 641행 중 기존 지원 본문 경로는 13작품·15판본과 일치했으나 원 행의 권리 pass가 0이라 새 받을 수 있는 후보는 0이다. PG Australia 700행은 개별 권리 확인 전 hold 유지, robots 미확인 경로의 수확기는 실행하지 않았다. FYM 기존 1,000행은 연령 979가 검토자 추정치이고 대상 적합도·매력·권리 verdict·eligible 표지가 전부 비어 있어 기존 행을 적격으로 승격하지 않았다. 소스별 근거와 검사 범위는 각 `scripts/lcp/sourcing/runs/20261206-*` 보고서에 있다. 본문·이미지·계정·신규 수확·발행과 카탈로그 행 변경은 없었다.

⑭ 확인 필요 소스 #45–53 조사: WIPO Magazine(호별 CC BY 3.0 IGO/4.0 차이·제3자 예외, 기사별 권리/저자 및 수신기 미검증), Science in School(robots 허용과 별개로 메타 API 401·기사별 권리 및 수신기 미검증), Stack Exchange(버전별 CC BY-SA 귀속 확인, robots 응답 불가·목적 적합성 및 Q&A 수신기 미확인), DOAB/OAPEN(메타데이터만 CC0; 본문은 도서별 권리, robots 미확인·학생 적합성/수신기 미확인), Wikiversity(사이트 CC BY-SA 4.0이나 API robots 차단·문서별 권리 및 수신기 미확인), UCL Press·Open Book Publishers·SpringerOpen·Ubiquity Press(robots 403/429/404/Disallow 조합으로 중단; 책별 CC BY 확인과 수신기 없음), Creative Commons·Wikimedia Diff·Mozilla(정책 예외·도메인별 차이 및 수신 경로 미검증). 각 소스 모두 이번 조사에서 행 생성·본문 요청·DB 쓰기는 0이고, 실제 source CHECK 또는 지원 본문 수신기가 없어 받을 수 있는 후보 0이다. 근거·검사 범위는 각 `scripts/lcp/sourcing/runs/20261206-*` 보고서에 남긴다.

⑭ 카탈로그 드레인 이어받기(2026-12-06): 미완료 appeal export 284행 중 근거가 충분한 21행만 `value.appeal`·`audience_fit`·`cautions`에 반영했고, 제목만으로 줄거리를 추정하거나 비영어·시험용·자리표시자 항목은 출력에서 제외했다. audio-only LibriVox 4행은 이 드레인에서 생략했으며, 나머지 미완료 항목은 추가 메타데이터 근거 전까지 빈 값으로 남겼다. rights 재계산은 pass/hold/reject 전환 없이 기존 10,064/5,610/2,610을 유지했고 사후 드라이런 변경 0; 전체 판정 메타데이터를 최신화했다. dedupe는 11개 `work` 메타데이터를 갱신(삭제 후 LibriVox 대체 목록 및 기존 SCP owned-book 링크 포함)했고 사후 드라이런 0, `library_books` 행·발행 상태 변경은 0. 체크포인트 `catalog-appeal-310-314-20261206`, `catalog-rights-20261206`, `catalog-dedupe-20261206`에서 카탈로그 테이블 크기 동일, 회전 bloat 표본만 교체됐다. 장르 기준선을 재집계했고 teen fiction 12장르 수는 불변(9개 150 미달), child 학교·가족 도서 99→100; 카탈로그 18,284행·unshadowed 18,224행이다.

### LCP Story 라인

**추가 라인 — LCP Story(2026-10-25, 원본 라인은 그대로).** 검증된 원천에서 읽고 싶은 이야기 · 읽을 수 있는 판본(Story Edition ·
Easy Reader) · 선택적 의미 탐구(Original Bridge · Deep Reading)를 만드는 이야기 중심 판본 라인이다. 원본 도서를 복제하지 않고,
본문 해시 · 문단/문자 구간 · 정확 인용으로 원문에 결속하며, 판본 · 검수 · 발행 키는 **원천 판본 정체 해시**(본문이 같아도 다른 원천 판본 ·
revision · 대응 도서 · 권리 기록이면 다름) · 기준 · 목표 · 본문 · 활동 해시에 묶인다.
지금 있는 것은 정본 · 도메인 검증기(`packages/library-pipeline/src/story/`) · DB 없는 로컬 드레인(`scripts/lcp/story/story.ts`
`export` · `validate` · `plan`) · 합성 fixture, 그리고 S3 산출물이다: live DB 읽기 감사 · 코드 경로 감사, **공유 DB 적용 완료** 격리 스키마 SQL
(`supabase/migrations/20261025094450_lcp_story_s3_schema.sql` — 원본 표 · 함수 · 정책을 쓰지 않는 `story` 스키마 + `public.story_*` RPC 16개.
발행은 service_role 이 S2 어댑터 `packages/library-pipeline/src/story/attest.ts` 로 저장값을 검증해 쓴 증명이 있어야 하고, 권리 보류는 열람 때마다 닫히며, 위치와 단위 완료를 나눈다),
복구 SQL · 승인형 러너(`scripts/db/lcp-story-s3/`) · 격리 PGlite/PostgreSQL 17 검증. 사용자 승인 뒤 MCP 원장 `20261025094450`로 적용했고, 저장 SQL SHA가 승인본과 일치하며 사후 검사 15개·원본 5표의 행/정의 지문 10개를 통과했다.
S4(T-0174, 독립 수용 · 로컬 main 통합 완료): 관리자 이야기 라인 `/admin/curation?line=story`(화면 `app/admin/curation/StoryCurationClient.tsx` · 서버 액션 `story-actions.ts` ·
서버 로직 `lib/library/story/{admin,witness}.ts` · 패키지 exports `@vocaflow/library-pipeline/story`). 검증 증인은 활성 스태프(admin · curator)가 그 버튼을 눌렀을 때만, 쿠키 세션의 스태프 확인을 통과한 뒤 서버가 service_role 로 실행한다(목록 · 번들 · 화면 진입은 읽기만).
실제 발행에는 제출 계정과 다른 두 번째 인증 스태프가 필요하다. 2026-10-26 승인된 기존 AI 제작 curator·AI 검수 admin·학습자 A/B를 재사용해 대표1편의 정상 등록·검수·증인·정식 dev 발행·철회·새 검수 결속의 재발행을 검증했다. 사용자의 고정 source 권리 결정과 AI admin 위임 기록을 분리하며 AI 콘텐츠 검수는 사람 검수로 표시하지 않는다. 학습자 화면(S5)은 `/library/stories`이며 승인 SQL r3(원장 `20261025143031`)을 유지한다. 실제 Auth·DB 기반 A1440/B1280의 독서·도움·진도·완료·재로그인·계정 격리·철회 차단까지 확인했다. 최초 실패·표적 재개·현재 R2 발행본과 실제 효과 미검증은 [S7 결과](./lcp-story/S7_PILOT.md)를 따른다. 화면·경계는 [ADMIN_CONSOLE §/admin/curation](./ADMIN_CONSOLE.md)·[LCP_STORY §18](./LCP_STORY.md).
원본 `auto_curate_book` · force-publish · `content_chunks` · `get_chapter_content` 경로는 `story` 를 읽지도 쓰지도 않으므로 Story 판본이 그 길로 새지 않는다.
원본 쪽의 기존 노출(로그인 사용자의 `content_chunks` 전체 조회 등)은 원본 LCP 결함으로 남아 있다([S3_DB_AUDIT](./lcp-story/S3_DB_AUDIT.md) D5).
정본 [LCP_STORY](./LCP_STORY.md) · 단계 지시 [lcp-story/IMPLEMENTATION](./lcp-story/IMPLEMENTATION.md).

D2 U1 후속(T-0187): 기존 Story 서가·입구에 편집 판단 부담과 선택적으로 펼치는 저장된 콘텐츠 주의를 연결했다. 새 읽기 RPC는 **승인 v2 적용 완료(원장20261026110732)**이며 없는 환경에서는 안내 조회 실패를 주의 없음과 구분한다. 실제 단어 뜻·원문 대응 도움만 시작 전에 설명하며 제작 기준의 지원 계획을 기능으로 광고하지 않는다. [C06 원천 준비](lcp-story/C06_SOURCE_PREPARATION.md)는 PG269의 특정 전사 바이트 조사까지이고, production snapshot·각색·권리 confirmed·신규 발행은 하지 않았다. [관찰 준비](lcp-story/LEARNER_OBSERVATION.md)는 기존 계측/진도를 재사용하며 실제 사람 자료·새 테이블/이벤트는 없다. [실행 결과](lcp-story/D2_S7_FOLLOWUP.md).

### Status 흐름

```
queued
  → ingesting → normalizing → segmenting → analyzing → curating
  → (auto_curate_book 게이트 분기)
      ├─ cefr_confidence ≥ 0.85 → published   (publish trigger 발동)
      ├─ cefr_confidence ≥ 0.60 → ready       (admin 검수 대기)
      └─ else                  → failed
  → (admin force-publish) → published
  → (admin archive) → archived
```

### 외부 소스 (`library_source_catalogs`)

| Tier | Source | Quality |
|---|---|---|
| **S** | standard_ebooks | 정제 EPUB · 무료 PD |
| **S** | openstax | 교과서 |
| **S** | voa_learning | VOA Learning English |
| **S** | storyweaver | StoryWeaver 그림책 CC BY 4.0 (삽화+낭독, v06.56) |
| **A** | gdl | Global Digital Library 그림책 — 목록 API + EPUB(쪽=문단). 책마다 라이선스 · CC BY·CC0 만 (2026-12-04) |
| **A** | book_dash | Book Dash 그림책 — WP REST + e-book PDF 텍스트층(pdfjs) · 판권면에서 CC BY 4.0 확인 (2026-12-04) |
| **B** | bloom | Bloom Library — OPDS + EPUB · `BLOOM_API_KEY` 필수(없으면 오류) · CC BY·CC0 만 (2026-12-04, 실피드 미검증) |
| **A** | wikibooks | 위키북스 |
| **A** | wikisource | 위키소스 |
| **B** | gutenberg | Project Gutenberg PD |
| **B** | librivox | LibriVox 오디오북 (보이스 매핑) |
| **C** | open_library | Open Library |
| **C** | hathitrust | HathiTrust |
| **M** | manual | 수동 등록 |
| (추가) | simple_wikipedia | Simple English Wikipedia (v06.34) |
| (추가) | pressbooks | Pressbooks OA book (CC-BY 서버렌더 HTML · OBP 동결 해제 α retarget, v06.163) |

**Pressbooks ingester (v06.163, OBP 동결 해제 α)** — `ingest/pressbooks.ts`. OBP 는 챕터 전문 PDF-only(client-render + `__NEXT_DATA__` 메타만)라 dependency-0 불가 → 동결. 대신 Pressbooks(opentextbc.ca 등)는 챕터별 서버렌더 HTML(CC-BY 다수) → SE 계약 그대로 EPUB/PDF 파싱 없이 `RawBook` 산출. `source_id="<host>/<book-slug>"`(host allowlist), book landing→`citation_*` 메타·CC 링크·TOC 챕터 URL, 챕터 페이지→`hentry` `<section>` 슬라이스(entry-title 중복 제거) 후 산문화, `CHAPTER N.` 마커+`CHAPTER_HREF_SEP` deep-link. dev 라우트: `/api/lcp/dev-ingest-preview`(fetch 미리보기) · `/api/lcp/dev-enqueue-book`(service-role enqueue) · dev-process `pressbooks` 케이스(`max_chapters` 옵션). **마이그레이션 적용 완료**(`library_books_source_add_pressbooks`, source CHECK +`pressbooks`). **end-to-end 실증(2026-07-09)**: `Introduction to Sociology 2e` published · CEFR C1 · V-Level 8 · 23 챕터 · 23/23 챕터 단어세트(894단어) · llm_cost 0.

**그림책 삽화/낭독 (StoryWeaver, v06.56)** — `library_books.illustrations`(`[{idx,url,alt}]` 링크, 문단 idx 정합) + `library_books.audio_url`(readalong mp3). ingester `storyweaver.ts` 가 `/api/v1/stories/{id|slug}/read` 파싱(StoryPage→문단, coverImage→삽화, FrontCover→표지, audioPath→낭독). ReadingUniverse 가 문단별 `<figure>` 렌더, workspace layout 이 audio_url→단일 스트림 chapterAudio. 자체 표지·오디오 제공 → resolveCoverImageUrl·LibriVox 매핑 우회.

**StoryWeaver 대기 재시도 (2026-12-17)** — storyweaver.org.in 이 429/5xx 를 내면 책이 `queued` 로 남는다. `node scripts/lcp/storyweaver-retry.mjs [--limit N] [--gap-sec 60]` 이 queued 책 하나를 정상 경로(`reprocess-book.mjs --commit`)로 시험하고, 429·5xx·접속 실패면 `scripts/lcp/sourcing/runs/storyweaver-retry.log` 에 한 줄만 남기고 exit 0 한다. 성공하면 남은 queued 책을 60초 이상 간격으로 하나씩 처리하고 첫 429/5xx 에서 즉시 멈춘다. 책 고유 오류(라이선스·출처 가드)는 그 책만 건너뛴다. 재실행 안전(처리된 책은 `ready` 로 빠진다). 프록시·쿠키 복사·속도 제한 우회 없음. 판정 회귀 `node --test scripts/lcp/storyweaver-retry.test.mjs`. 3시간마다 예약 예(사용자가 직접 등록):
`schtasks /Create /TN "VocaflowStoryWeaverRetry" /SC HOURLY /MO 3 /TR "cmd /c cd /d D:\workspace\Vocaflow-main-serving && node scripts\lcp\storyweaver-retry.mjs >> scripts\lcp\sourcing\runs\storyweaver-retry.out.txt 2>&1" /F`

**그림책 소스 3종 (GDL · Book Dash · Bloom, 2026-12-04)** — ingester `ingest/{gdl,book-dash,bloom}.ts` · 공용 `ingest/_picture-book.ts`. 쪽 하나 = 문단 하나(StoryWeaver 와 같은 구조), 표지·「This book belongs to」·판권/표기 쪽은 본문에서 뺀다. **라이선스 게이트**: CC BY·CC0 만 적재 — 목록/피드 라이선스와 책 안 판권 문장을 모두 보고 NC·ND·SA·「All rights reserved」·표기 없음은 오류로 멈춘다(허용으로 채우지 않는다). **표기**: 크레디트·Story Attribution 을 `raw.attribution` → `library_books.curation_metadata.attribution` 에 키 하나로 병합(`mergeAttributionMetadata`, 기존 키 보존). 디스패치: `/api/lcp/process` · `/api/lcp/dev-process` · `scripts/lcp/reprocess-book.mjs`. 실측 함정: GDL epub-generator 는 Content-Length 를 5바이트 짧게 보내 zip 끝 레코드가 잘린다(`readZip` 이 로컬 헤더 순회로 폴백) · Book Dash PDF 는 302 → CloudFront 이고 Referer 없으면 403. 적재 전제: source CHECK 확장 `20261204130000_lcp_new_sources_check` 적용. 고정 자료 재녹화: `pnpm exec tsx packages/library-pipeline/src/ingest/__fixtures__/record-picture-books.ts`.

### 데이터 흐름

#### 1. Ingest (`/api/lcp/process` ingest 단계)
- 소스별 fetcher (`packages/library-pipeline` + `lib/library/seed-fetchers/`)
- 원본 fetch → `raw` text + meta (title/author/license/source_url)

#### 2. Normalize
- `normalizeBook(raw)` — 공백 정리, illustration markers 제거, 챕터 boundary 정제

#### 3. Segment
- `segmentBook(norm)` → chapters 배열
- 0 챕터 → throw "Segment failed"

**챕터 원본 deep-link (`source_href`, v06.35)** — admin 검수의 "원본 소스" 챕터별 링크 정확도. Standard Ebooks 챕터 URL 은 도서 구조마다 4종(파일분리 `/text/chapter-1` · 앵커 `/text/fables#slug` · 명명 `/text/charmides` · 중첩 `/text/chapter-1-1-1`)이라 `/text/chapter-N` 추측은 404. ingest 가 소스 TOC(`{ebookUrl}/text`)를 파싱해 `single-page <section id>` ↔ TOC href fragment 를 조인 → 챕터 마커에 href 동봉(`CHAPTER_HREF_SEP`), segment 가 `ChapterSegment.source_href` 로 분리, `insert_book_analysis` 가 `library_chapters_master.source_href` 적재. 렌더(`ChapterSidebar`)는 저장값 우선, 없으면 `chapterSourceUrl` fallback(SE 는 안전한 도서 TOC). 기존 도서는 `scripts/lcp/backfill-se-chapter-hrefs.mjs` 로 백필(본문/어휘 불변 · source_href 만 UPDATE).

#### 4. Analyze
- `analyzeBook(book_id, norm, chapters)` — LLM 호출 (Anthropic SDK)
- 출력: cefr_level + cefr_confidence + word_count + chapter_count + reading_minutes + llm_cost_usd + words[]

#### 5. Library_books UPDATE (메타 + status=curating)

#### 6. Backfill / Compute (best-effort)
- `backfill_book_lemmas(p_book_id)` — direct-bind + 추출 + percentile 정상화
- `compute_book_vrl(p_book_id)` — V-Level type-based p75 centroid (v06.34: token → type)
- `compute_book_cefrj(p_book_id)` — CEFR-J 12-band (internal) + cefr_band auto
- `compute_book_coverage(p_book_id)` — 레벨별 기지어 커버리지 (i+1)
- `resolveCoverImageUrlWithSeed(client, …)` — **표지 해결 정본. 시드 우선, 원천 폴백** (아래 참조)
- `collect_archaic_candidates(p_book_id)` — 미바인딩 단어 archaic_candidates 적재

**독자가 선택하고 싶은 표지 — 내장 이미지 생성 (2026-12-03)**

표지는 장르·도서 유형·줄거리·독자 연령에 맞는 현대적인 OTT 키아트 수준으로 설계한다. 고전의 시대 배경과 내용을 유지하되 옛 제본·세피아·고전 회화풍을 기본값으로 삼지 않는다. 사진·그래픽·콜라주·3D·일러스트 중 책에 맞는 매체를 선택하며 구도·색감·타이포·호기심의 장치까지 권마다 구별한다. 작은 썸네일에서 제목과 주제가 보이고 선택하고 읽고 싶어지는지가 기준이다. 영화·기존 판본의 디자인과 배우 외모를 복제하지 않는다. 그림책의 내부 삽화와 본문은 변경하지 않는다.

`node scripts/lcp/book-cover-drain.mjs export → status → next [book_id]`가 발행 전량과 ready/curating 도서의 내용 근거를 읽어 도서별 요청을 만든다. 현재 에이전트가 내장 `image_gen`으로 한 권씩 생성하고 원본·160px 썸네일을 확인한다. `accept --id <id> --image <path> --review <json>`은 정책·도서·내용 근거·이미지 SHA와 내용 일치/현대성/선택 매력/다양성/문자 정확성의 검수, 개별 프롬프트·디자인 근거를 요구한다. 최소 768×1152의 2:3 원본을 자르지 않고 버전 WebP로 저장한다. 실패·미생성은 대기이며 이전 파일은 삭제하지 않는다. export/동일 이미지 accept는 재실행 안전하다. `drain.mjs list/next`에서도 이 절차를 안내한다. 서버 요청에서 내장 도구를 직접 호출하지 않으며 API 비용으로 자동 전환하지 않는다.

검수 자산 정본은 `apps/web/src/lib/library/book-cover-artwork.json`, 파일은 `public/images/book-covers/`다. 브라우저는 `book-cover-registry.json`의 ID·제목·URL만 읽어 프롬프트·검수 소견·로컬 경로를 내려보내지 않는다. accept는 두 JSON을 임시 파일 후 교체하며 status는 실제 파일 해시와 런타임 연결까지 일치해야 완료로 센다. `resolveBookCoverImageUrl`이 책 ID와 제목을 모두 확인해 새 표지 → 기존 생성 표지 → 원천 표지 순으로 공용·개인 서가/상세에 연결한다. DB 쓰기·마이그레이션 없이 적용하며 원천 `cover_image_url`은 보존한다. 로컬 통합과 운영 배포는 별개다. `status`는 현재 정책으로 검수된 표지만 완료로 세며 과거 파일이나 요청 생성만으로 완료를 주장하지 않는다.

**원천 폴백 이미지 — 시드가 먼저다 (v06.142, 실측 2026-08-15)**

발행 13권 중 **8권이 무표지**였다. 그런데 그중 **7권은 `library_seed_catalog.cover_url` 에 표지 URL 이
이미 있었다** — 시드 수집기가 목록 페이지에서 뽑아 넣어 둔 값이다. 승격 단계(`process`/`dev-process`)가
그 값을 무시하고 원천 사이트에 **다시** 요청했고, 그 요청은 `try/catch` + `console.warn` 인
best-effort 라 실패하면 조용히 표지 없는 책이 발행됐다. 7/27 하루에 5권이 몰려 생성된 것으로 보아
대량 드레인 중 스로틀·타임아웃에 걸린 것으로 보인다. (파서·정규식 자체는 재현 결과 정상이었다 —
로직 결함이 아니라 **네트워크 의존이 만든 결함**이다.)

- 정본 = `resolveCoverImageUrlWithSeed(client, {source, sourceId})` → `{url, via:'seed'|'origin'|'none'}`.
  시드에 값이 있으면 네트워크를 아예 타지 않는다. 승격 2곳 + 백필이 모두 이것을 쓴다.
- 표지를 못 구하면 **`warn` 으로 남긴다** — 무표지 발행은 카탈로그에서 바로 보인다.
- 백필 `POST /api/admin/library/backfill-covers`(재실행 안전) — 소스 제한을 없앴다(예전엔
  gutenberg/SE 만 봐서 pressbooks 등은 대상에서 빠져 있었다). 응답에 `via` 를 실어
  "시드가 비어 있는 소스가 어디인가" 를 한 번에 알 수 있다. **실행 결과 무표지 8 → 1권**
  (남은 1권 pressbooks 는 시드에도 원본이 없다).
- Gutenberg 는 `.large` 를 먼저 시도하고 없으면 `.medium` 으로 내려간다(HEAD 확인).
  ⚠️ 실측한 두 권(1342·1259)은 `.large` 가 **404** 라 200px 대에 머문다 — 소스의 한계다.
- 트레이드오프: SE 시드 URL 은 목록 썸네일(484×726)이고 og:image 는 1400×2100 이다.
  카드 슬롯(200px·2x=400px)에는 484px 로 충분하다고 보고 **신뢰성을 택했다.**

**표지 배치 — 그림책은 잘라 넣지 않는다** (`lib/library/cover-fit.ts`)

카드 슬롯은 이미 `aspect-[3/4]` 로 통일돼 있다. 통일되지 않은 것은 원본 비율이다:

| 소스 | 실측 | 3:4 슬롯에서 |
|---|---|---|
| Gutenberg | 200×281 · 200×299 (0.67~0.71) | 상하 5~11% 잘림 — 허용 |
| Standard Ebooks | 1400×2100 (0.667) | 상하 11% 잘림 — 허용 |
| StoryWeaver | 959×460 · 3351×1605 (**2.09**) | **좌우 64% 잘림** |

StoryWeaver 표지는 표지가 아니라 삽화 가로 크롭(`illustration_crops/…`)이라 그렇다.
`coverFitFor(book)` 가 `is_picture_book` 으로 갈라 그림책만 `object-contain` + 블러 배경을 쓴다.
URL 패턴으로 가르지 않는 이유: 호스트가 바뀌면 조용히 틀리지만, "그림책이면 가로 삽화" 는
바뀌지 않는다. `BookGridCard` 와 `LibraryGrid` 가 같은 함수를 쓴다(회귀 4건).

**lemma self-heal 게이트 (v06.35)** — best-effort backfill 이 누락/실패하는 경로(수동 재분절 `reprocess-book.mjs` 등)를 대비해, **추출 시점에도 자동 backfill**. `extract_book_vocabulary_admin(p_book_id, p_percentile)` 시작부에 `PERFORM backfill_book_lemmas(p_book_id)` (멱등 · `lemma IS NULL` 행만) — migration `20260613022941_extract_admin_self_heal_lemmas`. 어떤 ingest 경로로 lemma 가 비었든 추출하는 순간 복구되고, 신규 등재 사전 단어도 다음 추출에서 즉시 바인딩. (계기: Les Misérables 364장이 수동 재분절로 0 bound → 추출 굴절형 누락·coverage NULL·진단 부풀림. backfill 로 0→11,808(88.4%) 복구.) 주의: 추출 SSoT `select_book_chapter_vocab` 는 `COALESCE(bv.lemma, bv.word)` 이므로 base 형은 lemma NULL 이어도 추출됨 — NULL 의 실손실은 **굴절형** + 진단·coverage.

**dictionary self-heal 드레인 (v06.35, 외부 소스·LLM 0)** — ingest 가 `collect_archaic_candidates` 로 쌓는 미해소어(`archaic_candidates`) 중 진짜 희귀·전문 실단어를 **Wiktionary 게이트**로 정확 해소해 `lexicon_clean`(ko_source=`wikt-selfheal`) 자동 적재 → 다음 `lookup_word_meaning` 부터 coverage-clean 티어 해소(사전 자가성장). 스크립트: `dict-selfheal-core.mjs`(게이트: 영어섹션+register 판정·plural/alt-form/"See X" 리다이렉트 추적·`koQualityOk`) + `dict-selfheal-drain.mjs`(archaic_candidates→적재, 멱등·배치 캡·기존제외). 뜻 = Wiktionary 정의문 → Google 번역(LLM 생성 0). **핫패스(ingest 요청) 밖 드레인**이라 외부 조회 지연이 ingest 를 안 막음 — 크론/Claude Code 드레인 주기 실행. 게이트 정밀도: coinage/외국어/눈방언은 영어섹션 부재/register 태그로 자동 거부(시연 379후보→55통과, 오역 0). cf. 반례로 형태소 자동분해는 `cameleopard→came+leopard`(기린) 오뜻 부여로 기각.

**추출 지표 재정의 (v06.35)** — `/admin/curation` 의 "추출 %" 는 `v_book_extraction_stats.lemma_coverage_pct`, 즉 `shared_dictionary` 결합률 하나만 봤다. 그런데 결합 실패에는 **결합돼선 안 되는 것**이 대량 섞인다: 고어(`enforce_archaic_not_in_shared`/ADR D4 로 등재 금지) · 외국어 원문 인용(Les Misérables `de`/`la`/`du` 748회) · 인명/지명(P&P `elizabeth` 602회). 미매핑 4,882 단어를 `lookup_word_meaning` 에 넣으면 **4,362개(89.3%) · 출현 기준 94.6% 가 해석**된다 — 자산(`lexicon_clean` 455,037 · `spelling_norm` 312,642 · `archaic_dictionary` 810 · `dialect_map` 147)은 이미 있는데 지표가 안 봤을 뿐.

- 마이그레이션 `20260809120419_lbv_resolution_diagnostics` + `20260809120437_v_book_extraction_stats_v2`.
- `library_book_vocabularies` 에 `resolved_via`/`resolved_lang`/`resolved_word`/`noise_kind` 추가. **`lemma` 는 불변** — `select_book_chapter_vocab` 이 `COALESCE(bv.lemma, bv.word)` → `shared_dictionary` 로 학습 단어를 뽑으므로, 해석 결과를 `lemma` 에 쓰면 `lexicon_clean` 에 en 표제어로 있는 인명이 학습 단어로 승격된다.
- 백필 `fill_lbv_resolution()` 5,547행 → 전체 해석률 **94.26% → 99.49%** (미해결 489행). 책별: Les Misérables 89.5→98.7 · Sociology 88.4→98.7 · Dialogues 92.9→99.6.
- 남은 미해결의 성격: 프랑스어 은어(Hugo 은어장) · 그리스/라틴 전문어 · 현대 사회학 신조어 · 인도 문화 차용어 · 의성어.

**HTML 수치 엔티티 잔존 (v06.35 수정)** — `pressbooks`/`standard-ebooks` 의 `decodeEntities` 가 named 엔티티만 열거하고 **수치 fallback 이 없었다**. opentextbc 본문은 곱슬 큰따옴표를 `&#8220;`/`&#8221;` 로 쓰는데, 이게 본문에 남아 winkNLP 가 `&#8220;social` 을 한 토큰으로 물면서 **첫 글자를 먹은 조각**(`ocial` · `ociety` · `eople` · `bject`)이 추출 어휘에 들어갔다 — Introduction to Sociology 815행. 두 ingester 에 `&#(\d+);` / `&#x([0-9a-fA-F]+);` generic fallback 추가 (다른 7개 ingester 는 이미 있었음) + 회귀 `test/entity-decode.test.ts`. **이미 적재된 조각은 해당 도서 재수집 시에만 사라진다.**

**추출 노이즈 규칙 2건 추가 (v06.35)** — `extract-lemmas.ts`:
- 로마숫자 장 번호(`CHAPTER XLIX` → `xlix`) — 길이 3+ 순수 로마숫자 거부 (`mix`/`dim`/`did`/`mid`/`lid`/`civil` 예외).
- 참고문헌 URL 잔해 — 문장이 URL(`http`/`www.`)을 포함하고 토큰 좌우에 공백 없이 `.`/`/` 가 붙으면 제외 (`globalissues` · `religionfor` · `pdf` · `org`). 문장 끝 마침표 오탐 방지를 위해 URL 문맥을 함께 요구.

#### 7. Auto Curate
- `auto_curate_book(p_book_id)` RETURNS text — 3분기 게이트:

```sql
IF cefr_confidence >= 0.85
   AND copyright_safe_in_kr = true
   AND chapter_count BETWEEN 1 AND 100
   AND word_count >= 1000
   AND library_book_vocabularies count >= 50
THEN status = 'published' + published_at = now()
     → publish_book_word_sets trigger 발동 → 챕터 단어장 발행
ELSIF cefr_confidence >= 0.60 AND copyright_safe_in_kr
THEN status = 'ready' (admin 검수 대기, draft 단어장 0)
ELSE status = 'failed' + status_message
```

#### 8. pgmq Archive (성공/실패 양쪽)
- `archive_book_pipeline_messages(p_book_id)` — 큐 정리

### Worker

| 환경 | 메커니즘 |
|---|---|
| **Production** | `process_library_pipeline_batch(5)` pg_cron 매 30초 → POST `/api/lcp/process` (X-LCP-Token + msg_id) |
| **Dev** | `get_lcp_config()` NULL → cron early return 0 → Admin "Curated Books" 가 `/api/lcp/dev-process` 를 도서별 순차 호출(단일 엔진 `runProcess`). (구 `dev-drain-queue` 5권/라운드 루프 라우트는 2026-09-06 삭제 — 호출부 0) |

### LCP v06.34 — 소스 GET 복귀 (DELETE 시맨틱)

기존 `admin_bulk_requeue_books` 가 `status='queued'` UPDATE 만 → 도서가 Curated Books 에 그대로 남는 의도 불일치.

**재정의**: `library_books` row DELETE.
- `library_book_vocabularies` (CASCADE) + `library_chapters_master` (CASCADE) 자동
- `library_seed_catalog.imported_book_id` (SET NULL) — seed 자동 unlock → BulkFetchTab 재 fetch 가능
- `shared_word_sets` drafts 명시 DELETE
- 안전 가드: published 단어장 / 사용자 진도 있으면 row 스킵
- 반환: `(deleted_count, skipped_count, sets_deleted, seed_unlocked, blocked_by_users, blocked_by_published)`

UI 버튼 (v06.x 통합):
- `소스로 되돌리기 (삭제)` — 처리중 ∪ 검토대기 선택분을 library_books DELETE → BulkFetch 복귀. (구 `처리중→소스GET`+`검토대기→소스GET` 2버튼이 동일 RPC 라 1버튼 통합)
- (구 `검토대기 → 처리중`(draft 삭제 reclassify) 버튼은 제거 — 재처리로 대체. RPC `admin_bulk_set_books_curating` 는 잔존)

### 4축 도서 난이도 지수 (v06.29 신설)

| 축 | 컬럼 | 출처 |
|---|---|---|
| **V-Level Centroid** | `book_v_level` (smallint) + `v_level_centroid_precise` (numeric) + `vrl_components` (jsonb) | type-based p75 (v06.34) |
| **CEFR 6-band** | `cefr_band` (generated stored) | `cefrj_level` 에서 파생 |
| **CEFR-J 4-band** | `shared_dictionary.cefrj_wordlist_band` (A1/A2/B1/B2) + `cefrj_domain_tags` (text[]) | CEFR-J Wordlist v1.6 (7,035 lemma · 86.7% 매칭) |
| **Flesch-Kincaid** | `flesch_kincaid_grade` (numeric) + `flesch_reading_ease` (numeric) + `readability_computed_at` | `scripts/book-readability.mjs` |

### V-Level Centroid 방식 (v06.34 token → type)

이전 (v06.33 이하) — `generate_series(1, freq_in_book)` token-weighted p75. Zipf 분포 영향으로 the/a/of 등이 dominant → V5 측정 다수 (실제 V7-V8).

v06.34 — `SELECT DISTINCT lbv.lemma, sd.v_level` type-based p75. Lexile/ATOS/CEFR-J Text Profile 학술 정합. 실측 효과 예: Christmas Carol V5 → V7 (B1.2) · Treasure Island V5 → V8 (B2.1) · Twenty Years After V5 → V9 (B2.2 — Dumas advanced).

### Source-Aware Confidence

`library_source_catalogs.cefrj_auto_assign_tier` (S/A/B/C/M) 영구:

| Tier | base conf | coverage 보정 (≥90% → 0 / 80% → −0.05 / 70% → −0.10 / <70% → −0.20) |
|---|---|---|
| S | 0.90~0.95 | auto-publish + spot-check 10% |
| A | 0.80~0.85 | sample review 30% |
| B | 0.65~0.70 | full review |
| C | 0.50~0.60 | OCR cleanup + full review |
| M | 1.00 | admin self-verify |

최종 clamp [0.30, 1.00].

### 챕터 단어장 발행 (v06.30)

`publish_book_word_sets(uuid)` RPC + `trigger_publish_book_word_sets` (status='published' trigger):
- `v_level >= book_v_level` 필터 (strict)
- 챕터당 1 단어장 · 단어 수 제한 X
- curation_query JSONB 멱등 SKIP

117 sets / 4 published 도서:
- Alice: 12 (586 단어)
- Frankenstein: 24 (1,425)
- Pride & Prejudice: 61 (~1,220)
- Dorian: 20 (1,339)

### LibriVox 챕터 보이스 매핑 (v06.34)

`library_books.librivox_audio` JSONB — 두 mode:
- **`chapter_parts`** (다권) — `chapter_map[idx]: { roman, parts[] }`
- **`flat`** (단권) — `sections[i]` 1:1 매핑 + `aligned=true`

**자동 폴백** (`save-librivox-audio` route v06.34):
- `chapter_parts` Roman 파싱 실패 + 단권 + `section_count === chapter_count` → 자동 `flat` 저장
- Pride/Twenty Years After 같은 Arabic 챕터 책 자동 인식

**매핑 알고리즘** (`librivox-chapter-map.ts`):
- `parseSectionChapterMeta(title)` — Roman + Arabic + "Book X, Chapter Y" 통합
- `buildVoiceChapters` — `(book, chapter)` 그룹핑 · insertion order
- `verifyWithinBookContiguity` — 책별 1..N
- 1차 outlier 제외 + 실패 시 2차 재시도 (긴 챕터 보호)

**자동 매핑 (로직 흡수, v06.35)** — `librivox-automap.ts` 공유 헬퍼:
- `autoMapLibriVoxForBook(client, bookId)` = resolve → count-gate → flat 폴백 → `librivox_audio` 저장.
  `save-librivox-audio`(큐레이터 수동)와 `lcp/dev-process`(파이프라인 자동)가 **동일 헬퍼** 사용 (중복 제거).
- `dev-process` 가 분석 직후 자동 호출 → **count-gate 통과 시 즉시 저장** (별도 버튼·CLI·큐 불필요).
- 결과 3분기: `mapped`(저장) / `queued`(녹음은 있으나 정합 실패 → 사람 판단 필요 → `book_curation_jobs` 자동 등록) / `no_recording`(낭독 없음 → 브라우저 TTS).
- **`book_curation_jobs` 큐 = count-gate 실패본만** (Claude Code 수동 정합 대상). 성공/녹음없음은 큐 잡 자동 삭제 → 큐는 항상 "사람 손이 필요한 책"만.
- 이전(v06.34)의 수동 "매핑 큐 등록(Claude)" 버튼은 제거 — dev 처리가 자동 등록.

**Claude Code 드레인 정합기 (v06.35)** — `librivox-chapter-map.ts` + `scripts/lcp/librivox-align.mjs`. count-gate 가 안전 중단하는 다권/포맷불일치 도서를 두 목록(소스 챕터 + LibriVox 섹션) 구조 분석으로 매핑. 다권+권번호면 **volume**, 단권이면 **title** 자동 선택.

- **`alignChaptersByVolume` (다권 — Les Mis 5권: 364/364 = 100%)**: 권 N = 텍스트 Part N, 권 내 섹션이 `(Book,Chapter)` 순서 → 권 단위 번호 매핑(권 내 "Bk 01" 유일 → 충돌 0). 4-pass:
  1. 번호 매핑 (권 N → Part N, group_label "Part›Book" 순서로 Book/Chapter 번호화)
  2. 퍼지 제목 교차검증 (Levenshtein ≥0.7 + 토큰 + 접두 — 표기차 Quartet/Quartett·Humor/Humour·악센트·`<b>`·`...`절단 흡수, 완전히 다른 제목만 보류)
  3. **PASS 2 제목 복구** — edition shift(오디오에 추가/병합 챕터)로 번호가 어긋난 챕터를 권 안에서 제목으로 재배정
  4. **PASS 3 번호 신뢰** — 제목 절단/오타지만 라벨=구조위치 단일·미사용 섹션은 번호 신뢰(`number_trusted` 로 보고, spot-check)
  - 묶음 `"Ch 01-04"` → 그 4장에 같은 파일(블록 재생) · `"Ch 20 part 1/2/3"` → 한 챕터 멀티파트
- **`alignChaptersByTitle` (단권 titled)**: 섹션 제목 ↔ 챕터 제목 유일 1:1, 미일치는 gap(TTS).
- **정확도 100% 원칙**: 검증/복구 못 한 건 omit → `pickChapterAudio` null → TTS. "강제 채움 금지 = 틀린 오디오 0".
- 드레인: `tsx scripts/lcp/librivox-align.mjs <book_id>` (dry-run) → `--commit`. 진단 덤프: `librivox-dump.mjs`. (계기: Les Mis 가 번호 시퀀스 flatten 으로 92장 오배정 → 권-인지 정합으로 364/364 교정.)

### Lexical Coverage (i+1 metric)

`library_books.lexical_coverage` jsonb + `compute_book_coverage(p_book_id)`:
- `coverage[L]` = % 토큰 v_level ≤ L
- admin 4축 섹션 + 라이브러리 캐러셀/상세 i+1 배지
- `judgeIPlusOne` 단일출처 (85/95 경계)
- `recommend_word_sets`엔 미적용 (book-level 지표 부적합)

### Copyright Gate

- **현재 정책 (v06.34)**: `copyright_safe_in_kr` = license PD/CC ILIKE
- 컬럼명 `_in_kr` 오해 주의 — 실제 US-safe + license-based
- 별도 cron `recompute-kr-safe` 미사용
- 94권 전부 safe

---

## ACP — Article Curation Pipeline v1.0

> ⚠️ **수집·적재 구조는 2026-09-23 에 재설계가 결정됐다** — 채택분만 본문을 보관하고, 제외는
> 본문 없는 묘비로 기억해 다시 GET·재판정하지 않는다. 기준설계와 이행 순서:
> [SOURCE_INTAKE_DESIGN](./SOURCE_INTAKE_DESIGN.md). 아래 「중복 방지 규약」은 **그 전의 구조**다
> (보유 목록 = `library_articles` 전량 스캔). 이행이 끝나면 이 절을 기준설계로 갈음한다.
>
> ⚠️ **「게시 불가」와 「미보관」은 다르다.** `csat_fit.gate.publishable=false` 를 버릴 것으로 읽으면
> 안 된다 — plos 원본은 전량 `oversize-raw` 로 게시가 막혀 있지만, 보관 여부는 **읽고 가른다**(2026-09-24 · `gate.retain`). 판정 전에는 `undecided`, 보관이면 추출 대기, 폐기면 `discard`.
> 보관 축은 `gate-rules.retentionOf` 가 파생으로 답하고(저장하지 않는다), 감사가 확보 전량에 대해
> 센다. 표와 실측은 SOURCE_INTAKE_DESIGN 「보관 축」.

### 중복 방지 규약 — 열쇠 한 벌 + 커서 한 벌 (2026-09-07)

같은 소스를 다시 캘 때 **이미 확보·제외한 것을 또 하지 않게** 하는 두 축. 정본은 코드다:

| | 파일 | 규약 |
|---|---|---|
| 안정 식별자 | `packages/library-pipeline/src/ingest-article/source-key.ts` | `source_id = <source>:<안정 식별자>[#p<시작>-<끝>]`. **목록기와 적재기가 같은 `sourceKey()` 를 부른다.** 유도 못 하면 던진다(해시·슬러그 대체 금지) |
| 증분 커서 | `ingest-article/harvest-cursor.ts` | 위치 `scripts/<pipeline>/data/<source>[-<feed>]-cursor.json` · 형식 `{version, source, feed, updated_at, token, seen[], exhausted}`. `token` 은 소스가 준 것 그대로(우리가 만든 offset 금지) · `seen` 에는 **거절한 편도** 적는다 |

규약 소스: `wikipedia` · `voa` · `frym` · `frontiers` · `worldbank` · `nist`.
⚠️ `nist` 만 **URL 경로**를 안정 식별자로 쓴다 — 규약이 슬러그를 금지하는데도 그런 이유는
`source-key.ts` 의 `SOURCE_KEY_SHAPE.nist` 주석에 적혀 있다(요지: 노드 id 는 기사 HTML 안에만
있어서 그것으로 열쇠를 잡으면 **중복 검사가 본문 GET 뒤로 밀린다**). 목록기는 사이트맵 loc,
적재기는 `<link rel="canonical">` — 둘 다 같은 값이 나오는 것을 회귀가 잠근다.
⚠️ `simple_wikipedia` 는 아직 **3갈래**다(seed_catalog `Title_slug` 34 · articles `Title#lead-trim` 99 ·
적재기 `pageid`) — `UNGOVERNED_KNOWN_DIVERGENCE` 에 적어 두었고 별도 백필이 필요하다.

**왜 규약이 필요했나** (실측 2026-09-07 — 셋 다 오류를 내지 않았다):

| 소스 | 결함 | 결과 | 조치 |
|---|---|---|---|
| Wikipedia | 목록기 `<Title_slug>` vs 적재기 `<pageid>` | 중복 검사 **영구 0건**(DB 92행 전부 pageid) | 목록기 통일 · 백필 0행 |
| VOA | 적재기 정규식이 `7886988.html` 에 안 맞아 249행 base36 해시 | seed_catalog↔articles 일치 **0건** | 양쪽 통일 · **249행 백필**(→ 일치 30) |
| FrYM | offset 목록에 커서 파일 없음 | 매 실행 최신 창만 · 조용히 정상 종료 | Crossref `cursor=*` + 커서 파일 · **1,295편 해금** |

⚠️ **Crossref 는 날짜 정렬 + 커서를 함께 거절한다**(HTTP 400
`sort-criteria-incompatible-with-cursor`). 딥페이징은 정렬 없이 훑고(완전 순서가 보장된다),
정렬은 첫 화면에서만 쓴다. `is-referenced-by-count` 는 커서와 함께 쓸 수 있다.

회귀: `ingest-article/source-key-contract.test.ts`(14) · `harvest-cursor-contract.test.ts`(10).
후자는 **목록기를 등록부에 안 적거나, 깊이 캐면서 커서도 이유도 없으면 실패한다.**

### 원천 먼저 — 조각은 `csat_fit.derived_from` 으로 원천에 잇는다 (2026-09-24)

보관 판정은 원천(책·챕터·문서 한 편) 단위다(`docs/source-check/criteria.md` §1 · `gate-rules.derivativeKind`).
실측 당시 수집기 다섯이 **자른 조각만** 담고 원천은 담지 않았다 — europe_pmc 1,300 중 1,211(`#p<a>-<b>` 서론 발췌) ·
space_place 59 중 54 · storyweaver 136 중 77 · simple_wikipedia `#lead`/`#lead-trim` 59 · frym `frym:<DOI>` 152(초록만).

- **수집기**(`scripts/textbook/{epmc,space-place,storyweaver,mediawiki-lead,frym}-ingest.mjs`)는 항목마다 먼저
  원천 행(원본 열쇠 · 전문 · status `queued` · `csat_fit.rights`)을 담고(`scripts/textbook/_originals.mjs`),
  그다음 원할 때만 조각 행을 `csat_fit.derived_from = { id, source_id, kind }` 과 함께 담는다
  (kind: `paragraphs` europe_pmc · `excerpt` space_place/storyweaver/frym · `lead` 위키 · `abstract` frym 초록 · `adapt`).
  창·칸·어휘·자립성 게이트는 **조각만** 가른다 — 창에 드는 조각이 없어도 원천은 담는다(frym-ingest 가 원천까지 버리던 것을 고쳤다).
- 원천 열쇠: europe_pmc `europe_pmc:PMC…`(본문 전문 · `ingestEuropePmcArticle(…, { scope: 'full' })`) ·
  위키 `<source>:<pageid>` · frym **`frym-full:<DOI>`** — `frym:<DOI>` 는 초록 행이 차지하고 있어 전문을 따로 둔다
  (`SOURCE_KEY_SHAPE.frym` 이 두 접두어를 받는다).
- `derivativeKind({ source_id, feed_id, derived_from })` 는 `derived_from` 이 있으면 그 kind 를 돌려준다 —
  회차 표집(`source-round-export.mjs`)이 초록 행처럼 열쇠 모양으로 못 가르는 파생물도 뺀다.
- **되채움**: `pnpm exec tsx scripts/textbook/originals-backfill.mjs [--source <s>] [--limit N] [--commit]` —
  기존 파생물의 원천을 같은 파서로 받아 한 번만 담고(원천 묶음 단위), 조각의 `csat_fit` 에 `derived_from` 을 합친다
  (다른 키 보존 · `updated_at` CAS). 기본 dry-run(받아 보기만), 재실행 안전.
  ⚠️ 조각을 고치면 `updated_at` 이 올라 **적격 캐시가 낡는다**(그 행은 캐시를 다시 채울 때까지 부적격). `--commit` 이 남기는
  `.agent-logs/originals-backfill-touched-<시각>-partNN.txt`(≤100) 마다 `source-policy-refresh.mjs --ids-file … --output …` →
  `--plan` → `--commit` 을 돌린다(명령은 스크립트 머리말).
- 남은 것: europe_pmc 의 **접미어 없는** 89행(`europe_pmc:PMC…`)은 서론 전체가 창에 들어 원본 열쇠로 담긴 **서론뿐인** 행이다.
  되채움은 이것을 「원천 이미 있음」으로 읽는다 — 전문으로 바꿀지(본문 교체 · 판정 무효화)는 따로 정한다.


### 입력 — 소스별 "얼마나 깊이 들어갈 수 있는가" (실측 2026-08-30)

⚠️ 이 표의 앞 버전은 `arxiv-feed`(v06.69 에 플랫폼에서 삭제됨) 를 포함한 **4 feed** 로
적혀 있었다. 같은 문서 위쪽이 "15 소스 · 38 피드" 라 적고 있었으니 자기모순이었다.
숫자보다 중요한 것은 **소스마다 깊이 들어가는 방법이 다르다**는 것이라, 그것을 적는다.

| 소스 | 목록 확장 방식 | 상류 실측 | 비고 |
|---|---|---|---|
| `usgs` · `noaa` | Drupal 목록 `?page=N` (0-index) | usgs 793 · noaa 115 | **소진 확인** (DB 대조 미확보 0) |
| `wikipedia` · `simple_wikipedia` · `wikivoyage` | MediaWiki `continue` 객체 전체를 되돌려준다 | FA 6,993 + GA 다수 | 주제 적합률 5~11% — 대량 확보 보류 |
| `voa` | RSS **창 크기가 URL 파라미터** `?count=N` | 13피드 936 | 레벨 V3.8 — 대역 적중 16.5% |
| `nasa` · `futurity` | WordPress `?paged=N` | nasa 176 · futurity 188+ | `iotd` 는 paged 무시 → "새 항목 0" 가드가 멈춘다 |
| `plos` | Solr `start` 오프셋 + `numFound` 로 총량을 안다 | essay 1,541(큐레이션 통과) / 2,795(Solr) | **논증문 · 대역 적중 100%** |
| `elife` · `owid` · `factbook` · `wikinews` · `nih` | 단일 창 (확장 수단 없음) | 소량 | |
| `the_conversation` | — | — | CC BY-ND → `display_only` → **문항 0** |

**공통 함정** — 위 확장 수단을 뚫어도 `applyArticleCurationSpec` 이 `spec.maxItems`(대개 15)로
다시 자른다. 그건 **매일 도는 경로가 넘치지 않게** 두는 정책이지 품질 규칙이 아니므로,
대량 확보 경로는 `overrides.maxItems` 로 덮어쓴다. 생략하면 기존 동작 그대로다.

**소스를 새로 붙일 때 반드시 같이 볼 것** — `library_articles.source` 의 **CHECK 제약**.
2026-08-21 에 들어온 `futurity` 는 어댑터·spec·register 매핑·회귀 테스트가 다 있는데
제약만 갱신되지 않아, 목록도 본문 추출도 성공하면서 INSERT 가 전량 거절돼 확보량이
영구히 0 이었다(마이그레이션 `20260830020000` 으로 해소). 화면에는 "담은 것 0" 으로만
보여 **소스가 비어 있는 것과 구분되지 않는다.**

### 겨냥 수확 — Frontiers 성인 학술지 (`frontiers`, 2026-09-07)

**목적이 편수가 아니라 칸이다.** 분류기(`lib-topic.mjs`)를 고쳐 오분류 23.6% → 8.3% 로
만든 뒤 소재 칸을 다시 재니 「8칸 전부 부족 0」이 **부족 3,010편**으로 바뀌었고 병목이
**교육·언어**(배율 **0.57** · 3단계 5만 기준 **부족 1,464편**)로 드러났다. 그 칸은
PLOS 로 못 채우고(`SUBJECT_QUERY` 에 대응 주제 없음) PMC 로도 못 채운다(의학교육뿐).

| | |
|---|---|
| 어댑터 | `packages/library-pipeline/src/ingest-article/frontiers.ts` |
| 수확기 | `scripts/csat/harvest-frontiers.mjs` (`--journal <약칭> --pages N --max N [--commit]`) |
| 커서 | `scripts/csat/data/frontiers-<약칭>-cursor.json` — **저널마다 따로** |
| 목록 | Crossref `journals/<ISSN>/works?cursor=*` — **정렬 없이** 훑는다(400 회피 + 완전 순서) |
| 본문 | `www.frontiersin.org/journals/<슬러그>/articles/<DOI>/xml/nlm` — JATS 전문 |
| 저널 | PMC 밖 8종(교육 8,079 · 커뮤니케이션 2,288 · 정치 1,478 · 인간역학 561 · 언어 212 + 생태·환경·기후) |
| 라이선스 | 항목별. Crossref `license[]` → 비면 JATS `<permissions>`. **`cc by`·`cc0` 만** 통과 |
| 게이트 | `lib-fit.mjs`(창) + `lib-topic.mjs`(소재 몫) — PLOS 수확과 **같은 자** |

⚠️ **슬러그를 DOI 약칭에서 유추하지 않는다**(`fevo`→`ecology-and-evolution`). 저널당 한 번
301 을 받아 캐시한다 — 그래서 편당 GET 이 2 → 1 이다. 슬러그 없는 주소는 **404**.

⚠️ **`frym` 과 다른 소스다.** 같은 DOI 접두어(`10.3389/`)를 쓰지만 호스트·본문 형식이
다르고, `source-key.ts` 가 `frym.` 을 `frontiers` 추출기에서 **거절**해 두 재고가 섞이지
않게 한다.

⚠️ **인용 제거 피해를 고치지 않고 센다.** 교육·사회 계열은 인용을 문장 성분으로 쓴다
(`<xref>Wood et al. (1976)</xref>, who coined…`). 어댑터는 **괄호 인용을 괄호째** 지우고,
주어 자리 인용이 남은 문장만 버리며 그 수를 보고한다 — 실측 표본 7편에서 **문장 25/1,476
(1.7%)**, 문장을 잃은 편 6/7. 이 손실을 줄이는 것은 별도 작업이다.

⚠️ **`applySourceLevelCap` 은 이 경로에 없다.** 그 캡은 `BulkArticlesTab` 이 `SourceKey`·
`SOURCE_SPECS` 로 고른 항목에만 걸리는데 `frontiers` 는 `SourceKey` 가 아니다(`plos`·
`gutenberg` 와 같이 수확기가 DB 에 직접 넣는다). 나중에 대량 GET 화면에 올리려면
`SourceKey` + `SOURCE_SPECS` + `preferredFeedMix` **셋을 함께** 더해야 한다 — 하나라도
빠지면 quota 0 을 받아 오류 없이 사라진다.

회귀: `ingest-article/frontiers.test.ts`(36 — 함정 4종 + `<body>` 안 후미 + 열쇠 분리).

### 겨냥 수확 — World Bank OKR (`worldbank`, 2026-09-07) ⛔ **제약 대기**

같은 재측정에서 **사회·경제**가 두 번째 빈 칸이었다(배율 **0.686** · 3단계 5만 기준
**부족 926편**). 개발경제·사회과학을 대량으로 주면서 **변형이 허용되는** 곳은 정찰
25갈래 중 여기 하나다 — Pew·Brookings·RAND·World Bank **Blogs** 는 전부 저작권 유보
(`docs/reports/source-probe/policy-institutes.md` §1).

| | |
|---|---|
| 어댑터 | `packages/library-pipeline/src/ingest-article/world-bank-okr.ts` |
| 수확기 | `scripts/csat/harvest-worldbank.mjs` (`--feed <피드> --pages N --max N [--commit]`) |
| 커서 | `scripts/csat/data/worldbank-<피드>-cursor.json` — 규약 위치. `seen` 은 handle |
| 목록 | OAI-PMH `ListRecords&metadataPrefix=xoai` + `resumptionToken` (총 **40,363** 레코드) |
| 본문 | ORIGINAL 번들의 **`.txt` 형제 파일** — **PDF 파싱기가 없다** |
| 열쇠 | `worldbank:10986/<숫자>` (DSpace handle). 쪽 발췌는 `#p<쪽>-<쪽>` |
| 라이선스 | 항목별 `dc:rights`. **NC/ND 를 먼저** 떨어뜨린 뒤 `licenses/by/` 를 본다 |
| 게이트 | `lib-fit.mjs`(창) + `lib-topic.mjs`(소재 몫) — PLOS·Frontiers 수확과 **같은 자** |

⚠️ **평문이 「선형 읽기 순서」가 아니다.** DOAB 정찰이 같은 날 찾은 함정이 여기에도 있다 —
「챕터 표제 + 300낱말」로 자르면 다른 단이 섞인다. 실측 8편에서 확인한 비선형 요소 넷:
**두 단 초록이 줄 단위로 교차**(왼쪽 단과 오른쪽 단이 한 줄에) · **각주가 쪽 중간에 삽입** ·
**러닝헤더·쪽번호가 쪽 경계에** · **판권면·감사의 말·목차가 앞 10~20%**.
그래서 추출 단위가 **연속 산문 런**이다 — `\f`(쪽 넘김)에서 무조건 닫고, 쪽 안에서도
두 단 교차·표·서지·불릿·각주가 나오면 닫는다. 실측 수율 **채택 8.8%**(원문 190,864어 중
16,749어 · 8편 중 6편에서 지문이 나온다 · 최상 런 258~420어).

⚠️ **왼쪽 끝 숫자와 오른쪽 끝 숫자는 다른 것이다.** 오른쪽 끝(들여쓰기 8칸 이상)은
쪽번호라 **버리고**, 왼쪽 끝은 각주 번호라 **런을 끊는다.** 둘을 같이 버렸더니 각주가
본문 한복판에 붙었다(회귀가 잡았다).

⚠️ **비트스트림 주소를 xoai 가 준 대로 쓰면 안 된다.** xoai 는 프런트엔드 경로
(`/bitstreams/<uuid>/download`)를 주는데 실측 2026-09-07 에 그 경로가 **500** 이다
(같은 uuid 로 REST `/server/api/core/bitstreams/<uuid>/content` 는 200). 이걸 모르고
돌렸을 때 **「배선 성공 · 실행 성공 · 결과 0」**(14편 전부 `bitstream 500`)이 나왔다.
덤으로 robots.txt 가 `Allow: /server/api/core/bitstreams/` 를 명시한다.

⚠️ **robots.txt 가 `/server/oai/` 를 Disallow 한다** (DSpace 기본값 · `Crawl-delay: 10` ·
AI 크롤러 지목 차단과 Content-Signal 은 **없다**). 정찰 리포트가 이 줄을 적지 않았다.
SPEC 의 「봇 차단 = 반려」와 「OAI-PMH 는 기계 수확용 공개 인터페이스」가 부딪히는
**결정 사안**이다 — 수확기는 신원을 밝히고 간격 기본값을 10초로 두지만 `--commit` 은
사람이 직접 붙인다(자동 실행 금지).

⛔ **`library_articles_source_check` 에 `'worldbank'` 가 없다.** 실측 `--commit --max 2` 는
`23514` 로 **0편 적재**하고 멈춘다(조용히 0 이 아니라 오류로 멈추게 해 뒀다).
2026-08-21 `futurity` 사고와 같은 자리다 — 그때는 이 제약만 빠져서 확보량이 **영구 0** 이었다.
필요한 SQL은 아래 한 문장이고, **적용은 승인 뒤**다:

```sql
ALTER TABLE public.library_articles DROP CONSTRAINT library_articles_source_check;
ALTER TABLE public.library_articles ADD CONSTRAINT library_articles_source_check
  CHECK (source = ANY (ARRAY[
    'voa','nasa','nih','manual','cdc','medlineplus','wikinews','the_conversation',
    'simple_wikipedia','owid','factbook','elife','wikipedia','plos','wikivoyage',
    'usgs','noaa','futurity','storyweaver','space_place','gutenberg','original',
    'ocean_facts','frym','worldbank'
  ]));
```

⚠️ **`applySourceLevelCap` 은 이 경로에도 없다** — Frontiers 와 같은 이유다(`worldbank` 는
`SourceKey` 가 아니다). 대량 GET 화면에 올리려면 `SourceKey` + `SOURCE_SPECS` +
`preferredFeedMix` 셋을 함께 더해야 한다.

실측 1쪽(100 레코드 · `working-paper` 피드): 라이선스·언어·유형·평문 통과 **14** —
NC 11 · ND 4 · 유보 3 · 비영어 2 · 유형불일치 61 · 평문없음 5. 평문 11편 → 산문 런 179 →
**창 통과 20**(11.2%) → 몫 배분 후 **12편**(사회·경제 11 · 기술·매체 1).

회귀: `ingest-article/world-bank-okr.test.ts`(34 — 라이선스 순서 · 두 단/각주/쪽번호 ·
비트스트림 경로 · 열쇠).

### 겨냥 수확 — NIST (`nist`, 2026-09-08) ⛔ **제약 대기**

Frontiers 1,795편으로 교육·언어 배율이 0.70 → 0.86 이 되면서 병목이 **기술·매체**로 옮겨
갔다. 그런데 정찰(`docs/reports/source-probe/tech-media.md`)이 낸 답은 새 소스가 아니었다 —
**NIST 는 `SUMMARY.md` §2 가 이미 「채택」해 뒀는데 `library_articles` 에 0행**이었다.

| | |
|---|---|
| 어댑터 | `packages/library-pipeline/src/ingest-article/nist.ts` |
| 수확기 | `scripts/csat/harvest-nist.mjs` (`--feed news\|blogs --max N [--commit] [--plan] [--ignore-quota]`) |
| 커서 | `scripts/csat/data/nist-<피드>-cursor.json` — 규약 위치. `seen` 은 **URL 경로** |
| 목록 | `sitemap.xml` 색인(56쪽) → 쪽마다 최대 2,000 loc. **전수 열거**(약 11MB · 1분) |
| 본문 | 기사 HTML `div.text-with-summary` 안의 `<p>` |
| 열쇠 | `nist:<URL 경로>` — 목록기는 sitemap loc, 적재기는 canonical |
| 라이선스 | **PD**(미 연방정부 저작물). 표기는 usgs·noaa 와 같은 `Public Domain (US Government)` |
| 게이트 | 150어 미만 · 비ASCII 2% 초과 · `lib-fit.mjs`(창) · `lib-topic.mjs`(소재 몫) |

**사이트맵 실측 2026-09-08 (전 56쪽 전수 열거 · 총 110,154 loc)**

| 경로 | 편수 |
|---|---|
| `news-events/news/` | **6,991** ← 기존 문서의 6,496 은 낮게 잡혀 있었다 |
| `blogs/` | **2,022** |
| (그 밖) publications 74,515 · people 6,706 · itl 2,038 · news-events 2,849 … | |

⚠️ **쪽 번호로 범위를 좁히면 안 된다.** 뉴스는 1~4쪽에 몰려 있지만 **13쪽에 1편**이 있다.
「1~5쪽만 본다」로 줄이면 그 1편은 오류 없이 영영 안 보인다 — 2026-08-16 IA 사고와 같은 부류다.
그래서 매 실행 색인이 말하는 쪽을 전부 읽는다(쪽 번호를 기억하지 않으므로 어긋날 수 없다).

⚠️ **RSS·HTML 목록은 대량 경로가 아니다** — RSS 는 40건 창이고, `/news-events/news` 의 pager 는
JS 라 서버 HTML 에 2쪽 이후가 없다. 사이트맵이 유일하다.

⚠️ **`.in(source_id, …)` 로 중복을 묻지 않는다** (실측 2026-09-08). 열쇠가 URL 경로(평균 90자)라
200개만 실어도 요청 줄이 22KB 가 되고 PostgREST 가 아니라 **fetch 가** 죽는다
(`Headers Overflow Error`). 재시도 6회를 다 태우고 「중복 확인 실패」 한 줄로 끝나는데, 그 줄을
놓치면 **전량을 새 글로 보고 다시 담는다.** 대신 `source='nist'` 의 열쇠를 한 번 다 읽어
집합으로 만들고(상한 9,013행), **못 읽었으면 `--commit` 을 중단한다.**

⛔ **`library_articles_source_check` 에 `'nist'` 가 없다.** 실측 `--commit --max 3` 은
`23514` 로 **0편 적재**하고 멈췄고(오류로 멈추게 해 뒀다) **커서도 전진하지 않았다**(파일 미생성).
`worldbank` 와 같은 자리이며, 필요한 SQL 은 아래 한 문장이다 — **적용은 승인 뒤**다.
(2026-09-08 에 `frontiers`·`worldbank` 를 더한 **최신 목록에 `nist` 만** 더한 형태다. 실제 정의는
`select pg_get_constraintdef(oid) from pg_constraint where conname='library_articles_source_check'`
로 읽어 확인했다.)

```sql
ALTER TABLE public.library_articles DROP CONSTRAINT library_articles_source_check;
ALTER TABLE public.library_articles ADD CONSTRAINT library_articles_source_check
  CHECK (source = ANY (ARRAY[
    'voa','nasa','nih','manual','cdc','medlineplus','wikinews','the_conversation',
    'simple_wikipedia','owid','factbook','elife','wikipedia','plos','wikivoyage',
    'usgs','noaa','futurity','storyweaver','space_place','gutenberg','original',
    'ocean_facts','frym','frontiers','worldbank','nist'
  ]));
```

⚠️ **`applySourceLevelCap` 은 이 경로에도 없다** — Frontiers·World Bank 와 같은 이유다
(`nist` 는 `_curation-spec.ts` 의 `SourceKey` 가 아니다. 수확기가 DB 에 직접 넣는다).
대량 GET 화면에 올리려면 `SourceKey` + `SOURCE_SPECS` + `preferredFeedMix` 셋을 함께 더해야 한다.

**제약 앞 구간 실측 (읽기 전용 2026-09-08 · 뉴스 피드)**

| | |
|---|---|
| 사이트맵 열거 | **6,991편** · lastmod 6,991/6,991 |
| 본문 GET | 58편 · 실패 0 · 컨테이너 없음 0 · 150어 미만 2 · 비ASCII 초과 0 |
| 창 게이트 | 통과 25 / 탈락 33 (**43%**) |
| **분류기 명중률** | 본문 58편 → 창 153개 · **기술·매체 22.9%** (정찰 26.7% · 창 30 표본) |
| 창 소재 분포 | 과학·자연 54% · **기술·매체 23%** · 분류불가 12% · 사회·경제 8% |

정찰의 26.7% 는 창 **30개** 표본이었고 여기서는 창 **153개**로 **22.9%** 다 — 자릿수는
재현된다(PLOS 7.3% 의 **3.1배** · Gutenberg 0.7% 의 33배). 다만 창의 과반(54%)이 **과학·자연**
이라 소재 몫 게이트가 켜져 있으면 대부분 「몫 참」으로 미뤄진다(과학·자연 배율 1.50 = 이미 과잉).
즉 이 소스는 **기술·매체를 값싸게 주지만 전량을 담는 소스가 아니다.**

회귀: `ingest-article/nist.test.ts`(14 — 열쇠 목록↔적재 일치 · 추적 파라미터 접힘 ·
남의 호스트/publications 거절 · **13쪽 숨은 1편** · lastmod 순서 짝짓기 금지 ·
컨테이너 없을 때 물러서지 않음 · 후미 상용구/캡션 제거 · 제목 꼬리 `| NIST`).

### 확보 배치 (헤드리스)

```
pnpm dlx tsx scripts/acp/collect-daily.mjs                       # 밀린 양만 센다(읽기 전용)
pnpm dlx tsx scripts/acp/collect-daily.mjs --source plos --feed essay --pages 60 --limit 900 --commit
pnpm dlx tsx scripts/acp/process-queue.mjs  --source plos --commit --limit 900
```

- `--pages N` — continuation/쪽번호를 지원하는 피드만 순회. `0` 이면 소진까지. 기본 1.
- 표의 마지막 칸이 **`소진`**(더 없음)과 **`예산소진`**(`--pages` 예산이 먼저 끝남)을 구분한다.
  이 구분이 없으면 예산 상한을 소진으로 오해한다 — 실제로 usgs/featured 를 25p 에서
  282편으로 보고했다가 52p 소진에서 567편인 것을 뒤늦게 알았다.
- `process-queue --source a,b` — 큐는 담은 순서로 나오므로 **적합도 낮은 소스가 앞을 막는다.**
  분석은 편당 어휘 행 수백 개를 만들어 디스크를 쓰므로, 무엇을 먼저 처리할지가 곧 비용이다.
- 둘 다 재실행 안전(이미 있는 것은 건너뛴다). 분석은 `ANTHROPIC_API_KEY` 없이도 돌고
  LLM 시그널만 빠진다(CEFR 신뢰도 0.732 → 0.725).
- **짧은 본문은 버리지 않는다**(2026-09-23 결정 — 길이로 원문을 제외하지 않는다). 수집기의
  본문 하한은 파서 고장을 잡으려고만 남아 있고, 하한 밑이면 `ShortBodyError`
  (`ingest-article/short-body.ts`)가 뽑은 본문과 기사 필드를 들고 나온다. `collect-daily` ·
  `harvest-voa-sitemap` 은 본문이 있으면 성공 경로와 같은 필드로 `queued` 삽입 +
  `status_message`「짧은 본문 N어 — 길이로 버리지 않는다(내용 판정이 가른다) · 파서 확인 대상」,
  빈 본문(0어)은 담지 않고 영구 `seen` 에도 적지 않은 채 「빈 본문(파서 확인)」으로 따로 센다.
  `scripts/textbook/{epmc,frym,space-place,storyweaver}-ingest.mjs` 는 짧은 본문을 발췌·창 판정으로 흘린다.
  ⚠️ `process-queue` 가 `ready` 로 올릴 때 `status_message` 를 덮으므로 처리 뒤에는 `word_count` 로 센다.

### 처리
- `/api/acp/enqueue` (article 큐 등록) → `/api/acp/dev-process` (article 처리)
- Status 흐름: `queued → normalizing → analyzing → ready → published` (LCP 미러, 글=단일 섹션)

### 검수 (v06.51) — LCP 책 검수 4패널 미러
`/admin/articles/preview/[id]`: 본문 리더 + 게시 게이트 / 보이스 연결(`audio_url`) / 학습 단어 추출 / 검수 팝업. (ADMIN_CONSOLE.md §/admin/articles 참조)

### 단어장 발행 + 학습자 체인 (v06.52) — LCP 전체 미러
글이 라이브러리 **스크립트**로 학습자에게 제공되는 학습 모델. 책 체인과 1:1:

| 단계 | 글(ACP) | 책(LCP) 대응 |
|---|---|---|
| 발행 시 단어장 | `trg_la_publish_word_set` → `publish_article_word_set` → `shared_word_sets`(category `library_article`) 1개 + `shared_words` | `trg_lb_publish_word_sets` → `publish_book_word_sets` (챕터 N개) |
| 단어 선정 | `select_article_vocab(uuid)` (register 필터 + composite, book_v_level 임계 없음) | `select_book_chapter_vocab` |
| 학습 시작 구독 | `subscribe_article_word_set(uuid)` (auth.uid) ← `startArticleLearning` | `_enroll_book_subscribe_word_sets` ← `enroll_library_book` |
| 워크스페이스 보이스 | `texts.source_url='article:{id}'` → `audio_url`→`chapterAudio` (단일 스트림) | `librivox_audio`→`pickChapterAudio` |
| 워크스페이스 단어 pill | 글 단어장 → `currentChapterWordSet` | 챕터 단어장 |

마이그레이션: `20260614180000_acp_article_word_set_pipeline`.

### 레벨 적응 드레인 (v06.34 신설) — 사다리 아래 세 단을 채우는 유일한 경로

**게이트는 지어져 있었는데 그것을 쓰는 파이프라인이 없었다** — `compose/adaptation.ts` 의
`runAdaptationGates` 를 부르는 스크립트가 하나도 없어, 6,627편 중 각색본이 3편뿐이었다.

왜 필요한가 (2026-08-30 실측): 겹치지 않는 20단원 책을 몇 권 만들 수 있는지 세면
**1단 0권 · 2단 1권 · 3단 2권** 인데 5단 18권 · 6단 23권이다. 수집 피드(arXiv · NASA ·
VOA · PLOS · Futurity)가 성인 대상이라 아래 단이 애초에 안 들어온다. **분류를 아무리 돌려도
없는 글이 생기지는 않는다** — 미분류 1,808편을 310편까지 분류했는데도 1단은 1편 그대로였다.

| 단계 | 스크립트 / 하는 일 |
|---|---|
| ① export | `scripts/textbook/adapt-drain-export.mjs --band elementary` — 각색 허용 라이선스(`cc_by`·`cc0`·`public_domain`)이고 목표보다 위 밴드인 원본을 **피드를 돌아가며** 뽑는다(한 피드에 쏠리면 서가가 한 색이 된다). 이미 각색본이 있는 원본은 건너뛴다 |
| ② **Claude Code** | 청크의 `title`·`text` 를 목표 학령으로 다시 쓴다. 규격은 `GRADE_BANDS` 가 준다 — 초등 90~170어 · 평균 문장 9어 · 추상명사 금지 · 숫자 하나 · 같은 낱말 반복 |
| ③ import | `adapt-drain-import.mjs --band elementary [--commit]` — `runAdaptationGates` 를 돌려 넣는다 |

**재실행 안전** — ①은 읽기만 한다. ③은 같은 원본·같은 밴드의 각색본이 있으면 건너뛴다
(실측: 2회차 "이미 있음 6 · 적재 0편").

**게이트** — critical 은 **I17 서가 중복** 하나다. 라이선스가 사용을 허락했으므로 재저작의
출처·표현·구조 독립성 검사는 성립하지 않는다. A1(원문 재작성)·A2(목표 레벨)는 경고이고,
경고를 달고 들어간 편수를 반드시 출력한다. 규격 밖(어수·평균 문장 길이)은 import 가 막는다.

⚠️ **각색본은 원본의 `source` 를 그대로 이어받는다** — `library_articles_source_check` 가
실제 피드만 허용하고, 각색해도 저작권 귀속은 원 발행처이기 때문이다. 각색이라는 사실은
`adapted_from_id` 와 `feed_id='adapted'` 가 나른다. `cc_by_sa` 는 뺐다(파생물 공유 조건을
서가 약관이 감당하는지 미확인 — 모르는 채로 쓰는 것보다 빼는 편이 싸다).

첫 실행(2026-08-30): 각색 가능 원본 **6,006편** 중 6편을 써서 게이트 6/6 통과,
1단 원글 **1 → 7편**. 이어 5편을 더 써 **11편**(1편은 `source='original'` 이라 걸렀다).

#### 소재 적합성은 규칙으로 안 갈린다 — 필요한 편수의 두 배를 뽑는다

export 가 라이선스·레벨·길이만 보던 동안 **표본 18편 중 7편(39%)이 소재부터 부적합**했다.
초등 지시문은 "제도·정책·추상명사는 쓰지 않는다 · 사건사고·분쟁·죽음은 쓰지 않는다" 인데,
COP28 정책 · 육류 감축 논쟁 · 네덜란드 전쟁사 · 사망 원인이 뽑혀 나왔다.

`register` 로 `argumentative` 1,546편을 뺐다(정의상 이 밴드의 소재가 아니다). **그런데
부적합률은 39% → 약 44% 로, 측정상 나아지지 않았다** — 남은 부적합 글이 전부 `expository`
이기 때문이다. `register` 는 "주장하는가" 를 가르지 이 밴드가 필요한 **"눈에 보이는가"** 를
가르지 않는다. 필터는 남겨 두되 **이것으로 문제가 풀렸다고 읽으면 안 된다.**

실제 대책은 **채우는 쪽의 판단**이다. 그래서 필요한 편수의 두 배쯤 뽑아 두고, 소재가 맞지
않는 것은 비워 둔다 — import 가 "제목 또는 본문이 비었다" 로 **세므로** 조용히 사라지지 않는다.

⚠️ **`source='original'`(우리가 쓴 글)은 각색 대상이 아니다.** 이미 우리 것이면 쉬운 판을
각색할 이유가 없고 그 레벨로 직접 쓰는 것이 맞다. DB 도 그렇게 말한다 —
`chk_original_needs_batch` 가 `compose_batch_id`·`composed_spec` 을 요구하는데, 원본의 spec 은
각색본을 설명하지 않는다(첫 적재가 이 제약에 걸려서 알았다). export·import 양쪽에서 막는다.

---

## VCB — Vocabulary Curation Build

VCB 는 두 경로를 갖는다. **보강이 필요한가**로 갈린다:

| 경로 | 언제 | 무엇을 하나 | 산출 |
|---|---|---|---|
| **8-step run** (아래) | 사전에 **없는** 단어를 새로 채워야 할 때 | seed → LLM 보강 → QA → 큐레이션 → 발행 | `shared_words` + `vocab_collections` |
| **Composer** (`/admin/vocab/studio`) | 사전에 **이미 있는** 데이터를 조합해 단어장을 만들 때 | blueprint → 조립 → 7지표 채점 → 발행 | `shared_word_sets` + `shared_words` (레시피·점수는 `curation_query`) |

### Composer (v06.35 신설) — 레시피 컴포저

단어장 생성기가 5곳에 흩어져 각자 다른 `curation_query` 방언을 쓰던 것을 Recipe v3 한 스키마로
통합한다. **마이그레이션 없음** (기존 `curation_query jsonb` 재사용).

| 단 | 값 |
|---|---|
| `population` | dictionary · list · roots · topics · corpus · exam_items · learner · union/intersect/except |
| `select` | 필터 + objective(`count`/`coverage`/`all`) + 기지 어휘 차감 + family 접기 |
| `organize` | `group_by` 15종 · `order_within` 7종 · 그룹 cap · `min_group_size` · 페이싱 |
| `present` | 보장 면(F1~F6) · 카드 필드 · 대조쌍 |

- 카탈로그 **31종** — 시중 26유형 + 고유 5종(`unlock`·`recycle`·`facet-ladder`·`confusion-log`·`uncovered`)
- 코드: `apps/web/src/lib/vcb/compose/*` (순수 코어) + `resolve.ts`(DB) + `publish.ts`
- CLI: `pnpm vcb:compose --blueprint <id> [--commit]` · 평가: `pnpm vcb:compose-eval`
- 설계·목표·Round 기록: [VCB_REDESIGN.md](./VCB_REDESIGN.md) · 매트릭스: [reports/vcb-compose-eval.md](./reports/vcb-compose-eval.md)

**고유 유형 실측 우위** (같은 예산, 대조군 = 일반 빈도순): `unlock` 200단어로 완전히 읽히는
문장 **201 vs 23** (Pride and Prejudice, 전체 1,769문장) · `recycle` 평균 향후 재등장 **143.4 vs 94.1**.

### 8-Step 파이프라인 (보강 경로)

```
1. Ingest (seed 입력)
2. Normalize
3. Extract
4. Dictionary lookup
5a. Export job (LLM enrichment)
5d. Import enriched
6. QA
7. Curate
8. Publish
```

### CLI scripts (`scripts/vcb/`)

```bash
pnpm vcb:ingest                # 01-ingest.ts
pnpm vcb:ingest-ai-seed        # 01b-ingest-ai-seed.ts
pnpm vcb:validate-seed-list    # 01c-validate-seed-list.mjs
pnpm vcb:normalize             # 02-normalize.ts
pnpm vcb:extract               # 03-extract.ts
pnpm vcb:dict-lookup           # 04-dict-lookup.ts
pnpm vcb:export-job            # 05a-export-job.ts
pnpm vcb:validate-output       # 05c-validate-output.mjs
pnpm vcb:import-enriched       # 05d-import.ts
pnpm vcb:qa                    # 06-qa.ts
pnpm vcb:curate                # 07-curate.ts
pnpm vcb:publish               # 08-publish.ts
pnpm vcb:publish-precheck      # 08b-publish-precheck.ts
```

### 에디션 표지 — AI 생성 정사각 도판 (`scripts/vcb/editions/`, 2026-09-25)

`/library/vocab` 벽 선반(참조 shopify.com/editions)에 거는 권별 표지. 결과는 `cover_image_meta.edition`
(jsonb 키 하나 — migration 없음)이고, 없으면 선반은 종전 표지(`VocabCoverArt`)로 그린다.

| # | 단계 | 명령 | 재실행 |
|---|---|---|---|
| ① | export — 발행 세트 → `work/sets.json` | `node --tls-max-v1.2 --env-file=apps/web/.env.local scripts/vcb/editions/edition-export.mjs [--all]` | 안전(읽기만 · 이미 있는 권 제외) |
| ② | 아트 디렉션 — 권별 피사체·화풍 → `work/prompts.out.json` | 에이전트가 채운다(화풍 8종은 `edition-styles.mjs` 단일 출처) | 안전(파일 편집) |
| ③ | 생성 — `apps/web/public/covers/vocab/editions/<slug>.webp` | API: `edition-gen.mjs`(Qwen → GPT Image 폴백) · 무료 GPU: `scripts/design/illo-kaggle.mjs --scenes scripts/vcb/editions/edition-scenes.mjs --out apps/web/public/covers/vocab/editions --slug vocaflow-vcb-editions` | 안전(없는 파일만 · `--force` 는 한도 소모) |
| ④ | import — `cover_image_meta.edition` 기록 | `edition-import.mjs [--commit]` | 안전(기존 jsonb 에 키 하나만 · 파일 없으면 건너뛴 수 출력) |

- 제목은 그림에 굽지 않는다 — 모든 화풍이 위쪽 30% 를 비워 두고 HTML 이 한글 제목을 얹는다(글자색 `title_ink`).
- 2026-09-25 실측: DashScope 무료 한도 소진 · OpenAI 크레딧 0 → Kaggle T4(Qwen-Image Q3 + Lightning 4스텝) 경로로 생성.
- 되돌리기: `edition` 키를 지우면 선반이 종전 표지로 돌아간다(파일은 남는다).

### 카탈로그 파이프라인 — 발행 뒤 `/library/vocab` 한 권이 되기까지 (2026-08-31)

위 8단계는 **낱말을 만드는** 일이고, 여기는 그 낱말을 **한 권으로 세우는** 일이다.
`shared_words` 가 채워졌다고 서가에 책이 생기지 않는다 — 표지·판권면·목차·사다리 자리가
붙어야 학습자가 고를 수 있다(선택 지수, 아래 §측정).

**순서를 지켜야 한다.** 각인이 없으면 계단 재도출이 아무 일도 하지 않고, 계단이 틀린 채
측정하면 지수가 틀린다.

| # | 무엇 | 명령 | 소유 |
|---|---|---|---|
| ① | 조립·채점·발행 | `compose-batch.mts --plan <계획>` | `shared_word_sets` · `shared_words` · `ladder_step`(저작) |
| ② | 표지 도판 | `fetch-covers.mts --skip-existing` | `cover_image_url` · `cover_image_meta` |
| ③ | **사전 따라잡기** | `vocab/refresh-published-words.mjs` | `shared_words` 의 사전 복사본 (발음·유의어·반의어·연어·노트 — **빈 칸만**) |
| ④ | 판권면 각인 | `vocab/stamp-imprint.mts` | `curation_query.qa`·`.level`·`.imprint` · `brand_fingerprint` |
| ⑤ | 계단 재도출 | `vocab/reconcile-ladder.mts` | `ladder_step` (발행 뒤 **유일한** writer) |
| ⑥ | 측정 | `vocab/market-benchmark.mjs` · `vocab/choice-benchmark.mts` | 읽기만 |

전부 **드라이런이 기본**이고 `--commit` 이 있어야 쓴다. 전부 **재실행 안전**이다.

```bash
# 계획 하나로 여러 권 (드라이런 → 발행)
npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/compose-batch.mts \
  --plan scripts/vcb/data/compose-plan-2026-08-31.json [--commit]

npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/fetch-covers.mts --skip-existing --commit
node scripts/vocab/refresh-published-words.mjs --commit
npx tsx --tsconfig apps/web/tsconfig.json scripts/vocab/stamp-imprint.mts --commit
npx tsx --tsconfig apps/web/tsconfig.json scripts/vocab/reconcile-ladder.mts --commit

# 서가에서 내리기 (지우지 않는다 — `--restore` 로 되돌아온다)
node scripts/vocab/retire-sets.mjs --list scripts/vocab/data/<목록>.txt [--restore] --commit
```

#### 지켜야 할 것 — 값을 치르고 배운 것들

- **`ladder_step` 의 writer 는 둘뿐이다**: 발행 시점의 `publish.ts`, 발행 뒤의
  `reconcile-ladder.mts`. 둘 다 `resolveLadderStep` 을 쓴다.
  옛 `backfill-ladder-step.mjs` 는 **청사진 바닥을 몰라서** `반대말 짝`(4단에서 열리는 원리)을
  2단에 앉혔다. 지웠다 — 한 컬럼에 규칙이 다른 writer 가 있으면 반드시 다시 갈라진다.
- **"못 쟀다" 와 "재서 학령 밖" 은 다른 사실이다.** 섞으면 낱말 중앙값 V8~V9 인 권이
  청사진 바닥으로 떨어져 초등 칸에 앉는다(`mozzarella` 가 든 권이 그랬다).
  `resolveLadderStep({ aboveLadder })` 가 그 둘을 가른다.
- **한 유형이 여러 권이면 `COVER_QUERY_BY_SLUG` 에 권별 검색어를 넣는다.** 유형 검색어는
  하나뿐이라 주제 17권이 한 그림을 두고 경쟁했고 16권이 그라디언트로 떨어졌다.
- **은퇴는 `is_published=false` 다.** DELETE 는 `user_word_set_subscriptions` 를 CASCADE 로
  함께 지운다 — 되돌릴 수 없다. 대체품이 **실제로 선 뒤에** 내린다(서가에 구멍이 안 나게).
- **jsonb 는 키만 더한다.** `curation_query` 를 통째로 덮으면 컴포저 레시피·점수표가 날아간다.
- **발행은 사전의 스냅샷이다 — 게시된 권은 저절로 좋아지지 않는다.** `shared_words` 는 뜻·예문·
  발음·유의어·연어를 자기 컬럼에 **복사해** 갖는다. 사전을 아무리 채워도 이미 게시된 권은
  그대로다. 실측 2026-09-01 — 게시 27,075행 중 사전에는 있는데 복사본이 빈 칸이
  **유의어 1,641 · 연어 1,161 · 반의어 466 · 노트 354** 였다. ③이 그것을 따라잡는다.
  **사전을 손본 뒤에는 반드시 ③을 돌린다.**
- ⚠️ **그런데 그 넷 중 셋은 읽는 화면이 없다.** 넷을 다 채우고 내용 지수를 다시 쟀더니
  **1.586 그대로**였다. grep 전수로 확인한 결과:

  | 칸 | 닿는 경로 |
  |---|---|
  | `pronunciation` · `example_en` · `meaning_ko` · `part_of_speech` · `cefr_level` | 구독·게임이 `vocabularies` 로 **복사**한다 |
  | `korean_learner_note` | 미리보기 모달이 읽는다 |
  | `synonyms` · `antonyms` · `collocations` | **아무도 안 읽는다** — `vocabularies` 에 그 컬럼이 없고, 학습자는 `shared_dictionary` 에서 **런타임에** 받는다(`dict-extras.ts`) |

  그래서 ③의 기본값은 **닿는 칸만** 채운다(`--all-fields` 로 나머지도 채울 수 있다).
  **내용 지수를 올리려면 `shared_words` 가 아니라 `shared_dictionary` 를 채워야 한다.**
- ⚠️ **③은 `korean_learner_note` 를 목차 있는 세트에서 건드리지 않는다.** 그 세트에서 이
  컬럼은 사전 노트가 아니라 **챕터 제목**이다(`toSharedWords`: `grouped ? group_label : ...`).
  모르고 채우면 목차가 깨진다. (실측: 목차 있는 26,575행의 노트 격차는 0, 격차 354는 전부 평면 세트.)
- **쓰기가 도는 중의 읽기는 끊긴다.** ③을 300개 묶음으로 돌렸더니 드라이런은 통과하고
  `--commit` 만 `statement timeout` 이 났다. 묶음을 120으로 줄이고 지수 백오프 재시도를 넣었다
  — 이 저장소가 교재 쪽에서 이미 치른 값이다("몇 천 행짜리 조회는 언젠가 끊긴다").

#### 측정 — 두 개의 자, 서로 다른 것을 잰다

| 자 | 무엇 | 기준선 |
|---|---|---|
| `market-benchmark.mjs` | **산 뒤에** 쓰는 것 (예문·번역·파생어·유의어·다의어·품사·묶음원리 7축) | 시중 어휘 교재 4종 140칸 |
| `choice-benchmark.mts` | **고르기 전에** 쓰는 것 (판권면·목차·학습계획·머리말·시리즈안내 등 11신호) | 같은 4종의 `shelfSignals` |

시장 기준선은 `packages/library-pipeline/src/vocab/market-spec.json` 에 고정돼 있고,
`scripts/textbook-corpus/vocab-market-spec.mjs` 가 실제 교재에서 생성한다.

⚠️ **선택 지수는 "학습자가 보는가" 로 잰다** — "DB 에 값이 있는가" 도 "판권면이 적는가" 도
아니다. 이 자를 두 번 틀리게 잡았다: `dayPacing` 을 판권면만 보고 84% 로 셌으나 미리보기
모달이 전권에 하루치를 그리고 있었고, `seriesGuide` 는 화면엔 띠가 없는 권에도 점수를 주고
있었다. 화면 컴포넌트의 **렌더 조건을 그대로** 옮길 것.

⚠️ **보유율 비가 아니라 신호 개수로 잰다.** 시장이 100% 인 신호에서는 비의 천장이 1.00 이라
"120% 우위" 가 산술적으로 불가능해진다.

### Cast-2000 (2026-05-14~16) — 완료된 첫 batch

**Result**: `shared_dictionary` ~7% backfilled (먼저 7%만 운영). `shared_words` 7,488 row 가 source_queue_id 로 cast-2000 lineage 보존.

### Audit Chain (FK CASCADE)

```
vocab_runs (DELETE)
  └─→ vocab_seed_candidates (CASCADE)
       ├─→ vocab_dict_hits (CASCADE)
       └─→ vocab_enrichment_queue (CASCADE)
            ├─→ vocab_curation_decisions (CASCADE)
            └─→ shared_words.source_queue_id (SET NULL — lineage 보존)
```

### Admin UI (`/admin/vocab/*`)

`apps/web/src/components/admin/vcb/*` — 8 컴포넌트 (Steps 1~8 워크플로우).

---

## VRL — Vocabulary Reading Level

### v3.0 4축 분류 시스템

| 축 | 테이블 | row | 메타 |
|---|---|---|---|
| **V-Level** | `vocaflow_levels` | 12 | V0-V11 |
| **Track** | `vocaflow_tracks` | 6 | 영역 중립 ID (csat / business / academic / 등) |
| **Domain** | `vocaflow_domains` | 8 | 도메인 |
| **Skill** | `vocaflow_skills` | 5 | 스킬 |

### Classifications 적용 컬럼

`shared_dictionary` 4축 + 메타:
- `v_level` smallint
- `track_levels` jsonb (각 트랙별 레벨)
- `domain_levels` jsonb
- `skill_level` smallint + `skill_type` text
- `word_register` TEXT DEFAULT 'standard' (modern_advanced / phrase_unit / archaic_literary / period_cultural / standard)
- `derivation_base` + `derivation_suffix` + `inflections` jsonb
- `frequency_band` + `frequency_score`
- `cefr_confidence` (Phase 1)

### 분류 정의 (v06.25 결정)

V-Level = **pure semantic** (frequency/domain 신호는 제외, track_levels/domain_levels 에만 반영).
- frequency 는 추출 composite 의 `frequency_boost` weight 0.15 가 담당
- 예: `ram` NGSL → V7 (V5 아님)

### Round 1-10 진행 (Claude Code 분류, 2026-05-24~25)

전체 38,598 row 100% Claude Code 분류 완료 (v06.34). 최종 V-Level 분포:
- V11 = 44.83% (17,303 — archaic)
- V9 = 18.41% (7,104)
- V10 = 11.21%
- V7 = 5.34% · V6 = 4.93% · V8 = 4.00% · V5 = 3.78%
- V2 = 2.50% · V1 = 2.12% · V4 = 1.74% · V3 = 1.15%
- V0 = 0% (진단 시드 V1 부터 시작)

sigmoid 곡선 완성. Phase 2 (진단 시드/단어장 발행) 진입 가능.

### V11 word_register 분류 (Phase 2026-05-31)

V-Level=11 의 17,452 row 전량 태그 (standard 0):
- `modern_advanced`: 12,414 — keratin/biogeochemistry/yakuza 등 현대 고급
- `phrase_unit`: 4,319 — frequency_band phrase/compound
- `archaic_literary`: 435
- `period_cultural`: 284

배지 UI: 📜 고어 / 🏛 시대어 (Phase 3 연동).

### 파생어 사전 seed (2026-05-31)

`shared_dictionary` 에 파생어 독립 row 2,315건 추가 (`source='derivational-seed'`):
- 대상: `inflections.forms` 에 있으나 독립 row 없는 파생어 (freq≥50)
- POS 접사별 결정 (noun/adjective/adverb)
- verb 접사 (-ate/-ize/-ise) · -ry 제외
- `meaning_ko` 규칙 합성 352건 · 나머지 NULL (2차 LLM 처리 예정)
- v_level=LEAST(base_v+1, 10) · verified=false · 멱등 INSERT
- 회수: "Twenty Years After" 553건 신규 L1 바인딩

### 진단 시스템

#### vrl_diagnostic_tests (5 진단, 185 questions 총)

| test_type | 문항 | 분포 |
|---|---|---|
| `base_v_level` | 40 | V1(5) V2(5) V3(4) V4(4) V5(4) V6(4) V7(4) V8(4) V9(3) V10(2) V11(1) |
| `track` (csat_korean) | 32 | csat-prep tag · V2-V8 |
| `track` (business) | 32 | bsl · V3-V9 |
| `track` (academic) | 32 | nawl · V4-V10 |
| `comprehensive` | 50 | NGSL 강제 V1-V10 × 5 (4축 동시 분석) |

#### RPC 함수

| 함수 | 용도 |
|---|---|
| `analyze_diagnostic_result(answers)` | 70% threshold + weighted avg confidence |
| `analyze_and_apply_diagnostic_result(answers)` | apply: user_profiles UPDATE + snapshot INSERT |
| `analyze_track_diagnostic_result` / `analyze_and_apply_track_diagnostic_result` | track 진단 |
| `analyze_and_apply_comprehensive_diagnostic_result` | 4축 동시 |
| `recommend_word_sets_for_user(uuid, text[])` | 6-tier 추천 (primary/stretch/review + track + specialty opt-in + book_iplus1: coverage 85~95% 도서 입문 챕터 세트) |
| `auto_promote_v_level_for_user(uuid)` | i+1 zone ≥20 mastered → V+1 + snapshot |
| `auto_promote_track_level_for_user(uuid, text)` | track promote (threshold 15) |
| `cron_auto_promote_all_users()` | pg_cron 새벽 03 KST 일괄 |

### Auto-curated V-Level 단어장 (Phase 2C.1)

V1-V9 = 1,600 row · slug `auto-vlevel-v1~v9`:
- V1-V7 (1,200) category=elementary/middle/high
- V8-V9 (400) category=eng_test (TOEIC/TOEFL/IELTS)
- 선정: `frequency_rank ASC + skill_level=3 + (NGSL/csat-prep/BSL/NAWL)`

### Specialty 단어장 (Phase 2C.2)

- medical (200 moel)
- business (250 bsl)
- literary (250 bel)
- academic (202 nawl)
- = 902 row · category=themed · V8-V11

### Admin Console (/admin/vrl/*)

`/admin/vrl` Dashboard — KPI 4 + Hero 진행률 + V-Level 12 진행 list.
`/admin/vrl/taxonomy` — 4 tab (Levels/Tracks/Domains/Skills) read-only.
`/admin/vrl/automation` — pg_cron + V-Level 분포 + 진단 활용도 (v06.34).

### Phase 2J Automation Dashboard

5 admin RPC:
- `cron_jobs` / `cron_runs` (최근 10)
- `snapshot_counts` (by reason/scope)
- `v_level_distribution` (bar)
- `diagnostic_use` (활용도)

---

## 영단어 마스터 사전 시스템 (v06.23~27)

### shared_dictionary 마스터 캐시

45,292 row · 183 MB · meaning_ko 100% (v06.24 완성).

### 데이터 흐름
```
사용자 텍스트 → 토큰화 → shared_dictionary 조회
  ├─ 히트(목표 ~90%): 즉시 반환 (~50ms)
  └─ 미스: Claude API → 캐시 누적 (source='ai-generated')
```

운영 시 AI 호출 비용 80~95% 절감.

### CEFR 분포 (v06.24)

A1=548 / A2=719 / B1=1,204 / B2=2,212 / C1=3,806 / C2=13,241
- 핵심 A1~B2 영역 22% — 운영 시 보강 필요

### Phase 1 통합 컬럼 (v06.26)

11개 추가:
- `senses` JSONB · `primary_pos` · `pos_set`
- `ipa_uk` · `ipa_us`
- `cefr_confidence` · `domain_tags`
- `frequency_score` · `frequency_band`
- `verified_by` · `verified_at`

### Phase 2 ETL (v06.27)

`20260521153559_lexicon_phase2_backfill` 적용:
- 38,476 → 38,542 row (kice-orphan 66 신규)
- senses/primary_pos/pos_set 100% 채움
- `lexicon_frequencies` 6,305 신규 (KICE+WM+EBS+NGSL+AWL+COCA)
- `shared_words.lemma` 3,399 / `vocabularies.lemma` 1,228 backfill

### Frequency 외부 코퍼스 (Phase 1-2)

- `shared_dictionary` 22,762 → 45,292
- `lexicon_frequencies` 사이드카 (출처별 분리)
- 4 새 컬럼 + JSONB multi-source 구조
- Vendor-neutral 명명

### Dict-fill Sprint 결과

| Sprint | 범위 | 결과 |
|---|---|---|
| **Top 5K** (rank ≤5000) | 4,026 row | 100% example_en/ipa/coll · 97% syn · 55% ant |
| **P3 (rank >5000)** | 8,104/8,105 row | 100% example_en/ipa · 99.96% coll · 87% syn · 43% ant |
| **P4 (1k-9k stub)** | 2,738 new stubs | pos/meaning/example/ipa/syn/ant/cefr/learner-note · 10k-25k tier (12,976) 잔여 |

### 카테고리 시스템 (v06.25 브릿지)

`dictionary_categories` 566 노드 (3계층 H1=18 / H2=76 / H3=472).
`dictionary_word_categories` 28,124 매핑.

v06.25 브릿지 — `shared_word_sets` 에 `category_id` + `additional_category_ids` 추가 (기존 `category` 보존).

---

## 모음 단계 사전검증 (2026-09-25)

`packages/library-pipeline/src/ingest-article/precheck.ts` — 원문을 창고에 넣기 **전에** 비용 낮은 순서로 본다.
두 수집 경로(`scripts/acp/collect-daily.mjs` · `scripts/csat/source-get/import.mjs`)가 같은 함수를 부른다.

| 단계 | 보는 것 | 비용 |
|---|---|---|
| ① 분류 | 원천이 준 카테고리·태그(`categoryBlock`) | 0 |
| ② 제목 | `topic-fitness` 부적합 신호 + 원천별 `noiseKeywords` | 0 |
| ③ 앞부분 | 앞 200어의 기능어 비율(영어) · 100어당 문장 끝 수(산문) · 짧은 본문의 안내문 표지 | 0 |
| ④ 전문 | ② 원문 점검(LLM) — 여기서 하지 않는다 | 높음 |

- 원천마다 단계별 `off / flag / block` (`PRECHECK_POLICY`). 기본은 전부 `flag` — **표시만 하고 담는다**. 결과는 `csat_fit.precheck`.
- `block` 은 실측으로 오판이 드문 자리에만: wikinews 제목(부적합 표본 전부 정확) · 건강·그림책은 제목 `off`(「Heart Attack」 「Shock! Crash!」 오판).
- 이미 담긴 대기분 소급: `pnpm dlx tsx scripts/csat/source-get/precheck-backfill.mjs [--source X] [--commit]` — 막힌 글은 지우지 않고 `archived` + `status_message='precheck:…'`. 되돌리기 `--restore --commit`(이 스크립트가 보관한 것만).
- **판본 2 (2026-09-25)** — 원문 점검 회차 6 이 wikinews 제목 막음을 검산했더니 막은 7편 중 판정 13/14 가 보관이었다 → **제목으로 막는 원천 0**(테스트가 고정). 보관했던 6,434편은 되돌렸다. 기록: `docs/source-check/round-6.md` §5.
- 규칙이 정당한 글을 걸면 글이 아니라 규칙을 고친다 — 오판 사례는 `precheck.test.ts` 에 회귀로 고정한다.

## Migration 시드 인프라

| 스크립트 | 용도 |
|---|---|
| `scripts/seed-dictionary.mjs` | 외부 시드 SQLite → `shared_dictionary` 멱등 batch upsert |
| `scripts/dict-fetch-batch.mjs` | meaning_ko NULL batch 추출 (50개씩) |
| `scripts/dict-update-batch.mjs` | UPDATE (멱등, WHERE NULL 보호) |
| `scripts/dict-status.mjs` | CEFR별 진행률 보고 |
| `scripts/dict-common.mjs` | service-role 클라이언트 + 헬퍼 |
| `scripts/cefrj-import.mjs` | CEFR-J Wordlist v1.6 staging upsert |
| `scripts/book-readability.mjs` | F-K 2종 산정 |

---

## 주의사항

### 안티패턴
1. **`memory_state` 컬럼 DB 저장 금지** — Memory Decay 4색은 R(t) 동적 계산만
2. **단일 도서 지수 의존 금지** — V-Level / CEFR / F-K 4축 분산 활용
3. **`cefrj_level` 12-band 공식 표준 표기 금지** — Wordlist 는 4-band 만 보증, 12-band 는 internal heuristic
4. **LibraryCard 메인 F-K 노출 금지** — detail 한정 (학습자 인지부담)
5. **검수 강도 평준화 금지** — Tier 별 차등 (S 자동 publish OK · B/C full review)

### Citation 의무 (CEFR-J Wordlist v1.6)
> The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies.

위치: Library detail footer (Phase 2 UI) + 본 문서.

**시드를 검증 없이 믿으면 안 된다 (v06.143, 실측 2026-08-15)**

v06.142 에서 "시드 우선" 으로 바꿨더니 발행 SE 7권이 **더 나빠졌다** — 표지 없음(그라디언트
폴백)에서 **검은 박스**로. 죽은 URL 은 표지가 없는 것보다 나쁘다.

원인: **Standard Ebooks 가 표지 URL 스킴을 바꿨다.**

| | 경로 |
|---|---|
| 예전(시드에 굳어 있음) | `/images/covers/<slug>-f5fe576e-cover@2x.jpg` |
| 현재 | `/images/covers/<slug>/<40자해시>/cover@2x.jpg` |

`library_seed_catalog` 의 SE 시드 **1,450건 중 1,369건(94%)** 이 예전 스킴이고,
전부 같은 빌드해시 `f5fe576e` 를 달고 있으며 **전부 404** 다.

→ `resolveCoverImageUrlWithSeed()` 가 시드 URL 을 **`isImageOk()` 로 확인한 뒤에만** 쓴다.
죽어 있으면 원천으로 내려간다(`via:'origin'`), 원천도 없으면 `via:'seed-dead'` 로 구분해
보고한다. HEAD 한 번(주간 캐시)이 무-네트워크보다 싸다 — 정확성이 우선이다.

재백필 결과: 8권 스캔 · 7권 복구 · **`fromSeed` 0**(검증이 죽은 시드를 전부 걸러냄).
남은 1권은 pressbooks 로 시드·원천 모두 표지가 없다.

⚠️ **남은 일**: 시드 1,369건은 여전히 죽은 URL 이다. 지금은 검증이 막아 주지만,
SE 시드를 재수집하면(수집기 자체는 현재 스킴을 정상 파싱한다 — 재현 확인) 카탈로그가
정상화되고 HEAD 확인도 대부분 생략된다.

**캡처 하네스도 같은 날 두 번 거짓말했다** (`91-hub-design-capture`)
- `beforeAll` 훅이 `describe.configure` 의 timeout 을 안 물려받아 기본 30초 → 콜드 컴파일 시
  캡처 0장으로 죽었다. `test.setTimeout(180_000)` 으로 고정.
- 검증 계정을 **모든 세션이 공유**해서 다른 세션의 로그아웃이 이쪽 로그인을 죽였다.
  서가는 공개 라우트이므로 `HUB_SHOT_NOAUTH=1` 로 로그인을 건너뛴다.

**서지 표기 정규화 (v06.144, 실측 2026-08-15)** — `lib/library/bibliographic.ts`

서가에 소스별 관행이 그대로 섞여 있었다: Gutenberg 는 도서관 도치형(`Austen, Jane`),
SE 는 자연형(`Charles Dickens`), StoryWeaver 는 이중공백·후행공백(`Shabnam  Minwalla`),
그리고 문장형 제목(`Twenty years after`). 같은 서가에서 저자가 두 형식으로 불리면
정렬·검색·인상이 모두 무너진다.

- `normalizeAuthor` — 쉼표가 **정확히 하나**이고 양쪽이 인명일 때만 도치를 푼다.
  `King, Martin Luther, Jr.`(쉼표 2개)·`Little, Brown and Company`(조직명)는 손대지 않는다.
  틀리게 뒤집는 것보다 그대로 두는 편이 낫다.
- `normalizeTitle` — **전부 소문자인 단어만** 올린다. 대문자가 섞인 토큰(`MacDonald`·`H. P.`·
  `2nd`)은 의도된 표기로 보고 보존. 기능어는 소문자로 두되 첫/끝 단어는 올린다.
  ⚠️ **문장형 게이트**: 소문자 실단어가 1개뿐이면 출판사 표기로 보고 건드리지 않는다 —
  `Tell Me, What is a Drone?` 의 `is` 를 `Is` 로 고치는 것은 교정이 아니라 훼손이다.
- 적용 지점은 **넣는 순간**(`process`/`dev-process`) — 카탈로그가 갈린 뒤 백필로 쫓아가면 늘 늦는다.

전체 401권 dry-run 결과 **변경 8권 · 오탐 0 · 무손상 393권**:
도치형 2(P&P·Twenty Years After) · 이중/후행공백 6(StoryWeaver) · 문장형 제목 1.
회귀 15건 — 절반이 **바꾸면 안 되는 것**을 지킨다(`Romeo and Juliet`·`Suspiria de Profundis`·
`2nd` 서수·출판사 표기).

**서가 레이아웃 — 실측 라운드 기록 (v06.145, 2026-08-15)**

"실제 도서관처럼" 을 감이 아니라 계측으로 밀었다. 하네스 `91-hub-design-capture` 가
스크린샷과 함께 `metrics.json` 을 낸다: 구역별 카드 높이 · 제목 줄 수 · 가로 넘침.

| 항목 | 시작 | 끝 |
|---|---|---|
| 발행 표지 | 5/13 (그중 7권은 죽은 URL → 검은 박스) | **12/13 실제 표지** |
| 카드 균질성(구역당 높이 종류) | 7종 | **1종** (Books·Dispatches·Decks 전부) |
| 측정 가능한 탭 | 1/3 | **3/3** |
| 자료 유형 이름 | 화면당 3종(탭·제목·칩) | **단일 출처 1종** |
| 가로 넘침 | 0px | 0px |

**진짜 원인은 한 줄이었다** — `BookGridCard` 의 `<button>` 에 `w-full` 이 없어 격자 칸이
아니라 **내용 너비**로 줄었고, 안쪽 표지(`aspect-[3/4] w-full`)가 그 폭을 따라갔다.
같은 행에서 63px(`Fables`) ~ 150px. 표지 비율은 내내 정확했다(전 카드 0.750).
해상도·`object-fit`·비율을 의심하며 두 라운드를 돌고 나서야, **표지 박스를 직접 재고**
비율만 완벽하고 폭이 흔들린다는 표가 나오자 원인이 즉시 좁혀졌다.
같은 결함이 `VocabSetCard` 에도 있어 함께 막았다(`CurationCard`·`LibraryCard` 는 미사용).

⚠️ **판정 도구가 이 라운드에서만 다섯 번 틀렸다.** 전부 "고쳐야 할 곳" 을 잘못 가리켰다:
① `fullPage` + 지연로딩 → 접힘 아래 표지가 검은 박스(실제로는 정상 반환)
② 구역 혼합 → 캐러셀·가로줄·격자를 한 통에 넣고 "높이 9종"
③ `overflow-clip-margin:24px` → 모바일 가로 넘침 8px 재발
④ 조용한 0개 → Dispatches·Decks 가 한 라운드 내내 미측정인데 "이상 없음" 으로 읽힘
⑤ `rect` 높이 → 코버플로의 **의도된 원근**(scale)을 불균질로 보고
지금은 ④에 큰 경고, ⑤는 `offsetHeight`(transform 제외)로 잰다.

**건드리지 않기로 한 것**: `cefr_band`(CEFR-J 파생 stored) vs `cefr_level`(LLM) 이
발행 13권 중 11권에서 한 단계 어긋나지만, 카드가 쓰는 `cefr_band` 가 학술 정합 값이고
`cefr_level` 은 폴백이다 — 의도된 설계다. 그림책 표지도 `object-contain` 으로 여백이
크지만, 삽화를 64% 잘라내는 것보다 정직하다.

## 관리자 작업 진입 (2026-10-19)

콘텐츠 영역에서 도서·짧은 글·만화·주제 코퍼스를 선택한다. ACP 원문 수집/Compose 사실 재저작과 CCP 디지털 제작/PDCP 스캔 복원은 같은 유형 안의 방식 전환으로 연결하되 각 권리·검수·발행 엔진을 유지한다. LCP 소스 입력은 수집 방식 선택으로 모았고 목록/검토는 URL에서 복원한다. VCB Studio·Runs의 두 발행 경로와 pending_words 사전 보강은 서로 구분한다. 새 DB 작업/스키마/파이프라인 엔진은 추가하지 않았다.
