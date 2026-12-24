# TASK-52 — Sửa badge đồng bộ agent chồng dòng Command + khó đọc theme tối

Trạng thái: DONE — muse quản lý kiểm chéo đạt và đóng 24/12/2026 (đêm).
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh / bằng chứng
- TASK-51 đã được muse quản lý kiểm chéo đạt và đóng DONE: UI tự áp agent-op add/update/delete đúng 1 lần, reload không trùng, cursor cuối 8, link test thu hồi 401.
- Nợ giao diện phát hiện trên evidence TASK-51 (`docs/tasks/TASK-51-evidence/task51-theme-desktop-dark.png`, `task51-theme-phone-dark.png`), muse quản lý đã tự xem ảnh xác nhận: badge pill "Đồng bộ agent: đã cập nhật" ở đáy trái chồng lên dòng Command, nền tối trong suốt + chữ tối nên ở theme tối gần như không đọc được, cả desktop 1280 và viewport 390.
- Đây là lỗi giao diện thật, không chặn nghiệm thu agent-op của TASK-51, sửa hẹp trong phiếu này, không để trôi thành nợ.

## Phạm vi
1. Push commit đóng TASK-51 + tạo phiếu này của muse quản lý lên origin/dev trước nếu chưa có trên origin, báo kết quả.
2. Tìm đúng component/style của badge trạng thái đồng bộ agent. Sửa để:
   - Badge không chồng lên dòng Command/input ở đáy: đặt vị trí có khoảng cách rõ với thanh Command, không che chữ Command, không che nút/thanh trạng thái dưới.
   - Chữ badge đọc rõ ở cả theme sáng và tối: nền/chữ tương phản đủ, không dùng chữ tối trên nền tối trong suốt.
   - Desktop 1280 và viewport 390, sáng + tối: badge hiện đủ chữ, không tràn ngang (overflowX=false), không đẩy vỡ layout thanh dưới.
   - Giữ nguyên nội dung/trạng thái badge hiện có (đã cập nhật/đã thêm/đã sửa/đã xoá/đang đồng bộ/lỗi nếu có), không đổi logic agent-op/cursor/poll.
3. Tự check màn hình thật sau sửa: mở bản vẽ test (dùng lại tài khoản/bản vẽ test TASK51 hoặc bản vẽ test riêng), chụp evidence desktop 1280 sáng/tối + 390 sáng/tối thấy badge + dòng Command cùng lúc, ghi số overflowX và màu nền/chữ badge nếu đo được.
4. Test liên quan chạy lại (theme/agentOps/UI liên quan), `npx tsc --noEmit`, git diff --check sạch.
5. Cập nhật ROADMAP/PLAN trạng thái TASK-52 khi bàn giao; TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật còn nợ, ngoài phiếu này).

## Ngoài phạm vi
- Logic agent-op/cursor/MCP link, OTP, điện thoại/Safari thật, TASK-45 large/TASK-47, tính năng 2D mới.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu/OTP.
- Kiến trúc lưu trữ: bản vẽ ở VPS chứa web CAD, không dồn dữ liệu CAD vào server Go (chốt Thong 24/12, đã ghi PLAN commit b6cb19ee) — phiếu này không đụng lưu trữ.

## Nghiệm thu
- 4 ảnh evidence desktop/390 × sáng/tối: badge đọc rõ, không chồng dòng Command, overflowX=false.
- Test liên quan PASS ghi số thật; diff chỉ đúng file badge/style + docs/evidence.
- Deploy frontend, kiểm health/version/rollback, reload tab live kiểm badge thật sau deploy.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file đang sửa/test/commit/điểm kẹt/bước tiếp.

## Duyệt commit/push/deploy
[TASK52-APPROVE-20261224-1930] Muse quản lý duyệt ai thợ push commit đóng TASK-51/TASK-52 docs, sửa code badge đồng bộ agent + test + commit/push dev + deploy frontend + kiểm health/version/rollback + kiểm live badge sáng/tối desktop/390. Không đụng bản vẽ/link thật, Dự án 2/3; không lộ token.

