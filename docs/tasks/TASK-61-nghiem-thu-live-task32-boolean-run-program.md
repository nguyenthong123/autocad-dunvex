# TASK-61 — Nghiệm thu live TASK-32 Boolean Cut qua run_program/agent

Trạng thái: DONE — kiểm chéo muse quản lý đạt 25/12/2026 đêm. — TASK-60 DONE sau kiểm chéo muse quản lý 25/12/2026 đêm, chờ ai thợ xác nhận nhận thi công. TASK-59 DONE sau kiểm chéo muse quản lý 25/12/2026. TASK-32 giữ WAITING_REVIEW: phần test tự động đã kiểm lại 103/103 (capabilityEngine 77 + app boolean 26) nhưng chưa nghiệm thu live đường agent/run_program trên bản vẽ test.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK61, không bản vẽ/link MCP thật, không Dự án 2/3, không cần key AI/chat AI thật): dựng tường solid đúng kích thước thật + dao solid, gọi Boolean Cut qua đúng đường agent/run_program (capabilityEngine) với `throughCut: true` đục xuyên: ghi volume/faces trước-sau, kết quả `throughVerified/status`, node created/removed, chụp viewport lỗ xuyên desktop1280 + phone390 sáng/tối, reload giữ kết quả.
3. Ca âm trên bản test: (a) dao không giao tường — không được báo đục thành công, hình/node giữ nguyên hoặc lỗi/chẩn đoán rõ; (b) blind cut không xuyên — `unverified`/lỗi rõ, không gắn verified; (c) tool/target Shell hở — bị chặn đích danh trước kernel, không đổi hình. Ghi số đo/log từng ca.
4. Nếu target/cutter có transform dịch/xoay làm được trên bản test thì kiểm thêm 1 ca world transform; không làm được thì ghi CHƯA KIỂM rõ, không suy diễn.
5. Lỗi thật mới sửa hẹp đúng phạm vi TASK-32 + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live. Không lỗi thì không sửa code/deploy.
6. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-61/32. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Chat AI/key thật, bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK61-APPROVE-20261225-0012] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-32 trên bản test; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO TASK-61 — CHỜ REVIEW (25/12/2026 đêm ICT)
- Push bước đầu: HEAD 82b36727 push origin/dev EXIT:0 (56f44d59..82b36727), cây sạch trước nghiệm thu. Live /health 200 ok, /version.json codeShort aaad77e7. Không lỗi thật nên không sửa code, không deploy, không rollback cần ghi.
- Đường agent thật: tài khoản test TASK51, bản vẽ TASK61-boolean-run-program-test, Chrome headless CDP profile riêng, MCP link test write riêng đã thu hồi (200; POST /mcp sau thu hồi 401), 45 tools có run_program. Không key AI/chat AI, không bản vẽ/link thật, không Dự án 2/3, không server Go.
- Cảnh run_program: tường 3000x370x1200 vol 1.332.000.000 faces 6; dao xuyên 600x610x800 vol 292.800.000 faces 6; Shell wire U hở prism faces 3 shapeKind shell; nodeCount 9.
- Ca âm (nodeCount 9, volume tường nguyên 1.332.000.000 faces 6 sau mỗi ca): dao lệch X[1700,2300] lỗi does-not-intersect vol trước=sau; dao blind Y[-120,200] throughCut:true lỗi failed through-cut verification Status: unverified; tool Shell và target Shell đều lỗi đích danh "is a Shell, not a solid body".
- Cut xuyên throughCut:true: created TASK61-TuongCatXuyen, removed TASK61-Tuong + TASK61-DaoXuyen, throughVerified:true status:verified penetrationAxis:y probedPointsCount:15, volume sau 1.154.400.000 (giảm 177.600.000) faces 10, containsPoint lỗ=false/điểm đặc=true, nodeCount 9→8. Autosave serverVersion 3, reload giữ node compound + lỗ xuyên (tự xem ảnh).
- Desktop1280 + phone390 sáng/tối: overflowX=false, lỗ xuyên rõ, badge AI bridge không chồng COMMAND (tự xem ảnh). Evidence `docs/tasks/TASK-61-evidence/` live-log.txt + before/negatives/after-cut desktop sáng/tối, phone390 sáng/tối, reload, transform-agent before/after.
- Transform: bản TASK61-transform-test node Extrude có sẵn bị governance PERMISSION_DENIED protected source (ghi thật). Bản TASK61-transform-agent-test node agent tự tạo: tường Y[1000,1370], dao Y[-120,490], transform_node +1000Y committed, booleanCut verified probed 15 vol 1.154.400.000 faces 10 — chứng minh boolean áp worldTransform; bbox query sau transform vẫn local Y[-120,490] (ghi rõ). Xoay transform CHƯA KIỂM.
- Test liên quan: rstest capabilityEngine + app boolean commands/bodys 108/108 PASS (77+26+5).
- CHƯA KIỂM: điện thoại/Safari thật, chuột/tap thật, bản vẽ thật, chat AI/key thật, xoay transform, sửa node có sẵn protected (cần plan duyệt UI). Dừng CHỜ REVIEW, không tự đóng TASK-61/32.

## Kiểm chéo muse quản lý — ĐẠT, đóng TASK-61 DONE (25/12/2026 đêm ICT)
- Mac HEAD=origin/dev `5ee80b18` cây sạch; diff chỉ ROADMAP/PLAN/TASK-32/61 + evidence 9 PNG/live-log, không code/deploy.
- Tự xem evidence desktop tối/sáng + phone390 sáng lỗ xuyên rõ, badge không chồng Command; ảnh after-negatives tường/dao nguyên trạng. Live-log khớp throughVerified probed15, volume 1.332.000.000→1.154.400.000 faces 6→10, ca âm không giao/blind/Shell tool-target lỗi đích danh node/volume nguyên, autosave serverVersion 3 reload giữ, overflowX=false desktop1280/phone390 sáng/tối, link test thu hồi POST 401.
- Transform dịch +1000Y: tường Y[1000,1370], dao local Y[-120,490] dịch thành Y[880,1490] mới giao tường, cut verified probed15 — chứng minh Boolean áp worldTransform (bbox query local không đổi là ghi thật, không phải lỗi). Node Extrude có sẵn bị PERMISSION_DENIED protected ghi thật.
- Tự chạy lại rstest capabilityEngine+boolean commands+bodys 108/108 PASS; live /health HTTP 200, version.json codeShort `aaad77e7`.
- Đóng TASK-61 DONE. TASK-32 giữ WAITING_REVIEW: chat AI/key thật, xoay transform, điện thoại/Safari/chuột thật, bản vẽ thật CHƯA KIỂM.
