# TASK-63 — Nghiệm thu live toast Shell reject phone390 (nợ TASK-28)

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công. TASK-28 giữ WAITING_REVIEW. Không tự đóng TASK-63/28, không tự mở giai đoạn 1.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK63, không bản vẽ/link thật, không Dự án 2/3): dựng cảnh có node Shell (hoặc node thường làm target) rồi kích hoạt đúng đường người dùng/agent đã nghiệm thu ở TASK-58/61 để Shell bị từ chối đích danh cả hai ca: (a) chọn công cụ Shell (tool reject), (b) chọn node Shell làm target Boolean (target reject). Ghi nguyên văn toast/lỗi hiện ra, node/volume/cây nguyên trạng trước/sau.
3. Phone390 sáng + tối: toast hiện đủ chữ, đọc được, không bị cắt/tràn ngang, không chồng panel Subtract/Command/badge/nút Cây; toast tự hết hạn hoặc đóng được, sau đó thao tác tiếp được. Desktop1280 sáng/tối đối chiếu. Ghi số đo rect toast/overflow/overlap + tự xem ảnh evidence.
4. Lỗi thật mới sửa hẹp đúng phạm vi toast/panel + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live phone390/desktop sáng/tối. Không lỗi thì không sửa code/deploy.
5. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-63/28. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ), key AI thật. Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK63-APPROVE-20261225-0210] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live toast Shell reject phone390 trên bản test; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
