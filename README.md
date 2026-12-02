# SALES DESK v7.8 · COMPACT DISCOVERY

v7.7을 기반으로 **카카오 지역발굴 관심업체 임시 담기 + 확인 후 콜바구니 등록**, 전체 버튼·폰트·색상·간격의 시각적 통일을 반영한 업데이트입니다. 기존 CRM, 매출 월 누적 업로드, 액션 히스토리, 프랜차이즈/HACCP/API 소스는 유지합니다.

**이미 v7.7을 운영 중이면 Supabase SQL을 다시 실행할 필요가 없습니다.** `SALES_DESK_v7.8_UPDATE_FROM_V77_PATCH.zip` 사용을 권장합니다.

자세한 내용: [`DEPLOY_v7.8_KO.md`](DEPLOY_v7.8_KO.md), [`SALES_DESK_V7.8_RELEASE_SUMMARY_KO.md`](SALES_DESK_V7.8_RELEASE_SUMMARY_KO.md).

로컬 회귀 검사:
```bash
npm run check
python scripts/browser-smoke.py
python scripts/browser-v78-kakao.py
```

모의 Supabase로 검사하며 실제 운영 저장·실제 Kakao API 조회 성공을 증명하지는 않습니다. 자동 Cron은 기존처럼 비활성화 상태입니다.