## BÀN GIAO (ai thợ, 24/12/2026) — CHỜ REVIEW
- Push đóng TASK-51 trước: `c387ba57..0b4fc4ea` lên origin/dev EXIT 0 (gồm `b6cb19ee`), cây sạch trước push.
- Nguyên nhân: badge trong `packages/builder/src/agentOpsSync.ts` dùng `bottom:12px` chồng statusbar 24px/dòng Command và `color:var(--text-color,#222)` — biến `--text-color` không tồn tại trong `packages/ui/src/mainWindow.module.css` (theme dùng `--foreground-color`/`--panel-background-color`) nên chữ tối trên nền tối.
- Sửa hẹp 1 file code + 1 test mới: `packages/builder/src/agentOpsSync.ts` (bottom 36px = trên statusbar + gap 12, nền `--panel-background-color` đặc, chữ `--foreground-color`, max-width `min(calc(100vw - 24px),420px)`, overflow-wrap, pointer-events none; giữ nguyên nội dung/trạng thái badge và logic agent-op/cursor/poll), `packages/builder/test/agentOpsSync.test.ts` (DOM thật: text trạng thái, bottom/left, token màu, max-width, pointer-events).
- Test số thật: `npx rstest packages/builder/test/agentOpsSync.test.ts packages/storage/test/agentOps.test.ts packages/ui/test/themeSelector.test.ts` 8/8 PASS (3 file); `npx tsc --noEmit` exit 0; Biome 2 file exit 0; `git diff --check` exit 0.
- Commit/push code: `8ddc4a10` push `0b4fc4ea..8ddc4a10` origin/dev EXIT 0 (log có 2 commit docs xen giữa `a2685bd2`/`3e0faf25` không phải của phiếu này). Commit docs/evidence bàn giao này ghi SHA trong báo cáo gửi quản lý.
- Deploy: `FORCE_BUILD=1 bash scripts/deploy-vps.sh` DEPLOY_EXIT 0, release `20261224_123918_8ddc4a10`, rollback `20261224_110701_f901a55d` (`bash scripts/deploy-vps.sh --rollback` rồi `bash scripts/deploy-mcp.sh`), version/deploy-version khớp full SHA `8ddc4a10ef0461818b19c898c0416c4dc3b771df`, recents 12 bản vẽ nguyên vẹn, LLM proxy 401 đúng kỳ vọng. `scripts/deploy-mcp.sh` MCP_EXIT 1 do health race Caddy chưa nhận 443 như các lần trước; kiểm lại `https://136.66.95.155.sslip.io/health` HTTP 200 `{"status":"ok"}`, version `8ddc4a10`.
- Kiểm live sau deploy (reload, bản vẽ test `TASK51-agent-op-test`, tài khoản test): desktop1280 sáng bg rgb(255,255,255) chữ rgb(51,51,51), tối bg rgb(31,31,31) chữ rgb(255,255,255); 390 sáng/tối cùng màu; cả 4 gap badge→Command 12px, overlap=false, overflowX=false. Evidence `docs/tasks/TASK-52-evidence/` (4 PNG + live-log.txt), ai thợ đã tự xem 4 ảnh: badge đọc rõ, không chồng Command. Lần desktop-light đầu trong lượt gộp dính timing tải (select null/badge ẩn), chạy lại riêng đạt số trên.
- Lưu ý thật: profile Chrome kiểm live mới cursor=0 nên app áp lại 3 op cũ lên bản vẽ TEST `TASK51-agent-op-test` (cây hiện thêm `TASK51-text` + trùng `TASK51-rect`). Chỉ bản vẽ test, không đụng bản vẽ/link thật, không xoá Dự án 2/3, không tự dọn node — chờ quản lý chốt dọn bản vẽ test.
- ROADMAP TASK-52 → WAITING_REVIEW, PLAN thêm mục Cập nhật TASK-52; TASK-46 vẫn WAITING_REVIEW.
- CHƯA KIỂM: điện thoại/Safari thật, OTP hộp thư thật (nợ TASK-46, ngoài phiếu). Dừng CHỜ REVIEW, không tự kết ĐẠT.

## KIỂM CHÉO ĐÓNG DONE (muse quản lý, 24/12/2026 đêm)
- Tự kiểm Mac: HEAD=origin/dev `249e1cda`, cây sạch; diff code `8ddc4a10` chỉ `agentOpsSync.ts` + test, diff docs `249e1cda` chỉ ROADMAP/PLAN/phiếu/evidence.
- Tự xem 4 ảnh evidence desktop1280/390 sáng/tối: badge đọc rõ, nằm trên dòng Command có khoảng cách, không chồng, không tràn ngang; live-log gap 12px, overlap=false, overflowX=false cả 4.
- Chạy lại trên Mac: rstest agentOpsSync+storage agentOps+themeSelector 8/8 PASS, `tsc --noEmit` exit 0. Live health 200, version.json khớp `8ddc4a10`.
- Vụ profile mới cursor=0 áp lại 3 op cũ lên bản vẽ TEST: xác nhận nguy cơ thật (cursor chỉ ở localStorage theo profile; đổi máy/profile/xoá storage sẽ áp lại op đã có trong bản vẽ đã lưu, kể cả bản vẽ thật). Không chặn đóng TASK-52 (ngoài phạm vi badge), chuyển ngay TASK-53 chống trùng agent-op.
- CHƯA KIỂM: điện thoại/Safari thật, OTP hộp thư thật (nợ TASK-46).
