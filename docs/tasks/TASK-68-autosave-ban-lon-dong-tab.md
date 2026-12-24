# TASK-68 — Autosave bản vẽ lớn >60KB đóng tab giữa upload

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-68, không tự mở giai đoạn 1.

## Bằng chứng / giới hạn TASK-67
- TASK-67 DONE: poll 50ms + leading-edge save ngay + trailing throttle 1000ms + keepalive payload ≤60.000 byte; reload/đóng tab 121ms giữ node, test 31/31, deploy aa8a19de.
- Code đã đọc: storage.put ghi IndexedDB document + enqueue outbox (IndexedDB _outbox) trước upload; pagehide save trực tiếp bỏ throttle. Nhưng bản lớn >60KB không keepalive: đóng tab giữa serialize/IndexedDB/upload chưa chứng minh node cuối còn nguyên và outbox tự upload tiếp khi mở lại cùng profile. Serialize bản lớn chậm cũng có thể làm pagehide save không kịp ghi IndexedDB.
- Mở profile/máy khác trước khi upload xong thì server còn bản cũ — ghi nhận giới hạn, không hứa sửa trong phiếu này nếu cơ chế không cho phép.

## Việc làm
1. Push commit đóng/giao TASK-67/TASK-68 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tạo bản vẽ TEST riêng payload thật >60KB (ghi số node + byte payload PUT/serialize đo được; đủ lớn để keepalive=false, vd vài trăm–vài nghìn node, không làm treo máy). Lưu nền lên server, ghi nodeCount/serverVersion.
3. Ít nhất 2 chu kỳ: thêm/sửa node rồi đóng tab hoặc reload ngay <300ms kể từ khi node hiện (ghi elapsed thật), mở lại cùng profile đúng bản vẽ: node cuối còn nguyên, outbox tự flush, serverVersion tăng và fetch server chứa node cuối. Thêm 1 chu kỳ burst sửa liên tục trong cửa sổ throttle 1s rồi đóng tab ngay. Ghi thời gian serialize/IndexedDB/upload nếu đo được.
4. Mất node/upload không tiếp: sửa hẹp ít xâm lấn nhất (không save storm, không dirty không ghi, lỗi hiện rõ giữ dirty), test hồi quy, commit/push/deploy + kiểm lại live như trên. Không mất: không sửa code thừa, ghi số đo làm bằng chứng.
5. Evidence desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện xếp sau TASK-68: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

## Duyệt commit/push/deploy
[TASK68-APPROVE-20261225-0440] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu autosave bản lớn >60KB đóng tab/reload trên bản test, sửa hẹp kèm test hồi quy nếu mất dữ liệu, commit/push dev, deploy frontend CAD nếu có sửa code, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
