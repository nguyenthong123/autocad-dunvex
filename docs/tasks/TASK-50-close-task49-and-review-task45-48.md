# TASK-50 — Đóng nốt TASK-49 + rà đóng TASK-45–48/ROADMAP

Trạng thái: DONE — muse quản lý kiểm chéo và đóng 24/12/2026.
Ngày giao: 24/12/2026. Người giao: muse quản lý. Người thi công: ai thợ.

## Bối cảnh đã kiểm

- Dự án hiện tại: `autocad-dunvex`. Muse quản lý lập kế hoạch/giao phiếu/check chéo từng bước/test thật sau deploy/duyệt-đóng-giao tiếp; ai thợ thi công code/test, báo từng bước, bàn giao, commit/deploy theo phiếu.
- Kế hoạch tổng: `docs/tasks/PLAN-AUTOCAD-PARITY-ROADMAP.md`, giai đoạn 0 là TASK-49 rồi đóng/kiểm TASK-45–48 + ROADMAP + typecheck.
- TASK-49 đã deploy + test live: code `5da14663948d4579f0d8dee5c6a101e9d725cece`, release `20261224_104424_5da14663`, bàn giao deploy commit `b00fe566`, typecheck/PLAN commit `5a86d6ac`, HEAD=origin/dev cây sạch tại thời điểm giao phiếu này.
- TASK-49 còn kẹt duy nhất ở live: link test `TASK49-test-20261224` chưa thu hồi được vì hộp `window.confirm` không hiện qua điều khiển Mac; chưa kiểm copy/agent bị chặn sau thu hồi, đổi document presence live, desktop sáng, điện thoại/Safari thật.
- Trong lúc thử thu hồi, app tạo thêm 2 bản vẽ trống `Dự án 2`/`Dự án 3`. Thong chưa chốt dọn, tuyệt đối không tự xoá.
- Thong chỉ ra lúc 18:03 ICT 24/12/2026 vòng việc không được đứng chờ sau bàn giao. Phiếu này là việc kế ngay sau TASK-49.

## Phạm vi thi công

1. **Thu hồi đúng link test TASK-49**
   - Thu hồi đúng link test `TASK49-test-20261224` trên tab Mac đã đăng nhập đúng tài khoản.
   - Không thu hồi/đụng link thật của Thong/An, không in token/link đầy đủ vào phiếu, chat hay log.
   - Sau thu hồi, kiểm thật cả hai đường:
     - Nút **Sao chép lại**/endpoint copy của link test bị chặn, ghi mã lỗi/trạng thái thật.
     - Agent dùng link test cũ gọi `check_connection` và một tool đọc bị chặn, ghi mã lỗi/trạng thái thật, không in token.
   - Kiểm link chính còn lại trong danh sách không bị ảnh hưởng ở mức không lộ token; không tự tạo/thu hồi thêm link thật.
   - Nếu hộp xác nhận vẫn chặn thao tác: thử đường thao tác thật trên tab đã đăng nhập trước; vẫn không được thì ghi rõ điểm kẹt, bằng chứng màn hình/trạng thái và đề xuất sửa hẹp. Không báo đã thu hồi khi chưa có bằng chứng.

2. **Presence khi đổi document**
   - Kiểm trên bản vẽ test/dự án test, không sửa bản vẽ thật `Phối cảnh 3D`/`mặt bằng dự án` của Thong.
   - Đổi document đang mở, chờ heartbeat, gọi `check_connection` và ghi document/sync/tab trước-sau để chứng minh presence đổi đúng.
   - Không làm được bằng bản vẽ test an toàn thì ghi `CHƯA KIỂM` kèm lý do cụ thể, không nghiệm thu giả.

3. **Rà đóng TASK-45–48 theo bằng chứng**
   - Rà cả hai file TASK-45 (trang cá nhân/MCP/logo/home và tối ưu bản vẽ lớn/plugin/agent), TASK-46, TASK-47, TASK-48.
   - Đối chiếu commit/test/deploy/live/CHƯA KIỂM đã ghi trong từng phiếu và bằng chứng hiện có trên cây/live.
   - Phiếu đạt phạm vi đã giao thì cập nhật trạng thái `DONE` trong file phiếu và `ROADMAP.md`, ghi bằng chứng đóng ngắn gọn kèm commit/test/live; phần CHƯA KIỂM còn lại phải ghi rõ là tồn đọng/phiếu sau, không xoá khỏi lịch sử.
   - Phiếu chưa đạt thì giữ trạng thái chờ/sửa, ghi đúng điểm chưa đạt thành việc sửa hẹp có thể giao tiếp; không đóng miệng.
   - Cập nhật `ROADMAP.md` và trạng thái TASK-49 trong phiếu/PLAN theo kết quả thu hồi link test ở mục 1. TASK-49 chỉ đóng khi thu hồi + copy/agent bị chặn đã kiểm thật; còn thiếu thì giữ WAITING_REVIEW và ghi rõ thiếu gì.

