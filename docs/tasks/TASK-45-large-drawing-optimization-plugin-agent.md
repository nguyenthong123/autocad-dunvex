# TASK-45: Tối ưu bản vẽ lớn, plugin, agent ngoài vẽ

Trạng thái: WAITING_REVIEW — 7 đợt đã làm/deploy một phần; chưa đóng DONE tại TASK-50 vì nghiệm thu bản vẽ lớn thật còn nợ ghi cuối phiếu.

## Mục tiêu
Agent ngoài vẽ/ghi nét lên VPS trước, app đồng bộ về máy, RAM máy hiển thị; bản vẽ nhiều chi tiết không lệch, không nặng.

## Hiện trạng đã kiểm trong code
- Luồng hiện tại: agent MCP -> relay VPS -> WebSocket tab bridge (?bridge=remote) đang đăng nhập -> vẽ trực tiếp trong RAM tab -> autosave serialize toàn bộ document (packages/app/src/document.ts) -> ApiCloudStorage.put ghi IndexedDB local + outbox -> PUT full document lên storage VPS, version/conflict 409, backoff retry (packages/storage/src/apiCloudStorage.ts, outbox.ts). Chưa có đường agent ghi thẳng VPS rồi app pull delta về hiển thị; tab phải mở.
- Sync full PUT, trần khoảng 10MB; bản vẽ lớn retry nguyên cục, tốn RAM/băng thông, dễ conflict.
- Plugin: 3 plugin mặc định macro/visual-programming/component-library build riêng (scripts/build-plugins.mjs), nạp tuần tự lúc boot qua plugins.json + loadFromUrl (packages/builder/src/appBuilder.ts); plugin lỗi/chậm chặn Application build completed. URL plugin sai khi trang có query (?evidence=...plugins/) đã thấy trong evidence TASK-45.
- Hiển thị: three.js + WASM OCC + parametric garlic nạp hết lúc boot; chưa LOD/BVH picking/worker meshing/delta render. Ghi nhận trước: 1-5k chi tiết ổn, 10k nặng, 50k không dùng được (cần benchmark lại bằng số).

## Đề xuất theo đợt (duyệt từng đợt)
1. Đo trước: benchmark browser thật 1k/10k/50k chi tiết — fps, RAM tab, thời gian mở/serialize/PUT, kích thước JSON/gzip; bản vẽ mẫu cố định, không sửa code khi chưa có số.
2. Sync nhẹ: gzip upload, dừng retry khi 413, tách chats/thumbnail khỏi document, autosave debounce + chỉ lưu khi dirty thật; giữ outbox/owner/conflict hiện có.
3. Agent -> VPS -> local: thêm API ghi operation/delta theo account (dùng link MCP TASK-45 verify scope/account), VPS lưu operation log + version; app pull delta theo cursor, áp vào RAM + IndexedDB, báo trạng thái đồng bộ; tab đóng vẫn nhận khi mở lại. Không ghi đè full document.
4. Hiển thị lớn: instancing cho pattern/array (chặn count vô hạn), BVH picking, cap DPR theo thiết bị, LOD/ẩn chi tiết nhỏ theo zoom, dirty-batch render thay rebuild mỗi frame.
5. Nặng hình học: worker cho meshing/Boolean, origin rebase tránh lệch toạ độ lớn, đo B-rep trước khi tối ưu kernel.
6. Plugin an toàn: nạp lazy/song song có timeout, plugin lỗi không chặn boot, sửa URL plugins khi có query, manifest có version/quyền; plugin ngoài chỉ nạp từ nguồn duyệt.
7. Delta sync hoàn chỉnh + nén + chia lô; nghiệm thu agent vẽ qua MCP link khi tab đóng/mở, hai máy cùng tài khoản, conflict rõ ràng, không mất dữ liệu.

## Nghiệm thu
Benchmark browser thật 1k/10k/50k fps/RAM/sync trước-sau; bản vẽ mẫu không lệch toạ độ/số lượng; agent qua MCP link đúng tài khoản/scope; offline mở lại pull đủ delta; plugin lỗi không treo app.

## BÀN GIAO TỪNG ĐỢT
### Đợt 1 — Đo trước (24/12/2026)
- Script cố định scripts/benchmark-large-drawing.mjs (node mẫu dạng serialized node, không sửa code app). Kết quả Mac An: 1k JSON 338.820B/gzip 21.040B serialize 1,2ms; 10k JSON 3.458.594B/gzip 208.074B serialize 16,1ms heap +23,9MB; 50k JSON 17.504.558B VƯỢT trần PUT 10MB, gzip 1.041.262B (ratio 0,059) serialize 79,8ms gzip 150,6ms gunzip+parse 133,4ms heap +112MB, nodes parse đủ 50.000.
- Kết luận: gzip upload là đòn bẩy lớn nhất đợt 2 (50k từ quá trần xuống ~1MB). CHƯA KIỂM: fps/RAM tab browser thật + thời gian mở document thật 1k/10k/50k (benchmark node mẫu, chưa phải bản vẽ OCC thật).

