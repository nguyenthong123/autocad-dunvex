# TASK-67 — Khép cửa sổ autosave tức thì <600ms / đóng tab

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-67, không tự mở giai đoạn 1.

## Bằng chứng / giới hạn TASK-66
- TASK-66 DONE: before tạo 2 node reload 1227ms mất còn 0; after poll history 200ms + debounce 600ms + max-wait 4s, reload 1229ms giữ 2 serverVersion 2, thêm node reload 1802ms giữ 3 serverVersion 3; test 11/11, deploy b3faf33a.
- Cửa sổ còn lại thật: thay đổi cuối chưa tới lượt poll/debounce (~600-800ms) mà reload/đóng tab ngay thì save chưa bắt đầu; pagehide async chưa chứng minh hoàn tất. Agent vẽ xong đóng/reload tức thì vẫn có thể mất thay đổi cuối lặng lẽ.

## Việc làm
1. Push commit đóng/giao TASK-66/TASK-67 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tái hiện trên bản vẽ TEST riêng: tạo node qua run_program/agent, reload hoặc đóng/mở lại tab ngay trong <300ms kể từ khi node hiện (ghi elapsed thật), mở lại đúng bản vẽ ghi nodeCount/tên/serverVersion. Ít nhất 2 chu kỳ; thêm node vẽ tay nếu script làm được.
3. Sửa hẹp autosave/pagehide ít xâm lấn nhất để thay đổi cuối bền qua reload/đóng tab tức thì (vd save ngay khi history đổi có gộp in-flight, rút poll/debounce, và/hoặc flush pagehide bằng cơ chế bền keepalive/sendBeacon/IndexedDB). Không save storm khi sửa liên tục: đo/ghi số lần save trong burst; không dirty không ghi; lỗi save hiện rõ, document giữ dirty. Không đổi logic vẽ/Boolean/cây, không dồn dữ liệu CAD vào server Go.
4. Test hồi quy timer thật: dirty -> save bắt đầu/hoàn tất trong cửa sổ ngắn đã chốt; burst gộp; undo về sạch không ghi thừa; lỗi storage hiện lỗi + giữ dirty; pagehide/close flush nếu cơ chế cho phép test.
5. Nghiệm thu live sau deploy bản test: tạo node -> reload/đóng-mở tab <300ms -> node còn nguyên ít nhất 2 lần (nodeCount/tên/serverVersion khớp), desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Commit/push/deploy frontend CAD + health/version/rollback + kiểm lại live. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện xếp sau: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

## Duyệt commit/push/deploy
[TASK67-APPROVE-20261225-0410] Muse quản lý duyệt ai thợ main push commit đóng/giao, sửa hẹp autosave tức thì/pagehide/đóng tab kèm test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối trên bản test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
