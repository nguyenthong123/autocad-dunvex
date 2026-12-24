# TASK-62 — Nghiệm thu live kéo-thả cây + panel cây phone390 (nợ TASK-17)

Trạng thái: DONE — muse quản lý kiểm chéo đạt 25/12/2026 đêm (diff đúng phạm vi panel cây, tự xem evidence phone390 sáng/tối drawer 10 node + desktop1280, live-log khớp drag/undo/redo/autosave version15, tự chạy editorSidebarSplit 6/6). TASK-17 giữ WAITING_REVIEW: điện thoại/Safari/tap thật, touch drag phone, bản vẽ thật CHƯA KIỂM.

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

## BÀN GIAO (25/12/2026 đêm) — CHỜ REVIEW

Trạng thái: WAITING_REVIEW / CHỜ REVIEW. Không tự đóng TASK-62/17.

### Kết quả từng mục
- Push đầu: `0dfcfb89` lên origin/dev EXIT 0, HEAD=origin/dev, cây sạch trước thi công.
- Bản vẽ TEST `TASK62-keo-tha-cay` (10 node: folder Cha/Con/Dich + 6 node lá Lam-1/2/3, Tuong, Nano, Leaf-6): kéo-thả HTML5 thật trên UI cây PASS — Lam-1 Con→Dich đúng thứ tự/indent, kéo Cha vào Con và Cha vào chính Cha bị chặn cây nguyên trạng, Lam-2 kéo ra root `TASK62-keo-tha-cay` được, undo Lam-2 về Con, redo về root, Ctrl+S/autosave + reload giữ cấu trúc. Lượt after cuối server version 14→15, nodeCount 10 không mất/trùng, parents cuối Lam-1=Dich, Lam-2=root, Lam-3=Con, Leaf-6=Dich.
- Lỗi thật before: phone390 sáng/tối panel cây `display:none`, không nút mở cây, visibleTaskLabels=[], chọn node trong panel không được (bodyHasLam1Property=false); overflowX=false, badge không chồng Command theo rect/ảnh.
- Sửa hẹp `ca1cb92b` (editor.ts nút `Cây` aria-expanded + editor.module.css drawer `min(320px,85vw)` + bỏ `display:none` projectView phone; test editorSidebarSplit thêm ca toggle): test editor/tree/projectView 45/45 PASS, Biome 4 file, tsc sạch. Deploy live 01:32:40 ICT version `ca1cb92b`, rollback `aaad77e7`.
- Lỗi overlap phát hiện khi tự xem ảnh after ca1: nút Cây ở y=159 bị gizmo trục X/Y/Z che một phần chữ. Sửa hẹp `ba0d5eaf` hạ nút `top:8px→64px` (editor.module.css 1 dòng) + evidence after, push origin/dev, deploy live 01:54:44 ICT version `ba0d5eaf`, rollback `ca1cb92b`.
- Sau mỗi deploy frontend, HTTPS/Caddy+MCP bị cuốn mất (health sslip.io không connect, HTTP IP vẫn 200 đúng version); đã chạy `scripts/deploy-mcp.sh` khôi phục mcp-server + Caddy, health `{"status":"ok","version":"1.0.0"}` 200 trở lại. Lần khôi phục sau ca1 health-check trong script chạy trước khi Caddy kịp lên nên script báo fail, kiểm lại ngay sau đó health/version 200 khớp.
- Kiểm live after `ba0d5eaf` (evidence 02:01 ICT, log `TASK-62-evidence/live-log-after.txt`, health 200, version tip/code `ba0d5eaf`):
  - Phone390 sáng + tối PASS: nút Cây 56×36 tại (326,215) rõ chữ, không còn bị gizmo che (tự xem ảnh phone-light + phone-dark-panel-open); bấm mở drawer 320×324 tại (0,161), aria-expanded false→true, hiện đủ 10 node; chọn TASK62-Lam-1 trong panel hiện Properties đúng tên (bodyHasLam1Property=true cả sáng/tối); bấm đóng aria-expanded→false, drawer ẩn lại.
  - Overflow/overlap PASS: phone390 + desktop1280 sáng/tối overflowX=false, scrollW đúng viewport (390/1280), badgeCommandOverlap=false (badge bottom 808, Command top 820, gap 12px phone; desktop badge bottom 864, Command top 876, gap 12px).
  - Desktop1280 sáng/tối PASS: sidebar 360×354 hiện đủ 10 node, nút Cây `display:none` đúng desktop, không tràn/chồng.
- Evidence: `docs/tasks/TASK-62-evidence/` before/after desktop initial/after-drags/reload/home, desktop light/dark, phone light/dark + panel-open, `live-log-before.txt`, `live-log-after.txt`.

### CHƯA KIỂM
- Điện thoại/Safari thật, tap/chuột thật trên máy An, bản vẽ thật — CHƯA KIỂM. Kéo-thả trên phone390 (touch drag) chưa kiểm; nghiệm thu kéo-thả bằng sự kiện HTML5 trên desktop1280.
- TASK-17 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo TASK-62; không tự đóng TASK-62/17, không tự mở giai đoạn 1.
