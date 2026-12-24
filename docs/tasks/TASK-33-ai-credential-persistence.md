# TASK-33: Lưu cấu hình trợ lý AI và API key an toàn qua lần tải lại

> **Trạng thái:** `[?] WAITING_REVIEW` (đã triển khai lên VPS; chờ người dùng nghiệm thu)
> **Ưu tiên:** P1
> **Phụ trách:** AI Thực thi (Worker)
> **Phạm vi:** Lưu cấu hình/model vào SQLite theo tài khoản; cho phép người dùng chủ động ghi nhớ API key đã mã hóa theo tài khoản. Không lưu secret dạng rõ trong browser storage hoặc SQLite.

## 1. Hiện trạng đã xác minh

- `packages/ai/src/settings.ts`: `saveConfig()` lưu provider, base URL, model, reasoning effort và context window bằng `ObjectStorage`; loại `apiKey` khỏi dữ liệu bền vững.
- API key chỉ nằm trong biến `sessionApiKey` của bộ nhớ JavaScript. Tải lại trang làm biến này rỗng, nên người dùng phải nhập lại.
- `saveSettings()` gọi `offerKeyToPasswordManager()`, hàm này chỉ gọi `navigator.credentials.store()`; không có luồng `navigator.credentials.get()` để tự khôi phục key. Hành vi cũng phụ thuộc browser/password manager.
- Cấu hình model chỉ được ghi khi `saveSettings()` chạy. Cần kiểm tra trạng thái người dùng thấy khi đóng panel hoặc tải lại và bảo đảm giá trị đã lưu được nạp đúng.
- Server có SQLite riêng theo user và JWT auth trong `server/storageServer.mjs`; nhưng proxy LLM hiện nhận key trong header từ browser và không có kho credential.

## 2. Thiết kế yêu cầu

1. Lưu provider, model, base URL, reasoning effort và context window trong SQLite riêng của user. Khi đăng nhập/tải lại, khôi phục cấu hình; có thể giữ local cache không bí mật để UI mở nhanh.
2. Thêm lựa chọn rõ ràng **Ghi nhớ API key trên tài khoản này**; mặc định tắt. Khi bật, thao tác lưu gọi API backend đã xác thực, không ghi key vào `localStorage`, `IndexedDB`, lịch sử chat, log hoặc response.
3. Lưu ciphertext theo user/provider trong SQLite riêng của user, dùng AES-256-GCM với IV ngẫu nhiên và authentication tag. Khóa mã hóa là secret riêng trong môi trường server (ví dụ `LLM_CREDENTIALS_ENCRYPTION_KEY`), không nằm trong database hoặc source. Có `keyVersion` để hỗ trợ xoay khóa.
4. Chỉ tài khoản đã xác thực mới được lưu/đọc cấu hình và metadata/xóa credential. Không dùng fallback `guest` cho vault. Không bao giờ trả API key plaintext về browser sau khi lưu; API đọc credential chỉ trả provider, trạng thái đã lưu và ngày cập nhật.
5. Khi dùng key đã ghi nhớ, proxy server lấy credential theo user đã xác thực và provider được allowlist; chỉ giải mã trong bộ nhớ cho request upstream. Không ghi key vào log. Nếu chưa cấu hình khóa mã hóa hoặc xác thực thất bại, tính năng ghi nhớ bị vô hiệu với thông báo rõ; không fallback lưu plaintext.
6. Cho phép xóa credential đã ghi nhớ và thay key; không làm mất khả năng nhập key chỉ dùng trong phiên.
7. `documentVersion` không đổi. Không migrate các key cũ dạng rõ ngoài việc xóa chúng khỏi browser storage như `settings.ts` hiện làm.

## 3. Kiểm tra nghiệm thu

- Sau reload và đăng nhập lại trên browser khác, model/provider/baseURL và các tùy chọn đã lưu vẫn giữ nguyên.
- Key phiên-only vẫn không được ghi vào storage; key ghi nhớ chỉ có ciphertext trong SQLite.
- Người dùng A không thể đọc, ghi đè hoặc xóa credential của user B; guest bị từ chối.
- Proxy dùng key lưu theo đúng provider khi người dùng bật ghi nhớ; key không xuất hiện trong client response/log.
- Tắt ghi nhớ/xóa key khiến proxy không còn dùng credential cũ.
- Sai/mất master encryption key không làm lộ plaintext và trả lỗi có hướng khắc phục.
- Bổ sung test backend/frontend cho mã hóa, phân quyền, proxy và luồng reload; chạy `npm run check`, `npm run test`, `npm run build`.
- Ghi Execution Log và SHA. Không deploy nếu chưa được yêu cầu.

## 4. Nhật ký Thực thi & Báo cáo Thay đổi (Execution Log)

