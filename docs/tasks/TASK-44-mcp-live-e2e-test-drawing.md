# TASK-44 — Nghiệm thu MCP live đầu-cuối trên bản vẽ test

> Trạng thái: `[x] DONE` — thợ đã nghiệm thu MCP live đầu-cuối trên bản vẽ test 2026-12-21 (xem `BÀN GIAO` cuối phiếu), bản vẽ test đã xóa node và sạch, tab test chính giữ đăng nhập/bridge Connected. Đã đóng sau nghiệm thu TASK-44.

## Căn cứ

- TASK-43 đã deploy MCP relay `db6b9382`, docs `6a23dc8d`, live health ok, test 13/13 + bridge 33/33 PASS; còn thiếu e2e vẽ vì chưa có tài khoản test.
- Anh đã duyệt tạo tài khoản test. Tài khoản test tên đăng nhập `muse test`, đơn vị `Dunvex CAD Test`, mật khẩu lưu Secure Vault (không ghi vào phiếu/chat/log). Tab live `https://136.66.95.155.sslip.io/?bridge=remote` đang đăng nhập, bridge Connected, bản vẽ test trống.

## Việc cần làm

1. Xác nhận đúng tab test đang nối bridge trước mọi lệnh ghi: khóa read `listTools` thấy tool đọc, `get_document_state` trả bản vẽ test trống/đúng trạng thái. Nếu trạng thái cho thấy bản vẽ không trống hoặc nghi là tab/tài khoản thật, dừng ngay và báo Quản lý, không gửi lệnh ghi.
2. Khóa read: list/call tool đọc đạt; gọi một tool ghi phải bị chặn `SCOPE_FORBIDDEN`.
3. Khóa write: đọc trạng thái; kiểm `new_document` guard pristine đúng thiết kế; thêm 1 rectangle + 1 dimension bằng tool quảng bá; đọc lại node/trạng thái, đối chiếu kích thước/tọa độ.
4. Chụp screenshot viewport bản vẽ test; export DXF và PDF nhỏ nếu tool quảng bá hỗ trợ, kiểm file/nội dung cơ bản không rỗng.
5. Xóa node test: thiếu `confirm:true` bị chặn; có `confirm:true` xóa đúng node test, đọc lại trạng thái xác nhận.
6. Kiểm tab mới nhất/fallback chỉ bằng tab test thứ hai cùng tài khoản test nếu mở an toàn; đóng tab test phụ rồi xác nhận lệnh quay về tab test còn lại. Cuối cùng giữ một tab test đăng nhập, bridge Connected, bản vẽ test sạch sau khi xóa node test; không đóng tab chính nếu Quản lý chưa yêu cầu.
7. Dùng khóa MCP hiện có qua file cấu hình bí mật trên Mac như TASK-43 đã làm: script tạm đọc trong bộ nhớ, không in/ghi khóa/token/session/cookie, xóa script tạm sau khi xong.
8. Cập nhật TASK-43/TASK-44/ROADMAP đúng kết quả thật. Nếu e2e đạt hết, ghi rõ TASK-43 phần e2e đã đóng; không đóng TASK-20, không tuyên bố gia cố bảo mật xong. Commit/push docs kết quả nếu cây chỉ gồm docs của phiếu này; không deploy lại relay nếu không sửa code.

## Ngoài phạm vi

- Không đụng bản vẽ/tài khoản thật, không xoay khóa, không đổi mô hình bảo mật, không thêm audit log/rate-limit, không sửa frontend/schema/documentVersion.
- Phát hiện lỗi: ghi tái hiện + evidence, sửa hẹp nếu thuộc relay/bridge và thêm test hồi quy; deploy lại chỉ khi sửa code relay và ghi rõ. Lỗi ngoài phạm vi dừng báo Quản lý.

## Bàn giao bắt buộc

- Ghi `BÀN GIAO` cuối file: checklist từng mục đạt/chưa kiểm, kích thước/node/export/screenshot evidence không secret, commit/push SHA nếu có, rủi ro còn lại.
- Tự check màn hình thật của bản vẽ test, nhắn bàn giao AI Quản lý, dừng `CHỜ REVIEW`.

