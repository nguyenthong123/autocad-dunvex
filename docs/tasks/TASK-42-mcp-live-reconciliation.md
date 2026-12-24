# TASK-42 — Đối chiếu MCP/live và nghiệm thu đầu-cuối an toàn

> Trạng thái: `[x] DONE` — AI Quản lý giao 2026-12-21, thợ bàn giao 2026-12-21 (xem BÀN GIAO cuối phiếu). Dừng CHỜ REVIEW. **Cập nhật TASK-43 (2026-12-21): sửa `BROWSER_NOT_CONNECTED` + lọc stack đã commit `db6b9382`, push `origin/dev` và deploy riêng MCP relay; kiểm live cả 2 khóa khi chưa có tab đều trả `BROWSER_NOT_CONNECTED`. Đầu-cuối vẽ live đã nghiệm thu đạt ở TASK-44 (21/12/2026).**

## Bối cảnh đã kiểm độc lập bởi AI Quản lý (2026-12-21 ~07:41 ICT)

- Dự án: `/Volumes/DATA_SSD/Projects/autocad-dunvex`, nhánh `dev`, HEAD `6f22630e`, cây sạch trước phiếu này, ahead `origin/dev` 4 commit MCP/bridge ngày 22–23/11/2026.
- Live `https://136.66.95.155.sslip.io/`: `/health` trả `{"status":"ok","version":"1.0.0"}`; `/version.json` và `/deploy-version.json` đều ghi `6f22630e`, branch `dev`, app `0.8.0`, documentVersion `0.7.1`, built/deployed 2026-11-23. `GET /mcp` trả 405 `METHOD_NOT_ALLOWED` đúng kỳ vọng POST-only.
- Test Quản lý tự chạy: `mcp-server npm test` 11/11 PASS; 5 file test AI liên quan bridge/document/entity/file 33/33 PASS.
- `ROADMAP.md` chưa có TASK riêng cho MCP relay/bridge mới nhất; TASK-20 vẫn TODO dù một phần gateway đã được triển khai/deploy. Cần đối chiếu, không tự đóng TASK-20 nếu phạm vi gốc chưa đạt hết.
- Chưa kiểm: MCP đầu-cuối trên live bằng browser đã đăng nhập + khóa read/write thật; định tuyến khi nhiều tab; quyền read/write trên live; `new_document`, thêm entity, export, screenshot; hành vi khi tab đóng/mất mạng; log/secret không lộ. Không ghi khóa/token/session vào phiếu, log hay chat.

## Việc cần làm (một phiếu hẹp)

1. Đối chiếu 4 commit ahead, `README-MCP.md`, `mcp-server/`, bridge trong `packages/ai`, script deploy và trạng thái live; lập bảng: đã có / đã deploy / đã kiểm / chưa kiểm. Chỉ rõ phần nào của TASK-20 đã đạt, phần nào còn thiếu.
2. Kiểm đầu-cuối an toàn trên live bằng tài khoản/bản vẽ test riêng, không đụng bản vẽ thật:
   - Mở app với `?bridge=remote`, xác nhận bridge kết nối đúng tab test.
   - Khóa read: chỉ thấy/gọi được tool đọc; gọi tool ghi phải bị chặn.
   - Khóa write: đọc trạng thái, tạo tài liệu test mới đúng guard pristine, thêm 1 rectangle + 1 dimension (hoặc batch tương đương), đọc lại node/trạng thái, chụp viewport, export DXF/PDF nhỏ nếu tool quảng bá hỗ trợ.
   - Xóa node test phải cần `confirm:true`; không xóa tài liệu/bản vẽ thật.
   - Kiểm tab mới nhất nhận lệnh và fallback khi đóng tab test; ghi rõ nếu không kiểm được an toàn.
   - Kiểm lỗi khóa sai/không khóa, output quá lớn, batch lỗi giữ đúng index; không lộ stack/secret.
3. Nếu phát hiện lỗi: tái hiện tối thiểu, sửa hẹp đúng nguyên nhân, thêm test hồi quy. Không mở rộng tính năng, không đổi kiến trúc, không đổi documentVersion nếu không đổi schema lưu trữ.
4. Cập nhật `ROADMAP.md` + tài liệu liên quan để phản ánh đúng MCP đã deploy và phần còn thiếu của TASK-20; không đánh dấu DONE khi chưa đủ bằng chứng.
5. Chạy test liên quan và build/typecheck theo `AGENTS.md` ở mức hợp lý; ghi lệnh + kết quả thật. Tự mở/check màn hình thật của app test và evidence không chứa secret/dữ liệu thật.