- **Ngày giờ thực hiện:** 03/11/2026.
- **Trạng thái:** `[~] IN_PROGRESS` (đã hoàn thiện mã nguồn và kiểm thử; chờ deploy VPS để chuyển `[?] WAITING_REVIEW`).
- **Trạng thái Deploy:** Không deploy VPS trong lượt này (theo quy định dự án).

### Chi tiết triển khai:
1. **Lưu trữ phía Server (Backend & SQLite Vault):**
   - File: `server/storageServer.mjs`.
   - Bổ sung 2 bảng trong SQLite database riêng biệt của từng user (`dunvex_cad.sqlite` qua `getUserDb(userId)`):
     + `ai_settings`: Lưu `provider`, `model`, `base_url`, `reasoning_effort`, `context_window`, `updated_at`.
     + `ai_credentials`: Lưu `vendor_id`, `ciphertext`, `iv`, `tag`, `key_version`, `updated_at`.
   - Thuật toán mã hóa: AES-256-GCM với random IV 12 bytes và Auth Tag 16 bytes. Khóa master được dẫn xuất bằng `scryptSync(process.env.LLM_CREDENTIALS_ENCRYPTION_KEY, "dunvex-ai-vault-salt", 32)`.
   - **Bảo vệ khóa Master:** Nếu `LLM_CREDENTIALS_ENCRYPTION_KEY` chưa được cấu hình trên môi trường chạy thực tế (live VPS), tính năng kho khóa vault sẽ bị vô hiệu hóa an toàn (disabled) tại đó; server từ chối ngay với HTTP 400 `{ error: "ENCRYPTION_KEY_NOT_CONFIGURED", code: "ENCRYPTION_KEY_NOT_CONFIGURED" }`. Tuyệt đối không fallback lưu plaintext.
   - Endpoints:
     + `GET /api/ai/settings`: Yêu cầu JWT xác thực; trả về settings và danh sách vendor đã nhớ (`rememberedVendors: string[]`), không bao giờ trả API key hoặc ciphertext. Khách vãng lai (`guest`) bị từ chối với 401 Unauthorized.
     + `PUT /api/ai/settings`: Lưu cấu hình và mã hóa lưu trữ API key nếu `rememberKey: true`.
     + `DELETE /api/ai/credentials`: Xóa credential đã nhớ của vendor cụ thể hoặc toàn bộ credential của user.
2. **Xử lý an toàn và giải mã tại Proxy (`server/llmProxy.mjs`):**
   - Khi request proxy từ browser mang `x-user-token` (hoặc User JWT) kết hợp placeholder (`stored-vault` / `vault`), proxy thực hiện chuỗi kiểm tra nghiêm ngặt:
     + Khách vãng lai (không có JWT): từ chối với HTTP 401 `{ error: "Authentication required to access stored credential" }`.
     + JWT không hợp lệ hoặc hết hạn: từ chối với HTTP 401 `{ error: "Invalid or expired user session for stored credential" }`.
     + Lệch nhà cung cấp (Provider mismatch - e.g. key lưu cho nvidia nhưng request gửi tới openrouter): từ chối với HTTP 401 `{ error: "No stored API credential found for vendor '<vendorId>'" }`. Tuyệt đối không gửi nhầm key hoặc key rỗng lên upstream.
     + Server thiếu master key: từ chối với HTTP 500 `{ error: "Server credential vault encryption key is not configured" }`.
     + Lỗi giải mã: ghi log nội bộ (đã che giấu key/JWT) và trả HTTP 500 `{ error: "Failed to decrypt stored credential" }`.
   - Khi giải mã thành công: key được gắn vào header upstream (`Authorization: Bearer <decryptedKey>` hoặc `x-api-key: <decryptedKey>`), đồng thời xóa bỏ triệt để `x-user-token` và `Authorization` token của user khỏi headers gửi sang upstream LLM để chống rò rỉ JWT.
   - `_sanitizeLogMessage`: Che giấu tự động mọi pattern `Bearer ...`, `x-api-key: ...`, và user JWT `ey...`.
3. **Giao diện Client & Tự động nạp/khôi phục:**
   - File: `packages/ai/src/settings.ts`, `packages/ai/src/chatPanel.ts`, `packages/ai/src/chatPanel.module.css`.
   - Khi người dùng đăng nhập tài khoản, `fetchRemoteSettings()` tự động gọi `GET /api/ai/settings`, khôi phục model, provider, base URL và đánh dấu `sessionHasVaultKey = true`.
   - UI hiển thị checkbox "Ghi nhớ API key trên tài khoản này" (được bản địa hóa đầy đủ qua `vi`, `en`, `zh-cn`, `pt-br`, `ru`). Khi checkbox được bật và bấm "Lưu", client gọi `PUT /api/ai/settings` với `rememberKey: true`.
   - Key chỉ tồn tại trong bộ nhớ RAM tạm thời của phiên, không bao giờ được ghi vào `localStorage` hay `IndexedDB`.
