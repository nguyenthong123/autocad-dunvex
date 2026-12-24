# TASK-69 — Autosave nhiều bản dirty cùng lúc khi đóng tab (pagehide tuần tự)

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-69, không tự mở giai đoạn 1.

## Bằng chứng / giới hạn TASK-68
- TASK-68 DONE: outbox enqueue bền IndexedDB trước upload nền, bản 160 hộp gzip ~68-71KB keepalive=false, burst chặt đóng tab 0ms giữ đủ node, test tự chạy lại 45/45, deploy fa6b3316.
- Code đã đọc: application.saveAllDirtyDocuments() lặp for + await document.save() tuần tự từng bản dirty khi pagehide/visibility hidden. Mỗi save serialize + ghi IndexedDB document + hàng _outbox (upload nền sau TASK-68). Nhiều bản lớn dirty cùng lúc: bản sau phải chờ bản trước serialize/ghi xong, đóng tab ngay có thể chưa kịp ghi bản sau — chưa chứng minh.
- Profile/máy khác mở trước flush thấy bản cũ: giới hạn cơ chế đã ghi nhận TASK-68 (outbox bền profile gốc, 409 park conflict), ngoài phạm vi phiếu này.

## Việc làm
1. Push commit đóng/giao TASK-68/TASK-69 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tạo ít nhất 2 bản vẽ TEST riêng payload lớn (gzip >60KB, keepalive=false, ghi node/byte từng bản), mở cả hai cùng lúc trong một tab/profile, lưu nền server, ghi nodeCount/serverVersion từng bản.
3. Sửa burst cả hai bản trong cửa sổ throttle 1s (node đánh dấu riêng từng bản), đóng tab ngay <300ms sau sửa cuối (ghi elapsed thật), mở lại cùng profile: cả hai bản node cuối còn nguyên local + outbox flush + serverVersion tăng + fetch server chứa node cuối từng bản. Ít nhất 2 chu kỳ.
4. Mất node bản sau/upload không tiếp: sửa hẹp ít xâm lấn nhất (vd snapshot/enqueue song song các bản dirty thay vì await tuần tự; không save storm, không dirty không ghi, lỗi hiện rõ giữ dirty, một runner upload giữ nguyên), test hồi quy thật, commit/push/deploy + kiểm lại live như trên. Không mất: không sửa code thừa, ghi số đo serialize/IndexedDB từng bản làm bằng chứng.
5. Evidence desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command không chồng. Thu hồi link test, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.
- Nợ giao diện xếp sau TASK-69: header drawer cây phone390 chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở.

## Duyệt commit/push/deploy
[TASK69-APPROVE-20261225-0520] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu autosave nhiều bản dirty đóng tab trên bản test, sửa hẹp kèm test hồi quy nếu mất dữ liệu, commit/push dev, deploy frontend CAD nếu có sửa code, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO — CHỜ REVIEW (25/12/2026 đêm, ai thợ main)

Trạng thái: CHỜ REVIEW. Không tự đóng TASK-69, không mở giai đoạn 1. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token/mật khẩu/OTP trong log/bàn giao.

### Push đầu phiếu
- `git push origin dev` EXIT 0, `5957b9a9..5d81e754 dev -> dev`; HEAD=origin/dev=`5d81e75456a73efb0868ed059436679d928f23dd`, cây sạch lúc bắt đầu.

