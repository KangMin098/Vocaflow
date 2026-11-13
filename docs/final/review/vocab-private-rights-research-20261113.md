# 비공개 유지 단어장 28세트 권리 조사 (2026-11-13)

> **AI 조사(ai_review:claude) — 법률 자문 아님. 최종 판단은 사람(사용자/법률 검토)이 한다.** DB 쓰기·커밋 없음.
> 입력: [vocab-shelf-rights-20261112.md](./vocab-shelf-rights-20261112.md) · `.attributions.json` · `.dryrun.json` · `docs/DATA_ATTRIBUTION.md` · `packages/library-pipeline/data/ngsl/LICENSE.md`.

## 1. CC BY-SA 4.0 그룹 (4세트)

| 세트 | 원천 | 확인 근거 |
|---|---|---|
| cat-day-30 · cat-freq-2k | NGSL 1.2 (Browne · Culligan · Phillips 2013) | 공식 페이지 문구 「…is licensed under a Creative Commons Attribution-ShareAlike 4.0 International License」 + 「Permissions beyond the scope of this license may be available at charlie-browne.com」 — https://www.newgeneralservicelist.com/new-general-service-list |
| cat-academic-nawl | NAWL 1.2 (같은 저자) | 같은 사이트 · 저장소 `packages/library-pipeline/data/ngsl/LICENSE.md`(「All NGSL-Project lists … CC BY-SA 4.0」) |
| cat-domain-medical | **moel = Medical Oral English List 1.0** (Chartrand & Dilenschneider, 2025), NGSL 사이트 특수목적 목록 | https://www.newgeneralservicelist.com/medical-oral-english-list · `.attributions.json` `moel_1.0` |

