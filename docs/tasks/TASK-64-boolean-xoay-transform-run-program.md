# TASK-64 — Nghiệm thu live xoay transform Boolean Cut qua run_program (nợ TASK-32)

Trạng thái: DONE — muse quản lý kiểm chéo đạt, đóng 25/12/2026 đêm ICT — ai thợ đã nghiệm thu live xoay transform Boolean Cut, bàn giao cuối phiếu. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-64/32, không tự mở giai đoạn 1.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK64, link MCP test riêng, không bản vẽ/link thật, không Dự án 2/3): dựng cảnh Boolean Cut qua run_program/agent như TASK-61 nhưng node target và/hoặc tool có transform XOAY thật (góc rõ, vd 30°/45° quanh trục đứng hoặc trục ngang), sao cho chỉ khi áp đúng worldTransform xoay mới giao/cắt đúng; ghi hình học kỳ vọng tính trước (bbox world, điểm probe trong/ngoài, volume/faces trước-sau).
3. Nghiệm thu: cut thành công đúng vị trí xoay (probe/throughCut/volume/faces khớp kỳ vọng), ca âm xoay lệch không giao bị từ chối đích danh và node/volume nguyên trạng, undo/redo hoặc autosave/reload giữ kết quả, cây/Properties đúng tên. Ghi số thật, không suy từ test đơn vị.
4. Desktop1280 + phone390 sáng/tối: lỗ cắt xoay hiện rõ, không tràn/chồng badge/Command/nút Cây; tự xem ảnh evidence. Thu hồi link test, kiểm link cũ 401.
5. Lỗi thật mới sửa hẹp đúng phạm vi Boolean/transform + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live. Không lỗi thì không sửa code/deploy.
6. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu TASK-32, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/chat thật, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK64-APPROVE-20261225-0245] Muse quản lý duyệt ai thợ main push commit đóng/giao, nghiệm thu live xoay transform Boolean Cut qua run_program trên bản test/link test riêng; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối, thu hồi link test 401. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO TASK-64 — CHỜ REVIEW (25/12/2026 đêm ICT)
- Push bước đầu: HEAD df21813270f08e42d89e012fa49da216e6869093 (kèm 6555710c/89af91ee) push origin/dev EXIT 0 (ffe477ff..df218132), HEAD=origin/dev, cây sạch trước nghiệm thu. Live /health 200 ok, /version.json codeShort ba0d5eaf. Không lỗi thật nên không sửa code, không deploy, không rollback cần ghi.
- Đường agent thật: tài khoản test TASK51, bản vẽ TASK64-boolean-rotate-transform-test, Chrome headless CDP profile riêng, MCP link test write riêng TASK64-boolean-rotate-test đã thu hồi (200; POST /mcp sau thu hồi 401), 45 tools có run_program/transform_node. Không key AI/chat AI, không bản vẽ/link thật, không Dự án 2/3, không server Go, không lộ token.
- Cảnh tính trước: tường TASK64-Tuong 3000x370x1200 X[-1500,1500] Y[0,370] Z[0,1200] vol 1.332.000.000 faces 6; dao TASK64-DaoXoay 1000x1000x800 X[-500,500] Y[600,1600] Z[200,1000] vol 800.000.000 faces 6, hở Y 230 chưa giao tường. Xoay dao -30° quanh trục Z qua pivot (-1707.413,642.5,600) bằng transform_node: tâm dao (0,1100,600)->(0,185,600) (tính từ matrix trả về (0,184.97,600) do làm tròn), AABB kỳ vọng X[-683.013,683.013] Y[-498.013,868.013] Z[200,1000]; volume sau cắt kỳ vọng 990.215.937,15 (giảm 341.784.062,85 theo clip footprint xoay).
- Ca âm (tường nguyên vol 1.332.000.000 faces 6, nodeCount 3 sau mỗi ca): (1) cắt trước khi xoay — lỗi đích danh cutter does not intersect, cutter bounds Y[600,1600]; (2) TASK64-DaoLech xoay +30° quanh tâm (2200,1100,600) vẫn lệch — lỗi does not intersect, cutter bounds X[1516.99,2883.01] Y[416.99,1783.01] khớp AABB xoay kỳ vọng, chứng minh bounds đã áp worldTransform xoay.
- Cắt chính throughCut:true sau xoay: created TASK64-TuongCatXoay, removed TASK64-Tuong + TASK64-DaoXoay, throughVerified:true status:verified penetrationAxis:y probedPointsCount:15, volume sau 990.215.937,1532191 khớp kỳ vọng 990.215.937,15, faces 6->12, bbox giữ X[-1500,1500] Y[0,370] Z[0,1200], containsPoint lỗ (0,185,600)=false (450,350,600)=false (-450,20,600)=false, điểm đặc (1000,185,600)=true (0,185,100)=true, nodeCount 3->2 (còn TASK64-DaoLech + TASK64-TuongCatXoay compound).
- Autosave serverVersion 3, cutNodeCount đúng 1; reload desktop1280 tối giữ node compound, đo lại vol 990.215.937,15322 faces 12 probe lỗ=false/đặc=true, không trùng/mất.
- Desktop1280 + phone390 sáng/tối: overflowX=false cả 4, lỗ cắt xuyên rõ, badge AI bridge không chồng COMMAND (tự xem ảnh desktop tối/sáng + phone390 sáng; ảnh phone390 tối + reload + before/negatives/after-rotate trong evidence). Ghi nhận phone390: pill nút Cây ở mép phải đè nhãn trục Y của gizmo góc, không chồng badge/Command/toast.
- Evidence `docs/tasks/TASK-64-evidence/` live-log.txt + 8 PNG (before, after-negatives, after-rotate-before-cut, after-cut desktop tối/sáng, phone390 tối/sáng, reload).
- Test liên quan: rstest capabilityEngine + app boolean commands/bodys 108/108 PASS (77+26+5).
- CHƯA KIỂM: điện thoại/Safari thật, chuột/tap thật, bản vẽ thật, chat AI/key thật, xoay target (ca này xoay tool), undo/redo. Dừng CHỜ REVIEW, không tự đóng TASK-64/32, không tự mở giai đoạn 1.

