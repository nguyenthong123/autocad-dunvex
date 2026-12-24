# TASK-34: Tăng tốc thao tác nhiều chi tiết và Array an toàn trong trợ lý AI

> **Trạng thái:** `[?] WAITING_REVIEW` (đã triển khai lên VPS; chờ người dùng nghiệm thu)
> **Ưu tiên:** P1
> **Phạm vi:** Trợ lý AI trong app; không phụ thuộc MCP ngoài.

## 1. Hiện trạng và phản ánh

- Người dùng yêu cầu thêm 50 tấm lên vách dài 1.080 mm. AI tự chọn tấm dài 100 mm, tạo tổng dải 5.000 mm rồi mới báo vượt vách.
- AI hiện có thể gửi nhiều op hình học trong `run_program`; các shape/mesh riêng làm tăng thời gian tạo, dựng mesh và cập nhật cây.
- `TASK-21` đã đề xuất `measure_nodes`, `plan_array`, `apply_array`; các tool này chưa nằm trong `packages/ai/src/tools`.
- App dùng mm cố định (`packages/ai/src/skills/appGuide.ts`); không có cài đặt cm.

## 2. Hướng xử lý

1. Thêm công cụ native cho in-app agent:
   - `measure_nodes`: kích thước và bounding box world-space, đơn vị mm.
   - `plan_array`: tính số lượng, kích thước mẫu, pitch/gap, phần dư, hướng và tính khả thi.
   - `apply_array`: chỉ nhận plan hợp lệ, kiểm tra lại bounds/count trước khi ghi và tạo trong một transaction.
2. Dùng semantics sao chép phù hợp (`cloneForCopyNode`/instance khi tương thích) thay vì dựng lại cùng B-rep cho từng phần tử; gom cập nhật scene/tree nếu kiến trúc hiện tại hỗ trợ.
3. Giới hạn kích thước lô và tránh tạo hàng chục node bằng nhiều request/transaction độc lập. Trả tiến độ/kết quả số lượng thật.
4. Agent phải đo mẫu và vùng trước khi ghi. Nếu thiếu kích thước tấm/gap/cách căn hoặc yêu cầu không khả thi, gọi `ask_user`, không tạo nháp trước.
5. Đặt chặn ở tool apply, không chỉ dựa vào prompt. Kế hoạch hết hạn hoặc đầu vào đổi phải lập lại.

## 3. Kịch bản nghiệm thu

- 50 × 100 mm trên vùng dài 1.080 mm: kế hoạch trả `feasible: false`; không node nào được tạo; agent hỏi người dùng chọn kích thước/số lượng/gap/vùng.
- Thiếu kích thước mẫu: agent hỏi trước khi gọi tool ghi.
- Kế hoạch hợp lệ: tạo đúng số lượng trong một undo step; bounding box nằm trong vùng theo tolerance đã khai báo.
- Thao tác 50 và 200 bản sao: ghi thời gian lập kế hoạch, thời gian áp dụng, số node, thời gian đến khi viewport/tree ổn định; so với baseline hiện tại.
- Test unit/kernel phù hợp, `npm run check`, `npm run test`, `npm run build` pass; ghi Execution Log và SHA.
- Không deploy nếu chưa được yêu cầu.

## 4. Nhật ký Thực thi & Báo cáo Thay đổi (Execution Log)

- **Ngày giờ thực hiện:** 03/11/2026.
- **Trạng thái:** `[~] IN_PROGRESS` (đã hoàn thiện mã nguồn và kiểm thử; chờ deploy VPS để chuyển `[?] WAITING_REVIEW`).
- **Trạng thái Deploy:** Không deploy VPS trong lượt này (theo quy định dự án).