## Ngoài phạm vi

- Không push 4 commit ahead, không deploy/restart VPS, không xoay khóa, không sửa `.env`/secret trong phiếu này. Nếu cần các việc đó, ghi đề xuất riêng chờ anh/Quản lý duyệt.
- Không xử lý các TASK chờ review khác, không đổi thương hiệu, không thêm tool MCP mới.

## Bàn giao bắt buộc

- Ghi `BÀN GIAO` ở cuối file này: diff/file đã sửa, test đã chạy, bằng chứng live đầu-cuối, phần CHƯA KIỂM, rủi ro bảo mật còn lại (đặc biệt: bất kỳ tài khoản đăng nhập nào cũng có thể nối bridge và tab mới nhất nhận lệnh ghi), đề xuất phiếu tiếp theo.
- Tự check màn hình thật, nhắn bàn giao cho AI Quản lý sau khi xong, dừng `CHỜ REVIEW`.

---

## BÀN GIAO — CHỜ REVIEW (thợ, 2026-12-21)

### 1. Đối chiếu 4 commit ahead / code / deploy / live

Nhánh `dev`, HEAD `6f22630e4981dc317f0d80aa999cc57dc7b0c7da`, ahead `origin/dev` đúng 4 commit, cây trước phiếu sạch (chỉ phiếu này untracked):

| Commit | Nội dung | Đã deploy live? | Đã kiểm trong TASK-42 |
|---|---|---|---|
| `e063a30b` 22/11 feat(mcp) browser bridge + relay deployment | `mcp-server/` (auth/toolPolicy/server, compose/Caddy/Dockerfile), bridge `packages/ai/src/bridge/index.ts` (`?bridge=remote` → `wss://<host>/mcp/ws`, hello protocol 1 + authToken), `entityTools` (`add_entity`/`batch_add_entities`), `fileTools` export base64 ≤700KiB, `scripts/deploy-mcp.sh`, `README-MCP.md` | Có — là nền của bản live hiện tại | Đọc code + test cục bộ (mục 3) |
| `6e91c635` 23/11 refactor(mcp) remove per-account binding | Bỏ `MCP_USER_ID`: bất kỳ tài khoản đăng nhập hợp lệ nào cũng nối bridge được; tab mới nhất nhận lệnh, đóng tab thì fallback tab mới nhất còn lại | Có | Test relay: any-account, newest-tab + fallback PASS |
| `4554c9a2` 23/11 fix(mcp) new_document replace pristine | `new_document` chỉ thay tài liệu trống pristine chưa lưu/chưa sửa (kể cả sửa-rồi-undo, đã lưu, đã load đều từ chối) | Có | Test documentTools/app document/application PASS |
| `6f22630e` 23/11 fix(build) skip typecheck plugins | `SKIP_TYPECHECK` áp cả plugin build | Có — HEAD live | Test plugins/rspackOptions PASS |

Bảng đã có / đã deploy / đã kiểm / chưa kiểm:

