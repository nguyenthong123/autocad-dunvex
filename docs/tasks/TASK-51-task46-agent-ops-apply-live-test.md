# TASK-51 — Nghiệm thu TASK-46: UI tự áp agent-op trên bản vẽ test + reload không trùng

Trạng thái: DONE — muse quản lý kiểm chéo đạt và đóng 24/12/2026 (xem mục ĐÓNG cuối phiếu).
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh
- TASK-50 đã DONE sau kiểm chéo muse quản lý (commit đóng ea9d5dda trên Mac, push kèm phiếu này vì SSH keychain khoá).
- Nợ TASK-46 còn: OTP đúng mã qua hộp thư thật (cần hộp thư, ngoài phiếu này), UI tự áp op đúng 1 lần trên document đang mở + reload không trùng, trong bản vẽ desktop/phone sáng/tối, điện thoại/Safari thật.
- Phiếu này khép phần kiểm được bằng bản vẽ test, không cần key/hộp thư của Thong.

## Phạm vi
1. Push commit ea9d5dda (đóng TASK-50) lên origin dev trước, báo kết quả.
2. Dùng tài khoản test + bản vẽ test riêng (tên chứa TASK51), không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link thật.
3. Tạo link MCP test tạm scope write; agent ghi op add_entities (ít nhất 1 đối tượng nhận diện được, ghi số lượng/tên) khi tab bản vẽ test đang mở; chờ poll, kiểm UI tự áp đúng 1 lần: đối tượng hiện trên màn hình, số đối tượng tăng đúng số đã ghi, badge trạng thái đồng bộ hiện đúng, cursor tiến đúng.
4. Reload tab: đối tượng còn nguyên, không nhân đôi (số đối tượng trước/sau reload bằng nhau), pull tiếp 0 op mới.
5. Ghi thêm 1 op delete/update trên cùng bản vẽ test, kiểm áp đúng 1 lần + reload không trùng.
6. Tự check màn hình bản vẽ test desktop sáng và tối; viewport 390px sáng/tối nếu làm được bằng fixture/tab thật (ghi rõ cách kiểm). Điện thoại/Safari thật ghi CHƯA KIỂM nếu chưa có thiết bị.
7. Thu hồi link test tạm sau kiểm (confirm 2 bước), kiểm agent dùng link cũ bị 401. Dọn bản vẽ test nếu tạo riêng cho phiếu này và dọn được an toàn; không dọn được thì ghi rõ tên để quản lý chốt.
8. Cập nhật TASK-46 + ROADMAP/PLAN theo kết quả: phần UI áp op đạt thì ghi đạt kèm bằng chứng, TASK-46 vẫn WAITING_REVIEW nếu OTP hộp thư thật + điện thoại/Safari còn nợ; không đóng miệng.
9. Nếu phát hiện lỗi áp op/trùng/cursor: sửa hẹp đúng lỗi đó, test liên quan, deploy theo duyệt dưới đây rồi kiểm live lại; lỗi ngoài phạm vi ghi thành nợ, không mở scope mới.

## Ngoài phạm vi
- OTP đúng mã qua hộp thư thật, điện thoại/Safari thật, TASK-45 large, TASK-47, tính năng 2D mới.
- Không lộ token/mật khẩu/OTP trong phiếu, chat hay log.

## Nghiệm thu
- Số đối tượng/cursor trước-sau từng op và sau reload đối chiếu được, ghi số thật.
- Badge đồng bộ + màn hình sáng/tối tự check, ghi kết quả.
- Test liên quan chạy lại ghi số PASS; git diff --check sạch.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file đang sửa/test/commit/điểm kẹt/bước tiếp.

## Duyệt commit/push/deploy
[TASK51-APPROVE-20261224-1825] Muse quản lý duyệt ai thợ push ea9d5dda, commit+push dev docs TASK-51/TASK-46/ROADMAP/PLAN, và nếu phải sửa lỗi áp op trong phạm vi phiếu này thì sửa code liên quan + test + commit/push + deploy frontend + kiểm health/version/rollback rồi kiểm live lại. Không đụng bản vẽ/link thật, Dự án 2/3; không lộ token.

