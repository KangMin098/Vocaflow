# FrYM 기존 목록 1,000행 점검

2026-12-06. 입력: `scripts/lcp/sourcing/runs/catalog/frym.jsonl`. 이번 후속은 네트워크·DB 조회 없이 기존 목록 전량을 읽었다. 입력 SHA-256은 `3e113291ce4c5fa9b008ce05b70f44123209aca59e68599fac4df1cf97cbf499`이며 입력을 바꾸지 않았다. 기계 집계와 표본은 `metadata-audit.json`, 재현 명령은 `node scripts/lcp/sourcing/runs/20261206-frym/source-audit.mjs`다.

## 완성도

| 필드 | 있음 | 없음 | 해석 |
|---|---:|---:|---|
| 제목·저자·영어 표지·원문 URL | 1,000 | 0 | 저장된 목록 메타데이터 기준 |
| license·license URL·권리 근거·attribution·citation | 1,000 | 0 | 채움률이며 항목 권리 재검증 결과는 아님 |
| genre | 1,000 | 0 | 모두 `science` |
| description | 1,000 | 0 | 짧은 설명이며 본문·appeal과 다름 |
| age_band | 979 | 21 | 12–15: 795, 8–11: 184. 모두 검토자 나이에서 추정 |
| audience_fit | 0 | 1,000 | child/teen/adult 점수 없음 |
| value.appeal 또는 appeal | 0 | 1,000 | 훅 없음 |
| curation_meta.rights.verdict | 0 | 1,000 | 기존 pass/hold/reject 판정이 파일에 없음 |
| eligibility | 0 | 1,000 | 기존 적격 판정이 파일에 없음 |
| body_source·body_url | 0 | 1,000 | 명시적 본문 수신 필드 없음 |
| word_count·est_v_level | 0 | 1,000 | 본문 측정·난도 판정 없음 |

기존 rights/eligibility 분포는 **미기록 1,000**이다. pass 0·hold 0·reject 0은 이 파일에 저장된 개수만 뜻하며 DB 전체 판정 분포를 뜻하지 않는다. 1차 source-review의 review hold 1,000 / 신규 eligible 0은 이번 조사의 미검증 상태이며 기존 판정으로 혼동하면 안 된다.

저장 license는 CC BY 4.0 996, CC BY-SA 4.0 2, CC BY 3.0 1, CC BY-SA 3.0 1이다. 정규화 DOI 중복은 0이다. 분야는 Human Health 205, Earth Sciences 205, Neuroscience and Psychology 204, Biodiversity 204, Engineering and Technology 56, Astronomy and Physics 52, Mathematics and Economics 49, Chemistry and Materials 25다. 분야 합계는 1,000이다.

## 본문 경로와 판정 경계

1차 조사에서 실제 source CHECK는 seed/articles 지원, books 미지원으로 읽기 전용 확인했다. 기존 `ingestFrymArticle`은 Crossref 메타데이터와 `https://kids.frontiersin.org/articles/<DOI>/full` 기사 본문을 처리하며 관련 오프라인 테스트 43개가 통과했다. 도서 본문 수신기는 없다. 이번 후속에서 이 검사를 중복 실행하지 않았다.

저장된 1,000개의 DOI와 source URL은 기사 URL 형식에 맞지만 `body_url` 필드가 없는 것을 죽은 링크나 본문 수신기 부재로 볼 수 없다. 반대로 URL을 만들 수 있다는 사실도 현재 HTTP 접근·언어·권리 통과의 증거는 아니다. 실제 `/full` 요청은 이번에 실행하지 않았다.

## 오탐·누락 위험 표본

저장된 적격 판정과 원문 대조가 없으므로 확정 FP/FN 개수나 정밀도·재현율은 산출할 수 없다. 아래는 전량 메타데이터 점검으로 확인한 **잘못된 판정으로 이어질 수 있는 구체적 표본**이다. 본문 내용에 대한 판정은 아니다.

| 유형 | DOI·제목 | 근거와 필요한 구분 |
|---|---|---|
| 연령 과신 위험 | 10.3389/frym.2026.2009863 — How Many Snails Does It Take to Protect Coffee Trees? | reviewer ages 9,11로 8–11을 부여. 실제 목표 연령·읽기 수준의 항목 증거가 아니므로 어린이 적합 확정에 사용 불가. 같은 방식 979행 전체에 적용됨 |
| 연령 누락 위험 | 10.3389/frym.2026.1767990 — Learning From Spiders: How Spider Silk Inspires Sustainable Clothing | 저장 reviewer ages가 14,112,11,13이라 max가 15를 넘어 age_band가 null. 112는 이상치이며 원문 확인 전 12 등으로 고치지 않음. null로 청소년 부적합 판정하면 근거 없는 누락 |
| 라이선스 귀속 위험 | 10.3389/frym.2026.1648286 — Following Feathers: Adventures with Bird Experts | 근거 문구는 CC BY, 선택된 링크는 BY-SA 4.0. 실제 기사 라이선스인지 제삼자 이미지 링크인지 미확인. BY 단일 조건으로 통과시키면 의무 누락 가능 |
| 라이선스 귀속 위험 | 10.3389/frym.2025.1518792 — How Doctors Can See Into Your Heart Without Opening Your Chest | 동일하게 근거 CC BY와 BY-SA 4.0 링크 불일치 |
| 라이선스 귀속 위험 | 10.3389/frym.2023.1037013 — Salt: The Rock That Flows | CC BY 문구와 BY-SA 3.0 IGO 링크 불일치. 저장 label은 IGO 꼬리도 보존하지 않음. 링크가 남아 있으므로 정확한 라이선스 검토 가능 |
| 안전 과신 위험 | 10.3389/frym.2026.2023469 — Why Are Fewer Babies Being Born? | 설명에 생식·인구감소 주제, reviewer 13,13,11. 나이·CC 표지만으로 민감 주제 확인을 완료했다고 볼 수 없음. 제목만으로 부적합 처리하지도 않음 |
| 안전 과신 위험 | 10.3389/frym.2026.1900102 — How a Stroke Can Make Half of the World Seem to Disappear | 뇌졸중·손상 주제, reviewer 15,9. 개별 안전·난도 검토가 남음 |
| 경로 누락 위험 | 1,000행 전체 | book 경로 거부는 정상. 이것을 article 수신 미지원으로 일반화하거나 body_url null만으로 기사 적격을 영구 거부하면 지원되는 경로를 놓침 |

`10.3389/frym.2024.1252908`의 BY 3.0 표지도 사이트 일반 BY 4.0으로 덮어쓰지 않는다. 저장 근거의 3.0과 링크가 일치하므로 위 세 건의 BY/BY-SA 불일치와 구분한다.

## 실행·한계

전량 JSON 파싱·정규 DOI 형식·중복·필드 완성도 집계 통과. 신규 후보 0, 신규 eligible 0, 이번 검토 hold 1,000. 본문·이미지 저장 0, DB 쓰기 0, 원본 목록 변경 0. 실제 DB의 enrich/rights 적용 후 분포, live robots, 최신 항목 라이선스·접근 상태, 실제 학습 난도·내용 안전성은 이번 오프라인 점검에서 미실행이다.