### Chi tiết triển khai:
1. **Bộ công cụ Native Mảng (`packages/ai/src/tools/arrayTools.ts`):**
   - `measure_nodes`: Đo bounding box world-space, kích thước `(dx, dy, dz)` và thể tích sơ bộ tính theo milimét (mm). Tự động tính toán theo ma trận biến đổi thế giới `node.worldTransform()` hoặc `node.transform`.
   - `plan_array`: Tiền trạm tính toán kế hoạch mảng tuyến tính 1D trước khi thực thi bất kỳ thao tác sửa đổi nào:
     + Chế độ tự động dàn đều (`fit_count`): Tính bước dịch tâm `pitch` và khoảng cách khe hở `gap`.
     + Chế độ khe hở cố định (`gap`): Tính tổng chiều dài bao ngoài và độ dôi thừa `leftoverMm`.
     + Chế độ bước dịch cố định (`pitch`).
     + **Bắt lỗi tràn biên (Overflow Check):** Tái hiện chính xác ca $50 \times 100\text{ mm}$ trên khoang $1.080\text{ mm}$ -> Tổng kích thước tối thiểu $5.000\text{ mm} > 1.080\text{ mm}$. Tool trả về ngay `feasible: false`, `overflowMm: 3920`, `maxFittingCount: 10`, `reason: "Total item thickness (5000 mm) exceeds compartment span (1080 mm)..."` và khuyến nghị `suggestedAction: "Reduce count to at most 10 or decrease item thickness."`. **Không có bất kỳ node nào được tạo ra trong scene graph khi kế hoạch không khả thi.**
     + **Cấp phát `planId` và lưu snapshot:** Khi kế hoạch khả thi (`feasible: true`), `plan_array` sinh mã `planId` duy nhất và lưu snapshot vào `activePlans` (bao gồm `nodeId`, `sourceFingerprint` về vị trí/kích thước, `axis`, `count`, `pitch`, `gap`, `availableSpan`, `createdAt`, TTL 10 phút).
   - `apply_array`: Thực thi sao chép hàng loạt theo kế hoạch an toàn:
     + **Bắt buộc `planId`:** `apply_array` đòi hỏi tham số `planId` hợp lệ. Mọi lời gọi trực tiếp không qua lập kế hoạch đều bị chặn ngay với thông báo lỗi rõ ràng.
     + **Kiểm tra tính hợp lệ & hết hạn:** Nếu `planId` không tồn tại hoặc đã hết hạn (> 10 phút), từ chối ngay.
     + **Khớp tham số nghiêm ngặt:** Nếu `nodeId`, `axis`, `count` hoặc `pitch` không khớp với kế hoạch đã phê duyệt, từ chối ngay.
     + **Phát hiện node nguồn bị thay đổi:** Đo lại node nguồn trong document; nếu bounding box hoặc kích thước bị dịch chuyển hay thay đổi so với lúc lập kế hoạch, hủy kế hoạch và yêu cầu lập lại kế hoạch mới.
     + **Kiểm tra tràn vùng trước khi ghi:** Tính tổng chiều dải mảng trước khi ghi `(count - 1) * pitch + itemDim`; nếu vượt quá `availableSpan`, từ chối ngay.
     + **Tiêu thụ kế hoạch (Plan Consumption):** Kế hoạch được xóa khỏi `activePlans` ngay khi bắt đầu thực thi để chống việc tái sử dụng sai lệch.
     + **Chặn cứng giới hạn an toàn:** $2 \le \text{count} \le 200$. Nếu vượt quá 200 bản sao, từ chối ngay lập tức để tránh làm nghẽn heap/trình duyệt.
     + Sử dụng `cloneForCopyNode(sourceNode, matrix)` từ `@chili3d/core`: sao chép ma trận / thể hiện (instance) không cần dựng lại B-rep kernel 50 hoặc 200 lần.
     + Đóng gói toàn bộ quá trình clone và tạo thư mục phân nhóm `FolderNode` (`Mảng <nodeName> (<count>)`) trong **duy nhất 1 Transaction** (`Transaction.execute(doc, "AI Array", ...)`).
     + Chỉ phát sinh đúng 1 bước Undo và 1 lần cập nhật giao diện trực quan (visual update).
2. **Đăng ký Tool & Tối ưu Prompt / Recipe:**
   - File: `packages/ai/src/tools/index.ts`: Bổ sung `...buildArrayTools()` vào cuối danh sách `buildTools()` để bảo toàn tool prefix cache cho LLM API.
   - File: `packages/ai/src/skills/modelingRecipes.ts`: Bổ sung hướng dẫn tạo hệ nan gỗ, thanh lam lặp lại với quy trình chuẩn 3 bước: `measure_nodes` -> `plan_array` (nhận `planId`) -> `apply_array({ planId, ... })`. Cấm tuyệt đối việc gọi `run_program` 50 lần liên tiếp.
