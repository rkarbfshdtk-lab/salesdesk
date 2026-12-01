# SALES DESK v7.6 — 2026-12-01 배포 준비

현재 v7.5.3에서 작동 확인된 프랜차이즈 브랜드 API를 유지하면서 HACCP 조회 지연과 데이터 필드 매핑을 개선한 버전입니다.

**설치 순서:** `DEPLOY_2026-12-01_KO.md` 참고.
**전체 변경 내용과 보류사항:** `SALES_DESK_V7.6_RELEASE_SUMMARY_KO.md` 참고.

- 기존 Supabase 프로젝트/테이블, 고객 데이터, 연락처, 12개 사이드바 메뉴 유지
- HACCP 공식 API 2개 병렬 호출 및 JSON/XML 일부 대응, 오류·타임아웃 분리
- HACCP 인증일 기본 7일 제한 해제, 제조품목 `species` 및 업종 `businessnm` 인식
- 프랜차이즈 메뉴별 빠른 필터(현재 수신 페이지 기준)
- 자동 수집 전체 실패 이력 기록 시도, Cron 기본 비활성
- 원기관 실제 수신 성공은 배포 후 테스트가 필요함

```bash
npm run check
```

비밀키(SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET, 공공 API 키)는 GitHub 코드나 클라이언트 HTML에 적지 마세요.