### Nghiệm thu trước sửa (live fa6b3316)
- Hai bản TEST riêng mở cùng một tab/profile Chrome headless, tài khoản test TASK51, link MCP write riêng từng lượt: A `TASK69-A-multidirty-test` (id `bqjKNItUYkuE_tXKXG_xw`), B `TASK69-B-multidirty-test` (id `F5kyjvVB6Aj_e01NUV2J9`).
- Seed mỗi bản 160 hộp đa dạng: A nodeCount 162, JSON 820531 byte, gzip 68414 byte, serverVersion 18, local IndexedDB 820460 byte, stringify đo 1-2ms, outbox 0; B nodeCount 161, JSON 819385, gzip 68688, serverVersion 16, local 819321, stringify 1-3ms, outbox 0. PUT cuối baseline A 67937 byte 498ms/B 68177 byte 257ms, gzip, `keepalive=false`, status 200 — đúng điều kiện gzip >60KB.
- Kịch bản mỗi chu kỳ: sửa prime A -> prime B -> final A -> final B (tạo thư mục + rename marker riêng) trong cửa sổ throttle 1s, đóng tab ngay sau burst, mở lại cùng profile, kiểm state/local/outbox, chờ flush, fetch server.
- Chu kỳ 1 MẤT DỮ LIỆU THẬT: burst tổng 962ms (A prime renamed 376ms, B prime 585ms, A final 772ms, B final 962ms), đóng tab elapsed 0ms. Mở lại A nodeCount 163 nhưng marker chu kỳ rỗng — mất cả `TASK69-A-Cycle1-Prime` và `TASK69-A-Cycle1-Final`; B nodeCount 162 còn Prime, mất Final. Local A 820630/B 819494 byte, outbox 0, flush timeout 61919ms, server A 18->19/B 16->17, fetch server thiếu đúng các marker mất, gzip cuối A 68491/B 68730.
- Chu kỳ 2 đủ: burst 953ms, đóng 0ms, Prime+Final cả hai còn local+server, A 19->21/B 17->18, flush OK, outbox 0, gzip A 68628/B 68856. Race chập chờn.
- Evidence main desktop1280/phone390 sáng/tối đã tự xem, layout overflowX=false, badge/Command không chồng, phone nút Cây/gizmo không chồng; link main thu hồi 200, POST sau thu hồi 401.

### Nguyên nhân và sửa hẹp 1
- `Application.saveAllDirtyDocuments()` await tuần tự từng bản dirty khi pagehide/visibility hidden; mỗi save serialize + ghi IndexedDB document + enqueue outbox + thumbnail/recents courtesy. Bản sau chờ bản trước, đóng tab ngay có thể chưa kịp bắt đầu/ghi.
- `packages/app/src/application.ts` (392 dòng): snapshot danh sách dirty, `Promise.all(dirty.map(document.save(true)))` song song; lỗi từng bản Logger.warn không chặn bản khác, bản lỗi giữ dirty; bản sạch không ghi; một runner upload outbox giữ nguyên, không save storm.
- `packages/app/src/document.ts` (498 dòng): closing save return ngay sau khi document+outbox bền và cập nhật last-saved markers, bỏ thumbnail/recents courtesy; recents giữ ảnh/ngày cũ tới lần save thường tiếp theo.
- Đã đọc git diff từng file, logic thật trong đường chạy, không comment/marker/string thay code.
- Test hồi quy thật: application.test.ts (A save bị chặn deferred, B phải bắt đầu+kết thúc trong lúc A chặn, bản sạch không gọi, cả hai isClosing=true, A reject không làm saveAll reject/không undo B) + documentAutosave.test.ts (closing save chỉ ghi documents không recents, save thường sau vẫn ghi cả hai). Baseline 73/73 PASS; sau sửa 75/75 PASS; stash riêng code giữ test: đúng 2 test mới FAIL, 73 cũ PASS, EXIT 1; stash pop EXIT 0; test rộng application+documentAutosave+outbox+apiCloudStorage+outboxOwnerIsolation 106/106 PASS; Biome 4 file EXIT 0 (warnings/infos sẵn có, không lỗi chặn).
- Commit `f3fa0c58303f518ca1b84d4e1949b89b3cc0d9d8` (12 files, gồm code/test/log probe2/probe4/main/ảnh main), push `5d81e754..f3fa0c58` EXIT 0.
- Deploy `FORCE_BUILD=1 bash scripts/deploy-vps.sh` EXIT 0: release `20261224_224303_f3fa0c58`, rollback `20261224_220243_fa6b3316`, version.json/deploy-version.json khớp full SHA, JS chính 200, recents 12 bản nguyên vẹn, LLM proxy 401 đúng kỳ vọng, current_release đã chốt. deploy-mcp.sh health race EXIT 1 (Caddy chưa lên lúc curl), kiểm lại sau đó health 200 `{"status":"ok","version":"1.0.0"}`, version f3fa0c58.

