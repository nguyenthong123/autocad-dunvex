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

## BÀN GIAO — CHỜ REVIEW (ai thợ main, 25/12/2026 đêm ICT)
- Push đầu: 1329deef lên origin/dev EXIT 0 (b7066e23..1329deef), cây sạch trước thi công, một đầu mối.
- Tái hiện (bản test riêng TASK66-autosave-reload-test, tài khoản TASK51, Chrome headless CDP profile TASK51, link MCP write riêng): initial nodeCount=0 serverVersion=1; run_program tạo TASK66-Hop-1/Hop-2 nodeCount=2; reload sau 1227ms (không chờ 60s, không Lưu tay) mở lại nodeCount=0, serverVersion vẫn 1. Node vẽ tay CHƯA KIỂM (chỉ run_program/agent).
- Nguyên nhân + sửa hẹp: packages/app/src/document.ts autosave setInterval 60.000ms; pagehide async không kịp; executeSavePass còn await navigator.storage.persist trước serialize+put. Sửa: poll history.revision 200ms, debounce 600ms sau thay đổi cuối (gộp burst, không save storm), max-wait 4000ms khi sửa liên tục, undo về trạng thái đã lưu hủy lịch, không dirty không save, lỗi autosave pub displayError (toast.document.saveFailed) + giữ dirty, void requestStoragePersistence() không chặn ghi. Không đổi logic vẽ/Boolean/cây, không đụng server Go/Dự án 2/3/bản vẽ-link thật. File document.ts 469 dòng.
- Test hồi quy thật (timer thật, Document/storage thật, không assert chuỗi): documentAutosave.test.ts 11/11 PASS gồm 4 test TASK-66 (dirty->save <4s không bấm Lưu; không dirty + undo về sạch -> 0 lần ghi; burst 3 sửa cách 300ms -> đúng 1 save; storage lỗi -> displayError chứa lỗi + vẫn dirty). Chạy cùng test trên code cũ (stash document.ts): 3 fail/8 pass EXIT 1. Biome 2 file EXIT 0 (warning cũ).
- Commit/push: b3faf33a "TASK-66 autosave debounce ngan chong mat node khi reload nhanh" (document.ts + test + evidence before), push origin/dev EXIT 0 (1329deef..b3faf33a).
- Deploy: FORCE_BUILD=1 bash scripts/deploy-vps.sh EXIT 0, release 20261224_205343_b3faf33a, rollback target 20261224_201306_ccd0044f, version.json/deploy-version.json khớp b3faf33aa43ead3b93ede7817f19c25b027f1fe9. Deploy frontend gỡ relay/Caddy nên chạy bash scripts/deploy-mcp.sh: EXIT 1 do health race 443 (curl couldn't connect ngay khi Caddy vừa start); kiểm lại sau đó GET /health 200 {"status":"ok"} và /version.json tipSha b3faf33a.
- Nghiệm thu live after (cùng bản test): chu kỳ 1 tạo Hop-1/Hop-2 nodeCount=2, reload sau 1229ms mở lại nodeCount=2 đúng tên, serverVersion 1->2; chu kỳ 2 thêm Hop-3 nodeCount=3, reload sau 1802ms mở lại nodeCount=3 đúng tên, serverVersion 2->3. Desktop1280 + phone390 sáng/tối: overflowX=false, overlap badge/Command=false (phone thêm overlap nút Cây/gizmo/badge/Command=false), tự mở xem 4 ảnh after sáng/tối khác nhau thật, cây hiện Hop-1/2/3 + khối rõ. Thu hồi link test REVOKE 200, POST /mcp sau thu hồi 401.
- Evidence: docs/tasks/TASK-66-evidence/ (live-log-before.txt, live-log-after.txt, task66-desktop1280-dark-before.png, task66-desktop1280-dark/light-after.png, task66-phone390-dark/light-after.png). Đã quét log không token/mật khẩu (chỉ hasToken true/false).
- ROADMAP.md + docs/tasks/PLAN-AUTOCAD-PARITY-ROADMAP.md đã cập nhật mục TASK-66 CHỜ REVIEW.
- CHƯA KIỂM: điện thoại/Safari/tap thật, node vẽ tay, đóng/mở tab thật (chỉ Page.reload CDP), bản vẽ/link MCP thật, reload tức thì <600ms trước debounce (dựa pagehide/outbox, chưa chứng minh riêng).
- Trạng thái: CHỜ REVIEW, không tự đóng TASK-66, không mở giai đoạn 1.
## Kiểm chéo muse quản lý — TASK-66 DONE (25/12/2026 đêm ICT)
- Tự kiểm: HEAD=origin/dev=185671e9 cây sạch; diff code b3faf33a đúng document.ts + test + evidence before; docs 185671e9 chỉ ROADMAP/PLAN/phiếu/evidence after. Tự xem desktop1280 + phone390 sáng/tối after: Hop-1/2/3 hiện cây/hình, badge không chồng Command. Live-log khớp before 2 node reload 1227ms mất còn 0 v1; after reload 1229ms giữ 2 v2, thêm Hop-3 reload 1802ms giữ 3 v3; overflowX=false, thu hồi link POST 401. Tự chạy lại documentAutosave 11/11 PASS; dist/live-log health 200 version b3faf33a.
- Giới hạn còn thật: poll 200ms + debounce 600ms nên reload/đóng tab tức thì <~600-800ms trước khi save bắt đầu vẫn có thể mất thay đổi cuối; pagehide/đóng-mở tab chưa chứng minh. Giao TASK-67 khép cửa sổ này trước nợ giao diện drawer/badge.
- CHƯA KIỂM: điện thoại/Safari/tap thật, node vẽ tay, đóng/mở tab thật, reload <600ms.
