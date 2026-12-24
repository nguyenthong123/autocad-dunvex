# TASK-69 — Autosave nhiều bản dirty cùng lúc khi đóng tab (pagehide tuần tự)

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-69, không tự mở giai đoạn 1.

## Bằng chứng / giới hạn TASK-68
- TASK-68 DONE: outbox enqueue bền IndexedDB trước upload nền, bản 160 hộp gzip ~68-71KB keepalive=false, burst chặt đóng tab 0ms giữ đủ node, test tự chạy lại 45/45, deploy fa6b3316.
- Code đã đọc: application.saveAllDirtyDocuments() lặp for + await document.save() tuần tự từng bản dirty khi pagehide/visibility hidden. Mỗi save serialize + ghi IndexedDB document + hàng _outbox (upload nền sau TASK-68). Nhiều bản lớn dirty cùng lúc: bản sau phải chờ bản trước serialize/ghi xong, đóng tab ngay có thể chưa kịp ghi bản sau — chưa chứng minh.
- Profile/máy khác mở trước flush thấy bản cũ: giới hạn cơ chế đã ghi nhận TASK-68 (outbox bền profile gốc, 409 park conflict), ngoài phạm vi phiếu này.

## Việc làm
1. Push commit đóng/giao TASK-68/TASK-69 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tạo ít nhất 2 bản vẽ TEST riêng payload lớn (gzip >60KB, keepalive=false, ghi node/byte từng bản), mở cả hai cùng lúc trong một tab/profile, lưu nền server, ghi nodeCount/serverVersion từng bản.
3. Sửa burst cả hai bản trong cửa sổ throttle 1s (node đánh dấu riêng từng bản), đóng tab ngay <300ms sau sửa cuối (ghi elapsed thật), mở lại cùng profile: cả hai bản node cuối còn nguyên local + outbox flush + serverVersion tăng + fetch server chứa node cuối từng bản. Ít nhất 2 chu kỳ.
4. Mất node bản sau/upload không tiếp: sửa hẹp ít xâm lấn nhất (vd snapshot/enqueue song song các bản dirty thay vì await tuần tự; không save storm, không dirty không ghi, lỗi hiện rõ giữ dirty, một runner upload giữ nguyên), test hồi quy thật, commit/push/deploy + kiểm lại live như trên. Không mất: không sửa code thừa, ghi số đo serialize/IndexedDB từng bản làm bằng chứng.
5. Evidence desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện xếp sau TASK-69: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

## Duyệt commit/push/deploy
[TASK69-APPROVE-20261225-0520] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu autosave nhiều bản dirty đóng tab trên bản test, sửa hẹp kèm test hồi quy nếu mất dữ liệu, commit/push dev, deploy frontend CAD nếu có sửa code, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