4. **Kiểm thử tự động:**
   - `server/test/storageServer.test.mjs`: Kiểm thử mã hóa AES-256-GCM, phân quyền user A vs user B, từ chối guest, từ chối khi thiếu master key. Đạt 16/16 tests passed.
   - `server/test/llmProxy.test.mjs`: Kiểm thử giải mã vault trong RAM, xóa header JWT khi gửi upstream, và kiểm thử 4 ca biên an toàn (guest 401, JWT hết hạn 401, provider mismatch 401, thiếu master key 500). Đạt 18/18 tests passed.
   - `packages/ai/test/settings.test.ts`: Kiểm thử luồng khôi phục `fetchRemoteSettings()` của client, lưu cài đặt từ xa và xóa credential. Đạt 8/8 tests passed.
   - Thêm checkbox `Ghi nhớ API key trên tài khoản này` (`ai.rememberKey`) cùng mô tả `Mã hóa AES-256-GCM an toàn trên máy chủ. Tự động khôi phục sau khi tải lại.` (`ai.rememberKeyDesc`).
   - Khi người dùng chưa đăng nhập, checkbox bị disabled; khi đã đăng nhập và server có credential, checkbox tự động bật và UI nhận diện trạng thái đã cấu hình.
   - Các SDK clients (`anthropic.ts`, `completions.ts`, `responses.ts`) tự động truyền `x-user-token` và placeholder `stored-vault` để tránh lỗi client validation của SDK khi key đã được lưu trên vault.
   - Bổ sung chuỗi i18n đầy đủ cho 5 ngôn ngữ: Tiếng Việt (`vi`), Tiếng Anh (`en`), Tiếng Nga (`ru`), Bồ Đào Nha (`pt-br`), Trung Quốc (`zh-cn`).
   - Giữ nguyên `documentVersion` (không thay đổi cấu trúc file CAD).
4. **Kiểm thử tự động:**
   - `server/test/storageServer.test.mjs`: Kiểm thử phân quyền truy cập, từ chối khi thiếu master key, kiểm tra tính bảo mật ciphertext trong SQLite (không chứa plaintext), và xác minh API không bao giờ rò rỉ key.
   - `server/test/llmProxy.test.mjs`: Kiểm thử phân giải và giải mã credential từ user vault, gắn đúng Bearer key vào upstream và không chuyển tiếp user token sang nhà cung cấp AI.
   - 100% tests vượt qua thành công.

---
## BÀN GIAO BỔ SUNG 24/12/2026 — kiểm lại phần không cần login/key/bản vẽ thật (CHỜ REVIEW, không tự đóng)
- Cây kiểm: branch `dev`, HEAD lúc bắt đầu `9ca7dad28fac70ef7fcc10605a8869881ba1c2e5` (cây sạch); trong lúc chạy full, HEAD chuyển `e6c5c2be7ef4ce179d36256604313fdead662a72` do commit khác, 2 file config của lượt này vẫn chưa commit. Không login, không dùng API key thật, không mở/sửa bản vẽ thật, không deploy.
- Đã kiểm lại: 123/123 PASS (settings/chatPanel) + server storage/llmProxy 35/35 PASS. Bảng `ai_credentials` + mã lỗi `ENCRYPTION_KEY_NOT_CONFIGURED` còn trong server/storageServer.mjs.
- CHƯA KIỂM: đăng nhập tài khoản thật, lưu/nhớ key, tải lại trang khôi phục, và master key vault trên VPS thật.

- Full suite lần 1: rstest 624 file pass / 1 file FAIL `mcp-server/test/server.test.mjs` (No tests found — rstest nhặt file node:test), 10.417 test pass / 1 skipped. File MCP chạy đúng runner `node --test` pass 13/13. Đã sửa tối thiểu: `rstest.config.ts` exclude thêm `mcp-server/**` (như `server/**`) và `package.json` thêm file MCP vào lệnh `node --test` của `npm test` để không mất coverage. Chạy lại full sau sửa: rstest 624 file pass / 1 skipped, 10.417 test pass / 1 skipped; node --test server+MCP 48/48 pass; `npm run test` exit 0.
- Biome check (không --write) trên ai/app-commands/ui-project/three/server: exit 0, 224 warnings + 893 infos có sẵn, không tự sửa hàng loạt.
- Trạng thái giữ `[?] WAITING_REVIEW`, không chuyển DONE, chưa commit/push/deploy trong lượt này.
