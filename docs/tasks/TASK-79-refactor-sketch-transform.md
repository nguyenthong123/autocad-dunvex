# TASK-79 — Refactor lát 10: tách sketchTransform.ts 1739 dòng

Trạng thái: ĐÃ GIAO, chờ ai thợ xác nhận nhận thi công. Một đầu mối ai thợ main.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; TASK-70–78 đã audit đạt. Còn 14 source viết tay >1000 sau TASK-78 (generated miễn): solver3604/chatPanel3026/sketchAnnotations2673/capabilityEngine2012/parametricBodyNode1935/sketchEventHandler1882/extrude1879/curveEval1840/sketchTransform1739/sketchEditor1602/threeView1485/sketchNode1384/chatPanelCSS1342/storageServer1132.
- `packages/parametric/src/sketch/commands/sketchTransform.ts` 1739 dòng có ranh giới tự nhiên rõ: hằng/layout/placeMesh ~45–391, `SketchTransformSession` ~392–1217, glyph/mesh helpers ~1218–1581, `SketchTransformCommand` + decorator `sketch.transform` ~1582–cuối. Chỉ 5 export cũ: TransformField, TransformFields, TransformSessionData, SketchTransformSession, SketchTransformCommand. Import cũ chỉ test + `commands/index.ts` side-effect import đăng ký.
- Không gom storageServer (auth nhạy cảm)/CSS module (cascade)/solver/chatPanel core trong lát này.

## Việc làm
1. Push commit đóng/giao TASK-78/TASK-79 của muse quản lý lên origin/dev trước, báo exit code.
2. Tách thành module cùng thư mục theo ranh giới thật, vd `sketchTransformShared.ts` (hằng/handle/layout/place/types), `sketchTransformGlyphs.ts` (glyph/mesh/format helpers), `sketchTransformSession.ts` (SketchTransformSession) và facade `sketchTransform.ts` giữ/re-export đủ 5 export cũ + `SketchTransformCommand` với decorator `sketch.transform` đúng 1 lần — tên/ranh giới cuối do ai thợ chọn theo phụ thuộc thật, tránh import vòng qua facade, helper nội bộ không re-export thừa.
3. Giữ nguyên hành vi/API: không sửa logic transform/session/command, hằng số/handle geometry/glyph mesh, thứ tự đăng ký, error message, type field. Import cũ không đổi; `commands/index.ts` vẫn side-effect import facade để đăng ký đúng 1 lần. Mỗi file đích + facade <1000 dòng (mục tiêu <900), ghi `wc -l`.
4. So thân code cũ/mới (bỏ license/import/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch format/license. Khóa facade đủ 5 export + đăng ký `sketch.transform` đúng 1 lần bằng test nếu chưa có.
5. Test hồi quy thật: sketchTransformCommand + sketch editor/session/transform liên quan (vd sketchEditor.session, transformFollow nếu chạy được trong thời gian hợp lý), báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật.
6. Push dev, deploy frontend CAD một lần, kiểm health/version/rollback + bundle live chứa `sketch.transform`. Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là transform UI live. Không đụng bản vẽ/link thật; thu hồi link test nếu tạo, POST sau thu hồi 401.
7. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic sketch transform, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go). Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK79-APPROVE-20261225-1035] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `sketchTransform.ts` 1739 dòng thành module/facade <1000 giữ nguyên hành vi/API/5 export/đăng ký `sketch.transform` đúng 1 lần/import cũ, test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
