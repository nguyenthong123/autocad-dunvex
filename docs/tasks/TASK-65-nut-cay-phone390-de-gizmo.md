# TASK-65 — Sửa nút Cây phone390 đè gizmo trục (evidence TASK-64)

Trạng thái: DONE — muse quản lý kiểm chéo đạt 25/12/2026 đêm ICT, đóng TASK-65, giao TASK-66 autosave/reload mất node. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-65, không tự mở giai đoạn 1.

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

## BÀN GIAO TASK-65 — CHỜ REVIEW (25/12/2026 đêm ICT)
- Push bước đầu: HEAD 11d10646317ae2a3fdc29c3dfcf6e582c7a7262c push origin/dev EXIT 0 (a5d90e8a..11d10646), HEAD=origin/dev, cây sạch trước thi công.
- Tái hiện before trên bản test TASK65-nut-cay-gizmo-test (tài khoản test, link MCP test riêng đã thu hồi, POST sau thu hồi 401), live ba0d5eaf: phone390 sáng + tối nút Cây 56x36 tại (326,215), gizmo 100x103 tại (270,171), overlapBtnGizmo=true, gapBtnBelowGizmo=-59, overflowX=false; tự xem ảnh before sáng/tối bóng Y che chữ C, chỉ còn "ây".
- Sửa hẹp commit ccd0044f89abb5922c764d7d3d4c449af90c3f4f (push origin/dev EXIT 0, 11d10646..ccd0044f): packages/ui/src/editor.module.css media phone .mobileTreeToggle top 64px -> 132px (dưới gizmo top20 + canvas100, kèm comment), không đổi logic cây/drawer/Boolean, desktop sidebar không đổi. Test hồi quy packages/ui/test/editorSidebarSplit.test.ts thêm ca hình học đọc top nút từ CSS phone + top/size gizmo từ viewGizmo.ts, assert nút >= gizmoBottom+8: editorSidebarSplit 7/7 PASS; trả tạm top64 test FAIL đúng (expected 64 >= 128, EXIT 1) rồi khôi phục 132; Biome 2 file + git diff --check EXIT 0. Đã đọc git diff từng file: đúng 2 file, 27 thêm/1 bớt.
- Deploy frontend FORCE_BUILD=1 scripts/deploy-vps.sh EXIT 0: release 20261224_201306_ccd0044f, rollback 20261224_185445_ba0d5eaf, hậu kiểm version/deploy-version khớp full SHA ccd0044f, JS 200, recents nguyên vẹn, LLM proxy 401 đúng kỳ vọng. Sau deploy Caddy/MCP bị gỡ như TASK-62; chạy scripts/deploy-mcp.sh khôi phục mcp-server + Caddy (health-check trong script chạy trước khi Caddy lên nên script EXIT 1, kiểm lại ngay health 200 6/6 lần), live /health 200 {"status":"ok"}, /version.json codeShort ccd0044f.
- Kiểm live after ccd0044f: desktop1280 sáng + tối sidebar cây hiện, nút Cây display:none đúng desktop, gizmo (1160,167) 100x103, overflowX=false scrollW=1280, badge Đồng bộ agent (12,744) 184x33 không chồng Command (8,795), tự xem ảnh desktop sáng/tối. Phone390 sáng + tối nút Cây 56x36 tại (326,283), gizmo (270,171) 100x103 bottom274, gapBtnBelowGizmo=9, overlapBtnGizmo=false, overlapBtnBadge=false, overlapBtnCommand=false, overlapBadgeCommand=false, overflowX=false scrollW=clientW=390; tự xem ảnh after sáng/tối chữ Cây đủ, nhãn Y gizmo rõ, không đè badge/Command.
- Drawer: phone390 sáng/tối bấm nút Cây aria-expanded false->true mở drawer, bấm lại ->false đóng (live-log-after). Chọn node kiểm ở lượt drawer cùng phiên (live-log-drawer.txt): tạo TASK65-Hop-1/Hop-2 trên desktop rồi thu phone390 không reload, mở drawer hiện đủ Hop-1/Hop-2, click TASK65-Hop-1 hiện Properties đúng tên (bodyHasHop1=true, ảnh after-selected), đóng drawer aria-expanded->false. Ghi rõ: lượt after reload theo theme drawer chỉ hiện root vì node agent chưa autosave lên server khi reload; chọn node đã chứng minh ở lượt cùng phiên. Link test các lượt đã thu hồi, link sót của lượt bị dừng cũng thu hồi 200, POST /mcp sau thu hồi 401.
- Evidence docs/tasks/TASK-65-evidence/: live-log-before.txt, live-log-after.txt, live-log-drawer.txt + 10 PNG (phone390 before sáng/tối, desktop1280 after sáng/tối, phone390 after sáng/tối, drawer sáng/tối, selected sáng/tối).
- CHƯA KIỂM: điện thoại/Safari thật, tap thật, bản vẽ/link thật, Dự án 2/3, server Go. Dừng CHỜ REVIEW, không tự đóng TASK-65, không tự mở giai đoạn 1.

## KIỂM CHÉO TASK-65 — DONE (muse quản lý, 25/12/2026 đêm ICT)
- Mac HEAD=origin/dev=b7066e23, cây sạch. Diff code ccd0044f đúng 2 file (editor.module.css top nút Cây phone 64->132px + test hình học editorSidebarSplit, 27+/1-), docs b7066e23 chỉ ROADMAP/PLAN/phiếu/evidence 3 log+10 PNG.
- Tự xem evidence: before phone390 sáng/tối bóng Y gizmo che chữ C chỉ còn "ây"; after sáng/tối nút Cây đủ chữ dưới gizmo, nhãn Y rõ, badge không chồng Command; desktop1280 sáng sidebar cây như cũ nút ẩn; drawer tối selected đủ Hop-1/Hop-2, Properties TASK65-Hop-1 đúng. Lưu ý ảnh light after-selected trùng hệt light after-drawer (md5 giống nhau, drawer root không node) — chọn node chứng minh bằng ảnh/log lượt drawer tối cùng phiên.
- Live-log khớp: before nút (326,215) 56x36 gizmo (270,171) 100x103 overlap=true gap-59; after phone390 sáng/tối nút (326,283) gap dưới gizmo 9px overlap gizmo/badge/Command=false overflowX=false scrollW=390, drawer aria-expanded false->true->false; desktop overflowX=false scrollW=1280. Tự chạy lại editorSidebarSplit 7/7 PASS. Dist version ccd0044f, health/version 200 trong live-log after/drawer.
- Kết luận lưu ý reload: LỖI THẬT cửa sổ mất dữ liệu, không chỉ artifact. Ba lượt live initial nodeCount=0 -> tạo 2 node -> lượt sau lại 0. Autosave document.ts chạy mỗi 60s khi dirty, pagehide/visibilitychange save async không kịp khi reload nhanh <60s nên node agent vừa tạo mất lặng lẽ. Giao sửa hẹp TASK-66 duyệt [TASK66-APPROVE-20261225-0345].
- Nợ giao diện riêng: header drawer cây phone390 chữ "Cây đối tượng bản vẽ" chồng nhãn "[ Khối đặc & Khung dây ]" (ảnh drawer/selected sáng+tối), badge chồng dòng Vật liệu trong Properties khi drawer mở — ghi PLAN, phiếu hẹp sau TASK-66.
- CHƯA KIỂM: điện thoại/Safari thật, tap thật, bản vẽ thật.
