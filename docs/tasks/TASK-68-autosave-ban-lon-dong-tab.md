# TASK-68 — Autosave bản vẽ lớn >60KB đóng tab giữa upload

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-68, không tự mở giai đoạn 1.

## Bằng chứng / giới hạn TASK-67
- TASK-67 DONE: poll 50ms + leading-edge save ngay + trailing throttle 1000ms + keepalive payload ≤60.000 byte; reload/đóng tab 121ms giữ node, test 31/31, deploy aa8a19de.
- Code đã đọc: storage.put ghi IndexedDB document + enqueue outbox (IndexedDB _outbox) trước upload; pagehide save trực tiếp bỏ throttle. Nhưng bản lớn >60KB không keepalive: đóng tab giữa serialize/IndexedDB/upload chưa chứng minh node cuối còn nguyên và outbox tự upload tiếp khi mở lại cùng profile. Serialize bản lớn chậm cũng có thể làm pagehide save không kịp ghi IndexedDB.
- Mở profile/máy khác trước khi upload xong thì server còn bản cũ — ghi nhận giới hạn, không hứa sửa trong phiếu này nếu cơ chế không cho phép.

## Việc làm
1. Push commit đóng/giao TASK-67/TASK-68 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tạo bản vẽ TEST riêng payload thật >60KB (ghi số node + byte payload PUT/serialize đo được; đủ lớn để keepalive=false, vd vài trăm–vài nghìn node, không làm treo máy). Lưu nền lên server, ghi nodeCount/serverVersion.
3. Ít nhất 2 chu kỳ: thêm/sửa node rồi đóng tab hoặc reload ngay <300ms kể từ khi node hiện (ghi elapsed thật), mở lại cùng profile đúng bản vẽ: node cuối còn nguyên, outbox tự flush, serverVersion tăng và fetch server chứa node cuối. Thêm 1 chu kỳ burst sửa liên tục trong cửa sổ throttle 1s rồi đóng tab ngay. Ghi thời gian serialize/IndexedDB/upload nếu đo được.
4. Mất node/upload không tiếp: sửa hẹp ít xâm lấn nhất (không save storm, không dirty không ghi, lỗi hiện rõ giữ dirty), test hồi quy, commit/push/deploy + kiểm lại live như trên. Không mất: không sửa code thừa, ghi số đo làm bằng chứng.
5. Evidence desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện xếp sau TASK-68: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

## Duyệt commit/push/deploy
[TASK68-APPROVE-20261225-0440] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu autosave bản lớn >60KB đóng tab/reload trên bản test, sửa hẹp kèm test hồi quy nếu mất dữ liệu, commit/push dev, deploy frontend CAD nếu có sửa code, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO — CHỜ REVIEW (25/12/2026 đêm, ai thợ main)

Trạng thái: CHỜ REVIEW, không tự đóng TASK-68, không tự mở giai đoạn 1. Duyệt [TASK68-APPROVE-20261225-0440].

### Push đầu
- HEAD b22a90c7, cây sạch, branch dev. `git push origin dev` EXIT 0, 88d636c5..b22a90c7.

### Bản test + payload (keepalive=false thật)
- Tài khoản TASK51 test, bản riêng `TASK68-autosave-ban-lon-test`, Chrome headless CDP profile riêng, mở lại cùng profile, link MCP write riêng từng lượt, thu hồi sau, POST sau thu hồi 401 mọi lượt.
- Probe 40 hộp: JSON 202840 byte nhưng gzip 17987, PUT 17899 keepalive=true — JSON >60KB chưa đủ, keepalive tính trên body sau gzip.
- Main seed 160 hộp đa dạng: nodeCount 160, serverVersion 12, JSON 819870, gzip 68306, local IndexedDB 819806, outbox 0, PUT cuối 67827 byte keepalive=false gzip status 200 636ms.

