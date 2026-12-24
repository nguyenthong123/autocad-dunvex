# TASK-66 — Autosave/reload nhanh mất node vừa tạo (evidence TASK-65)

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-66, không tự mở giai đoạn 1.

## Bằng chứng lỗi (kiểm chéo TASK-65, 25/12/2026 đêm ICT)
- Evidence TASK-65 ba lượt live (before/after/drawer) cùng một bản test `TASK65-nut-cay-gizmo-test`: mỗi lượt `STATE initial nodeCount=0`, tạo TASK65-Hop-1/Hop-2 qua run_program `nodeCount=2`, lượt sau mở lại vẫn `nodeCount=0` — node vừa tạo không sống qua reload/mở lại. Drawer sau reload theo theme chỉ hiện root, chọn node chỉ chứng minh được ở lượt cùng phiên không reload.
- Code hiện tại: `packages/app/src/document.ts` autosave `setInterval` 60.000ms khi `isDirty()`; `packages/app/src/application.ts` `pagehide`/`visibilitychange` gọi async `saveAllDirtyDocuments()` — reload nhanh trong cửa sổ <60s, save async lúc pagehide không kịp hoàn tất nên thay đổi mất lặng lẽ. Đây là cửa sổ mất dữ liệu thật (agent vẽ xong người dùng reload/đóng tab nhanh là mất), không chỉ artifact test.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tái hiện trên bản vẽ TEST riêng: tạo node qua run_program/agent (và nếu được một node vẽ tay), reload trang ngay trong <5 giây (không chờ 60s, không bấm Lưu tay), mở lại đúng bản vẽ: ghi nodeCount/tên node trước/sau, serverVersion. Lặp ca đóng/mở lại tab nếu script làm được.
3. Sửa hẹp đúng phạm vi autosave: thay đổi phải được lưu bền sớm (vd debounce ngắn sau thay đổi/history, hoặc save đồng bộ hoá được lúc pagehide bằng cơ chế bền như sendBeacon/keepalive/IndexedDB transaction hoàn tất được) — chọn cách ít xâm lấn nhất, không đổi logic vẽ/Boolean/cây, không dồn dữ liệu CAD vào server Go. Không làm save storm: gộp thay đổi liên tục, không lưu khi không dirty, lỗi save phải hiện rõ không nuốt lặng lẽ.
4. Thêm/cập nhật test hồi quy: dirty -> save được kích hoạt trong cửa sổ ngắn/pagehide; không dirty -> không save thừa.
5. Nghiệm thu live sau deploy trên bản test: tạo node -> reload ngay <5s -> node còn nguyên (nodeCount/tên/serverVersion khớp), lặp ít nhất 2 lần; desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Commit/push/deploy frontend CAD + health/version/rollback + kiểm lại live sau deploy. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện riêng đã ghi PLAN: header drawer cây phone390 chữ "Cây đối tượng bản vẽ" chồng nhãn "[ Khối đặc & Khung dây ]" (evidence TASK-65 drawer/selected) — không sửa trong phiếu này trừ khi cùng một file/dòng và ghi rõ.

## Duyệt commit/push/deploy
[TASK66-APPROVE-20261225-0345] Muse quản lý duyệt ai thợ main push commit đóng/giao, sửa hẹp autosave/reload mất node kèm test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối trên bản test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
