# TASK-45 — Trang cá nhân CAD, link MCP, logo DV, gọn trang chủ

Trạng thái: DONE — đóng phạm vi đã giao tại TASK-50 (24/12/2026), còn nợ kiểm thiết bị thật ghi cuối phiếu.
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

## BÀN GIAO DEPLOY (24/12/2026, ai thợ kiểm chéo + tự duyệt deploy theo chốt)
- Kiểm chéo: đọc git diff đủ 11 file sửa + 4 file mới (profileDialog.ts/css, profileMcp.mjs, profileMcp.test.mjs); sửa nhỏ biome optional-chain mcp-server/src/auth.mjs + header AGPL profileDialog.ts. Test thật node --test server/test/profileMcp.test.mjs mcp-server/test/server.test.mjs = 18/18 PASS; biome 7 file exit 0 (6 warnings cũ ngoài TASK-45); build production SKIP_TYPECHECK exit 0, dist 26M, bundle chunk chứa mcp-links/profile dialog, favicon DV. Build typecheck vẫn nợ 17 lỗi TS cũ ngoài TASK-45 (không báo PASS).
- Commit 67e4f9f8a7c041c141226dedb5f8be654f808c60 (20 file, gồm phiếu + 4 evidence), push origin dev 601427e7..67e4f9f8 exit 0, cây sạch.
- Deploy frontend FORCE_BUILD=1 scripts/deploy-vps.sh exit 0: release 20261224_074638_67e4f9f8, version.json/deploy-version.json khớp full SHA, storage recents 12 bản vẽ nguyên vẹn, LLM proxy 401 đúng kỳ vọng. Rollback target: 20261224_070411_3c4db058 (bash scripts/deploy-vps.sh --rollback), sau đó chạy lại scripts/deploy-mcp.sh.
- Relay: frontend deploy gỡ mcp-server/Caddy đúng dự kiến; chạy lại scripts/deploy-mcp.sh — health check trong script fail connect 443 ngay sau khi Caddy start (race), kiểm lại sau đó https://136.66.95.155.sslip.io/health = 200 {status:ok}, version.json = 67e4f9f8, home 200, favicon.svg DV live.
- Go live: /api/v1/cad/profile + /mcp-links + /mcp-links/verify không auth trả 401 đúng (unknown route 404) — Go 57198a1 đã deploy sau bàn giao trước.
- Test live tài khoản test mới task45livemy19je5f (mật khẩu/link không ghi): register 200, profile 200 khớp user, đổi mật khẩu 200 không lộ token Go, login mật khẩu cũ 401 / mới 200, tạo link read+write 201, list 2 link không lộ token, verify read 200 scope=read khớp user. Relay live qua bridge WS mô phỏng tab (Origin đúng domain, tài khoản test): cùng tài khoản tools write=get_document_state,batch_add_entities, read chỉ get_document_state; call write PASS tab same-account; read gọi write tool bị SCOPE_FORBIDDEN; chỉ có bridge tài khoản khác thì BROWSER_NOT_CONNECTED; thu hồi write link 200, verify sau thu hồi 401, MCP sau thu hồi 401; thu hồi nốt read link dọn sạch. Lần chạy đầu bridge 403 do script thiếu Origin, 2 link của tài khoản test lần đó hết hạn 1 ngày.
- Home/logo: evidence desktop/phone sáng/tối trước deploy (home-desktop-light, profile-desktop-light, profile-phone-dark, home-phone-light; overflow=false, DV, không cột Tài liệu gần đây/Hướng dẫn video) + favicon DV live sau deploy.
- CHƯA KIỂM: tab bridge trình duyệt thật ?bridge=remote đăng nhập tài khoản test trên màn hình thật (đã kiểm relay bằng WS client mô phỏng tab + unit test), điện thoại/Safari thật, favicon cache trình duyệt An, desktop/phone sáng/tối trên bản live sau deploy (evidence là bản trước deploy cùng code UI).

## RÀ ĐÓNG TASK-50 (24/12/2026) — DONE phạm vi đã giao
- Bằng chứng: commit `67e4f9f8`, release `20261224_074638_67e4f9f8`, test 18/18 PASS; TASK-49/50 kiểm tab thật tự nối bridge, Trang cá nhân/link MCP/copy/thu hồi 2 bước/agent bị chặn, logo DV và Home không cột video. Phần xoá Bản vẽ gần đây đã được TASK-48 khôi phục đúng hướng mới.
- Tồn đọng không xoá: điện thoại/Safari thật, favicon cache trình duyệt An, desktop/phone sáng/tối live đầy đủ.

