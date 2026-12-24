# TASK-58 — Nghiệm thu live TASK-28 trên bản vẽ test (Boolean Cut + đồng bộ chọn viewport/cây)

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công. TASK-57 DONE sau kiểm chéo muse quản lý 24/12/2026 đêm. Chọn TASK-28 trước TASK-45 large/phiếu cũ còn lại vì Boolean Cut là việc vẽ hằng ngày, dựng cảnh test được, không cần key AI như 24/29/31/33.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Kiểm live bản đang deploy bằng tài khoản/bản vẽ test riêng: khối tường đặc (solid) + khối dao đặc giao nhau, thêm profile/mặt Shell làm tool sai. Không đụng bản vẽ thật, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu.
3. Nghiệm thu hành động thật trên trình duyệt, ghi số/evidence từng mục:
   - Boolean Cut solid-solid: chọn target/tool bằng click thật, chạy lệnh, hình học đổi thật (lỗ/rãnh hiện, thể tích hoặc số mặt đổi ghi số trước/sau), reload vẫn giữ, undo/redo nếu có kiểm luôn.
   - Tool là Shell/profile 2D: lệnh từ chối với thông báo đích danh tool là Shell không phải khối đặc, hình học không đổi lặng lẽ; target Shell tương tự nếu dựng được.
   - Đồng bộ chọn: click viewport chọn đúng node cây sáng theo, click dòng cây viewport highlight đúng; ghi tên node từng lần, cây không nhảy scroll sai.
   - Tự check màn hình desktop 1280 + phone 390 sáng/tối: không tràn ngang, badge/Command không chồng, chữ rõ, hộp thoại/thông báo lỗi đọc được trong màn phone.
4. Lỗi thật: sửa hẹp đúng phạm vi TASK-28 + test tự động ca lỗi + commit/push dev + deploy + kiểm live lại mục lỗi. Không lỗi: không sửa code, chỉ docs/evidence.
5. Cập nhật ROADMAP/PLAN/phiếu TASK-28/58 khi bàn giao: mục đạt ghi số thật, chưa kiểm ghi CHƯA KIỂM (không tự đóng TASK-28/58 DONE). TASK-17/18/46/47 vẫn WAITING_REVIEW.

## Ngoài phạm vi
- Key AI thật, OTP, điện thoại/Safari thật, bản vẽ thật của anh Thong, tính năng mới.
- Không đưa dữ liệu CAD vào server Go.

## Nghiệm thu
- Evidence ảnh/log số thật cho cut đổi hình học, lỗi Shell đích danh, đồng bộ chọn; tự check desktop/390 sáng/tối.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Duyệt commit/push/deploy
[TASK58-APPROVE-20261224-2250] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-28 trên tài khoản/bản vẽ test, sửa hẹp lỗi TASK-28 nếu phát hiện (kèm test) + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + evidence. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
