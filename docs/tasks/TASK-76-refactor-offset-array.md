# TASK-76 — Refactor lát 7: tách offsetOps.ts 1247 + sketchArray.ts 1287 dòng

Trạng thái: ĐÃ GIAO, chờ ai thợ xác nhận nhận thi công. Một đầu mối ai thợ main.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; 07:00 ICT muốn tăng tốc hôm nay. TASK-70–75 đã audit đạt. Còn 19 source viết tay >1000 sau TASK-75 (generated miễn): solver3604/chatPanel3026/sketchAnnotations2673/capabilityEngine2012/parametricBodyNode1935/sketchEventHandler1882/extrude1879/curveEval1840/sketchTransform1739/sketchEditor1602/threeView1485/reselect1394/sketchNode1384/chatPanelCSS1342/sketchArray1287/feature1272/offsetOps1247/storageServer1132/agent1047.
- Lát 7 gom 2 file cùng sketch, liên quan chặt, test khóa rõ: `packages/parametric/src/sketch/offsetOps.ts` 1247 dòng (6 export: OffsetOutcome/curveOffsetAnchor/windowParameterAt/offsetFolds/offsetEntities/offsetPreview; test offsetOps + offsetProfiles.kernel + sketchEditor.offsetHandle) và `packages/parametric/src/sketch/commands/sketchArray.ts` 1287 dòng (ArraySessionData + SketchArraySession dòng 164–820 + SketchArrayCommand @command sketch.array dòng 821+; test sketchEditor.arrayAnnotation + arrayTools). Không gom solver/chatPanel/storageServer (auth nhạy cảm)/CSS module (rủi ro thứ tự cascade) trong lát này.
- Tăng tốc nhưng giữ cô lập lỗi: **2 commit code riêng**, một file mỗi commit, test sau từng commit; deploy một lần sau cả hai.

## Việc làm
1. Push commit đóng/giao TASK-75/TASK-76 của muse quản lý lên origin/dev trước, báo exit code.
2. Commit A — tách `offsetOps.ts`, giữ nguyên hành vi/API/import cũ qua facade `./offsetOps` (import hiện có không đổi). Module đích cùng thư mục theo ranh giới tự nhiên (vd offsetGeometry/offsetEntities/offsetPreview hoặc tương đương), facade explicit đủ 6 export cũ đúng tên, helper nội bộ không re-export. Không sửa thuật toán offset/fold/anchor, tolerance, error message.
3. Commit B — tách `sketchArray.ts`, giữ nguyên hành vi/API/import cũ qua facade `./sketchArray`: SketchArraySession sang module riêng (vd sketchArraySession.ts), SketchArrayCommand ở lại hoặc module command riêng nhưng facade phải import module chứa @command để đăng ký `sketch.array` đúng một lần; đủ export cũ ArraySessionData/SketchArraySession/SketchArrayCommand. Không sửa logic array/drag/session, phím tắt, icon.
4. Mỗi file đích + 2 facade <1000 dòng, ghi `wc -l`. So thân code cũ/mới từng file (bỏ import/license/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch do export nội bộ/helper trích thêm. Khóa facade export bằng test nếu chưa có; không thêm export public ngoài ý muốn.
5. Test hồi quy thật: offsetOps + offsetProfiles.kernel + sketchEditor.offsetHandle + sketchEditor.arrayAnnotation + arrayTools + sketch liên quan còn chạy được, báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật sau từng commit và cuối phiếu.
6. Push dev, deploy frontend CAD một lần, kiểm health/version/rollback + bundle live chứa dấu vết 2 facade/module (vd "sketch.array"). Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là offset/array UI live. Không đụng bản vẽ/link thật; thu hồi link test nếu tạo, POST sau thu hồi 401.
7. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic offset/array/session/đăng ký lệnh, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK76-APPROVE-20261225-0905] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `offsetOps.ts` 1247 + `sketchArray.ts` 1287 dòng thành module/facade <1000 giữ nguyên hành vi/API/đăng ký sketch.array/import cũ, 2 commit code riêng + test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO CHỜ REVIEW — 25/12/2026 ICT
- Push commit đóng/giao d926f527 lên origin/dev trước: EXIT 0, ls-remote khớp.
- Commit A 974779b8: offsetOps.ts 1247 dòng tách offsetShared110/offsetGeometry302/offsetPlan681/offsetEntities193/facade offsetOps6; facade explicit đúng 6 export cũ OffsetOutcome/curveOffsetAnchor/windowParameterAt/offsetFolds/offsetEntities/offsetPreview, helper nội bộ không re-export. Thân code cũ/mới (bỏ license/import/dòng trống/export) 1135↔1135 dòng, hash f9333d27ce9dac6c trùng, 0 diff. Test offsetOps39+facade2+offsetProfiles.kernel5+offsetHandle7=53/53 PASS; tsc/Biome/diff-check EXIT 0; push EXIT 0.
- Commit B 3461ccd5: sketchArray.ts 1287 dòng tách sketchArrayShared104/sketchArraySession710/sketchArrayCommand503/facade sketchArray6; facade đủ ArraySessionData/SketchArraySession/SketchArrayCommand và import command module nên sketch.array đăng ký qua facade. Thân code cũ/mới 1122↔1122 dòng, hash 7ca922a9dfc2579e trùng, 0 diff. Test facade2+sketchArrayCommand21+arrayAnnotation19+arrayTools14+arrayOps43=99/99 PASS; tsc/Biome/diff-check EXIT 0; push EXIT 0.
- Hồi quy cuối gộp 9 file: 152/152 PASS; npx tsc --noEmit EXIT 0; Biome 11 file chạm EXIT 0; git diff --check EXIT 0; cây sạch dev=origin/dev trước deploy/docs.
- Deploy frontend CAD một lần: lần đầu script dừng EXIT 1 vì dist cũ 44840e14 khác HEAD (cổng đúng), chạy lại FORCE_BUILD=1 EXIT 0, release 20261225_021910_3461ccd5, rollback 20261225_014323_44840e14. Sau frontend chạy deploy-mcp.sh: script EXIT 1 do health race 443 lúc Caddy vừa lên; kiểm lại sau đó /health 200 status ok, /version.json và /deploy-version.json 200 codeSha 3461ccd512366e692fcdf78c484248c628f3acb1. Bundle live main.46923c6e.js + chunk 914.4b7d89b3.js/976.60bacb3a.js chứa sketch.array, option.command.patternType.linear và sketch.offset.
- Evidence docs/tasks/TASK-76-evidence/: desktop1280 + phone390 sáng/tối, tự xem 4 ảnh, overflowX=false cả 4, badge AI bridge không chồng Cây (phone overlapBtnBadge=false; Command không hiện ở Home nên overlap với Command=null). Profile headless CHƯA đăng nhập, chỉ Home, không mở bản vẽ/link thật; không tính là offset/array UI live.
- Không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat; không tạo link test nên không có POST thu hồi 401.
- CHƯA KIỂM: offset/array UI live sau đăng nhập/bản test, điện thoại/Safari/tap thật, bản vẽ/link thật, đăng nhập thật.
- Trạng thái: BÀN GIAO CHỜ REVIEW, không tự đóng TASK-76.
