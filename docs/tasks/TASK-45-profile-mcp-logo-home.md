# TASK-45 — Trang cá nhân CAD, link MCP, logo DV, gọn trang chủ

Trạng thái: WAITING_REVIEW
Ngày: 24/12/2026

## Phạm vi
- Trang cá nhân: thông tin tài khoản, đổi mật khẩu, tạo/xem/thu hồi link MCP agent ngoài.
- Nối Go muse quản lý commit 57198a1 (chưa deploy): GET /api/v1/cad/profile; POST /api/v1/cad/auth/change-password; POST/GET /api/v1/cad/mcp-links; POST /api/v1/cad/mcp-links/{id}/revoke; GET /api/v1/cad/mcp-links/verify cho relay.
- Storage adapter giữ Go session mã hoá phía server, UI chỉ dùng CAD JWT; không lộ mật khẩu/token/link trong log/báo cáo. Link đầy đủ chỉ hiện một lần khi tạo.
- Relay verify link theo tài khoản + scope read/write; tab bridge phải cùng tài khoản với link; thu hồi có hiệu lực lần verify tiếp theo. Giữ global key cũ tương thích.
- Thay logo ớt đỏ bằng DV ở web CAD + favicon.
- Xoá cột Tài liệu gần đây và cột Hướng dẫn video chili3d ở trang chủ; kiểm layout desktop/phone.
- Test desktop/phone sáng/tối bằng tài khoản test; không đụng tài khoản thật.

## BÀN GIAO
CHỜ REVIEW — chưa commit/push/deploy phần code TASK-45 (file kế hoạch tối ưu commit/push riêng theo chỉ đạo).
- UI: packages/ui/src/auth/profileDialog.ts + profileDialog.module.css; nút Trang cá nhân ở home; thông tin tài khoản, đổi mật khẩu (validate, xoá ô sau khi xong), tạo link MCP hiện một lần + sao chép/ẩn, danh sách không hiện token, thu hồi có xác nhận.
- Storage: server/profileMcp.mjs + wiring storageServer.mjs. Go mode giữ Go session AES-256-GCM phía server, proxy đúng contract Go 57198a1, đổi mật khẩu cắt token Go mới khỏi response; phiên cũ thiếu Go session trả 409 RELOGIN_REQUIRED. Local mode cùng contract cho dev/test.
- Relay: mcp-server/src/auth.mjs + server.mjs + compose MCP_LINK_VERIFY_URL; link dvx_mcp_ verify mỗi request, scope read/write, chỉ điều khiển tab bridge cùng accountId; global key cũ giữ nguyên.
- Logo DV: home, ribbon (Dunvex CAD), public/favicon.svg; grep icon-chili trong packages/ui/src rỗng.
- Trang chủ: xoá cột Tài liệu gần đây + Hướng dẫn video chili3d và handler/fetch liên quan; home.ts còn khoảng 252 dòng.
- Test thật: node --test server/test/profileMcp.test.mjs mcp-server/test/server.test.mjs = 18/18 PASS (local profile/password, MCP create/list/verify/revoke, Go proxy mã hoá + strip token, RELOGIN_REQUIRED, relay chặn tab khác tài khoản + thu hồi 401). Biome 6 file chính exit 0.
- Build: NODE_ENV=production SKIP_TYPECHECK=true rspack + build-plugins exit 0, dist 26M. Build có typecheck vẫn fail 17 lỗi TS cũ ngoài file TASK-45 (AI kernel/app test/three/materials/geometry) — không báo build typecheck PASS.
- Evidence tài khoản test task45test (mật khẩu/link không ghi): docs/tasks/TASK-45-evidence/home-desktop-light.png, profile-desktop-light.png, profile-phone-dark.png, home-phone-light.png. Desktop 1280 + phone 390 overflow=false, hasDV=true, hasVideo=false; profile sáng/tối đọc rõ, không lộ mật khẩu/token.
- CHƯA KIỂM: Go 57198a1 chưa deploy nên profile/đổi mật khẩu/link trên Go live chưa kiểm; relay/tab bridge production + điện thoại/Safari thật + favicon cache trình duyệt An chưa kiểm.

