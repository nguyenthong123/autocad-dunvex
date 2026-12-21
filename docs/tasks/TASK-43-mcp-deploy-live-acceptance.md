# TASK-43 — Commit/push, deploy sửa MCP và nghiệm thu live bằng bản vẽ test

> Trạng thái: `[ ] TODO` — anh duyệt 2026-12-21 ~07:54 ICT. Làm xong ghi `BÀN GIAO DEPLOY`, chuyển `[?] WAITING_REVIEW`, dừng CHỜ REVIEW.

## Căn cứ

- TASK-42 đã bàn giao và AI Quản lý audit đạt phần kiểm được: MCP test tự chạy lại 13/13 PASS; sửa `BROWSER_NOT_CONNECTED` + lọc stack; diff 5 file modified + TASK-42 untracked.
- Live trước TASK-43: `https://136.66.95.155.sslip.io/health` ok, version `6f22630e` (2026-11-23), chưa có bản sửa TASK-42.
- Nhánh `dev` ahead `origin/dev` 4 commit MCP/bridge. Anh đã duyệt commit/push, deploy sửa MCP và nghiệm thu live bằng bản vẽ test.

## Phạm vi được duyệt

1. Kiểm lại diff TASK-42, chạy MCP test + test AI liên quan; commit đúng các file TASK-42 (README-MCP, ROADMAP, TASK-20 note, mcp-server code/test, TASK-42, TASK-43) theo format commit của repo. Không cuốn file khác, không commit `.env`/secret/evidence chứa dữ liệu thật.
2. Push nhánh `dev` lên `origin` (gồm 4 commit ahead + commit TASK-42/43). Ghi SHA trước/sau và xác nhận remote khớp.
3. Deploy riêng MCP relay bằng `scripts/deploy-mcp.sh` theo đúng script; chỉ target `mcp-server` + `caddy`, không restart app CAD/storage-api, không deploy frontend nếu không cần. Nếu script chặn vì điều kiện an toàn, dừng và báo nguyên văn blocker, không tự绕.
4. Sau deploy kiểm live không khóa: `/health`, `/version.json`, `GET /mcp` 405, `POST /mcp` không khóa/khóa sai 401 không stack/secret. Kiểm mã `BROWSER_NOT_CONNECTED` khi chắc chắn không có tab test đang nối; nếu có tab thật của người khác đang nối thì không gửi lệnh ghi và ghi rõ chưa kiểm được an toàn.
5. Nghiệm thu đầu-cuối bằng tài khoản/bản vẽ TEST riêng, không đụng bản vẽ thật:
   - Được dùng khóa MCP hiện có ngay trên Mac/VPS qua file cấu hình bí mật để gọi API, nhưng tuyệt đối không in/ghi khóa, token, session, cookie hay nội dung `.env` vào terminal log, phiếu, evidence hoặc chat. Ưu tiên script tạm đọc khóa trong bộ nhớ và xóa sau khi xong; không để khóa trong lịch sử shell.
   - Mở app live với `?bridge=remote` bằng tài khoản test/bản vẽ test trống. Nếu không có tài khoản test đăng nhập sẵn và không tạo được an toàn, dừng phần e2e, ghi blocker cụ thể; không dùng bản vẽ thật để thay thế.
   - Khóa read: list/call tool đọc đạt; gọi tool ghi bị chặn `SCOPE_FORBIDDEN`.
   - Khóa write: đọc trạng thái; `new_document` đúng guard pristine; thêm rectangle + dimension; đọc lại node/trạng thái khớp kích thước; screenshot viewport; export DXF/PDF nhỏ nếu tool quảng bá; xóa node test thiếu `confirm:true` bị chặn, có confirm mới xóa đúng node test.
   - Kiểm tab mới nhất/fallback chỉ bằng tab test; đóng tab test xong kiểm lại `BROWSER_NOT_CONNECTED`.
   - Evidence chỉ gồm kết quả/mã lỗi/kích thước/số node/ảnh bản vẽ test; che mọi định danh tài khoản nếu có.
6. Cập nhật ROADMAP/TASK-42/TASK-43 đúng trạng thái thật: phần nào đã deploy/đã kiểm live, phần nào còn CHƯA KIỂM. Không đóng TASK-20, không tuyên bố gia cố bảo mật đã xong.

## Ngoài phạm vi

- Không xoay khóa, không đổi mô hình gắn tài khoản/tab, không thêm audit log/rate-limit trong phiếu này.
- Không sửa frontend/schema/documentVersion, không xử lý TASK khác, không xóa/sửa bản vẽ thật.
- Nếu deploy hoặc e2e phát hiện lỗi mới: ghi tái hiện + bằng chứng, sửa hẹp nếu thuộc relay TASK-42 và test hồi quy; lỗi ngoài phạm vi thì dừng báo Quản lý, không tự mở rộng.

## Bàn giao bắt buộc

- Ghi `BÀN GIAO DEPLOY` cuối file: commit/push SHA, deploy thời gian + health/version, test đã chạy, checklist e2e đạt/chưa kiểm từng mục, rollback (commit/container trước), rủi ro còn lại.
- Tự check màn hình thật của bản vẽ test, nhắn bàn giao AI Quản lý, dừng `CHỜ REVIEW`.
