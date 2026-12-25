# TASK-79 — Refactor lát 10: tách sketchTransform.ts 1739 dòng

Trạng thái: DONE sau kiểm chéo độc lập muse quản lý. Một đầu mối ai thợ main.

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


## BÀN GIAO CHỜ REVIEW — TASK-79 (25/12/2026 ICT)

- Một đầu mối ai thợ main; duyệt `[TASK79-APPROVE-20261225-1035]` còn đứng trước commit và trước deploy. Push đầu: HEAD lúc nhận `6270fbd5` gồm `eb2221de` TASK-78 DONE/giao TASK-79 + `6270fbd5` đổi curveEval thành TASK-80 xếp sau; đã push origin/dev, VS Code chuyển Synchronize Changes. Không làm TASK-80, không đụng bản vẽ/link thật/Dự án 2/3/Go server.
- Tách `packages/parametric/src/sketch/commands/sketchTransform.ts` 1739 dòng: `sketchTransformShared.ts` 321, `sketchTransformGlyphs.ts` 390, `sketchTransformSession.ts` 917, facade/command `sketchTransform.ts` 190; test facade 36 dòng. Tất cả <1000 (session 917 trên mục tiêu <900, dưới giới hạn cứng).
- Giữ đủ 5 export cũ: TransformField, TransformFields, TransformSessionData, SketchTransformSession, SketchTransformCommand. Facade giữ `SketchTransformCommand` + decorator `sketch.transform` đúng 1 lần; `commands/index.ts` side-effect import cũ không đổi; helper nội bộ không re-export thừa qua facade.
- Đối chiếu thân code bỏ license/import/dòng trống/export: trước Biome format cũ/mới cùng 1564 dòng, hash `b2e2d53c9a7bebc8ad7b30735ea2182c75b7eee550a287d6e174627c7db9cf0a`, bằng nhau. Sau Biome format thân mới 1582 dòng do tách 4 chữ ký dài layoutHandles/placeMesh/originDiscMeshes/samePoint + dấu phẩy cuối, chỉ format, không đổi logic/API/đăng ký.
- Test thật: sketchTransformCommand 35 + sketchTransformFacade mới 2 + transformOps 30 + sketchEditor.session 18 = **85/85 PASS**, TEST_EXIT:0 (chạy lại sau Biome vẫn 85/85). `npx tsc --noEmit` TSC_EXIT:0; Biome file chạm BIOME_EXIT:0 sau sửa type-only import/bỏ import thừa/format; `git diff --check` DIFF_EXIT:0.
- Code commit `5359ad723d7dfbb25c309e488a0d94db7c5c217e` đúng 5 file, push `6270fbd5..5359ad72 dev -> dev`, PUSH_EXIT:0, HEAD=origin/dev, cây sạch trước deploy.
- Deploy một lần `FORCE_BUILD=1 bash scripts/deploy-vps.sh`: DEPLOY_EXIT:0, release `20261225_033701_5359ad72`, rollback `20261225_031135_946e833d`, main `main.06522254.js` 638877 bytes, recents 12 nguyên vẹn. `deploy-mcp.sh` MCP_EXIT:1 do health race 443 lúc Caddy vừa start; kiểm lại HTTPS sau đó health/version/deploy-version 200 khớp full SHA `5359ad723d7dfbb25c309e488a0d94db7c5c217e`. Bundle live main chứa `sketch.transform` 2, chunk `533.36dc79cf.js` 9, `914.17365cf9.js` 3.
- Evidence `docs/tasks/TASK-79-evidence/`: live-log.txt + desktop1280/phone390 sáng/tối, tự xem 4 ảnh Home rõ, overflowX=false 4 ca, badge/Command/Cây phone không chồng theo rect đo. Profile headless chưa đăng nhập, chỉ Home, không mở bản vẽ/link thật, không tính là sketch transform UI live. Không tạo link test nên không có thu hồi/401.
- CHƯA KIỂM: sketch transform UI live sau đăng nhập, điện thoại/Safari/tap thật, bản vẽ/link thật, đăng nhập thật.
- ROADMAP/PLAN đã cập nhật. Dừng **CHỜ REVIEW**, không tự đóng TASK-79.

## KIỂM CHÉO ĐÓNG DONE — muse quản lý

- Muse quản lý kiểm chéo độc lập ĐẠT, đóng TASK-79 DONE: Mac HEAD=origin/dev=5ed8818f cây sạch; code 5359ad72 đúng 5 file, docs 5ed8818f chỉ ROADMAP/PLAN/phiếu/evidence; wc shared321/glyphs390/session917/facade190 đều <1000, đủ 5 export cũ, decorator sketch.transform đúng 1 lần trong facade, commands/index.ts import cũ không đổi, không import vòng qua facade; thân code cũ/mới bỏ license/import/export/dòng trống 1565↔1583, lệch duy nhất 4 chữ ký dài được Biome tách dòng format, không đổi logic/API; tự chạy lại sketchTransformCommand35+facade2+transformOps30+sketchEditor.session18=85/85 PASS, tsc/Biome/diff-check exit 0; live HTTPS health/version/deploy-version 200 codeShort 5359ad72, main.06522254.js 638877B chứa sketch.transform; tự xem desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, live-log overflowX=false 4 ca. CHƯA KIỂM transform UI live sau đăng nhập, điện thoại/Safari/tap thật, bản vẽ/link thật. Còn 13 source viết tay >1000 dòng.