## KIỂM CHÉO muse quản lý — TASK-64 DONE (25/12/2026 đêm ICT)
- Mac HEAD=origin/dev=a5d90e8a cây sạch trước đóng; diff df218132..a5d90e8a chỉ ROADMAP/PLAN/TASK-32/64 + evidence 8 PNG/live-log, không code/deploy, dist ba0d5eaf.
- Tự xem evidence desktop1280 tối/sáng + phone390 tối/sáng after-cut: lỗ xuyên xoay rõ, cây TASK64-DaoLech + TASK64-TuongCatXoay đúng, badge Đồng bộ agent không chồng Command. Ghi nhận phone390 pill nút Cây đè nhãn Y gizmo góc phải (chữ Cây bị che một phần) — lỗi giao diện thật, giao sửa hẹp TASK-65, không chặn nghiệm thu Boolean xoay.
- Live-log khớp: ca âm cắt trước xoay + dao lệch xoay +30° does-not-intersect đích danh, tường nguyên vol 1.332.000.000 faces 6 nodeCount 3; xoay dao -30° booleanCut throughVerified probedPointsCount 15 penetrationAxis y, vol 1.332.000.000 -> 990.215.937,15 khớp kỳ vọng, faces 6->12, probe lỗ false/đặc true; autosave serverVersion 3 cutNodeCount 1, reload giữ vol/faces/probe; overflowX=false desktop1280/phone390 sáng/tối; thu hồi link test 200, MCP POST sau thu hồi 401.
- Tự chạy lại rstest capabilityEngine + boolean commands/bodys 108/108 PASS (77+26+5); tự fetch live /health HTTP 200 ok, /version.json codeShort ba0d5eaf.
- Đóng TASK-64 DONE. TASK-32 giữ WAITING_REVIEW: điện thoại/Safari/tap thật, bản vẽ thật, xoay target, undo/redo, chat AI/key thật CHƯA KIỂM.
- Giao TASK-65 sửa nút Cây phone390 đè gizmo (evidence TASK-64), duyệt [TASK65-APPROVE-20261225-0310], dừng CHỜ REVIEW; không tự mở giai đoạn 1.
