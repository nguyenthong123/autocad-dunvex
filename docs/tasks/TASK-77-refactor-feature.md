# TASK-77 — Refactor lát 8: tách feature.ts 1272 dòng

Trạng thái: ĐÃ GIAO, chờ ai thợ xác nhận nhận thi công. Một đầu mối ai thợ main.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; 07:00 ICT muốn tăng tốc hôm nay. TASK-70–76 đã audit đạt. Còn 17 source viết tay >1000 sau TASK-76 (generated miễn): solver3604/chatPanel3026/sketchAnnotations2673/capabilityEngine2012/parametricBodyNode1935/sketchEventHandler1882/extrude1879/curveEval1840/sketchTransform1739/sketchEditor1602/threeView1485/reselect1394/sketchNode1384/chatPanelCSS1342/feature1272/storageServer1132/agent1047.
- Lát 8 chọn `packages/parametric/src/features/feature.ts` 1272 dòng: chủ yếu type dữ liệu feature (FeatureBase/FeatureData và các *FeatureData tới ~dòng 967), rồi FeatureContext/tracking/history (~968–1193), registry/evaluate/suppression (~1194–cuối). 54 export, ~155 import qua facade hiện có, test features/featureDependencies/featureWarning/removeFeature khóa hành vi. Không gom storageServer (auth nhạy cảm)/CSS module (cascade)/solver/chatPanel core trong lát này.

## Việc làm
1. Push commit đóng/giao TASK-76/TASK-77 của muse quản lý lên origin/dev trước, báo exit code.
2. Tách thành module cùng thư mục theo ranh giới tự nhiên, vd `featureData.ts` (FeatureBase/FeatureData/mọi *FeatureData/planeRefNodeId; nếu >900 dòng tách tiếp vd featurePatternData.ts), `featureContext.ts` (IShapeHost/FeatureContext/UnresolvedInputs/ResolvedEndTargets/ShapeTracking/tracked*/completeTrackedHistory), `featureRegistry.ts` (FeatureNodeRef/FeatureHandler/registerFeature/featureHandler/evaluateFeature/suppressionOf), facade `feature.ts` explicit đủ 54 export cũ đúng tên (runtime + type), helper nội bộ (PatternBase, handlers Map) không re-export. Import cũ qua `./feature`/`features/feature` không đổi, không import nào phải đi vòng qua facade.
3. Giữ nguyên hành vi/API/dữ liệu serializable: không sửa type field, union FeatureData, thứ tự đăng ký handler, evaluate/suppression/tracking logic, error message. Registry handlers vẫn đúng một Map dùng chung qua facade.
4. Mỗi file đích + facade <1000 dòng (mục tiêu module <900), ghi `wc -l`. So thân code cũ/mới (bỏ import/license/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch do export nội bộ. Khóa facade đủ 54 export bằng test nếu chưa có; không thêm export public ngoài ý muốn.
5. Test hồi quy thật: features + featureDependencies + featureWarning.kernel + removeFeature.kernel + parametric liên quan còn chạy được (vd boolean/extrude/pattern nếu chạm registry), báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật.
6. Push dev, deploy frontend CAD một lần, kiểm health/version/rollback + bundle live chứa dấu vết registry/feature. Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là feature UI live. Không đụng bản vẽ/link thật; thu hồi link test nếu tạo, POST sau thu hồi 401.
7. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic feature/tracking/registry, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK77-APPROVE-20261225-0935] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `feature.ts` 1272 dòng thành module/facade <1000 giữ nguyên hành vi/API/54 export/registry/import cũ, test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
