# TASK-52 — Sửa badge đồng bộ agent chồng dòng Command + khó đọc theme tối

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công.
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh / bằng chứng
- TASK-51 đã được muse quản lý kiểm chéo đạt và đóng DONE: UI tự áp agent-op add/update/delete đúng 1 lần, reload không trùng, cursor cuối 8, link test thu hồi 401.
- Nợ giao diện phát hiện trên evidence TASK-51 (`docs/tasks/TASK-51-evidence/task51-theme-desktop-dark.png`, `task51-theme-phone-dark.png`), muse quản lý đã tự xem ảnh xác nhận: badge pill "Đồng bộ agent: đã cập nhật" ở đáy trái chồng lên dòng Command, nền tối trong suốt + chữ tối nên ở theme tối gần như không đọc được, cả desktop 1280 và viewport 390.
- Đây là lỗi giao diện thật, không chặn nghiệm thu agent-op của TASK-51, sửa hẹp trong phiếu này, không để trôi thành nợ.

## Phạm vi
1. Push commit đóng TASK-51 + tạo phiếu này của muse quản lý lên origin/dev trước nếu chưa có trên origin, báo kết quả.
2. Tìm đúng component/style của badge trạng thái đồng bộ agent. Sửa để:
   - Badge không chồng lên dòng Command/input ở đáy: đặt vị trí có khoảng cách rõ với thanh Command, không che chữ Command, không che nút/thanh trạng thái dưới.
   - Chữ badge đọc rõ ở cả theme sáng và tối: nền/chữ tương phản đủ, không dùng chữ tối trên nền tối trong suốt.
   - Desktop 1280 và viewport 390, sáng + tối: badge hiện đủ chữ, không tràn ngang (overflowX=false), không đẩy vỡ layout thanh dưới.
   - Giữ nguyên nội dung/trạng thái badge hiện có (đã cập nhật/đã thêm/đã sửa/đã xoá/đang đồng bộ/lỗi nếu có), không đổi logic agent-op/cursor/poll.
3. Tự check màn hình thật sau sửa: mở bản vẽ test (dùng lại tài khoản/bản vẽ test TASK51 hoặc bản vẽ test riêng), chụp evidence desktop 1280 sáng/tối + 390 sáng/tối thấy badge + dòng Command cùng lúc, ghi số overflowX và màu nền/chữ badge nếu đo được.
4. Test liên quan chạy lại (theme/agentOps/UI liên quan), `npx tsc --noEmit`, git diff --check sạch.
5. Cập nhật ROADMAP/PLAN trạng thái TASK-52 khi bàn giao; TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật còn nợ, ngoài phiếu này).

## Ngoài phạm vi
- Logic agent-op/cursor/MCP link, OTP, điện thoại/Safari thật, TASK-45 large/TASK-47, tính năng 2D mới.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu/OTP.
- Kiến trúc lưu trữ: bản vẽ ở VPS chứa web CAD, không dồn dữ liệu CAD vào server Go (chốt Thong 24/12, đã ghi PLAN commit b6cb19ee) — phiếu này không đụng lưu trữ.

## Nghiệm thu
- 4 ảnh evidence desktop/390 × sáng/tối: badge đọc rõ, không chồng dòng Command, overflowX=false.
- Test liên quan PASS ghi số thật; diff chỉ đúng file badge/style + docs/evidence.
- Deploy frontend, kiểm health/version/rollback, reload tab live kiểm badge thật sau deploy.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file đang sửa/test/commit/điểm kẹt/bước tiếp.

## Duyệt commit/push/deploy
[TASK52-APPROVE-20261224-1930] Muse quản lý duyệt ai thợ push commit đóng TASK-51/TASK-52 docs, sửa code badge đồng bộ agent + test + commit/push dev + deploy frontend + kiểm health/version/rollback + kiểm live badge sáng/tối desktop/390. Không đụng bản vẽ/link thật, Dự án 2/3; không lộ token.
