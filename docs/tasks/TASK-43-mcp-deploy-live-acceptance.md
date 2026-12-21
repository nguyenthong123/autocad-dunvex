# TASK-43 — Commit/push, deploy sửa MCP và nghiệm thu live bằng bản vẽ test

> Trạng thái: `[?] WAITING_REVIEW` — anh duyệt 2026-12-21 ~07:54 ICT; thợ đã commit/push + deploy MCP relay + kiểm live không khóa/khóa thật khi chưa có tab (xem `BÀN GIAO DEPLOY` cuối phiếu). Phần e2e vẽ trên bản vẽ TEST còn thiếu lúc bàn giao đã được nghiệm thu đạt ở TASK-44 cùng ngày 2026-12-21 (xem ghi chú cuối §4 và `TASK-44-mcp-live-e2e-test-drawing.md`); vẫn chờ Quản lý review nên chưa DONE.

## Căn cứ

- TASK-42 đã bàn giao và AI Quản lý audit đạt phần kiểm được: MCP test tự chạy lại 13/13 PASS; sửa `BROWSER_NOT_CONNECTED` + lọc stack; diff 5 file modified + TASK-42 untracked.
- Live trước TASK-43: `https://136.66.95.155.sslip.io/health` ok, version `6f22630e` (2026-11-23), chưa có bản sửa TASK-42.
- Nhánh `dev` ahead `origin/dev` 4 commit MCP/bridge. Anh đã duyệt commit/push, deploy sửa MCP và nghiệm thu live bằng bản vẽ test.

## Phạm vi được duyệt

1. Kiểm lại diff TASK-42, chạy MCP test + test AI liên quan; commit đúng các file TASK-42 (README-MCP, ROADMAP, TASK-20 note, mcp-server code/test, TASK-42, TASK-43) theo format commit của repo. Không cuốn file khác, không commit `.env`/secret/evidence chứa dữ liệu thật.
2. Push nhánh `dev` lên `origin` (gồm 4 commit ahead + commit TASK-42/43). Ghi SHA trước/sau và xác nhận remote khớp.
3. Deploy riêng MCP relay bằng `scripts/deploy-mcp.sh` theo đúng script; chỉ target `mcp-server` + `caddy`, không restart app CAD/storage-api, không deploy frontend nếu không cần. Nếu script chặn vì điều kiện an toàn, dừng và báo nguyên văn blocker, không tự绕.
4. Sau deploy kiểm live không khóa: `/health`, `/version.json`, `GET /mcp` 405, `POST /mcp` không khóa/khóa sai 401 không stack/secret. Kiểm mã `BROWSER_NOT_CONNECTED` khi chắc chắn không có tab test đang nối; nếu có tab thật của người khác đang nối thì không gửi lệnh ghi và ghi rõ chưa kiểm được an toàn.
5. Nghiệm thu đầu-cuối bằng tài khoản/bản vẽ TEST riêng, không đụng bản vẽ thật:
   - Được dùng khóa MCP hiện có ngay trên Mac/VPS qua file cấu hình bí mật để gọi API, nhưng tuyệt đối không in/ghi khóa, token, session, cookie hay nội dung `.env` vào terminal log, phiếu, evidence hoặc chat. Ưu tiên script tạm đọc khóa trong bộ nhớ và xóa sau khi xong; không để khóa trong lịch sử shell.
   - Mở app live với `?bridge=remote` bằng tài khoản test/bản vẽ test trống. Nếu không có tài khoản test đăng nhập sẵn và không tạo được an toàn, dừng phần e2e, ghi blocker cụ thể; không dùng bản vẽ thật để thay thế.
   - Khóa read: list/call tool đọc đạt; gọi tool ghi bị chặn `SCOPE_FORBIDDEN`.
   - Khóa write: đọc trạng thái; `new_document` đúng guard pristine; thêm rectangle + dimension; đọc lại node/trạng thái khớp kích thước; screenshot viewport; export DXF/PDF nhỏ nếu tool quảng bá; xóa node test thiếu `confirm:true` bị chặn, có confirm mới xóa đúng node test.
   - Kiểm tab mới nhất/fallback chỉ bằng tab test; đóng tab test xong kiểm lại `BROWSER_NOT_CONNECTED`.
   - Evidence chỉ gồm kết quả/mã lỗi/kích thước/số node/ảnh bản vẽ test; che mọi định danh tài khoản nếu có.
6. Cập nhật ROADMAP/TASK-42/TASK-43 đúng trạng thái thật: phần nào đã deploy/đã kiểm live, phần nào còn CHƯA KIỂM. Không đóng TASK-20, không tuyên bố gia cố bảo mật đã xong.

## Ngoài phạm vi

- Không xoay khóa, không đổi mô hình gắn tài khoản/tab, không thêm audit log/rate-limit trong phiếu này.
- Không sửa frontend/schema/documentVersion, không xử lý TASK khác, không xóa/sửa bản vẽ thật.
- Nếu deploy hoặc e2e phát hiện lỗi mới: ghi tái hiện + bằng chứng, sửa hẹp nếu thuộc relay TASK-42 và test hồi quy; lỗi ngoài phạm vi thì dừng báo Quản lý, không tự mở rộng.

