# TASK-60 — Nghiệm thu live Array tạo mảng thật (nợ TASK-17 + TASK-34)

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công. TASK-59 DONE sau kiểm chéo muse quản lý 25/12/2026 đêm. Chọn phiếu này vì Array thật còn nợ ở TASK-56/TASK-17 và TASK-34 (plan/apply array mới kiểm unit/mock, chưa array lớn trên trình duyệt thật), làm được trên bản vẽ test không cần key AI/hộp thư/điện thoại Thong.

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
