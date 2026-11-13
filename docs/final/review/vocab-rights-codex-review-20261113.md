# ai_review:codex — 법률 자문·사람 검토 아님

| 검토 대상 | 판정 | 핵심 이유 |
|---|---|---|
| NGSL: `cat-day-30`, `cat-freq-2k` | **AGREE_WITH_CHANGES** | Option A는 타당하나, 기존 고지 보존과 약관상 재이용 권한을 보완해야 함 |
| NAWL: `cat-academic-nawl` | **AGREE_WITH_CHANGES** | 위와 동일. 원자료 링크도 NAWL 페이지로 정정 필요 |
| MOEL: `cat-domain-medical` | **AGREE_WITH_CHANGES** | 공식 BY-SA 허락과 저자 표기는 확인됨. NGSL 저작권 고지를 일괄 적용하면 안 됨 |
| CSAT 핵심 1세트 | **AGREE** | 출처·허락 근거가 없는 현재 상태에서 공개 보류가 타당 |
| KICE 3세트 | **AGREE** | 확인 보류는 타당. 과거 4유형 사례를 현행 전체 자료의 조건으로 확정하면 안 됨 |
| Pinocchio 1세트 | **DISAGREE** | Della Chiesa 번역을 중심으로 한 위험 평가가 실제 SE 원천과 맞지 않음. 확인 전 공개 보류에는 동의 |
| Aesop 1세트 | **AGREE** | 권리 확인 보류는 타당. 사망연도만으로 판단하는 설명은 불충분 |
| 외부 주제 트리 18세트 | **AGREE** | 외부 분류·매핑의 권리 근거 확인 전 공개 보류가 타당 |

**전체 결론: AGREE_WITH_CHANGES.** 네 BY-SA 세트의 공개 방식은 대체로 적절합니다. 다만 현재 구현만으로 §3(a)·§3(b)를 모두 충족했다고 확정하기에는 아래 공백이 있습니다.

## 높음 — 공개 판단에 영향을 주는 사항

### 1. 뜻·예문의 독립성은 합리적인 해석이지만, 선언만으로 확정되지 않는다

문서 [22행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:22)의 **독립적으로 작성한 뜻·예문을 목록과 함께 제공하는 모음으로 본다**는 해석에는 동의합니다. CSV에서도 뜻·예문을 제외하므로 분리 가능성이 명확합니다.

다만 구현 주석은 이를 이미 확정된 사실처럼 표현합니다. [share-alike-wordlist.ts:5](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/library/vocab/share-alike-wordlist.ts:5), [SourceAttributionList.tsx:66](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/components/library/vocab/SourceAttributionList.tsx:66).

다음 조건이 필요합니다.

- 뜻·예문이 원자료 정의·예문의 번역이나 변형이 아니라, 실제로 독립적으로 작성되었어야 합니다.
- 데이터베이스권이 적용되면, 원 DB의 전부 또는 상당 부분을 새로 보호되는 DB에 포함하는 경우 **새 DB 자체**에 SA가 적용될 수 있습니다. 개별 뜻·예문까지 자동으로 SA가 되는 것은 아닙니다.
- 목록만 별도 다운로드하게 했다는 사실이 결합된 결과물의 법적 성격까지 결정하지는 않습니다.

문서 [18행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:18)의 조문 인용은 잘못되었습니다. 데이터베이스권의 관련 근거는 **§1(d)·§1(l), §2(a), §4**입니다. §2(b)(1)·(2)는 인격권·특허·상표 등에 관한 조항입니다. 한국 권리가 구체적으로 포함되는지도 적용 법과 권리 성립을 검토해야 합니다. [CC BY-SA 법률문](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)

또한 [DATA_ATTRIBUTION.md:16](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/DATA_ATTRIBUTION.md:16)의 “자체 생성” 표시는 개별 필드의 독립성을 입증하지 않습니다. 선행 기록도 사전 원 시드 출처 공백을 인정합니다. [vocab-shelf-rights-20261112.md:93](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-shelf-rights-20261112.md:93)