## Bàn giao bắt buộc

- Ghi `BÀN GIAO DEPLOY` cuối file: commit/push SHA, deploy thời gian + health/version, test đã chạy, checklist e2e đạt/chưa kiểm từng mục, rollback (commit/container trước), rủi ro còn lại.
- Tự check màn hình thật của bản vẽ test, nhắn bàn giao AI Quản lý, dừng `CHỜ REVIEW`.

---

## BÀN GIAO DEPLOY — CHỜ REVIEW (thợ, 2026-12-21)

### 1. Commit / push

- Trước: nhánh `dev`, HEAD `6f22630e4981dc317f0d80aa999cc57dc7b0c7da`, ahead `origin/dev` 4 commit, cây đúng 5 file modified + TASK-42/TASK-43 untracked (khớp audit TASK-42), không WIP lạ. Đã đọc `git diff` từng file: sửa thật `BROWSER_NOT_CONNECTED` + lọc stack/details allowlist trong `mcp-server/src/server.mjs`, test hồi quy, docs; không secret/bản vẽ thật.
- Commit code: `db6b9382e79b4943813ce9018b2b1d419b12b7ac` — `🐛 fix(mcp): report BROWSER_NOT_CONNECTED and filter browser error stacks`, đúng 7 file (`README-MCP.md`, `ROADMAP.md`, TASK-20 note, `mcp-server/src/server.mjs`, `mcp-server/test/server.test.mjs`, TASK-42, TASK-43), 291 insertions/11 deletions, không `.env`/secret/evidence.
- Push: `origin/dev` `665e361be22ddf8f47f90d97df6c2e55327edd3d` → `db6b9382e79b4943813ce9018b2b1d419b12b7ac` (gồm 4 commit ahead + commit trên); fetch lại xác nhận remote khớp local, cây sạch. Commit docs bàn giao này được ghi SHA trong báo cáo thợ gửi Quản lý (không tự ghi SHA của chính nó vào file).

### 2. Test thật trên Mac (trước commit)

- `npm test --prefix mcp-server` — **13/13 PASS**.
- `npx rstest packages/ai/test/bridge.test.ts packages/ai/test/bridgeClient.test.ts packages/ai/test/entityTools.test.ts packages/ai/test/fileTools.test.ts packages/ai/test/documentTools.test.ts` — **33/33 PASS** (5 file).
- `npx biome check mcp-server/src/server.mjs mcp-server/test/server.test.mjs` — sạch, exit 0. Hook commit (lint-staged/biome) cũng PASS.
- Không chạy build frontend/tsc trong phiếu này: diff chỉ chạm relay `.mjs` + docs (tsc fail có sẵn đã ghi ở TASK-42 §3, không liên quan).

### 3. Deploy MCP relay + kiểm live không khóa

- Baseline 07:59:32 ICT: `/health` 200 `{"status":"ok","version":"1.0.0"}`; `/version.json` 200 `6f22630e` dev, app `0.8.0`, documentVersion `0.7.1`, built/deployed 2026-11-23; `GET /mcp` 405 `METHOD_NOT_ALLOWED`; `POST /mcp` không khóa 401 và khóa sai 401 `UNAUTHORIZED`, không stack/secret.
- Deploy `bash scripts/deploy-mcp.sh` 07:59:59–08:01:25 ICT, exit 0: SSH identity đúng `zomby`/`cad-server*`, frontend release hiện tại đã có `/mcp/ws`, rsync `mcp-server/` trừ `node_modules`/`.env`, build image `autocad-dunvex-mcp-server` (manifest `sha256:03790379ecb63ec92598000a0e28ab82cce78610f46f41744b6a0f5bee7b6f55`), chỉ `up -d mcp-server` (container `autocad-dunvex-mcp-server-1` Recreated/Started) + `up -d caddy` profile https (caddy `Running`, không recreate). Cảnh báo orphan `chili3d`/`storage-api` chỉ là warning compose; script xác nhận hai dịch vụ đó không bị target/restart. Log deploy ở `$TMPDIR` trên Mac (không đưa vào repo).
- Sau deploy 08:01:45 ICT: `/health` 200 ok; `GET /mcp` 405; `POST /mcp` không khóa/khóa sai 401 sạch như baseline. `/version.json` vẫn `6f22630e` (23/11) — đúng kỳ vọng vì chỉ deploy relay, không build/deploy frontend.
- Kiểm khóa thật khi chưa có tab (script tạm đọc `mcp-server/.env` trong bộ nhớ, không in/ghi khóa, đã xóa script sau khi xong): cả khóa read và write `listTools` = 0 tool, gọi `get_document_state` đều trả `BROWSER_NOT_CONNECTED` — chứng minh bản sửa TASK-42 đã live (bản cũ trả `UNKNOWN_TOOL`/`SCOPE_FORBIDDEN`). Không có tab thật nào đang nối tại thời điểm kiểm nên không gửi lệnh ghi nào.
- Rollback: relay trước deploy là image/container từ code `6f22630e` (frontend/version vẫn ở mốc này). Muốn lùi: checkout `6f22630e` cho `mcp-server/` rồi chạy lại `bash scripts/deploy-mcp.sh` (chỉ target `mcp-server`+`caddy`), hoặc revert commit `db6b9382` rồi deploy lại; không cần đụng frontend/`chili3d`/`storage-api`. Chưa thực hiện rollback (deploy đạt).