---

## BÀN GIAO — CHỜ REVIEW (thợ, 2026-12-21)

### 1. Điều kiện an toàn trước lệnh ghi

- Tab Chrome Mac `https://136.66.95.155.sslip.io/?bridge=remote`, màn hình thật hiện tài khoản test `muse test` / `Dunvex CAD Test`, AI bridge Connected, bản vẽ trống. Probe chỉ đọc trước mọi lệnh ghi: khóa read `listTools` 11 tool đọc, khóa write 44 tool; cả hai `get_document_state` trả `name: "Dự án 1"`, `nodeCount: 0`, `nodes: []`. Đúng bản vẽ test trống nên mới gửi lệnh ghi; không đụng bản vẽ/tài khoản thật.
- Khóa MCP đọc từ file cấu hình bí mật trên Mac trong bộ nhớ của script tạm, không in/ghi khóa/token/session/cookie vào terminal log, phiếu hay evidence. Script tạm `mcp-server/task44-tmp.mjs` đã xóa sau khi xong (kiểm `ls` báo No such file). Evidence số liệu ở `/tmp/task44-*.txt/json` + file export/screenshot `/tmp/task44-*` trên Mac, không đưa vào repo.
- `/health` sau nghiệm thu 08:23:06 ICT: HTTP 200 `{"status":"ok","version":"1.0.0"}`. Không sửa code, không deploy lại relay.

### 2. Checklist e2e

| Mục | Kết quả thật |
|---|---|
| Khóa read list/call tool đọc | ĐẠT — 11 tool đúng allowlist đọc (`get_document_state`, `get_selection`, `get_ribbon`, `get_node_properties`, `capture_screenshot`, `export_nodes`, `list_materials`, `get_material`, `capture_views`, `measure_nodes`, `bom_report`); `get_document_state` đạt |
| Khóa read gọi tool ghi | ĐẠT — `add_entity` rectangle bị chặn `SCOPE_FORBIDDEN`, trạng thái sau đó vẫn `nodeCount: 0` |
| Khóa write đọc trạng thái + `new_document` pristine | ĐẠT — `new_document {name:"TASK-44 MCP Test"}` trả `creation:"replaced_pristine"`, `details.replacedDocument.name:"Dự án 1"`; trạng thái mới tên `TASK-44 MCP Test`, `nodeCount: 0` |
| `new_document` guard khi đã có node | ĐẠT — sau khi vẽ, gọi `new_document` nữa bị từ chối `CAD_TOOL_ERROR` ("A document is already open… never replaces an open document"), node giữ nguyên |
| Thêm rectangle + dimension | ĐẠT — rectangle `TASK44-RECT-120x60` origin `(0,0)` 120×60 mm, node `UYgwmMfM6nIZ0RsMhTbMU` (`EditableShapeNode`, `shapeKind:"face"`); dimension `TASK44-DIM-120` từ `(0,0)` tới `(120,0)`, textPoint `(60,-15)`, node `k6UWfpWj5GWSguutDw99T` (`DimensionAnnotation`); `nodeCount: 2` |
| Đọc lại node/kích thước | ĐẠT — `get_node_properties` đúng 2 node/tên/loại; `measure_nodes {nodeIds:[rectangle]}` trả bounds min `(0,0,0)` max `(120,60,0)`, dimensions `x:120, y:60, z:0` khớp đầu vào |
| Screenshot viewport | ĐẠT — `capture_screenshot` JPEG 9.858 byte (sha256 `6274c6fc…f4fdd74`) thấy rectangle + đường dimension; sau `fit_content` chụp lại JPEG 22.027 byte (sha256 `0e6721c3…90ddf`) thấy rõ mặt rectangle và dimension vàng. Màn hình Chrome thật cũng hiện cây `TASK44-RECT-120x60` / `TASK44-DIM-120` và hình tương ứng |
| Export DXF | ĐẠT — `export_nodes {format:".dxf", returnBase64:true}` file `task44-mcp-test.dxf` 424 byte (sha256 `dd2ee5ad…f24cf`), nội dung có `SECTION`/`ENTITIES`/`LINE`, tọa độ `120.000000`/`60.000000` |
| Export PDF | ĐẠT có lưu ý — lần export PDF đầu tiên (cả 2 node) trả `TOOL_TIMEOUT` (relay timeout ~15 giây, cold-start exporter); thử lại chỉ rectangle đạt `task44-rect.pdf` 3.955 byte trong 1.962 ms, thử lại cả rectangle+dimension đạt `task44-both.pdf` 4.482 byte trong 929 ms (sha256 `1c314585…62b0c3`), header `%PDF-`, có `%%EOF`, PDF 1.7. Không sửa code vì retry đạt và lỗi không tái hiện khi exporter đã nóng; rủi ro cold-start ghi ở §3 |
| Xóa node thiếu confirm | ĐẠT — `delete_node` không `confirm` và `confirm:false` đều bị chặn `CONFIRMATION_REQUIRED`, node còn nguyên |
| Xóa node có `confirm:true` | ĐẠT — xóa đúng rectangle rồi dimension, kết quả `deleted` khớp từng node ID; trạng thái cuối `TASK-44 MCP Test`, `nodeCount: 0` |
| Tab mới nhất/fallback | ĐẠT — mở tab test thứ hai cùng tài khoản test `?bridge=remote` (màn hình chào, AI bridge xanh, chưa mở document): probe MCP trả `hasActiveDocument:false`, khác tab chính `nodeCount:2`, chứng minh lệnh đi tab mới nhất; đóng tab phụ, probe lại quay về tab chính `TASK-44 MCP Test`, `nodeCount:2` trước khi xóa node. Không gửi lệnh ghi vào tab phụ |
| Trạng thái cuối | ĐẠT — một tab test chính giữ đăng nhập, bridge Connected, bản vẽ `TASK-44 MCP Test` sạch `nodeCount: 0`, màn hình thật cây đối tượng chỉ còn root bản vẽ, viewport trống, trạng thái đồng bộ VPS hiện đã đồng bộ |

