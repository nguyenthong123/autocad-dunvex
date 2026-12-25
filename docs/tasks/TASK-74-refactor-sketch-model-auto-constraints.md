# TASK-74 — Refactor lát 5: tách sketchModel.ts 1.076 + autoConstraints.ts 1.152 dòng

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-74.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; 07:00 ICT muốn tăng tốc hôm nay. TASK-70–73 đã audit đạt. Còn 23 source viết tay >1000 sau TASK-73 (generated miễn).
- Lát 5 gom 2 file nhỏ cùng `packages/parametric/src/sketch/`, liên quan chặt: `sketchModel.ts` 1.076 dòng (entity/nurbs/constraint/datum/array/data/external/geometry helper, import rộng) và `autoConstraints.ts` 1.152 dòng (apply auto/drag/point, snap type/helper, tìm/project snap; import sketchModel + solver/curveEval). Đã có `sketchModel.test.ts` + `autoConstraints.test.ts` (82 ca autoConstraints) để khóa.
- Tăng tốc nhưng giữ cô lập lỗi: **2 commit code riêng**, một file mỗi commit, test sau từng commit; deploy một lần sau cả hai. Không gom solver/chatPanel/file core rủi ro khác.

## Việc làm
1. Push commit đóng/giao TASK-73/TASK-74 của muse quản lý lên origin/dev trước, báo exit code.
2. Commit A — tách `sketchModel.ts`, giữ nguyên hành vi/API/dữ liệu/serialize/import cũ qua facade `./sketchModel`. Module đích gợi ý trong cùng thư mục: entity/nurbs types+helper, constraint/datum, array/data/external, geometry/clone/world helper + facade; tên chỉnh theo convention được. Mọi export cũ (gồm `ConstraintKind`, `DimensionLabel`, constants, type/interface/function) phải còn đúng tên; import hiện có không đổi trừ import nội bộ giữa module mới nếu tránh vòng. Không sửa logic solver/datum/array/external/geometry, không đổi key dữ liệu.
3. Commit B — tách `autoConstraints.ts`, giữ nguyên hành vi/API/import cũ qua facade `./autoConstraints`, đủ export cũ: `AutoConstraintOptions`, `mirrorPeers`, `applyAutoConstraints`, `DragSnap`, `DragSnapResult`, `snapConstraint`, `snapConstraintKind`, `snapTargetEntityId`, `dragSnapPosition`, `TentativeEntity`, `snapPosition`, `applyDragAutoConstraints`, `applyPointAutoConstraints`. Module đích gợi ý: apply/mirror, drag-snap types+helper, snap search/project/candidate + facade. Không sửa thuật toán snap/tolerance/thứ tự candidate/constraint tạo ra.
4. Mỗi file đích + 2 facade <1000 dòng, ghi `wc -l`. So thân code cũ/mới từng file (bỏ import/license/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch do export nội bộ. Khóa facade runtime export + type compile-time nếu chưa có; không thêm export public ngoài ý muốn.
5. Test hồi quy thật: sketchModel + autoConstraints + solver/sketch liên quan còn chạy được (ít nhất nhóm test chạm sketch model/auto constraint/snap/array/datum), báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật sau từng commit và cuối phiếu.
6. Push dev, deploy frontend CAD một lần, kiểm health/version/rollback + bundle live chứa dấu vết 2 facade/module. Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là sketch UI live. Nếu mở được bản test thì kiểm sketch/snap cơ bản; không đụng bản vẽ/link thật. Thu hồi link test nếu tạo, POST sau thu hồi 401.
7. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic sketch/solver/snap/datum, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK74-APPROVE-20261225-0800] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `sketchModel.ts` 1076 + `autoConstraints.ts` 1152 dòng thành module/facade <1000 giữ nguyên hành vi/API/dữ liệu/import cũ, 2 commit code riêng + test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