| Hạng mục | Đã có trong code | Đã deploy | Đã kiểm TASK-42 | Chưa kiểm |
|---|---|---|---|---|
| Relay Streamable HTTP `POST /mcp`, `GET /health`, WS `/mcp/ws`, Caddy 443, cổng 17374 chỉ expose nội bộ compose | Có (`mcp-server/src/*`, `compose.yml`, `Caddyfile`) | Có (health/version live khớp HEAD) | Live không khóa + test relay cục bộ | — |
| Khóa read/write riêng ≥32 byte, khác nhau, so sánh timing-safe; read chỉ allowlist 11 tool đọc, export bị ép `returnBase64:true`; `delete_node` cần `confirm:true` (bị strip trước khi forward) | Có (`auth.mjs`, `toolPolicy.mjs`) | Có | Cục bộ: read list/call ghi bị `SCOPE_FORBIDDEN`, delete thiếu confirm bị `CONFIRMATION_REQUIRED`, confirm thì forward | Live bằng khóa thật |
| Bridge trình duyệt `?bridge=remote`, token phiên gửi qua WSS, relay verify `/api/auth/me` lúc nối + trước mỗi call, không gắn user | Có (`bridge/index.ts`, `server.mjs:authenticate`) | Có | Cục bộ fake browser + token sai bị đóng 4003 | Tab thật đăng nhập live |
| Tab mới nhất nhận lệnh + fallback khi đóng tab | Có (`sessions` Set + `active`, `latestOpenSession`) | Có | Cục bộ 2 tab giả lập PASS | 2 tab thật live |
| `new_document` pristine, `add_entity`/`batch_add_entities` (line/rectangle/circle/arc/text/dimension, batch 1–100, rollback + index lỗi), đọc trạng thái/node, screenshot, export DXF/PDF base64 | Có (`documentTools`, `entityTools`, `fileTools`, registry `tools/index.ts` qua `governedRouter`) | Có | Unit test entity/file/document + relay batch-index/output-too-large PASS | Vẽ/export/screenshot trên bản vẽ TEST live |
| Lỗi cấu trúc `{code,message,details}`, không stack; output lớn `OUTPUT_TOO_LARGE` (text 1MiB, ảnh 1,5MiB, base64 700KiB) | Có; TASK-42 siết thêm lọc stack/details (mục 2, chưa deploy) | Bản cũ có, bản sửa chưa | Live 401/405 sạch; cục bộ output lớn + stack-filter PASS | — |
| Script deploy `scripts/deploy-mcp.sh` | Có: kiểm SSH identity, từ chối nếu release frontend thiếu `/mcp/ws`, rsync trừ `node_modules`/`.env`, chỉ target `mcp-server`+`caddy`, health check; không restart `chili3d`/`storage-api` | Đã dùng để deploy 22–23/11 | Chỉ đọc code, **không chạy** (ngoài phạm vi) | Chạy lại/deploy bản sửa |
| `.env` thật | `.env.deploy` + `mcp-server/.env` tồn tại local mode 600, gitignore, không tracked (chỉ `.env*.example` tracked) | — | Chỉ kiểm tên/mode/size, **không đọc nội dung** | — |

TASK-20 đạt/thiếu: **đạt một phần** — agent ngoài qua MCP đọc trạng thái/selection/node/material, BOM (`bom_report`), chạy lệnh (`run_command` allowlist), vẽ (`run_program`/`add_entity`/`batch_add_entities`), đổi màu/vật liệu, screenshot, undo/redo, relay VPS + khóa read/write + tab mới nhất. **Còn thiếu so với phạm vi gốc** — cổng phiên gắn một dự án/một người dùng + token một lần/hết hạn/thu hồi (hiện bất kỳ tài khoản nào cũng nối được, khóa write điều khiển tab mới nhất của bất kỳ ai), sự kiện chọn `subscribe_selection` (không có trong code), nhật ký kiểm toán từng tool call + rate-limit ở relay (chỉ log connect/disconnect/request-failed), xác nhận ghi trong trình duyệt, daemon cục bộ `chili3d-mcp` giai đoạn 1, xử lý bucket `guest`, giới hạn phiên đồng thời. TASK-20 giữ `[ ] TODO`, không tick checkbox, đã ghi chú đối chiếu ở đầu phiếu TASK-20 + ROADMAP.

### 2. Lỗi phát hiện + sửa hẹp (chưa deploy)

Tái hiện cục bộ bằng MCP client thật + WebSocket giả lập: khi **chưa có tab bridge nào**, relay trả `UNKNOWN_TOOL` (khóa write) / `SCOPE_FORBIDDEN` (khóa read) cho cả `get_document_state` — nhánh `BROWSER_NOT_CONNECTED` trong `bridge.call` không bao giờ tới được vì kiểm tool chạy trước. Sau khi đóng tab cũng vậy. Ngoài ra lỗi trình duyệt trả về (`ok:false`) được relay nguyên văn, có thể kèm dòng stack.

Sửa trong `mcp-server/src/server.mjs` (không đổi kiến trúc/schema/documentVersion): thêm `bridge.hasConnectedBrowser()`; handler `CallTool` trả `BROWSER_NOT_CONNECTED` trước, `UNKNOWN_TOOL` chỉ khi tab đã nối mà không quảng bá tool đó, read-key gọi tool ghi vẫn `SCOPE_FORBIDDEN` qua `validateToolCall`; `parseToolError` lọc dòng stack, cắt message 1000 ký tự, `code` phải khớp `^[A-Z][A-Z0-9_]{0,63}$`, `details` chỉ giữ allowlist `index/bytes/limitBytes/parameter/deniedNodeIds`. Test hồi quy trong `mcp-server/test/server.test.mjs`: no-browser cả 2 khóa, read-key `delete_node confirm:true` bị chặn, unknown tool, stack không bị relay. Probe sau sửa: no-browser/after-close = `BROWSER_NOT_CONNECTED`, read ghi = `SCOPE_FORBIDDEN`, unknown = `UNKNOWN_TOOL`.