## Ngoài phạm vi

- Không xoá `Dự án 2`/`Dự án 3`.
- Không sửa kính/cây hay bất kỳ nội dung bản vẽ thật của Thong.
- Không mở scope 2D/3D/plugin/hiệu năng mới trong phiếu đóng này.
- Không deploy bản typecheck riêng chỉ vì phiếu này; live hiện tại vẫn là release TASK-49 trừ khi có duyệt riêng.
- Không lộ token, mật khẩu, OTP, cookie hay secret trong bất kỳ báo cáo nào.

## Nghiệm thu

- Có bằng chứng hành động thật cho thu hồi link test, copy bị chặn và agent bị chặn sau thu hồi, hoặc điểm kẹt cụ thể kèm bằng chứng.
- Có kết quả presence đổi document trước-sau trên bản vẽ test, hoặc `CHƯA KIỂM` rõ lý do.
- TASK-45–48 từng phiếu có kết luận đóng/chưa đóng kèm bằng chứng; `ROADMAP.md` khớp kết luận đó, không còn trạng thái cũ mâu thuẫn với bàn giao deploy đã có.
- Chạy lại test liên quan tới phần chạm vào; nếu chỉ sửa docs/trạng thái thì ghi rõ không có code đổi và kiểm `git diff --check`.
- Tự check màn hình live phần liên quan trước khi bàn giao.
- Ghi `BÀN GIAO` cuối phiếu này, nhắn báo cáo từng bước lại muse quản lý qua kết nối Muse Network, dừng `CHỜ REVIEW`. Báo cáo phải gồm: bước đang làm/file đã sửa/test đã chạy + kết quả/commit/điểm kẹt/bước tiếp theo.

## Duyệt commit/push

[TASK50-APPROVE-CLOSE-20261224-1805] Muse quản lý duyệt ai thợ commit + push `dev` phần đóng phiếu TASK-50, cập nhật trạng thái TASK-45–49, `ROADMAP.md` và PLAN liên quan, đúng phạm vi phiếu này, không cuốn file ngoài phạm vi. Chưa duyệt deploy code mới trong phiếu này; nếu cần sửa code để thu hồi được link test thì báo muse quản lý trước khi deploy.

[TASK50-APPROVE-DEPLOY-REVOKE-20261224-1804] Muse quản lý duyệt ai thợ sửa confirm thu hồi MCP hai bước trong `packages/ui/src/auth/profileDialog.ts`, test, commit/push và deploy, thu hồi thật link test `TASK49-test-20261224`, kiểm copy/agent bị chặn sau thu hồi và presence đổi document; phạm vi gồm profileDialog + docs TASK-50/45–49/ROADMAP/PLAN liên quan, không đụng link thật/Dự án 2/3/bản vẽ thật, không lộ token.

[TASK50-APPROVE-DEPLOY-CONFIRM-20261224-1808] Muse quản lý duyệt gộp sửa confirm 2 bước trong packages/ui/src/auth/profileDialog.ts vào TASK-50, commit + push dev đúng file sửa này kèm phiếu TASK-50, deploy frontend, kiểm health/version/rollback, rồi thu hồi thật link test TASK49-test-20261224 và kiểm copy/agent bị chặn, presence đổi document bằng bản vẽ test, rà đóng TASK-45–48 + ROADMAP/PLAN theo phiếu. Không đụng link thật, Dự án 2/3 hay bản vẽ thật; không lộ token.

## BÀN GIAO 24/12/2026 — CHỜ REVIEW