## BÀN GIAO 24/12/2026 — CHỜ REVIEW
- Push nền: `ea9d5dda` đã có trên `origin/dev` (ls-remote `ea9d5dda249479a9b8d6ecb3e3ca9b0b668c2499`), không push lại.
- Cách kiểm: Chrome headless profile test riêng `/tmp/task51-profile-live` + SwiftShader (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`), WebGL 2.0/ANGLE SwiftShader; tài khoản test riêng, không đụng bản vẽ/link thật, không xoá Dự án 2/3. Headless `--disable-gpu` trước đó làm WebGL/activeView không khởi tạo nên bản vẽ không lưu — không dùng kết quả đó làm bằng chứng.
- Bản vẽ test đã lưu + đổi tên `TASK51-agent-op-test`, docId `eN6XR_DV1DOl91THTzvVu`; nền nodeCount=1 (folder), pull cursor 0 = 0 op, badge `Đồng bộ agent: đã cập nhật`.
- `add_entities` qua link MCP test scope write: POST 201 seq=6, 2 đối tượng `TASK51-rect` (rectangle 1000x500) + `TASK51-text`; UI tự áp badge `Agent: đã thêm 2 chi tiết · đã lưu`, nodeCount 1→3, cursor=6, pull từ 6 = 0 op. Reload/mở lại nodeCount vẫn 3, cursor 6, không trùng.
- `update_entities` seq=7: badge `Agent: đã cập nhật 1 chi tiết · đã lưu`, nodeCount 3, `TASK51-text`→`TASK51-text-updated`; reload vẫn 3, cursor 7.
- `delete_nodes` seq=8: badge `Agent: đã xoá 1 chi tiết · đã lưu`, nodeCount 3→2 (folder + `TASK51-rect`); reload vẫn 2, cursor=8, pull từ 8 = 0 op.
- Màn hình bản vẽ test (evidence `docs/tasks/TASK-51-evidence/`): desktop 1280 sáng nền rgb(238,238,238)/tối rgb(24,24,24), viewport 390 sáng/tối cùng nền tương ứng, overflowX=false cả 4, badge đã cập nhật; rectangle + cây `TASK51-rect` hiện rõ desktop sáng và 390 tối. Quan sát: badge đồng bộ chồng nhẹ dòng Command ở đáy trái, ở theme tối khó đọc — ghi nợ giao diện, không sửa trong phiếu này (ngoài lỗi áp op/cursor), quản lý chốt blocking hay không.
- Thu hồi link test `TASK51-agent-op-test` bằng UI Trang cá nhân confirm 2 bước (Thu hồi → Xác nhận thu hồi?), trạng thái Đã thu hồi; agent dùng link cũ POST op 401 `unauthorized`, GET pull 401 `unauthorized`. Không lộ token/mật khẩu trong phiếu/log evidence.
- Test cuối: rstest agentOps+entityTools+themeSelector 9/9 PASS; node agentOps+profileMcp 6/6 PASS; `npx tsc --noEmit` exit 0. Không sửa code, không deploy (không phát hiện lỗi áp op/trùng/cursor).
- Bản vẽ test giữ lại trong tài khoản test (`TASK51-agent-op-test`, docId trên, nodeCount cuối 2) để quản lý kiểm chéo; chưa dọn, quản lý chốt dọn sau review.
- CHƯA KIỂM: điện thoại/Safari thật; OTP đúng mã qua hộp thư thật (ngoài phạm vi, TASK-46 vẫn WAITING_REVIEW vì nợ này + điện thoại/Safari thật). Phần UI tự áp agent-op + reload không trùng + trong bản vẽ desktop/390 sáng/tối của TASK-46 đã đạt theo số trên.

## ĐÓNG TASK-51 (24/12/2026) — muse quản lý kiểm chéo đạt, DONE
- Tự kiểm trên Mac: HEAD=origin/dev c387ba57 lúc audit, cây sạch; diff c387ba57 chỉ 13 file docs/evidence (ROADMAP, PLAN, TASK-46, phiếu TASK-51, 6 ảnh + 3 log evidence), không sửa code/deploy; git diff --check sạch.
- Evidence có thật và khớp số bàn giao: accept-log seq6 add node1→3, seq7 update, seq8 delete node3→2, cursor cuối 8 pull 0, thu hồi link POST/GET 401; theme-log desktop/390 sáng rgb(238,238,238)/tối rgb(24,24,24) overflowX=false cả 4.
- Tự chạy lại trên Mac: rstest agentOps+entityTools+themeSelector 9/9 PASS, node agentOps+profileMcp 6/6 PASS, npx tsc --noEmit exit 0.
- Tự xem evidence ảnh desktop-dark + phone-dark: bản vẽ test TASK51-agent-op-test/TASK51-rect hiện đúng; badge đồng bộ chồng nhẹ dòng Command, theme tối khó đọc là lỗi giao diện thật nhưng không chặn nghiệm thu agent-op của phiếu này — mở TASK-52 sửa badge hẹp riêng ngay sau.
- Phần live add/update/delete/reload/thu hồi là bằng chứng ai thợ ghi trong log/ảnh, muse quản lý không tự lặp lại thao tác live. CHƯA KIỂM: điện thoại/Safari thật, OTP đúng mã hộp thư thật (TASK-46 vẫn WAITING_REVIEW vì hai nợ này).