**판정:** 모음 해석은 합리적입니다. 그러나 “뜻·예문 전부가 Vocaflow 독점 저작물이며 SA와 무관하다”는 보증까지는 뒷받침하지 않습니다. [CC의 모음 안내](https://creativecommons.org/faq/#if-i-create-a-collection-that-includes-a-work-offered-under-a-cc-license-which-licenses-may-i-choose-for-the-collection)

### 2. 다운로드 경로의 원천 권리 게이트가 실제로 우회된다

[wordlist/route.ts:30](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/api/vocab/[setId]/wordlist/route.ts:30)의 SELECT에는 `category`가 없습니다. 그런데 호출하는 게이트는 `row.category`로 도서·기사 파생 여부를 판단하며, 값이 없으면 즉시 `true`를 반환합니다. [source-gate.ts:35](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/library/vocab/source-gate.ts:35)

따라서 **게시된 세트에 BY-SA 출처 기록이 있으면, 원 도서·기사의 게시·한국 권리 안전 상태를 확인하지 않고 CSV를 제공할 수 있습니다.**

네 NGSL/NAWL/MOEL 세트에서 실제 유출이 발생했다는 증거는 아닙니다. 하지만 경로 주석의 “원천 비공개면 404”라는 설명과 실제 구현은 다릅니다. 비교 대상인 spread 경로는 `category`를 조회합니다. [spread/route.ts:58](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/api/vocab/[setId]/spread/route.ts:58)

### 3. 일반 약관과 BY-SA 재이용 허락의 경계가 불명확하다

약관은 사전 동의 없는 서비스의 상업적 재판매·가공을 금지합니다. [terms/page.tsx:71](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/(marketing)/terms/page.tsx:71)

서비스 운영에 관한 제한으로 읽을 수 있으므로 **즉시 라이선스 위반이라고 단정하지는 않습니다.** 그러나 다운로드한 BY-SA 목록의 상업적 재배포·변형까지 금지하는 것으로 적용하면 충돌합니다.

CC 목록의 재이용에는 해당 CC 라이선스가 적용되며, 이 약관이 그 권리를 제한하지 않는다는 예외를 명확히 두는 것이 필요합니다.

## 중간 — §3(a) 고지와 §3(b) 구현의 구체적 평가

### 4. CSV 자체에 고지가 있다. 다만 원 고지의 완전한 보존은 보장되지 않는다

| 확인 항목 | 실제 구현과 판단 |
|---|---|
| 저작자·자료명 | 화면과 CSV 모두 출력. 제공된 기록에는 NGSL/NAWL 저자와 MOEL 저자가 구분되어 있음 |
| 원자료 URI | 출력됨. 다만 NAWL 기록은 NGSL 페이지를 가리킴 |
| BY-SA 고지·링크 | 화면과 CSV 모두 있음 |
| Vocaflow의 변경 표시 | 화면은 `modificationNote`, CSV는 선별·재배열했다는 고정 문구를 출력 |
| 기존 저작권 고지 | `attributionText`에 넣으면 전달 가능하지만, 현재 세 자료 기록에는 명시적 © 고지가 없음 |
| 보증 부인 고지 | 별도 출력 없음. 라이선스 링크는 있으나 원자료의 별도 고지 보존 여부는 확인되지 않음 |
| 이전 변경 표시 | 별도 보존 구조가 없으며, CSV는 `modificationNote`도 출력하지 않음 |

근거: [SourceAttributionList.tsx:30](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/components/library/vocab/SourceAttributionList.tsx:30), [share-alike-wordlist.ts:35](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/library/vocab/share-alike-wordlist.ts:35), [attributions.ts:54](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/library/vocab/attributions.ts:54).

**저작권·보증 부인 고지는 원 제공자가 자료와 함께 제공했을 때 보존해야 합니다.** 없던 문구를 새로 만들어 넣어야 한다는 뜻은 아닙니다. §3(a)(2)에 따라 필요한 정보를 제공하는 링크도 합리적인 방식일 수 있으므로, 직접 문구가 없다는 이유만으로 곧바로 불준수라고 판단하지 않습니다. [법률문 §3(a)](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)

구체적으로 보완할 부분은 다음과 같습니다.

- 실제 취득한 원파일·배포 페이지의 저작권·면책·이전 변경 고지를 대조하여 필요한 내용을 화면과 CSV 또는 명확한 고지 페이지에 보존해야 합니다.
- CSV는 `attributionText`를 전달하지만 `modificationNote`는 버립니다. 현재 일반적인 선별·재배열 설명은 충족하지만, 이전 제공자의 변경 설명까지 보존한다고 보장할 수 없습니다.
- NAWL의 URI는 [기록 29행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-shelf-rights-20261112.attributions.json:29)을 [공식 NAWL 페이지](https://www.newgeneralservicelist.com/new-academic-word-list)로 정정하는 것이 적절합니다.
- 현재 공식 사이트에는 저작권 푸터가 있지만, 그 웹사이트 고지를 목록의 권리자 고지와 무조건 동일시해서는 안 됩니다. 특히 MOEL 저자는 Chartrand·Dilenschneider입니다. [공식 MOEL 페이지](https://www.newgeneralservicelist.com/medical-oral-english-list)

저장소 [LICENSE.md:27](/D:/workspace/Vocaflow-vocab-rights-codex-review/packages/library-pipeline/data/ngsl/LICENSE.md:27)의 일괄적인 Browne/Culligan/Phillips 표기를 MOEL에도 그대로 복제하면 부정확합니다.

### 5. 로그인·DRM·평문 제공은 대체로 적절하다

- route handler에는 로그인 검사가 없습니다. `/api`도 공개 경로로 분류됩니다. [wordlist/route.ts:17](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/api/vocab/[setId]/wordlist/route.ts:17), [protected-routes.ts:92](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/auth/protected-routes.ts:92)
- 미들웨어는 세션을 조회하며 정지 계정을 리다이렉트할 수 있지만, 익명 이용에 로그인 자격을 요구하는 구조는 아닙니다. [middleware.ts:173](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/middleware.ts:173)
- 응답은 암호화·복사 제한이 없는 평문 CSV입니다. 고지는 파일의 `#` 머리행에 포함됩니다. 웹 화면에만 붙는 것이 아닙니다. [wordlist/route.ts:59](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/api/vocab/[setId]/wordlist/route.ts:59)
- 공개 중인 목록의 표제어·순서를 BY-SA로 제공한다는 명시는 §3(b)의 라이선스 표시 방향에 부합합니다.

문서 [27행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:27)은 다운로드를 실무상 좋은 선택으로 권장한 점에는 동의합니다. 그러나 **앱 내 표시만 한다거나 로그인으로 접근을 제한한다는 사실 자체가 DRM 위반은 아닙니다.** 핵심은 수령자의 허락된 재이용을 제한하는지입니다. [CC의 접근 제한·DRM 설명](https://creativecommons.org/faq/#can-i-share-cc-licensed-material-on-password-protected-sites)

### 6. 24세트의 그룹별 판단

**CSAT 핵심 — AGREE**

`cat-csat-core`의 공개 보류에 동의합니다. 출처 불명과 근거 없는 `fair-use` 표기는 공개 허락의 증거가 아닙니다. 다만 문서 [36행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:36)의 “사용 불가”는 **현 자료로 공개 적법성을 입증하지 못했다**는 의미로 한정해야 합니다. 단어 자체가 보호된다는 확정 판단이나 모든 내부 이용의 금지까지 입증된 것은 아닙니다.

**KICE — 세 세트 모두 AGREE**

`cat-kice-blank`, `cat-kice-long`, `cat-kice-purpose`의 확인 보류에 동의합니다.

다만 2015년 사건은 문항·답 파일의 전자풀이 서비스와 제3자 지문 권리에 관한 것입니다. 독립적으로 산출한 낱말 빈도 목록의 공개를 직접 금지하는 판단은 아닙니다. 또한 현재 모든 KICE 자료가 4유형이라는 증거도 아닙니다. [공공데이터포털 원문](https://www.data.go.kr/odmc/trublMdat/mdatCase/board.do?id=50)

따라서 DB를 바로 “4유형”으로 바꾸기보다 **대상 연도·자료별 조건 미확인 및 기록 충돌**로 남기는 것이 타당합니다. 문장 미수록 여부 외에 원문 취득·복제 과정과 목록의 독립성도 구분해 확인해야 합니다.

**Pinocchio — DISAGREE, 단 공개 보류에는 동의**

문서 [38행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:38)은 Della Chiesa 번역을 중심으로 “사용 불가 쪽에 가까움”이라고 평가합니다. 그러나 SE 공식 메타데이터는 원천을 **Gutenberg #16865**로 명시합니다. #500과 다릅니다. #16865는 1916년 Whitman 판이며 번역자를 명시하지 않습니다. [SE 공식 메타데이터](https://raw.githubusercontent.com/standardebooks/carlo-collodi_the-adventures-of-pinocchio/master/src/epub/content.opf), [Gutenberg 원문](https://www.gutenberg.org/files/16865/16865-h/16865-h.htm)

따라서 Della Chiesa의 사망연도에 기초한 2042년 계산을 이 판본의 주요 위험 근거로 삼을 수 없습니다. 실제 무명 번역인지, 기존 번역의 재사용인지, 한국 보호기간·외국 저작물 규칙이 어떻게 적용되는지 확인해야 합니다. **번역자 미기재만으로 영구적인 권리 불명이나 이용 불가가 되는 것도 아닙니다.** [한국저작권위원회의 무명저작물 안내](https://gongu.copyright.or.kr/gongu/main/contents.do?menuNo=200091)

**Aesop — AGREE**

`cat-unlock-fables`의 확인 보류에는 동의합니다. 다만 문서 [39행](/D:/workspace/Vocaflow-vocab-rights-codex-review/docs/final/review/vocab-private-rights-research-20261113.md:39)의 사망연도 단일 기준은 보완해야 합니다.

일반적인 2013년 연장 경과규정 계산에서는 **1962년 사망자도** 종전 50년 기간이 2012년 말에 끝나는 범주에 포함됩니다. 외국 번역물은 본국 보호기간·회복저작물 규칙도 검토해야 하므로, 사망연도 미확인만이 유일한 판단 경로는 아닙니다. [문체부 보호기간 안내](https://www.mcst.go.kr/site/s_policy/copyright/netizen/netizen04.jsp?pCommPage=1), [외국 저작물 안내](https://www.mcst.go.kr/site/s_policy/copyright/knowledge/know17.jsp)

**주제 트리 — 18세트 모두 AGREE**

외부 시드에 의존하는 현재 목록의 공개 보류에 동의하며, 세트별 예외는 없습니다.

대상은 `cat-topic-` 접두사의 animals, appearance, communication, culture, food-and-drink, functions, health, homes-and-buildings, leisure, notions, people, politics-and-society, science-and-technology, sport, the-natural-world, time-and-space, travel, work-and-business입니다.

마이그레이션은 Oxford 기반 구조와 외부 시드 매핑을 명시합니다. [20260504154153…sql:3](/D:/workspace/Vocaflow-vocab-rights-codex-review/supabase/migrations/20260504154153_add_dictionary_categories.sql:3). 다만 일반 주제명이나 단어별 분류 사실 하나하나가 곧 보호 대상이라는 뜻은 아닙니다. 보호되는 선택·배열이나 상당한 DB 추출 여부가 쟁점입니다.

OUP의 다른 계약 사례는 이 시드의 권리나 침해를 입증하지 않습니다. 출처 필드를 `imported`로 추상화한 변경도 그 자체로 침해 증거는 아닙니다. [20260504160708…sql:50](/D:/workspace/Vocaflow-vocab-rights-codex-review/supabase/migrations/20260504160708_prepare_dictionary_for_seed_import.sql:50)

현재 스크립트의 `--own-topics` 재구성 경로는 별도 결과물입니다. 실제로 외부 매핑을 사용하지 않은 새 목록까지 이번 보류 판정을 자동 적용해서는 안 됩니다. [rights-republish.mts:56](/D:/workspace/Vocaflow-vocab-rights-codex-review/scripts/vcb/rights-republish.mts:56)

## 낮음 — 검증 범위·문서 정확성

- **CSV 완전성:** 다운로드는 2,500개에서 조용히 종료합니다. 네 세트에서 실제 잘림은 확인하지 않았지만, 더 큰 목록에도 “전체 목록” 다운로드라고 주장하려면 보완해야 합니다. [wordlist/route.ts:14](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/app/api/vocab/[setId]/wordlist/route.ts:14)
- **테스트 공백:** 읽은 테스트는 CSV 고지·링크·변경 문구와 UI 출력을 검사합니다. 기존 고지·이전 변경의 보존, 실제 익명 다운로드, route의 `category` 전달까지 검증하지는 않습니다. [CSV 테스트:28](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/lib/library/vocab/__tests__/share-alike-wordlist.test.ts:28), [UI 테스트:39](/D:/workspace/Vocaflow-vocab-rights-codex-review/apps/web/src/components/library/vocab/__tests__/SourceAttributionList.test.tsx:39)
- **문서 불일치:** “목록 자체는 재배포하지 않는다”는 기존 설명은 Option A 공개 시 갱신해야 합니다. [LICENSE.md:34](/D:/workspace/Vocaflow-vocab-rights-codex-review/packages/library-pipeline/data/ngsl/LICENSE.md:34)

요청 문서·지정 파일은 전문을 읽고 관련 기록·호출부·테스트 및 공식 웹 원문을 대조했습니다. **파일·DB는 수정하지 않았습니다. 테스트 실행, 실제 HTTP/Auth/DB 동작 및 배포 상태는 검증하지 않았으며 통과로 간주하지 않습니다.**