- Code: `packages/ui/src/auth/profileDialog.ts` bỏ `window.confirm` cho thu hồi MCP; bấm Thu hồi lần 1 hiện cảnh báo tên link + nút **Xác nhận thu hồi?**, tự huỷ arm sau 10 giây; bấm lần 2 gọi endpoint revoke hiện có, reload danh sách, báo Đã thu hồi; lỗi thì hiện lỗi, mở lại nút và về Thu hồi.
- Test thật trước deploy: `npx tsc --noEmit --pretty false` exit 0; `node --test server/test/profileMcp.test.mjs mcp-server/test/server.test.mjs` 20/20 PASS; `npx biome check packages/ui/src/auth/profileDialog.ts` exit 0; `git diff --check` exit 0; đã đọc diff.
- Commit/push code+phiếu `2f391456`, commit dòng duyệt `f901a55d`, push `dev`; cây sạch trước deploy.
- Deploy: `FORCE_BUILD=1 bash scripts/deploy-vps.sh` DEPLOY_EXIT 0, release `20261224_110701_f901a55d`, version khớp `f901a55d`, rollback `20261224_104424_5da14663`. Chạy lại `scripts/deploy-mcp.sh`; MCP_EXIT 1 do health race Caddy chưa nhận 443, kiểm lại health HTTP 200 `{status:ok}`, version đúng.
- Live thu hồi: tab CAD mới bản live, tài khoản Thong Nguyen; Sao chép lại `TASK49-test-20261224` thành công trước thu hồi; Thu hồi → cảnh báo + **Xác nhận thu hồi?** → UI báo Đã thu hồi link, trạng thái Đã thu hồi, không còn nút Sao chép lại; link `thong` còn nguyên, không đụng/không lộ token.
- Copy/agent bị chặn: nút Sao chép lại của link đã thu hồi không còn; agent dùng bản copy cũ gọi `check_connection` HTTP 401 `UNAUTHORIZED`, `get_document_state` HTTP 401 `UNAUTHORIZED` (không in token).
- Presence: tạo link test tạm `TASK50-presence-20261224` chỉ để kiểm rồi thu hồi 2 bước sau kiểm. Trước: `check_connection` HTTP 200, connected=true, scope=write, document `Dự án 3`, openDocumentCount=3, agentOps đã cập nhật, storage saved, pending=0, tab visible/focused=false. Mở `Dự án 1` ở tab mới: document `Dự án 1`, openDocumentCount=1, agentOps đã cập nhật, cursor=0, storage saved, pending=0, tab visible/focused=true.
- Rà đóng: TASK-45 profile/MCP/logo/home DONE phạm vi đã giao; TASK-45 large-drawing giữ WAITING_REVIEW (nợ fps/RAM/OCC thật, BVH/LOD wiring, worker, rebase wiring, B-rep, plugin manifest/thật, hai máy/conflict/offline, điện thoại/Safari); TASK-46 giữ WAITING_REVIEW (nợ OTP đúng mã hộp thư thật, UI áp op/reload document thật, sáng/tối trong bản vẽ, điện thoại/Safari); TASK-47 giữ WAITING_REVIEW (nợ 390px/bản vẽ thật màn nhỏ sáng/tối, điện thoại/Safari); TASK-48 DONE; TASK-49 DONE. Đã cập nhật từng phiếu, `ROADMAP.md`, PLAN.
- CHƯA KIỂM/tồn đọng: desktop sáng, điện thoại/Safari thật cho TASK-49/50; các nợ TASK-45 large/46/47 ghi trên; `Dự án 2`/`Dự án 3` vẫn giữ nguyên chờ An chốt dọn; không sửa bản vẽ thật.
- Dừng CHỜ REVIEW, chờ muse quản lý kiểm chéo/đóng TASK-50 và giao phiếu kế.

## KIỂM CHÉO muse quản lý 24/12/2026 — ĐÓNG DONE
- Tự kiểm trên Mac: HEAD=origin/dev 877185f9, cây sạch; diff 2f391456 chỉ profileDialog.ts + phiếu, f901a55d chỉ phiếu, 877185f9 chỉ 9 file docs/ROADMAP/PLAN; diff-check sạch; ROADMAP/PLAN trạng thái 45 profile DONE, 45 large/46/47 WAITING_REVIEW, 48/49 DONE khớp bàn giao; dist/version.json codeShort f901a55d khớp deploy.
- Tự chạy lại trên Mac: node profile/MCP 20/20 PASS, tsc exit 0, Biome profileDialog.ts exit 0. Ai thợ báo live: health ok, thu hồi link test + agent 401 + presence Dự án 3→Dự án 1 (muse quản lý chưa tự lặp lại thao tác live này).
- CHƯA KIỂM: desktop sáng, điện thoại/Safari thật; Dự án 2/3 giữ nguyên.
