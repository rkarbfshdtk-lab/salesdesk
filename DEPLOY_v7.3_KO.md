# SALES DESK v7.3 CLEAN BUILD — 배포 가이드

## 원칙
**기존 Vercel 프로젝트 삭제 금지. 기존 Supabase 프로젝트·고객 DB 유지.** 새 버전은 Vercel 새 프로젝트에서 테스트 후 전환합니다. GitHub 저장소는 최신 파일을 별도 브랜치 또는 새 저장소에 올려 기존 서비스 영향 없이 시험할 것을 권장합니다.

### 1. ZIP 구조 확인
ZIP을 풀고 최상위 `index.html`, `package.json`, `vercel.json`, `api/`가 나란히 보이는지 확인합니다. GitHub 저장소에 `SALES_DESK_v7.3_CLEAN_BUILD/` 등의 추가 상위 폴더를 만들면 안 됩니다.

### 2. Supabase 준비
기존 SALES DESK가 연결된 **같은** Supabase 프로젝트를 사용합니다. 기존 계정의 Project URL 및 publishable/anon 키는 웹 로그인 화면에서 재입력할 수 있습니다. **절대 service_role / sb_secret 키를 웹 로그인 화면에 입력하지 마세요.**

Supabase `SQL Editor`에서 신규 테이블 `sw_contact_pool`, `sw_contact_actions`, `sw_lead_candidates`, `sw_lead_runs`의 존재 여부를 먼저 확인합니다. 없다면 `SUPABASE_LEADS_SETUP.sql`을 실행합니다. 이미 존재한다면 재실행할 필요 없습니다. 이 SQL은 기존 영업/매출 테이블을 초기화하지 않습니다. 단, 먼저 백업을 권장합니다.

### 3. GitHub 새 브랜치 / 새 저장소 권장
이 ZIP의 **내용물 전체**를 저장소 최상위로 업로드합니다. 과거에 `Commit failed`가 발생했으면 파일 묶음을 나누어 Commit하거나 GitHub Desktop을 사용합니다. GitHub에 `api/haccp.js`, `api/daily-leads-refresh.js` 등 9개 API 파일이 나란히 있어야 합니다.

### 4. Vercel 새 프로젝트
`Vercel → Add New → Project → Import Git Repository`로 연결합니다.
- Framework Preset: **Other**
- Root Directory: **./ (저장소 최상위)**
- Build Command: **비우거나 Override OFF**
- Output Directory: **Override OFF**
- Install Command: **Override OFF**
- Production Branch: 사용하는 브랜치 (권장 main)

기존 프로젝트의 Root Directory / Framework 설정이 잘못되어 있다면 기존 프로젝트를 고치기보다 새 프로젝트에서 위 값으로 시작하는 편이 안전합니다.

### 5. Vercel 환경변수 (Production)
- `FOODSAFETY_API_KEY`: 기존 식품안전나라 키
- `DATA_GO_KR_SERVICE_KEY`: 공공데이터포털 인증키
- `KAKAO_REST_API_KEY`: 기존 카카오 REST 키
- `SUPABASE_URL`: 기존 Supabase Project URL (`https://...supabase.co`)
- `SUPABASE_SERVICE_ROLE_KEY`: **서버 전용** secret/service_role 키
- `SALES_DESK_OWNER_ID`: Supabase Authentication → Users의 본인 UUID
- `CRON_SECRET`: 32자 이상 임의 비밀번호 (Cron 인증용)

관리자 키는 GitHub, 브라우저 코드, 채팅에 공유하면 안 됩니다. 환경변수를 변경하면 다시 배포합니다.

### 6. 최초 배포 테스트 (Cron 비활성)
1. Vercel 배포가 `Ready`인지 확인합니다.
2. `https://새사이트주소/api/health` 접속: `ok:true`, `version:"7.3-clean"` 확인
3. 새 사이트에서 **기존 Supabase URL + publishable/anon 키**로 로그인
4. 내 고객 DB/메모/그룹/전화모드의 데이터 조회 확인
5. 연락처 대조에서 VCF 업로드 → 분류 미리보기. 확인 후 신규 테이블 저장
6. HACCP·식품안전나라·카카오 조회 테스트 (API 승인 및 원기관 응답 상태에 따라 실패 가능)
7. `자동 발굴 25`에서 이전 저장 리드가 나타나는지 확인

**HACCP:** 서버의 1차 API 요청 30초, 대체 API 요청 30초로 설정되어 있습니다. 실제 60초 이상 실행이 가능한지는 Vercel 요금제·Function 실행 제한에 따라 다르므로 운영환경 확인이 필요합니다. 이 패키지는 최초 배포 실패 회피를 위해 `vercel.json`에서 함수별 `maxDuration`을 지정하지 않습니다.

### 7. 수집 Cron 활성화 (마지막 단계)
기존 프로젝트와 신규 프로젝트 양쪽에서 같은 수집작업을 동시에 켜지 마세요. 신규 프로젝트에서 API 및 DB가 정상 작동하는지 확인한 다음 기존 Cron을 끄거나 구 프로젝트 사용을 중지합니다.

`config/vercel.cron-after-verification.json`의 내용을 **최상위 `vercel.json`**에 복사해 교체한 뒤 Commit → Deploy합니다. Cron 경로: `/api/daily-leads-refresh`, 스케줄: `0 21 * * *` = **한국시간 매일 오전 6시**. Vercel Hobby에서는 정확히 6:00에 시작되지 않을 수 있습니다. 유효한 `CRON_SECRET` 없이는 API가 작업을 실행하지 않습니다.

### 8. ChatGPT 오전 8시 DAILY LEADS
ChatGPT의 오전 8시 예약 브리핑은 별도 작업입니다. 이 Vercel Cron이 Supabase에 저장한 리드를 ChatGPT가 자동으로 읽는 연동은 **현재 구현되어 있지 않습니다.** 이를 하나의 보고서로 묶으려면 보안된 읽기 전용 API/연결 기능을 추가해야 합니다.

### 9. 장애시
- `The pattern api/... doesn't match` → 새 프로젝트 설정(Other/Root ./)과 최신 vercel.json 확인. 이 버전에는 `functions` 설정이 없습니다.
- `/api/health` 404 → Root Directory 또는 API 파일 배포 상태 확인
- 401/403 → API 인증키 또는 API 이용승인 확인
- `sw_contact_pool ... not found` → Supabase 신규 SQL 적용 여부 확인
- 브라우저 버전이 옛날이면 `Ctrl+Shift+R` 재시도

## 작업 완료 기준
- 최초 Ready 배포 + `/api/health` 7.3 확인
- Supabase 로그인 성공 및 CRM 기존 데이터 보존 확인
- 연락처 분류 후 저장 / 숨은 연락처 영업 테스트 성공
- 공식 API별 테스트 / DAILY LEADS 화면 결과 확인
- 마지막으로 Cron 활성화 (선택)
