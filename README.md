## v7.5.2 프랜차이즈 조회 복구

상세 설치 방법: `FRANCHISE_REPAIR_v7.5.2_KO.md` 참조.

# SALES DESK v7.5 UX AUDIT

최신 설치 방법: [DEPLOY_v7.5_KO.md](DEPLOY_v7.5_KO.md)

기존 v7.4 LEAD FOCUS를 기준으로 검색/버튼 일관성과 DAILY LEADS 수동 수집을 보완한 버전입니다. 기존 고객 DB 및 Supabase 스키마는 변경하지 않습니다.

# SALES DESK v7.4 LEAD FOCUS

Based on v7.3 CLEAN BUILD. This is the full GitHub deployment source for the existing Supabase CRM.

## 변경사항
- DAILY LEADS: 도매·유통·제조, 중식식자재, 급식, 프랜차이즈 물류, 양념/HMR 제조 업체 **분류 및 우선순위 표시**
- 지역별 필터: 충청·전라·경북·강원 및 그 외 지역
- 인허가 날짜별 30/90/180일 필터. **실제 인허가일 확인 건만** 해당 필터에 표시. 기존 7일 중심 API 호출을 180일 전체 백필한 것이 아님.
- 업체별 추천 품목 및 첫 전화 CTA: **확인된 판매·구매 수요가 아닌 제안 가설**
- 오늘의 영업목록 확정: 선정 이력 저장 후 최근 14일 기본 목록에서 제외. 자동 CRM 등록은 하지 않음.
- 기존 연락처 대조/숨은 연락처 영업, 카카오, HACCP, 그룹, 고객, 법인카드, 왼쪽 사이드바는 유지

## 설치 순서
1. 기존 Supabase v7.2 테이블이 없다면 `SUPABASE_LEADS_SETUP.sql` 먼저 적용
2. `SUPABASE_LEADS_V74_MIGRATION.sql`을 SQL Editor에서 실행 (추가 열과 선정 이력만 생성, 기존 고객 DB 삭제 없음)
3. ZIP 내용물을 GitHub 저장소 **최상위**에 업로드, 같은 경로로 덮어쓰기
4. Vercel 새 프로젝트(권장) 또는 기존 설정이 정상인 프로젝트에서 배포. `Framework Other`, `Root Directory ./`
5. `/api/health` 버전이 `7.4-lead-focus`인지 확인 → Supabase 로그인 → 자동 발굴 25 확인
6. `/api/daily-leads-refresh` 는 CRON_SECRET이 없으면 503, 잘못된 키면 401을 돌려주도록 보호됨. **Cron은 최초 배포에서 비활성화**.

## 현재 연결 범위와 제한
- ChatGPT 매일 08:00 자동 정보지는 별도 예약 작업이다. 오늘 확인한 해당 작업의 프롬프트에는 사용자 발굴 대상 확대 피드백이 이미 반영되어 있다.
- ChatGPT가 만든 업체 리스트를 이 프로그램의 Supabase로 자동 저장하는 연결은 **아직 없다**.
- 서버의 `daily-leads-refresh.js`는 식품안전나라와 HACCP API를 조회한다. 네이버·카카오 대량 목록 수집은 하지 않는다.
- 제조/OEM/ODM, 지역 중식, 급식·프랜차이즈 등의 **전용 외부 API를 추가했다는 의미가 아니다**. 현재 공공데이터에 해당 단서가 있을 때 분류/추천한다. 이름이나 업종만으로 제품 사용/구매 여부를 확정하지 않는다.
- 실시간 API·Supabase 운영환경·Vercel 배포 테스트는 아직 수행하지 않았다.
