# TASK-62 — Nghiệm thu live kéo-thả cây + panel cây phone390 (nợ TASK-17)

Trạng thái: ĐÃ GIAO — TASK-61 DONE sau kiểm chéo muse quản lý 25/12/2026 đêm, chờ ai thợ xác nhận nhận thi công. TASK-17 giữ WAITING_REVIEW: Home/cây/BOM/Array thật đã nghiệm thu live (TASK-56/60), còn nợ kéo-thả cây, panel cây trên phone390 (display:none chưa kết luận), điện thoại/Safari/chuột thật.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK62, không bản vẽ/link thật, không Dự án 2/3): dựng cấu trúc cây có folder Cha/Con + ít nhất 6 node lá. Kéo-thả thật bằng sự kiện chuột/HTML5 drag trên UI cây: (a) kéo node lá vào folder khác — parentId/cây hiển thị đổi đúng, node không mất/trùng; (b) kéo folder vào chính con của nó hoặc vào chính nó — phải bị chặn, cây nguyên trạng; (c) kéo ra ngoài thành node gốc nếu UI hỗ trợ, không hỗ trợ thì ghi rõ. Undo/redo sau kéo, autosave/reload giữ cấu trúc mới.
3. Panel cây phone390 sáng/tối: cây có mở/xem/chọn node được không, có bị display:none hay che mất viewport/Command/badge không; desktop1280 sáng/tối đối chiếu. Ghi số đo overflow/overlap + tự xem ảnh.
4. Lỗi thật mới sửa hẹp đúng phạm vi cây/panel + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live. Không lỗi thì không sửa code/deploy.
5. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-62/17. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK62-APPROVE-20261225-0105] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live kéo-thả cây + panel cây phone390 trên bản test; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