### Đợt 2 — Sync nhẹ (24/12/2026)
- Client ApiCloudStorage gzip payload >64KB (CompressionStream, fallback JSON); server readBody giải nén gzip, trần wire 10MB + trần giải nén 64MB chống zip-bomb; outbox gặp 413 park như conflict (PAYLOAD_TOO_LARGE), không retry vòng lặp nguyên cục. Giữ nguyên outbox/owner/conflict 409. Chưa tách chats/thumbnail (thumbnail đã là record recents riêng, document không chứa chats theo grep đợt khảo sát), autosave debounce/dirty thật chưa đổi — ghi nợ rõ.
- Test: gzipBody 2/2 + profileMcp 4/4, outbox rstest 4/4 (gồm 413 không retry). Commit 6935ea18 push, deploy release 20261224_075518_6935ea18 exit 0, relay chạy lại (health trong script race fail 443, kiểm lại 200), version 6935ea18.
- Live tài khoản test task45gzipmy19vatp: PUT gzip document 20.000 node JSON 1.922.330B -> gzip 220.864B, PUT 200 version 1, GET 200 đủ 20.000 node, DELETE dọn 200.

### Đợt 3 — Agent -> VPS -> local (24/12/2026)
- server/agentOps.mjs: POST/GET /api/agent-ops, operation log append-only theo account+doc, idempotent theo client op id, pull delta cursor/limit, cap 5000 entities/op. Auth CAD JWT hoặc MCP link token verify scope (write mới POST, read 403). Client helper packages/storage/src/agentOps.ts pullAgentOps. Không ghi đè full document.
- Test agentOps+gzip 3/3 (ghi qua link, duplicate, read cấm, pull cursor, cách ly account, anon 401). Commit 2e9fafe2 push, deploy release 20261224_080238_2e9fafe2, relay health kiểm lại 200.
- Live tài khoản test task45opsmy1a992g: agent POST khi tab đóng 201 seq 1, duplicate 200, read POST 403, app pull 1 op cursor 1, pull tiếp 0, thu hồi link xong POST 401.
- CHƯA KIỂM: app tự áp op vào document đang mở/IndexedDB + báo trạng thái đồng bộ trên UI (helper pull đã có, wiring áp op để đợt 7 nghiệm thu), hai máy cùng tài khoản.

### Đợt 4 — Hiển thị lớn (24/12/2026)
- Instancing InstancedMesh (bodyInstanceBatch) + dirty-render _needsUpdate đã có sẵn, không làm lại. Cap DPR tối đa 2 trong initRenderer: điện thoại 390x844 DPR3 2.962.440px -> DPR2 1.316.640px, giảm 55,6% pixel. largeDrawing.ts: lodVisible (<2px ẩn), patternCountAllowed cap 50.000. Test 3/3. Commit 4ed48505.
- CHƯA KIỂM: BVH picking chưa làm; LOD/pattern helper chưa wiring annotation/array; fps/RAM browser thật chưa đo.

### Đợt 5 — Nặng hình học (24/12/2026)
- Benchmark Float32 sai 0,0016mm@1e5, 0,025mm@1e6, 0,1mm@1e7; rebase 50.000 điểm 6,6ms. rebasePositions() + scripts/benchmark-origin-rebase.mjs. Test 4/4. Commit c030279e.
- CHƯA KIỂM/chưa làm: worker meshing/Boolean, rebase wiring mesh pipeline, benchmark B-rep thật. Cần phiếu riêng cho worker OCC.

### Đợt 6 — Plugin an toàn (24/12/2026)
- pluginsFolderUrl bỏ query/hash, load song song allSettled + timeout 5s/10s, plugin lỗi không chặn boot, chỉ file .js tương đối cùng thư mục. Test 3/3. Commit 0b4f3c01.
- CHƯA KIỂM: manifest version/quyền, plugin thật live.

### Đợt 7 — Delta hoàn chỉnh + nghiệm thu (24/12/2026)
- pullAllAgentOps theo cursor từng lô, splitEntityBatches cap 5000, agentOps test vào npm test. Test storage 2/2 + server 3/3. Commit 634dd129. Deploy gộp đợt 4-7 release 20261224_081837_634dd129 DEPLOY_EXIT 0, relay health kiểm lại 200 version 634dd129 (MCP_EXIT 1 do health race trong script như các lần trước). Rollback: bash scripts/deploy-vps.sh --rollback rồi bash scripts/deploy-mcp.sh (về release đợt 3 20261224_080238_2e9fafe2).
- Live tài khoản test task45d7my1ana31456: link write 201, agent POST tab đóng 3 op 201 seq 2-4, oversize 5001 entities 413, pull limit=1 đủ 3 op/4 trang cursor 4, tài khoản khác 0 op, thu hồi 200.
- CHƯA KIỂM: app UI tự áp op vào document đang mở/IndexedDB + trạng thái đồng bộ, hai máy thật, conflict UI, tab bridge browser thật, điện thoại/Safari thật. Không nghiệm thu giả các mục này.

## RÀ ĐÓNG TASK-50 (24/12/2026) — CHƯA ĐÓNG DONE
- Đã đạt phần nền: benchmark mẫu, gzip sync, agent-ops VPS, DPR cap/LOD helper, rebase helper, plugin song song/timeout, delta cursor; commit/deploy từng đợt ghi trên, release gộp đợt 4–7 `20261224_081837_634dd129`. TASK-46 bổ sung UI áp op, TASK-49/50 chứng minh tab bridge/presence thật.
- Chưa đạt nghiệm thu gốc: fps/RAM/mở document OCC thật 1k/10k/50k, autosave debounce/dirty, BVH picking, LOD/pattern wiring, worker meshing/Boolean, rebase wiring, benchmark B-rep thật, plugin manifest/quyền + plugin thật, hai máy/conflict/offline, điện thoại/Safari. Giữ WAITING_REVIEW; các nợ này thuộc PLAN giai đoạn 3, giao phiếu hẹp riêng.
