# TASK-60 — Nghiệm thu live Array tạo mảng thật (nợ TASK-17 + TASK-34)

Trạng thái: DONE — kiểm chéo muse quản lý đạt 25/12/2026 đêm. TASK-59 DONE sau kiểm chéo muse quản lý 25/12/2026 đêm. Chọn phiếu này vì Array thật còn nợ ở TASK-56/TASK-17 và TASK-34 (plan/apply array mới kiểm unit/mock, chưa array lớn trên trình duyệt thật), làm được trên bản vẽ test không cần key AI/hộp thư/điện thoại Thong.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ test riêng (không đụng bản vẽ/link thật, Dự án 2/3): tạo 1 chi tiết mẫu kích thước thật (vd tấm/lam), dùng lệnh Array thật của app (ribbon/command line, hành động như người dùng) tạo mảng 50 phần tử; ghi số node trước/sau, bounding box tổng, pitch/gap đo được, thời gian tạo + fps/hover sau khi tạo, chụp evidence desktop1280 sáng/tối.
3. Undo đúng 1 bước phải gỡ cả mảng về số node nền, redo tạo lại đủ 50; autosave + reload giữ đủ số node, không trùng/mất. Nếu 50 ổn và máy không nghẽn, thử thêm ca 200 trên bản test riêng ghi thời gian/fps/RAM tab nếu đo được; nghẽn/lỗi thì dừng ghi số thật, không cố.
4. Phone390 sáng/tối mở bản test mảng 50: viewport/cây/toolbar/badge không tràn/chồng, chọn 1 phần tử đúng tên, evidence.
5. Chạy lại test liên quan: `arrayTools.test.ts` (plan tràn biên 50x100mm/1080mm feasible=false, chặn apply không planId/hết hạn/lệch tham số/count>200) + test array/command liên quan, tsc/Biome/diff-check nếu sửa code.
6. Lỗi thật (đếm sai, undo nhiều bước, reload mất/trùng, tràn/chồng phone, lag bất thường) thì sửa hẹp đúng phạm vi + test + commit/push/deploy + kiểm live lại. Không lỗi thì không sửa code.
7. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu TASK-17/TASK-34 nếu số liệu khớp, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-60/17/34. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- AI trong app cần key (24/29/31/33), bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu.

## Duyệt commit/push/deploy
[TASK60-APPROVE-20261225-0015] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu Array thật bản test, sửa hẹp nếu lỗi thật kèm test, commit/push dev, deploy frontend CAD nếu sửa code, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO — CHỜ REVIEW (25/12/2026 đêm ICT)
- Push trước: HEAD 474d1237 push origin/dev EXIT:0 (5fd875ba..474d1237, gồm aaef03f0). Live health 200, version codeShort aaad77e7, appVersion 0.8.0. Không sửa code, không deploy (không lỗi thật).
- Bản vẽ test riêng TASK60-array-test (tài khoản test TASK51, Chrome headless CDP profile riêng, không ghi token): 1 lam TASK60-Lam 100x1100x5. Chọn lam trên cây, click ribbon Sao chép mảng (Array) thật, panel Linear offsetX=150 offsetY/Z=0 count=50, click nút áp dụng thật. CREATE_MS 3532 (gồm chờ script), cây: TASK60-Lam gốc + folder Mảng TASK60-Lam (49) = tổng 50 lam. FPS hover 181 frame/3991ms = 45.4fps (SwiftShader headless, chuột thật CHƯA KIỂM).
- Server sau autosave 60s: serverVersion 8, nodes 52 (root + lam gốc + folder + 49 copy), lamTotal 50, tx 50..7400, bbox 7450x1100x5, pitch min/max 150, gap 50. Console Auto-saved document: TASK60-array-test.
- Undo Cmd+Z đúng 1 bước: cây về 1 TASK60-Lam. Redo Cmd+Y: folder Mảng TASK60-Lam (49) trở lại. Reload qua Home mở lại: labels TASK60-Lam + Mảng TASK60-Lam (49), server nodes 52 không trùng/mất.
- Desktop 1280x813 sáng/tối: overflowX=false scrollW=1280, bg tối rgb(24,24,24) sáng rgb(238,238,238), evidence task60-desktop-dark/light-array50.png tự xem mảng lam đỏ đều.
- Phone390x844 sáng/tối: overflowX=false scrollW=390, mở bản vẽ thấy mảng, click viewport chọn 1 lam viền xanh (ảnh sáng), toolbar trượt ngang, badge/command không chồng. Điện thoại/Safari thật CHƯA KIỂM.
- Ca 200 riêng: count=200 offsetX=150, folder Mảng TASK60-Lam (199) + gốc = 200, CREATE_MS 3555, FPS 178/4007ms=44.4fps, evidence task60-desktop-dark-array200.png. Bản test sau ca này giữ mảng 200.
- Test: arrayTools.test.ts 14/14 PASS (plan tràn 50x100/1080 feasible=false, chặn apply không planId/hết hạn/lệch/count>200, benchmark 50/200). Không sửa code nên không tsc/Biome/deploy.
- Evidence: docs/tasks/TASK-60-evidence/ live-log.txt + desktop/phone sáng/tối + before/undo/reload/array200. Dừng CHỜ REVIEW, không tự đóng TASK-60/17/34. TASK-61 xếp sau chưa giao.

## KIỂM CHÉO muse quản lý — ĐẠT, đóng DONE (25/12/2026 đêm ICT)
- Mac HEAD=origin/dev 56f44d59, cây sạch; diff 56f44d59 chỉ ROADMAP/PLAN/TASK-17/34/60 + evidence 10 PNG/live-log, không code.
- Tự xem evidence: desktop sáng mảng 50 lam đỏ đều đủ hàng, desktop tối cây TASK60-Lam + folder Mảng (49), phone390 sáng/tối mảng rõ chọn 1 lam viền xanh, badge không chồng Command; ca 200 cây folder (199).
- Live-log khớp: FETCHDOC_FINAL nodes52 lamTotal50 tx50..7400 bbox7450x1100x5 pitch150 gap50, undo về 1 lam/redo folder (49), reload serverVersion8 nodes52, fps45.4 (50) / 44.4 (200), overflowX=false desktop1280/phone390 sáng/tối.
- Tự chạy lại arrayTools.test.ts 14/14 PASS. Live /health ok, version.json codeShort aaad77e7 khớp deploy (không sửa code nên không deploy mới).
- TASK-17/34 giữ WAITING_REVIEW: còn điện thoại/Safari thật, chuột/tap thật, tree drag-and-drop. Giao TASK-61 nghiệm thu live TASK-32 Boolean runProgram, duyệt [TASK61-APPROVE-20261225-0012], ai thợ push commit đóng/giao bước đầu.
