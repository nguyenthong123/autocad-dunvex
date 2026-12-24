# TASK-65 — Sửa nút Cây phone390 đè gizmo trục (evidence TASK-64)

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-65, không tự mở giai đoạn 1.

## Bằng chứng lỗi
- Evidence TASK-64 `docs/tasks/TASK-64-evidence/task64-phone390-dark-after-cut.png` + `task64-phone390-light-after-cut.png`: pill nút Cây ở mép phải phone390 đè nhãn Y của gizmo góc phải trên, chữ "Cây" bị che một phần (chỉ còn "ây" rõ), khó đọc/bấm nhầm. Bàn giao TASK-64 đã ghi nhận; muse quản lý tự xem xác nhận sáng + tối đều dính.
- TASK-62 evidence nút Cây rõ vì cảnh/gizmo khác vị trí; lỗi chỉ lộ khi gizmo ở góc phải trên cùng vùng nút.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tái hiện trên bản vẽ TEST riêng phone390 sáng/tối: nút Cây và gizmo trục không đè nhau, chữ Cây đủ, bấm mở/đóng drawer cây được, chọn node trong drawer hiện Properties đúng.
3. Sửa hẹp đúng phạm vi vị trí nút Cây phone (CSS/editor) — dời nút hoặc chừa vùng gizmo, không đổi logic cây/drawer/Boolean; thêm/cập nhật test hồi quy vị trí nếu có test sẵn. Desktop1280 sidebar cây không đổi.
4. Desktop1280 + phone390 sáng/tối: tự xem ảnh evidence, overflowX=false, badge/Command không chồng, nút Cây đủ chữ không đè gizmo/toast/panel.
5. Commit/push/deploy frontend CAD + health/version/rollback + kiểm lại live sau deploy (evidence after). Lỗi không tái hiện được thì ghi số đo/ảnh chứng minh, không sửa code/deploy.
6. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK65-APPROVE-20261225-0310] Muse quản lý duyệt ai thợ main push commit đóng/giao, sửa hẹp vị trí nút Cây phone390 đè gizmo kèm test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối trên bản test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