### Live sau sửa 1 — phát hiện self-conflict, sửa hẹp 2
- Chu kỳ 3 (log live-log-after.txt): burst 1013ms đóng 0ms, local mở lại đủ Prime+Final cả hai (A 821385/B 820249 byte) nhưng outbox A 1 hàng park `VERSION_CONFLICT` attempts 1, server A chưa có Cycle3; script chết tab not found do dialog conflict chặn mở B. Nguyên nhân: save burst chụp baseVersion trước khi upload prime của chính mình đáp, enqueue sau khi hàng prime đã dequeue, gửi base stale tự 409 với chính mình và park snapshot mới nhất.
- `packages/storage/src/apiCloudStorage.ts` (504 dòng): nhớ `_selfEarnedVersions` từ upload thành công của chính session; lúc gửi, baseVersion stale được nâng lên version tự kiếm được của cùng scopedId. Conflict thật từ máy/tab khác không qua đường này, vẫn 409 park như cũ.
- Test thật apiCloudStorage.test.ts: fake server version 7, PUT base khác 7 trả 409 thật; prime base 6 -> version 7, final snapshot base 6 enqueue sau phải gửi base 7, payloads đúng [{Prime,6},{Final,7}], pending 0, hết dirty. Kết quả 107/107 PASS (apiCloudStorage+outbox+outboxOwnerIsolation+application+documentAutosave); stash code cũ test mới FAIL đúng (Final gửi base 6, 409, retry), 18 cũ PASS, EXIT 1; pop EXIT 0.
- Commit `2da8d6a0e04918a0689ec69c6e789dbffc0464bc` (code+test+log after chu kỳ 3), push `f3fa0c58..2da8d6a0` EXIT 0, HEAD=origin/dev, cây sạch.
- Deploy EXIT 0: release `20261224_225918_2da8d6a0`, rollback `20261224_224303_f3fa0c58`, version/deploy-version khớp full SHA `2da8d6a0e04918a0689ec69c6e789dbffc0464bc`, JS main.c29c81ca.js 200 637644 byte, recents 12 bản nguyên vẹn, LLM proxy 401, current_release đã chốt. deploy-mcp health race EXIT 1, kiểm lại health 200, version 2da8d6a0.

### Live after3 — chu kỳ 5/6 đạt
- Log `docs/tasks/TASK-69-evidence/live-log-after3.txt`, script EXIT 0. Conflict cũ chu kỳ 3 giải phóng bằng nút "Ghi đè lên máy chủ" trước burst chu kỳ 5 (dialog hiện muộn; lượt after2 burst lỗi rename input do dialog chặn, log after2 giữ bằng chứng, không dùng làm kết quả đạt). Seed flush timeout 27726ms ở đầu lượt after3 là do hàng conflict cũ chưa giải phóng lúc đó, ghi thật trong log.
- Baseline after3: A nodeCount 167 seed 160 serverVersion 22 gzip 68654; B nodeCount 166 seed 160 serverVersion 19 gzip 68923.
- Chu kỳ 5: burst 1011ms (A prime renamed 209ms, B prime 638ms, A final 825ms, B final 1011ms), đóng tab elapsed 0ms. Mở lại immediate local A 821731 byte/B 820595 byte đủ Cycle5 Prime+Final, outbox 0; state nodeCount A 169/B 168; flush OK 1100ms; server A 22->25/B 19->20, fetch đủ Prime+Final từng bản; gzip A 68752/B 68978; PUT A 68231 byte gzip keepalive=false 200 903ms.
- Chu kỳ 6: burst 766ms (A prime 193ms, B prime 390ms, A final 577ms, B final 766ms), đóng tab elapsed 0ms. Local immediate A 822077/B 820941 byte đủ Cycle6 Prime+Final, outbox 0; nodeCount A 171/B 170; flush OK 957ms; server A 25->27/B 20->21 fetch đủ Prime+Final; gzip A 68808/B 69035; PUT A 68290 byte gzip keepalive=false 200 630ms. (PUT B của chu kỳ không còn trong localStorage tab mới vì upload xong trước đóng tab; baseline main đã đo PUT B keepalive=false.)
- Evidence after3 desktop1280 sáng/tối + phone390 sáng/tối đã tự mở xem đủ 4 ảnh: desktop hai tab A/B, cây B + 160 hộp seed, badge "Đồng bộ agent: đã cập nhật" không chồng COMMAND; phone hộp seed rõ, nút Cây dưới gizmo, badge trên COMMAND không chồng. Layout đo 4 lượt overflowX=false, overlapBadgeCommand=false, phone overlapBtnGizmo=false/overlapBtnBadge=false/overlapBtnCommand=false. Nợ giao diện có sẵn ngoài phạm vi: chữ "Quản lý" che một phần tab A desktop khi mở hai bản.
- Thu hồi link: after3 200, link after2/after còn sót thu hồi 200, link cũ đã thu hồi trả 404; POST /mcp sau thu hồi 401.