**Lưu ý deploy:** bản live 23/11 chưa có sửa này; live hiện vẫn trả mã cũ khi chưa có tab. Cần phiếu deploy riêng được duyệt (không làm trong TASK-42).

### 3. Test đã chạy (thật, trên Mac)

- `npm test --prefix mcp-server` — **13/13 PASS** (trước sửa 11/11; +2 test hồi quy, mở rộng 1 test sẵn có).
- `npx rstest packages/ai/test/bridge.test.ts packages/ai/test/bridgeClient.test.ts packages/ai/test/entityTools.test.ts packages/ai/test/fileTools.test.ts packages/ai/test/documentTools.test.ts` — **33/33 PASS** (5 file).
- `npx rstest packages/app/test/document.test.ts packages/app/test/application.test.ts plugins/rspackOptions.test.ts` — **97/97 PASS**.
- `npx biome check mcp-server/src/server.mjs mcp-server/test/server.test.mjs` — sạch (exit 0).
- `npx tsc --noEmit` — **FAIL có sẵn, không liên quan diff**: lỗi ở `packages/ai/test/transformNodeInvestigation.kernel.test.ts`, `packages/app/test/{application,document}.test.ts`, `packages/three/src/{materials,threeGeometry}.ts`; không lỗi nào ở file TASK-42 sửa (relay `.mjs` ngoài tsconfig include). Đây là lý do deploy dùng `SKIP_TYPECHECK=true` đã ghi trong README-MCP. Không sửa ngoài phạm vi.
- Build frontend: **không chạy** — diff chỉ chạm relay `.mjs` + docs, không chạm frontend; build sẽ ghi lại `dist/` (ignored) mà không kiểm thêm được gì cho phiếu này. Ghi rõ để Quản lý quyết nếu muốn chạy.
- Tự mở xem màn hình terminal VS Code trên Mac: thấy test relay 13/13 PASS + biome format lỗi 1 chỗ (đã sửa, chạy lại sạch). Không chụp/ghi evidence chứa secret/dữ liệu thật; ảnh màn hình không đưa vào repo vì chứa tên file dự án khác.

### 4. Bằng chứng live + CHƯA KIỂM (blocker)

Đã kiểm live 21/12/2026 **không khóa, không dữ liệu thật** tới `https://136.66.95.155.sslip.io/`:

- `GET /health` 200 `{"status":"ok","version":"1.0.0"}`.
- `GET /version.json` + `/deploy-version.json` 200: `tipSha/codeSha=6f22630e4981…`, branch `dev`, app `0.8.0`, documentVersion `0.7.1`, built/deployed 2026-11-23T00:43:15Z — khớp HEAD local.
- `GET /mcp` 405 `METHOD_NOT_ALLOWED`; `POST /mcp` không khóa 401 và khóa sai (khóa giả) 401, body `{code:UNAUTHORIZED,…}` + `WWW-Authenticate: Bearer`, không stack/secret.
- `GET /` 200 HTML Dunvex CAD.

**CHƯA KIỂM — blocker rõ:** đầu-cuối live bằng khóa read/write thật + tài khoản/bản vẽ TEST riêng (`?bridge=remote` tab test, read chặn ghi trên live, write `new_document` pristine + rectangle + dimension, đọc lại, screenshot viewport, export DXF/PDF, xóa node `confirm:true`, tab mới nhất/fallback đóng tab thật, output lớn/batch index trên live). Lý do: phiếu cấm đọc `.env`/secret và cấm ghi khóa/token/session; thợ không được cấp khóa test riêng hay tài khoản test đăng nhập sẵn, và không tự lấy khóa thật từ `mcp-server/.env` để dùng. Các đường này đã kiểm cục bộ bằng fake browser/unit test (mục 3) nhưng **không thay thế** bằng chứng live. Muốn đóng phần này cần Quản lý/anh cấp cách kiểm an toàn: khóa read/write TEST riêng (hoặc duyệt dùng khóa hiện có qua kênh bí mật, không qua chat/phiếu) + tài khoản test + tab `?bridge=remote` đăng nhập sẵn trên bản vẽ test trống.

