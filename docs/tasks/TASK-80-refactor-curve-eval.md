# TASK-80 — Refactor lát 11: tách curveEval.ts 1840 dòng (XẾP SAU TASK-79 sketchTransform, CHƯA GIAO)

Trạng thái: XẾP HÀNG sau TASK-79 sketchTransform, CHƯA GIAO. Chỉ giao khi TASK-79 bàn giao/audit xong; một đầu mối ai thợ main.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; TASK-70–78 đã audit đạt, TASK-79 sketchTransform đang là phiếu hiện tại. Còn 14 source viết tay >1000 sau TASK-78 (generated/test miễn): solver3604/chatPanel3026/sketchAnnotations2673/capabilityEngine2012/parametricBodyNode1935/sketchEventHandler1882/extrudeCommand1879/curveEval1840/sketchTransform1739/sketchEditor1602/threeView1485/sketchNode1384/chatPanelCSS1342/storageServer1132.
- Lát 11 chọn `packages/parametric/src/sketch/curveEval.ts` 1840 dòng, 53 export, hàm thuần theo nhóm tự nhiên: ellipse/conic, bezier, nurbs, entity domain/evaluate/tangent, sample/arc-length/projection/intersection. Nhiều file import nên facade giữ nguyên đường dẫn/export là bắt buộc. Không gom solver/chatPanel core/sketchNode (một class)/storageServer (auth nhạy cảm)/CSS (cascade) trong lát này.

## Việc làm
1. Push commit đóng TASK-80/giao TASK-80 của muse quản lý lên origin/dev trước, báo exit code.
2. Tách curveEval thành module cùng thư mục theo nhóm hàm, vd `curveEvalShared.ts` (type CurveEntity/CurveProjection/CurvePairClosest/CurveIntersection + helper dùng chung), `curveEvalEllipse.ts` (ellipse/conic), `curveEvalBezier.ts`, `curveEvalNurbs.ts`, `curveEvalEntity.ts` (domain/evaluate/tangent/sample/arc-length/projection/intersection) — tên/ranh giới cuối do ai thợ chọn theo phụ thuộc thật, facade `curveEval.ts` explicit đủ mọi export cũ đúng tên (runtime + type, đếm trước/sau), helper nội bộ không re-export thừa. Import cũ không đổi, module không import vòng qua facade.
3. Giữ nguyên hành vi/API: không sửa công thức, epsilon/tolerance, thứ tự nhánh, error message, hằng số, type field. Mỗi file đích + facade <1000 dòng (mục tiêu module <900), ghi `wc -l`. So thân code cũ/mới (bỏ import/license/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch do export nội bộ. Khóa facade đủ export cũ bằng test nếu chưa có.
4. Test hồi quy thật: curveEval.test + solverCurves/nurbsEntity/trimOps/curveEditOps/offsetOps/pointEntity liên quan, báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật.
5. Push dev, deploy frontend CAD một lần, kiểm health/version/rollback + bundle live chứa dấu vết curveEval. Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là curve UI live. Không đụng bản vẽ/link thật; thu hồi link test nếu tạo, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic curve/solver, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK80-APPROVE-20261225-1030] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `curveEval.ts` 1840 dòng thành module/facade <1000 giữ nguyên hành vi/API/export/import cũ, test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