### Evidence paths
- `docs/tasks/TASK-69-evidence/live-log-probe2.txt`, `live-log-probe4.txt`, `live-log-main.txt`, `live-log-after.txt` (chu kỳ 3 self-conflict), `live-log-after2.txt` (dialog chặn burst), `live-log-after3.txt` (chu kỳ 5/6 đạt).
- `docs/tasks/TASK-69-evidence/task69-probe4-burst-desktop1280.png`, `task69-main-desktop1280-dark.png`, `task69-main-desktop1280-light.png`, `task69-main-phone390-dark.png`, `task69-main-phone390-light.png`, `task69-after3-desktop1280-dark.png`, `task69-after3-desktop1280-light.png`, `task69-after3-phone390-dark.png`, `task69-after3-phone390-light.png`.

### CHƯA KIỂM
- Điện thoại/Safari/tap thật, node vẽ tay, bản vẽ/link thật.
- Profile/máy khác mở trước flush (giới hạn cơ chế TASK-68), đóng cả trình duyệt/tắt máy giữa serialize, nhiều hơn 2 bản dirty cùng lúc, hàng conflict park sẵn từ trước bản sửa tự giải phóng không cần bấm ghi đè.
- Dừng CHỜ REVIEW, chờ muse quản lý kiểm chéo; không tự đóng TASK-69, không mở giai đoạn 1.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-69 DONE (25/12/2026 06:19 ICT)

- Tự kiểm Mac: HEAD=origin/dev=`ef6d7c23`, cây sạch trước commit đóng/giao; diff `5d81e754..ef6d7c23` đúng phạm vi ROADMAP/PLAN/phiếu/evidence + 3 file code (`application.ts`, `document.ts`, `apiCloudStorage.ts`) + 3 file test, không Go/bản vẽ/link thật.
- Tự đọc code: `saveAllDirtyDocuments()` snapshot dirty rồi `Promise.all(document.save(true))`, lỗi từng bản không chặn bản khác; closing save bỏ thumbnail/recents sau khi document+outbox bền; `_selfEarnedVersions` chỉ nâng stale `baseVersion` bằng version chính session kiếm được, conflict máy/tab khác vẫn 409.
- Tự đối chiếu log: trước sửa 2 bản 160 hộp gzip A 68.414/B 68.688, burst 962ms đóng 0ms mất A Prime+Final/B Final. After3 chu kỳ 5 burst 1011ms đóng 0ms A169/B168 outbox0 server A22→25/B19→20; chu kỳ 6 burst 766ms đóng 0ms A171/B170 outbox0 server A25→27/B20→21, fetch đủ Prime+Final, revoke 200/POST 401, `TASK69_LIVE_AFTER3_DONE` exit 0.
- Tự xem 4 ảnh after3 desktop1280/phone390 sáng/tối: 160 hộp seed + cây B rõ, badge không chồng COMMAND, phone nút Cây dưới gizmo; nợ cũ chữ "Quản lý" che một phần tab A desktop ghi nhận ngoài phạm vi.
- Tự chạy lại application+documentAutosave+apiCloudStorage+outbox+outboxOwnerIsolation **107/107 PASS**, `tsc --noEmit` exit 0. Tự fetch live `/health` ok, `/version.json` codeShort `2da8d6a0` khớp deploy.
- Kết luận: **TASK-69 DONE**. CHƯA KIỂM điện thoại/Safari/tap thật, vẽ tay, bản vẽ/link thật, profile/máy khác trước flush, đóng cả trình duyệt/tắt máy giữa serialize, >2 bản dirty, conflict park sẵn từ trước bản sửa tự giải phóng.
- Phiếu kế TASK-70 refactor lát đầu `commandGuide.ts` theo chốt Thong 05:25 ICT 25/12 (file nguồn viết tay >1000 dòng phải tách module).
