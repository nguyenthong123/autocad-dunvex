# TASK-61 — Nghiệm thu live TASK-32 Boolean Cut qua run_program/agent

Trạng thái: ĐÃ GIAO — TASK-60 DONE sau kiểm chéo muse quản lý 25/12/2026 đêm, chờ ai thợ xác nhận nhận thi công. TASK-59 DONE sau kiểm chéo muse quản lý 25/12/2026. TASK-32 giữ WAITING_REVIEW: phần test tự động đã kiểm lại 103/103 (capabilityEngine 77 + app boolean 26) nhưng chưa nghiệm thu live đường agent/run_program trên bản vẽ test.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK61, không bản vẽ/link MCP thật, không Dự án 2/3, không cần key AI/chat AI thật): dựng tường solid đúng kích thước thật + dao solid, gọi Boolean Cut qua đúng đường agent/run_program (capabilityEngine) với `throughCut: true` đục xuyên: ghi volume/faces trước-sau, kết quả `throughVerified/status`, node created/removed, chụp viewport lỗ xuyên desktop1280 + phone390 sáng/tối, reload giữ kết quả.
3. Ca âm trên bản test: (a) dao không giao tường — không được báo đục thành công, hình/node giữ nguyên hoặc lỗi/chẩn đoán rõ; (b) blind cut không xuyên — `unverified`/lỗi rõ, không gắn verified; (c) tool/target Shell hở — bị chặn đích danh trước kernel, không đổi hình. Ghi số đo/log từng ca.
4. Nếu target/cutter có transform dịch/xoay làm được trên bản test thì kiểm thêm 1 ca world transform; không làm được thì ghi CHƯA KIỂM rõ, không suy diễn.
5. Lỗi thật mới sửa hẹp đúng phạm vi TASK-32 + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live. Không lỗi thì không sửa code/deploy.
6. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-61/32. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Chat AI/key thật, bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK61-APPROVE-20261225-0012] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-32 trên bản test; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