### 3. Trạng thái tài liệu / rủi ro còn lại

- TASK-43 phần e2e vẽ đã đóng bằng phiếu này; TASK-43/TASK-44/ROADMAP/README-MCP đã cập nhật đúng kết quả. Không đóng TASK-20, không tuyên bố gia cố bảo mật xong.
- Rủi ro giữ nguyên: bất kỳ tài khoản đăng nhập nào cũng nối được bridge, tab mới nhất nhận lệnh ghi của khóa write; chưa audit log từng tool call, chưa rate-limit/giới hạn phiên, chưa xác nhận ghi trong trình duyệt. Ngoài phạm vi phiếu này.
- Rủi ro mới ghi nhận: export PDF lần đầu sau khi tab/exporter nguội có thể vượt timeout relay ~15 giây và trả `TOOL_TIMEOUT`; retry ngay sau đó đạt dưới 2 giây. Nếu Quản lý muốn xử lý, cần phiếu riêng cân nhắc tăng timeout export hoặc làm nóng exporter, kèm test hồi quy — thợ không tự sửa ngoài phạm vi.
- Commit/push docs: cây trước commit chỉ gồm docs của phiếu này (TASK-43/TASK-44/ROADMAP/README-MCP), không code/secret/evidence; SHA commit/push ghi trong báo cáo thợ gửi Quản lý (không tự ghi SHA của chính commit vào file). Rollback docs: revert commit docs đó; không có deploy nên không rollback relay.

Dừng `CHỜ REVIEW`.
> **ĐÓNG 2026-12-24:** muse quản lý chốt đóng sau rà soát ai thợ — code nằm trong live frontend `6f22630e` (23/11/2026) hoặc relay `db6b9382` với TASK-42/44; test đích danh chạy lại 24/12 PASS (BOM/selection/Boolean/sync/AI/server/MCP/governance theo nhóm). Trạng thái chuyển `[x] DONE`.
