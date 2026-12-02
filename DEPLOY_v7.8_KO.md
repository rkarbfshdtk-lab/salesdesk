# SALES DESK v7.8 배포 가이드

## 기존 운영 상태
- 대상: 기존 GitHub `rkarbfshdtk-lab/salesdesk-v74` / Vercel `salesdesk11`
- 전제: SALES DESK v7.7이 이미 작동하고, Supabase `sw_call_basket`, `sw_call_basket_actions`가 만들어진 상태
- 이번 v7.8은 **새 SQL, 추가 환경변수, Supabase 데이터 초기화가 필요 없습니다.**

## 방법 A — v7.7 → v7.8 패치 (권장)
1. 현재 작동하는 GitHub 최신 `main` 커밋 번호 기록, 필요하면 ZIP 백업 다운로드
2. `SALES_DESK_v7.8_UPDATE_FROM_V77_PATCH.zip` 다운로드 후 압축 해제
3. GitHub 저장소 루트에서 **Add file → Upload files** 클릭
4. 압축 해제한 폴더 자체가 아니라 **폴더 안의 파일/하위 폴더**를 기존 구조와 같은 경로에 덮어쓰기
5. Commit changes → `main` 새 커밋 확인
6. Vercel Deployments에서 최신 커밋과 일치하는 Production Ready 확인. 이전처럼 커밋이 안 보이면 오래된 커밋을 수동 재배포하지 말고 Git 연결 확인
7. `https://salesdesk11.vercel.app/api/health`에서 `version: 7.8-kakao-compact-ui` 확인

## 방법 B — 전체본
v7.7이 아닌 구형 버전이거나 저장소가 뒤섞인 경우에만 `SALES_DESK_v7.8_INTEGRATED_FULL_GITHUB.zip` 사용. 기존 GitHub, Vercel, Supabase 프로젝트를 새로 만들지 마세요. 설정값/키와 기존 데이터를 삭제하지 마세요.

## 운영 확인 (필수)
1. SALES DESK에 로그인하여 내 고객 DB/매출자료/콜바구니가 기존 그대로인지 확인
2. `카카오 지역발굴`에서 실제 검색 → `+ 임시 담기` → 다른 검색어에서도 임시 선택 유지되는지 확인
3. 2~3곳을 선택하고 `선택 업체 담기` 클릭 → 상단 카운트 확인
4. `확인 후 콜바구니 등록` 클릭 → 별도 공개자료 또는 직접 통화로 확인한 업체명·연락처만 입력 및 체크 → 저장
5. `콜바구니`로 이동 → 업체와 출처 링크 확인 → 새로고침 후 정식 업체는 유지되는지 확인
6. 이력 1건(예: 메모)을 수동 저장하고 새로고침 후 보존 확인. 문자·제안서 기록은 실제 발송하지 않았다면 테스트하지 말 것
7. 메뉴/카카오 검색/콜바구니 버튼이 PC와 모바일에서 모두 보이는지 확인

## 카카오 데이터 사용 시 주의
카카오 장소 검색 원본의 업체명·주소·번호 등은 장기 저장하지 않도록 구성했습니다. 선택한 장소 ID·URL은 출처 확인용으로만 저장될 수 있습니다. 임시 선택은 **현재 화면에만 보관**되므로 새로고침 전에 독립적으로 확인한 업체정보를 정식 콜바구니에 저장하세요.

## 되돌리기
업데이트 후 문제가 발생하면 GitHub의 이전 정상 커밋으로 복구하고 Vercel Production을 재배포하세요. Supabase 테이블을 삭제·초기화할 필요가 없습니다.