### 4. Nghiệm thu e2e bản vẽ TEST — CHƯA KIỂM (blocker cụ thể)

Đã mở app live `https://136.66.95.155.sslip.io/?bridge=remote` trên Chrome Mac và tự check màn hình thật: app tải lên Dunvex CAD v0.8.0, trạng thái **chưa đăng nhập** (nút `Đăng nhập / Đăng ký`, `AI bridge (closed)`), không có tài khoản test đăng nhập sẵn. Dialog đăng ký yêu cầu tên đăng nhập/SĐT + tên đơn vị/cửa hàng + tạo mật khẩu trên production; thợ không tự tạo tài khoản/mật khẩu (mật khẩu tài khoản mới phải qua kênh bí mật của anh/Quản lý, không tự nghĩ/ghi vào phiếu/chat) nên dừng phần e2e đúng điều kiện phiếu, không dùng bản vẽ/tài khoản thật thay thế. Tab test chưa đăng nhập đã đóng; probe lại 08:03:27 ICT cả 2 khóa vẫn `listTools` 0 + `BROWSER_NOT_CONNECTED`, script tạm đã xóa, cây sạch.

Checklist e2e từng mục:

| Mục | Trạng thái |
|---|---|
| Khóa read list/call tool đọc; tool ghi bị `SCOPE_FORBIDDEN` trên live | CHƯA KIỂM live (cục bộ PASS ở test relay 13/13) |
| Khóa write đọc trạng thái; `new_document` guard pristine | CHƯA KIỂM live |
| Thêm rectangle + dimension, đọc lại node/kích thước khớp | CHƯA KIỂM live |
| Screenshot viewport bản vẽ test | CHƯA KIỂM (chỉ check màn hình app chưa đăng nhập) |
| Export DXF/PDF nhỏ qua relay | CHƯA KIỂM live |
| Xóa node test thiếu `confirm:true` bị chặn, có confirm xóa đúng node | CHƯA KIỂM live (cục bộ PASS) |
| Tab mới nhất/fallback bằng 2 tab test | CHƯA KIỂM live (cục bộ 2 tab giả lập PASS) |
| Đóng tab test xong kiểm lại `BROWSER_NOT_CONNECTED` | ĐẠT ở dạng chưa đăng nhập: đóng tab, probe lại vẫn `BROWSER_NOT_CONNECTED` cả 2 khóa |
| `BROWSER_NOT_CONNECTED` khi không tab nối (cả 2 khóa) | ĐẠT live sau deploy |

Muốn đóng e2e cần anh/Quản lý cấp tài khoản TEST đăng nhập sẵn trên tab `?bridge=remote` với bản vẽ test trống (hoặc duyệt tạo tài khoản test qua kênh bí mật), rồi chạy lại checklist trên; khóa read/write hiện có đã dùng được qua file cấu hình trên Mac như phiếu cho phép.

**Cập nhật TASK-44 (2026-12-21):** tài khoản test đã được tạo qua kênh bí mật và checklist e2e trên đã chạy live đạt trên bản vẽ test trống — khóa read chặn ghi `SCOPE_FORBIDDEN`, `new_document` pristine + guard, rectangle 120×60 + dimension 120, measure bounds khớp, screenshot, export DXF/PDF, xóa node confirm, tab mới nhất/fallback, cuối bản vẽ test sạch. Lưu ý export PDF lần đầu cold-start `TOOL_TIMEOUT`, retry đạt. Chi tiết evidence ở `TASK-44-mcp-live-e2e-test-drawing.md` §BÀN GIAO; phần e2e của TASK-43 coi như đã đóng, chờ review.

### 5. Trạng thái tài liệu / rủi ro còn lại

- TASK-42/TASK-43/ROADMAP/README-MCP đã cập nhật: sửa relay đã deploy + kiểm live phần không tab; e2e vẽ lúc bàn giao TASK-43 vẫn CHƯA KIỂM, sau đó đã nghiệm thu đạt ở TASK-44 (2026-12-21). Không đóng TASK-20, không tuyên bố gia cố bảo mật xong.
- Rủi ro giữ nguyên như TASK-42 §6: bất kỳ tài khoản đăng nhập nào cũng nối được bridge và tab mới nhất nhận lệnh ghi của khóa write; chưa audit log từng tool call, chưa rate-limit/giới hạn phiên, chưa xác nhận ghi trong trình duyệt. Ngoài phạm vi phiếu này.
- Không xoay khóa, không sửa frontend/schema/documentVersion, không đụng bản vẽ thật, không restart `chili3d`/`storage-api`.

Dừng `CHỜ REVIEW`.