### CC BY-SA 4.0 법 조문이 요구하는 것 (https://creativecommons.org/licenses/by-sa/4.0/legalcode)
- **§3(a) 표시**: 저작자명, 저작권 고지, 라이선스 고지, 보증 부인 고지, 원자료 URI(합리적으로 가능한 범위), **변경 여부 표시와 이전 변경 표시 유지**, 라이선스 전문 또는 링크. 매체에 맞는 합리적 방식(예: 링크된 페이지)으로 충족 가능.
- **§3(b) 동일조건**: *각색물(Adapted Material)* 을 공유할 때 각색자 라이선스는 BY-SA 4.0(또는 호환)이어야 하고, 그 라이선스 고지/링크를 붙이며, 수령자의 이용을 제한하는 추가 조건·**기술적 보호조치(DRM 등)를 걸 수 없다**.
- **§1(a) 각색물 정의 / 모음 예외**: 원자료를 「번역·변경·편곡·변형 등 수정」한 것만 각색물이다. 본 라이선스의 SA 는 **각색물에만** 붙고, 독립 저작물과 단순히 함께 놓인 부분(모음)에는 붙지 않는다(CC FAQ: https://creativecommons.org/faq/#if-i-combine-a-cc-licensed-work-with-another-work-does-the-sa-apply).
- §1(d)·§1(l)·§2(a)·§4: 데이터베이스권(Sui Generis Database Rights)도 같은 조건으로 허락되며, 원 DB 의 전부 또는 상당 부분을 포함한 새 DB 에는 §4(b)에 따라 SA 가 적용될 수 있다(개별 뜻·예문이 자동으로 SA 가 되는 것은 아님). 한국 데이터베이스제작자 권리가 여기에 포함되는지는 적용 법·권리 성립 검토가 필요하다. (§2(b)(1)·(2)는 인격권·특허·상표 조항이다 — 2026-11-13 Codex 검토로 정정)

### SA 범위 판단(AI 의견)
- **SA 대상 = 세트의 표제어 목록**(NGSL 순위에서 골라 재배열한 부분 목록 → 각색물일 가능성 높음. 단순 상위 N 발췌도 보수적으로 각색/복제로 본다).
- **Vocaflow 뜻·예문·관계어** = 원 목록에 없는 독립 내용. 목록과 나란히 놓인 것이므로 모음으로 보는 해석이 유력하나, 낱말마다 뜻을 붙인 「주석 목록」을 하나의 각색물로 볼 여지도 있다 → **법률 판단 필요 지점**. 보수안은 SA 를 목록에만 적용하고 뜻 필드는 별도 저작물로 명시.

### 구체적 준수안 (권장 Option A)
1. 세트 판권면(`VocabColophon`, 이미 구현)에 표시:
   `낱말 목록: "New General Service List 1.2" by Browne, C., Culligan, B., & Phillips, J., CC BY-SA 4.0 (링크). Vocaflow 가 일부 낱말을 선별·재배열함. 이 세트의 낱말 목록은 CC BY-SA 4.0 으로 제공됩니다. 뜻풀이·예문은 Vocaflow 저작물로 이 라이선스에 포함되지 않습니다.` (NAWL·MOEL 도 같은 형식)
2. **목록만 평문으로 내려받기**(CSV/TXT, 로그인 없이 또는 세트 화면 링크) — SA 의 「재이용 가능」 요건을 확실히 충족. 법적으로 다운로드 제공 의무는 없지만, 앱 내 표시만으로는 DRM 성격 제한(§3(b)(3)) 논란을 줄이기 어렵다.
3. 화면 표시를 막는 기술적 제한(복사 방지 등)을 이 목록에 걸지 않는다.

**제품 영향**: 경쟁자가 그 4개 목록(원래도 공개된 NGSL 부분집합)을 가져갈 수 있음 — 실질 손실 작음. 뜻·예문은 보호 유지(해석 확정 전 위험 잔존). 대안 Option B: 저자에게 별도 허락(charlie-browne.com) 요청 → SA 회피 가능. Option C: 비공개 유지.

## 2. 불명확 그룹 (24세트)

| 그룹 | 세트 | 원천 증거 | 라이선스 증거 | 분류(AI) | 권장 |
|---|---|---|---|---|---|
| CSAT 핵심 | cat-csat-core | DB `frequency_data_sources(source_key='csat-prep-core-2k').citation` = 「vendor placeholder — 출처 미확정」 | 「fair-use」 자기 표기, 근거 없음 | **사용 불가** | 비공개 유지. 출처가 밝혀지지 않으면 NGSL/교육과정 등 확인된 원천으로 재구성 |
| KICE 수능 | cat-kice-blank · -long · -purpose | `kice_csat` 출제 낱말 **빈도(사실)만** 사용, 문장 0건 | DB 는 공공누리 1유형이라 기록, 2015 분쟁조정 사례(문항·답 파일 전자풀이 서비스·제3자 지문 권리 사안)는 4유형으로 언급 — **현행 대상 연도·자료별 이용조건은 미확인, 기록 충돌로 남긴다(DB 를 4유형으로 고쳐 쓰지 않는다)** https://www.data.go.kr/odmc/trublMdat/mdatCase/board.do?id=50 · 문항 게시 저작권 침해 판례 보도 https://sgsg.hankyung.com/article/2024080930691 · https://www.mt.co.kr/policy/2015/01/20/2015011913490396195 | **사람/법률 확인 필요** | 낱말·빈도는 사실 정보라 보호 대상이 아닐 가능성이 있으나 문항 원문 재현은 금지. 평가원(kice.re.kr) 대상 연도·자료별 현행 이용조건, 원문 취득·복제 과정, 목록 독립성 확인 전까지 비공개 |
| Pinocchio | cat-recycle-pinocchio | Standard Ebooks 판 — SE 공식 메타데이터(content.opf)가 원천을 **Gutenberg #16865**(1916 Whitman 판, 번역자 미기재)로 명시 https://raw.githubusercontent.com/standardebooks/carlo-collodi_the-adventures-of-pinocchio/master/src/epub/content.opf · https://www.gutenberg.org/files/16865/16865-h/16865-h.htm (#500 Della Chiesa 역과 다름 — 2026-11-13 Codex 검토로 정정) | SE 는 미국 PD 만 주장. 실제 무명 번역인지 기존 번역 재사용인지, 한국 보호기간·외국 저작물 규칙 적용 미확인. 번역자 미기재만으로 영구 권리 불명·이용 불가가 되지는 않는다 | **사람/법률 확인 필요** | 번역 경위 확정 전 비공개. 대안: 확실히 PD 인 번역/원천으로 재구성 |
| Aesop | cat-unlock-fables | Standard Ebooks, V. S. Vernon Jones 역(1912) — `.attributions.json` | 번역자 사망연도 미확인. 1962년 이전 사망이면 한국에서도 만료 | **사람/법률 확인 필요** | 사망연도 확인 시 재판정(1962 이전이면 PD 로 재공개 가능) |
| 주제 트리 | cat-topic-* 18 | `supabase/migrations/20260504154153_add_dictionary_categories.sql` 주석 「Oxford Topic 기반 18→76→472 3계층」, 매핑 29,339건 외부 시드 · 출처 표기 정리(20260504160708) | 원 파일·계약 기록 없음. OUP 목록은 상업 이용 시 라이선스 계약 사례 https://mynewsdesk.com/uk/oxford-university-press/news/oxford-university-press-signs-licensing-agreement-with-south-korean-app-developer-445209 | **현재 사용 불가(출처 확인 전)** | 비공개 유지. 시드 원본·계약이 나오면 재판정, 아니면 자체 주제 분류(예: WordNet 도메인)로 재매핑해 재구성. 이 보류는 외부 매핑을 쓰지 않은 `--own-topics` 재구성 세트(scripts/vcb/rights-republish.mts)에는 적용하지 않는다 — 별도 결과물로 따로 판정 |

## 3. 사람 결정 필요 목록
1. NGSL/NAWL/MOEL: Option A(목록 BY-SA 공개 + 표시 + 목록 다운로드) 수락 여부, 뜻 필드 SA 범위 법률 확인.
2. KICE 현행 공공누리 유형 확인 및 DB 기록 정정.
3. Pinocchio SE 번역자 신원, Vernon Jones 사망연도.
4. 주제 트리 시드 원본/계약 유무.
5. csat-prep-core-2k 원 공급처.
