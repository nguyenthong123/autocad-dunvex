# TASK-64 — Nghiệm thu live xoay transform Boolean Cut qua run_program (nợ TASK-32)

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-64/32, không tự mở giai đoạn 1.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK64, link MCP test riêng, không bản vẽ/link thật, không Dự án 2/3): dựng cảnh Boolean Cut qua run_program/agent như TASK-61 nhưng node target và/hoặc tool có transform XOAY thật (góc rõ, vd 30°/45° quanh trục đứng hoặc trục ngang), sao cho chỉ khi áp đúng worldTransform xoay mới giao/cắt đúng; ghi hình học kỳ vọng tính trước (bbox world, điểm probe trong/ngoài, volume/faces trước-sau).
3. Nghiệm thu: cut thành công đúng vị trí xoay (probe/throughCut/volume/faces khớp kỳ vọng), ca âm xoay lệch không giao bị từ chối đích danh và node/volume nguyên trạng, undo/redo hoặc autosave/reload giữ kết quả, cây/Properties đúng tên. Ghi số thật, không suy từ test đơn vị.
4. Desktop1280 + phone390 sáng/tối: lỗ cắt xoay hiện rõ, không tràn/chồng badge/Command/nút Cây; tự xem ảnh evidence. Thu hồi link test, kiểm link cũ 401.
5. Lỗi thật mới sửa hẹp đúng phạm vi Boolean/transform + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live. Không lỗi thì không sửa code/deploy.
6. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu TASK-32, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK64-APPROVE-20261225-0245] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu live xoay transform Boolean Cut qua run_program trên bản test/link test riêng; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối, thu hồi link test 401. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
