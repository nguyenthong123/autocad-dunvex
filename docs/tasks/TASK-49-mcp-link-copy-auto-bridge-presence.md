# TASK-49 — MCP link copy lại sau reload + tab bản vẽ tự nối agent

Trạng thái: ĐANG LÀM — ưu tiên bổ sung 24/12/2026, báo muse quản lý từng bước.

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