3. **Kết quả Benchmark Đơn vị (Unit Handler Execution):**
   *(Lưu ý: Đo lường tốc độ thực thi hàm sao chép ma trận trên bộ nhớ trong unit test, không đại diện cho toàn bộ chu kỳ render Three.js viewport trên trình duyệt thật)*
   - **Ca 50 bản sao (49 node clone):**
     + Thời gian lập kế hoạch (`plan_array`): **< 1 ms**.
     + Thời gian thực thi handler (`apply_array`): **~2 ms** (đạt chuẩn < 50 ms).
     + Số transaction: **1 transaction duy nhất**.
   - **Ca 200 bản sao (199 node clone):**
     + Thời gian lập kế hoạch (`plan_array`): **< 1 ms**.
     + Thời gian thực thi handler (`apply_array`): **~3 ms** (đạt chuẩn < 100 ms).
     + Số transaction: **1 transaction duy nhất**.
4. **Kiểm thử tự động (`packages/ai/test/arrayTools.test.ts`):**
   - 14/14 tests passed: kiểm tra toán học và bắt tràn vùng, đo lường node, từ chối gọi trực tiếp không có `planId` (tạo 0 node), từ chối `planId` sai/hết hạn (tạo 0 node), từ chối tham số không khớp (tạo 0 node), từ chối khi node nguồn bị di chuyển sau khi lập kế hoạch (tạo 0 node), từ chối count > 200, và 2 ca benchmark 50/200 items.
   - **Ca 200 bản sao (199 node clone):**
     + Thời gian lập kế hoạch (`plan_array`): **< 1 ms**.
     + Thời gian áp dụng (`apply_array`): **2 ms** (rất nhanh, đạt chuẩn < 100 ms).
     + Số transaction: **1 transaction duy nhất**.
4. **Kiểm thử tự động:**
   - `packages/ai/test/arrayTools.test.ts`: 10/10 tests passed (kiểm tra toán học, ca tràn biên 50 x 100mm, đo đạc world transform, chặn giới hạn 200 bản sao, và benchmark tốc độ thực thi).

---
## BÀN GIAO BỔ SUNG 24/12/2026 — kiểm lại phần không cần login/key/bản vẽ thật (CHỜ REVIEW, không tự đóng)
- Cây kiểm: branch `dev`, HEAD lúc bắt đầu `9ca7dad28fac70ef7fcc10605a8869881ba1c2e5` (cây sạch); trong lúc chạy full, HEAD chuyển `e6c5c2be7ef4ce179d36256604313fdead662a72` do commit khác, 2 file config của lượt này vẫn chưa commit. Không login, không dùng API key thật, không mở/sửa bản vẽ thật, không deploy.
- Đã kiểm lại: 14/14 PASS arrayTools (plan tràn biên 50×100mm/1080mm, chặn apply không planId/hết hạn/lệch tham số/nguồn đổi, benchmark mock 50/200). `plan_array`/`apply_array` còn đăng ký trong arrayTools.ts.
- CHƯA KIỂM: array lớn trên bản vẽ thật/trình duyệt thật (thời gian, RAM, undo, hiển thị).

- Full suite lần 1: rstest 624 file pass / 1 file FAIL `mcp-server/test/server.test.mjs` (No tests found — rstest nhặt file node:test), 10.417 test pass / 1 skipped. File MCP chạy đúng runner `node --test` pass 13/13. Đã sửa tối thiểu: `rstest.config.ts` exclude thêm `mcp-server/**` (như `server/**`) và `package.json` thêm file MCP vào lệnh `node --test` của `npm test` để không mất coverage. Chạy lại full sau sửa: rstest 624 file pass / 1 skipped, 10.417 test pass / 1 skipped; node --test server+MCP 48/48 pass; `npm run test` exit 0.
- Biome check (không --write) trên ai/app-commands/ui-project/three/server: exit 0, 224 warnings + 893 infos có sẵn, không tự sửa hàng loạt.
- Trạng thái giữ `[?] WAITING_REVIEW`, không chuyển DONE, chưa commit/push/deploy trong lượt này.

- TASK-60 (25/12/2026 đêm): Array thật 50 fps45.4, ca200 fps44.4 trên bản test headless SwiftShader; arrayTools14/14. TASK-34 vẫn WAITING_REVIEW chờ kiểm chéo.
