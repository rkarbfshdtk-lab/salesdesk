# SALES DESK v7.5.3 FRANCHISE BRAND-FIRST 수정 안내

## 이번 진단의 핵심

사용자가 제공한 공정위 원본 응답에서 15165094는 `total:6519`와 2025년 통계, `alsBrandMngNo`, `alsJnghqMngNo`, `frcsCnt`, `dmsCnt`를 포함했지만 브랜드명·본사명은 없었습니다. 정상 응답이지만 영업 대상 기업명은 얻을 수 없습니다.

브랜드명은 **15125467 브랜드 목록 서비스**에서 받도록 순서를 바꿨습니다. 공식 응답 필드 `brandNm`, `jnghdqrtrsConmNm`, `brandMnno`, `jnghdqrtrsMnno`, `indutyLclasNm`, `indutyMlsfcNm`, `majrGdsNm`, `brno`를 인식합니다. 브랜드 목록 서비스는 `jngBizCrtraYr` 기준연도 파라미터를 사용합니다.

15165094의 `als*` 관리번호는 가명 형태의 값으로, 15125467의 브랜드관리번호에 임의로 일치시켜서는 안 됩니다. 통계형 응답은 영업후보가 아닌 진단 정보로만 표시합니다.

## GitHub에 올리는 파일

1. `index.html` (기존 경로 교체)
2. `package.json` (기존 경로 교체)
3. `api/franchise.js` (기존 경로 교체)
4. `api/health.js` (기존 경로 교체)

`api` 폴더 구조 유지. 기존 Supabase 테이블 및 Vercel 환경변수 수정 없음. GitHub 커밋 후 최신 main으로 Vercel Production 새 배포. `/api/health`의 `version`이 `7.5.3-franchise-brand-first`인지 확인.

## 확인 URL

`https://salesdesk11.vercel.app/api/franchise?from=2024&to=2025&page=1&rows=5`

`rows[].brandName`, `rows[].headOfficeName`에 실제 이름이 있으면 성공입니다. 최상위 `service`가 `15125467`이어야 합니다. 결과가 비었다면 `meta.warnings`와 `meta.diagnostics`를 확인하여 기관 응답·조회 연도를 구분합니다. 키가 보이는 원본 URL은 공유하지 마세요.

## 검증 한계

제공받은 JSON과 로컬 모의 응답으로 테스트했습니다. 실제 공공데이터 API 인증 호출은 사용자의 Vercel 비밀키가 없으므로 이 환경에서 실행하지 않았습니다.
