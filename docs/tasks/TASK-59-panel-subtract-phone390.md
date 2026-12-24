# TASK-59 — Sửa hẹp panel Cắt khối (Subtract) chồng chữ trên phone 390

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công. TASK-58 DONE sau kiểm chéo muse quản lý 24/12/2026 đêm; lỗi panel này muse quản lý tự xem evidence TASK-58 xác nhận chồng chữ thật.

## Bằng chứng lỗi
- Evidence `docs/tasks/TASK-58-evidence/task58-phone390-subtract-panel.png`: ở 390px panel Subtract đè nhãn `[Khối đặc & Khung dây]`, số `0` và chữ `Đã chọn` chồng lên `Giữ lại công cụ`, chữ khó đọc. Nút ✓/✕ còn thấy nhưng bố cục vỡ. Desktop 1280 panel bình thường (evidence shell-tool-reject).

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Tìm component/style panel lệnh Subtract (gợi ý: panel lệnh dùng chung, `packages/ui/src/ribbon/commandContext.ts`, lệnh `packages/app/src/commands/boolean.ts`) và sửa hẹp responsive cho màn hẹp: panel vừa trong viewport 390, không chồng chữ/nhãn viewport, `Giữ lại công cụ` + checkbox + số đã chọn + nút ✓/✕ đọc/bấm được, desktop 1280 giữ nguyên bố cục. Không đổi logic Boolean/chọn.
3. Test tự động ca lỗi (DOM/CSS hoặc test component liên quan) + test liên quan boolean/selection chạy lại, tsc/Biome/diff-check.
4. Commit/push dev + deploy frontend + health/version/rollback, kiểm live thật bản vẽ test (dùng lại TASK58-boolean-cut-test hoặc bản test riêng): mở lệnh SU/Subtract ở phone390 sáng/tối chụp evidence panel không chồng, bấm được ✓/✕/checkbox; desktop1280 sáng/tối panel như cũ; overflowX/overlap badge-Command=false. Nếu chọn được target Shell trên phone thì kiểm luôn toast lỗi phone (nợ TASK-58), không được thì ghi CHƯA KIỂM rõ.
5. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-59/28. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Logic Boolean, bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/OTP, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu.

## Duyệt commit/push/deploy
[TASK59-APPROVE-20261224-2330] Muse quản lý duyệt ai thợ push commit đóng/giao, sửa hẹp panel Subtract responsive phone390 kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live bản test desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
