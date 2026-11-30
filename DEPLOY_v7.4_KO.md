# SALES DESK v7.4 LEAD FOCUS 설치 및 검증

## 1. 기존 서비스 보호
기존 SALES DESK GitHub/v7.3, Vercel, Supabase 프로젝트와 고객 데이터를 삭제하지 마세요. v7.4는 기존 고객 DB를 재사용합니다. 테스트용 별도 Vercel 프로젝트를 권장합니다.

## 2. Supabase SQL
Supabase SQL Editor에서 (기존 4개 신규 리드 테이블이 있는지 확인 후) `SUPABASE_LEADS_V74_MIGRATION.sql` 실행합니다. 없다면 `SUPABASE_LEADS_SETUP.sql`을 먼저 실행합니다.
- 추가 필드: `permit_date`, `change_date`, `target_segment`, `recommended_products`, `first_call_cta`
- 신규 테이블: `sw_lead_daily_history` (오늘 영업목록 확정 이력, 본인 계정만 조회·삽입)
- 과거 CRM·매출·고객 메모 변경 없음
- `sw_lead_daily_history`에 기존 후보를 자동 삽입하지 않음

## 3. GitHub/Vercel
ZIP 압축을 푼 **안쪽**의 파일·폴더(`index.html`,`api/`,`vercel.json` 등)를 저장소 최상위에 업로드합니다. `api/` 내부를 최상위로 끌어내지 마세요.
Vercel: Framework Other, Root Directory ./, Build Command Override OFF. 환경변수는 기존 설정 유지(`FOODSAFETY_API_KEY`, `DATA_GO_KR_SERVICE_KEY`, `KAKAO_REST_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SALES_DESK_OWNER_ID`, `CRON_SECRET`). 절대 서비스 비밀키를 브라우저에 노출하지 마세요.
`vercel.json`의 `functions` 글로브 패턴은 없으며 최초 배포에서 Cron 비활성입니다.

## 4. 동작 확인
1. 배포 `Ready` 후 `https://사이트주소/api/health`에서 `version:7.4-lead-focus` 확인
2. 기존 Supabase URL + **publishable/anon** 키로 로그인. 관리자 `service_role/sb_secret` 키는 로그인 화면에 넣지 않음
3. 내 고객 DB·전화모드·연락처·그룹 및 메모가 남아 있는지 확인
4. 자동 발굴 25에서 분야·지역·인허가 기간(30/90/180) 필터 작동 확인
5. ‘오늘 영업목록 확정’ 클릭 → 새로고침 후 최근 14일 선정 제외 확인
6. HACCP / 식품안전나라 호출과 연락처 보강은 기관 응답 상태에 따라 따로 테스트

## 5. 주의사항
- 인허가일 `PRMS_DT`만 새 인허가 필터에 사용합니다. `CHNG_DT`는 변경일로 별도 저장하지만 신규 인허가로 표시하지 않습니다.
- **기존 7일 변경자료 수집 API를 유지합니다.** 30·90·180일은 이미 수집되어 정확한 인허가일이 있는 업체 중 필터입니다. 과거 180일 전수 발굴이나 신규 API 연동이 완료된 것은 아닙니다.
- 추천품목/CTA는 공개된 산업·품목 문자열에 기반한 **영업 가설**입니다. 구매 확정이 아닙니다.
- 매일 오전 8시 ChatGPT DAILY LEADS 결과와 Supabase 자동 수집 후보가 **아직 자동 병합되지 않습니다**.
- 신규 정기 수집을 켜기 전 실제 API/DB 저장·재실행 중복 처리를 검증하고 기존 프로젝트 Cron 중복 실행을 피하세요.
