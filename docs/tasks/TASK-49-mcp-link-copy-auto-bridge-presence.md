# TASK-49 — MCP link copy lại sau reload + tab bản vẽ tự nối agent

Trạng thái: DONE — đóng tại TASK-50 sau thu hồi/copy/agent/presence kiểm thật 24/12/2026; còn nợ điện thoại/Safari/desktop sáng ghi cuối phiếu.

## Yêu cầu

1. Link MCP tạo mới được lưu để chủ tài khoản bấm **Sao chép** lại sau reload/đăng nhập lại.
   - Token không hiện trong danh sách, không ghi log/chat/phiếu, không lưu plaintext.
   - Server CAD lưu bản mã hoá AES-256-GCM theo account + link id; chỉ endpoint copy của đúng chủ tài khoản mới trả token để đưa thẳng vào clipboard, UI không render token khi copy lại.
   - Thu hồi link thì xoá bản mã hoá.
   - Link tạo trước TASK-49 chỉ còn hash phía Go/local nên không khôi phục token được; UI ghi rõ cần tạo link mới nếu muốn copy lại. Không giả vờ copy được link cũ.
2. Bỏ lệ thuộc `?bridge=remote`: tab CAD đã đăng nhập tự nối MCP relay; `?bridge=<port>` vẫn là local bridge, `?bridge=off` là tắt chủ động.
3. Tab khai báo presence trong hello và cập nhật khi đổi bản vẽ/sync/focus/heartbeat:
   - document: id, tên, số bản vẽ đang mở (không quét đếm node mỗi heartbeat để tránh nặng bản vẽ lớn; agent đọc node bằng `get_document_state`).
   - sync: trạng thái lưu/đồng bộ, pending count, agent-ops cursor của document.
   - tab: visible/focused, thời điểm cập nhật.
4. Relay ưu tiên tab cùng account đang có document mở, mới nhất; agent có tool `check_connection` luôn gọi được để kiểm đúng connected/account/document/sync trước khi vẽ. Tool này chỉ đọc, không cần browser tool catalog.
5. Test thật: tạo link → reload/list không lộ token → copy lại đúng token; revoke → copy bị chặn; mở app không `?bridge=remote` → agent `check_connection` thấy đúng account/document/sync; đổi document → presence đổi; read scope vẫn không ghi được.

## Ngoài phạm vi

- Không đổi contract Go MCP link, không tự thu hồi/tạo lại link thật của An, không in token thật ra bất kỳ báo cáo nào.
- Không tự đóng DONE; bàn giao CHỜ REVIEW để muse quản lý kiểm chéo.

## BÀN GIAO 24/12/2026 — CHỜ REVIEW, chuẩn bị deploy

- Server: `server/profileMcp.mjs` bảng `mcp_link_secrets` AES-256-GCM, endpoint copy đúng chủ/link active, list chỉ `copyable`, revoke xoá secret; link cũ `409 COPY_NOT_AVAILABLE`.
- UI: `packages/ui/src/auth/profileDialog.ts` nút **Sao chép lại** đưa thẳng clipboard, không render token; link cũ ghi tạo link mới.
- Bridge: `packages/ai/src/bridge/index.ts` mặc định remote, `bridge=off` tắt, presence hello/update/heartbeat; `packages/builder/src/appBuilder.ts` tự nối nền + provider document; `packages/builder/src/agentOpsSync.ts` status/cursor/lastSyncAt.
- Relay: `mcp-server/src/server.mjs` sanitize presence, ưu tiên tab có document, tool `check_connection`; `mcp-server/src/toolPolicy.mjs` read-only cho tool này.
- Test thật: node profile+MCP relay 20/20 PASS; rstest bridge/bridgeClient/home 26/26 PASS; `tsc --noEmit` exit 0; production build exit 0 (warning asset size cũ). `git diff --check` sạch.
- CHƯA KIỂM trước deploy: live reload copy lại, agent check đúng document thật, desktop/phone sáng/tối, điện thoại/Safari thật.

## BÀN GIAO DEPLOY 24/12/2026 — CHỜ REVIEW

- Commit/push: `5da14663948d4579f0d8dee5c6a101e9d725cece` trên `dev`.
- Deploy frontend release `20261224_104424_5da14663`, `DEPLOY_EXIT:0`; version/deploy-version khớp full SHA; storage recents nguyên vẹn 12 bản vẽ lúc hậu kiểm. Rollback: `20261224_093431_fdb7166f`.
- Deploy relay/Caddy: container MCP + Caddy đã start; script health lần đầu fail do Caddy chưa kịp nhận 443, kiểm lại ngay sau đó `GET /health` HTTP 200 `{status:ok}` và `version.json` đúng SHA.
- Test live Chrome Mac, URL không `?bridge=remote`: reload tab hiện `Connected to the remote MCP relay` + `● AI bridge`; link cũ hiện ghi chú chưa lưu bản copy/tạo link mới; tạo link test `TASK49-test-20261224` → reload → danh sách không hiện token, có nút **Sao chép lại** → bấm copy báo đã sao chép.
- Agent dùng bản copy từ clipboard (không in token): `check_connection` connected=true, scope=write, document `Dự án 1`, openDocumentCount=1, agentOpsStatus=`đã cập nhật`, cursor=0, tab visible/focused. Vẽ rectangle test 1000x500: nodeCount 0→1 đúng tên test; xoá confirm: nodeCount về 0. Script test một lần đã xoá, clipboard đã xoá.
- Kẹt/CHƯA KIỂM: bấm **Thu hồi** link test, hộp `window.confirm` không hiện qua điều khiển Mac nên chưa thu hồi live được; nhờ muse quản lý kiểm chéo thu hồi link test này rồi kiểm copy/agent bị chặn. Desktop tối đã thấy; desktop sáng, điện thoại/Safari thật, đổi document presence live chưa kiểm. Trong lúc thử phím thu hồi, app tạo thêm 2 bản vẽ trống `Dự án 2`/`Dự án 3`; chưa xoá để tránh xoá nhầm, chờ quản lý/An chốt dọn.

## ĐÓNG TẠI TASK-50 (24/12/2026) — DONE
- Sửa confirm thu hồi 2 bước trong `profileDialog.ts`, commit `2f391456` + dòng duyệt `f901a55d`, deploy release `20261224_110701_f901a55d`, health ok/version khớp, rollback `20261224_104424_5da14663`; test tsc exit 0, node profile+MCP 20/20 PASS, Biome exit 0.
- Live tab mới: Sao chép lại `TASK49-test-20261224` thành công trước thu hồi; Thu hồi → Xác nhận thu hồi? → Đã thu hồi, trạng thái Đã thu hồi, không còn nút Sao chép lại; link `thong` còn nguyên. Agent dùng bản copy cũ: `check_connection` HTTP 401 UNAUTHORIZED, `get_document_state` HTTP 401 UNAUTHORIZED.
- Presence bằng link test tạm đã thu hồi sau kiểm: trước document `Dự án 3`, openDocumentCount=3, agentOps đã cập nhật, storage saved, pending=0, tab visible/focused=false; mở `Dự án 1` thì document `Dự án 1`, openDocumentCount=1, cursor=0, storage saved, pending=0, tab visible/focused=true.
- Tồn đọng: desktop sáng, điện thoại/Safari thật; `Dự án 2`/`Dự án 3` vẫn giữ, chờ An chốt dọn.