### Trước sửa (live aa8a19de)
- Cycle1 reload 121ms sau tạo Cycle1: node 161, local chứa Cycle1, outbox 0, PUT 68259 keepalive=false 200 705ms, serverVersion 12->13 fetch chứa Cycle1.
- Cycle2 đóng tab 122ms sau Cycle2: node 162, local chứa Cycle2, outbox 0, PUT 68734 keepalive=false 200 1027ms, serverVersion 13->14 fetch chứa Cycle2.
- Burst đầu Burst1/2/3 và burst2 Burst4/5/6 không mất nhưng sửa cuối ngoài cửa sổ 1s (1495ms/1612ms từ sửa đầu) nên chưa đủ chặt; serverVersion 14->17 rồi 17->20.
- Burst3 chặt — MẤT DỮ LIỆU THẬT: Burst7 hộp, 150ms sau Burst8+Burst9 folder song song xong 815ms sau Burst7 (trong throttle 1s), đóng tab 1ms sau. Mở lại node 169 chỉ tới Burst7, Burst8/Burst9 mất cả local lẫn server, outbox 0, PUT duy nhất 70640 keepalive=false 200 709ms (Burst7), serverVersion 20->21, chờ flush 47320ms timeout.

### Nguyên nhân gốc
- `OutboxManager.enqueue()` await `processQueue()` = await cả upload PUT lớn ~709ms không keepalive. Document save queue bận suốt upload; burst sửa trong cửa sổ đó chỉ chờ trailing throttle/pagehide save xếp sau save đang chạy, đóng tab ngay thì còn trong RAM, chưa serialize/ghi IndexedDB nên mất. Outbox đã 0 nên mở lại không có gì flush.

### Sửa hẹp
- `packages/storage/src/outbox.ts` (455 dòng): enqueue trả về ngay khi IndexedDB document + hàng `_outbox` đã bền, upload chạy nền. Một runner duy nhất; flush force trong lúc runner chạy thì chạy lại force một lần sau, không runner song song. Item mới thay item cùng key giữa upload: upload cũ thành công không dequeue hàng mới, mang serverVersion vừa nhận vào baseVersion của hàng mới (không tự 409), lỗi cũ không ghi đè hàng mới; hàng mới được thử ngay trong cùng lượt chạy.
- Test hồi quy thật (không assert chuỗi/marker): `packages/storage/test/outbox.test.ts` +2 test TASK-68 (enqueue trả về khi upload bị chặn mà hàng _outbox đã bền; enqueue mới giữa upload sống + kế thừa baseVersion), `packages/storage/test/apiCloudStorage.test.ts` +1 test TASK-68 (put trả về trước upload lớn bị chặn, burst put upload bản mới nhất baseVersion đúng). Test cũ chỉnh theo semantics nền (flush/processQueue trước assert).
- Đã đọc git diff từng file, logic nằm đường chạy thật.
- Test: baseline trước sửa 21/21; sau sửa outbox+apiCloud 24/24 EXIT 0; rộng outbox+apiCloud+ownerIsolation+documentAutosave 45/45 EXIT 0; Biome 3 file EXIT 0 (15 warning any cũ, 3 info cũ). Stash code cũ outbox.ts chạy test mới: 4 fail (3 test TASK-68 + 1 test semantics retry), pop khôi phục EXIT 0.

### Commit/push/deploy
- Commit fa6b3316 `TASK-68 outbox upload nen chong mat burst ban lon dong tab` (code+test+evidence trước sửa), push origin/dev b22a90c7..fa6b3316 EXIT 0.
- Deploy frontend `FORCE_BUILD=1 bash scripts/deploy-vps.sh` EXIT 0, release 20261224_220243_fa6b3316, rollback target 20261224_212321_aa8a19de, version/deploy-version khớp full SHA fa6b3316da1798b0be83a76db2085346d1d42b59.
- `bash scripts/deploy-mcp.sh` khôi phục relay/Caddy: MCP_EXIT 1 do health race 443 (curl connect fail lúc Caddy mới lên), kiểm lại sau 5s: GET /health 200 {"status":"ok"}, GET /version.json 200 tip/code fa6b3316.