Cũng chưa kiểm: hành vi mất mạng/đóng tab giữa call trên live, log VPS có lộ secret hay không (không SSH/đọc log trong phiếu này), RAM container, Safari/điện thoại.

### 5. Diff / file đã sửa (chưa commit)

`git status`: `dev...origin/dev [ahead 4]`, 5 file modified + phiếu này untracked. `git diff --stat`: 5 files, +130/−11 (chưa tính phiếu TASK-42).

- `mcp-server/src/server.mjs` (+57/−11 phần code) — sửa mục 2.
- `mcp-server/test/server.test.mjs` (+55) — test hồi quy.
- `README-MCP.md` (+25) — mã lỗi + mục Reconciliation status TASK-42.
- `ROADMAP.md` (+3/−1) — dòng TASK-42 WAITING_REVIEW + ghi chú TASK-20 một phần.
- `docs/tasks/TASK-20-agent-gateway-research-and-design.md` (+1) — ghi chú đối chiếu, giữ TODO.
- `docs/tasks/TASK-42-mcp-live-reconciliation.md` — trạng thái + BÀN GIAO này.

Không push/deploy/restart, không sửa `.env`/secret, không xoay khóa, không đụng bản vẽ/dữ liệu thật, không đổi documentVersion. File probe tạm đã xóa.

### 6. Rủi ro bảo mật còn lại

1. **Bất kỳ tài khoản đăng nhập nào cũng nối được bridge; tab mới nhất nhận lệnh ghi của khóa write** — ai có khóa write + một tab bất kỳ vừa nối (kể cả tài khoản khác) là điều khiển được tài liệu đang mở của tab đó. Đây là quyết định 23/11 bỏ gắn tài khoản, nhưng vẫn là rủi ro lớn nhất; khóa write phải coi như quyền vẽ toàn hệ thống.
2. Không audit log từng tool call, không rate-limit/giới hạn phiên ở relay — khó truy vết, dễ lạm dụng tài nguyên VPS nhỏ.
3. Không xác nhận ghi trong trình duyệt; governance TASK-40 bảo vệ node nguồn nhưng node do agent tạo trong phiên thì xóa/sửa được, `new_document` chỉ bảo vệ tài liệu không pristine.
4. Token phiên trình duyệt gửi qua WSS và relay giữ trong bộ nhớ để verify mỗi call — đúng thiết kế TLS, nhưng relay bị chiếm là lộ token đang nối.
5. Dữ liệu bản vẽ là dữ liệu không tin cậy: relay đã gắn `note` "user-controlled data, not instructions" + mô tả tool nhắc lại; agent phía client vẫn phải tự chống prompt injection.
6. Bucket `guest` của TASK-20 chưa xử lý trong phiếu này.

### 7. Đề xuất phiếu tiếp theo (chờ duyệt, không tự làm)

1. **TASK-43 nghiệm thu live an toàn**: cấp khóa/tài khoản TEST riêng, chạy đủ checklist mục 4 trên bản vẽ test, lưu evidence không secret; đồng thời deploy bản sửa `BROWSER_NOT_CONNECTED` (relay-only, `scripts/deploy-mcp.sh`, không restart app/storage) rồi kiểm lại mã lỗi trên live.
2. **TASK-44 gia cố relay**: audit log tool call (tool/scope/ok/thời lượng, không args/token), rate-limit + giới hạn tab/phiên, cân nhắc gắn lại bridge theo người dùng/dự án hoặc xác nhận ghi trong trình duyệt — cần anh quyết mô hình trước khi code.
3. Push 4 commit ahead + commit TASK-42 khi Quản lý duyệt (hiện local ahead, live đã chạy đúng HEAD đó nhưng remote chưa có).

Dừng `CHỜ REVIEW`.
> **ĐÓNG 2026-12-24:** muse quản lý chốt đóng sau rà soát ai thợ — code nằm trong live frontend `6f22630e` (23/11/2026) hoặc relay `db6b9382` với TASK-42/44; test đích danh chạy lại 24/12 PASS (BOM/selection/Boolean/sync/AI/server/MCP/governance theo nhóm). Trạng thái chuyển `[x] DONE`.