### Kiểm live lại sau sửa (burst4, đúng kịch bản đã mất)
- Trước: node 169, serverVersion 21, JSON 852163, gzip 71133, local 852099, outbox 0.
- Burst10 hộp, 150ms sau Burst11+Burst12 folder song song xong 720ms sau Burst10 (trong throttle 1s), đóng tab 0ms sau Burst12.
- Mở lại cùng profile: nodeCount 172, Burst10/11/12 còn đủ trong state + local IndexedDB 856860 byte, outbox 0, PUT ghi nhận 70881 byte keepalive=false gzip status 200 1190ms, flush OK, serverVersion 21->23, fetch server JSON 856924 gzip 71431 chứa Burst10/11/12.
- Link burst4 thu hồi 200, link TASK68 cũ đã thu hồi trả 404, POST /mcp sau thu hồi 401. Script EXIT 0.

### Evidence
- `docs/tasks/TASK-68-evidence/`: live-log-probe/main/burst2/burst3/burst4.txt; ảnh main + after desktop1280/phone390 sáng/tối (8 ảnh).
- Đã tự mở xem 8 ảnh: desktop cây TASK68 + seed rõ, phone hộp seed rõ, gizmo trên phải, nút Cây dưới gizmo phone, badge "Đồng bộ agent: đã cập nhật" trên COMMAND, không chồng. Layout mọi lượt overflowX=false, overlap badge/Command=false, phone overlap Cây/gizmo/badge/Command=false.
- Log không ghi token/mật khẩu/OTP (chỉ hasToken true/false).

### CHƯA KIỂM
- Điện thoại/Safari/tap thật, node vẽ tay, bản vẽ/link MCP thật, profile/máy khác mở trước khi upload xong (server còn bản cũ tới khi profile gốc flush), nhiều bản dirty cùng lúc khi pagehide, đóng cả trình duyệt/tắt máy giữa serialize.
- Nợ giao diện cũ giữ nguyên ngoài phạm vi: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

Dừng CHỜ REVIEW, chờ muse quản lý kiểm chéo.

## Kiểm chéo muse quản lý — TASK-68 DONE (25/12/2026 đêm)
- Mac HEAD=origin/dev=5957b9a9 cây sạch lúc kiểm. Diff code fa6b3316 đúng phạm vi: packages/storage/src/outbox.ts (enqueue trả về khi IndexedDB document + hàng _outbox bền, upload nền một runner, force chạy lại một lần, item mới giữa upload không bị dequeue/ghi đè và kế thừa baseVersion) + 2 test + evidence trước sửa; docs 5957b9a9 chỉ ROADMAP/PLAN/phiếu/evidence burst4. Không vào Go.
- Tự xem evidence after desktop1280 tối + phone390 sáng/tối: 160 hộp seed rõ, cây TASK68, badge "Đồng bộ agent: đã cập nhật" không chồng Command, nút Cây phone đủ chữ dưới gizmo.
- Live-log khớp: main seed160 JSON 819870 gzip 68306 keepalive=false, cycle1 reload 121ms node161 v12->13, cycle2 đóng tab node162 v13->14; burst3 chặt trước sửa mất Burst8/9 (node169 v20->21, FLUSH_TIMEOUT 47320ms); burst4 sau sửa Burst10 + Burst11/12 song song 720ms đóng tab 0ms, mở lại node172 đủ Burst10/11/12, PUT 70881 keepalive=false 200, serverVersion 21->23 fetch gzip 71431 chứa Burst12, outbox 0, overflowX=false overlap badge/Command=false, health 200 version fa6b3316 trong log + dist khớp, link thu hồi POST 401.
- Tự chạy lại rstest outbox+apiCloudStorage+outboxOwnerIsolation+documentAutosave: 45/45 PASS EXIT 0.
- Giới hạn đánh giá: profile/máy khác mở trước flush thấy bản cũ trên server là giới hạn cơ chế (hàng outbox bền ở profile gốc, 409 thì park conflict + emitStatus conflict, local giữ) — không mất lặng lẽ, ghi nhận không chase. Còn cửa sổ thật chưa chứng minh: nhiều bản dirty cùng lúc pagehide — saveAllDirtyDocuments await tuần tự từng bản (serialize+IndexedDB từng bản lớn), bản sau có thể chưa kịp ghi khi tab đóng. Giao TASK-69 nghiệm thu/sửa hẹp ca đó trước nợ header drawer/badge Properties phone.
- CHƯA KIỂM điện thoại/Safari/tap thật, node vẽ tay, bản vẽ/link thật, nhiều bản dirty pagehide (TASK-69). TASK-68 DONE.
