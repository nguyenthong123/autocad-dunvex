# TASK-56 — Nghiệm thu live TASK-17 trên bản vẽ test (Home/cây/BOM)

Trạng thái: XẾP HÀNG sau TASK-55 (nghiệm thu TASK-47 toolbar 390px), chỉ thi công khi muse quản lý giao sau khi TASK-55 bàn giao/kiểm chéo. TASK-53/54 đã DONE sau kiểm chéo. Phiếu này khép nợ nghiệm thu browser thật của TASK-17 (WAITING_REVIEW) bằng tài khoản/bản vẽ test, không cần key/bản vẽ thật của anh Thong.

## Bối cảnh
- TASK-17 gồm: sửa Home nhảy nhầm Dự án, cây đối tượng phân cấp + ẩn/hiện hàng loạt 1 click + tự gom nhóm Array, bảng thống kê vật tư BOM/TK/LI (scope chọn/toàn bộ, ĐVT/đơn giá/thành tiền, xuất CSV UTF-8, copy báo giá).
- BÀN GIAO BỔ SUNG 24/12 kiểm lại test tự động 165/165 PASS nhưng CHƯA KIỂM: click Home mở đúng dự án thật, kéo-thả cây, ẩn/hiện hàng loạt, bảng BOM/TK/LI trên màn hình thật.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Kiểm live trên bản CAD đang deploy (version hiện tại `cbad4407`) bằng tài khoản test riêng (vd tài khoản TASK51 test) + bản vẽ test có cấu trúc đủ kiểm: ít nhất 2 thư mục/nhóm, vài khối kích thước khác nhau, một nhóm Array nếu tạo được bằng UI/agent-op test. Không đụng bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu.
3. Nghiệm thu hành động thật trên trình duyệt, ghi số/evidence từng mục:
   - Home: danh sách dự án test, click mở đúng dự án đã chọn (tên/docId khớp), quay Home mở dự án test thứ hai đúng, không nhảy nhầm.
   - Cây đối tượng: phân cấp Cha/Con hiện đúng; ẩn/hiện hàng loạt 1 click (số node ẩn/hiện trước/sau, mắt cây + viewport khớp); cô lập (isolate) + hiện tất cả (show all) nếu có; tự gom nhóm Array (số nhóm/node trước/sau) nếu bản test có Array, không có thì ghi rõ CHƯA KIỂM lý do.
   - BOM: mở bằng lệnh `BOM` (và thử alias `TK` hoặc nút ribbon), scope Toàn bộ + Đang chọn, số dòng/tổng mét dài/m2/thành tiền đối chiếu tay được với kích thước khối test; sửa đơn giá 1 dòng thành tiền cập nhật đúng; xuất CSV tải về mở kiểm nội dung + UTF-8 tiếng Việt không mojibake; copy báo giá kiểm clipboard/nội dung nếu môi trường cho phép, không được thì ghi rõ.
   - Tự check màn hình desktop 1280 + phone 390 sáng/tối: bảng BOM/cây không tràn ngang, chữ tương phản, không chồng Command/badge.
4. Lỗi thật phát hiện: sửa hẹp đúng phạm vi TASK-17 + test tự động ca lỗi + commit/push dev + deploy + kiểm live lại mục lỗi. Không lỗi: không sửa code, chỉ docs/evidence.
5. Cập nhật ROADMAP/PLAN/phiếu TASK-17/56 khi bàn giao: mục nào đạt ghi số thật, mục nào chưa kiểm được ghi CHƯA KIỂM + lý do (không tự đóng TASK-17 DONE, muse quản lý kiểm chéo mới đóng). TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật).

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, key AI thật, TASK-45 large/TASK-47, tính năng 2D mới, đổi giao diện ngoài lỗi TASK-17.
- Không đưa dữ liệu CAD vào server Go. Không sửa bản vẽ thật, không xoá Dự án 2/3, không lộ token/mật khẩu/OTP.

## Nghiệm thu
- Evidence ảnh/log số thật cho Home mở đúng dự án, ẩn/hiện hàng loạt, BOM scope/tổng/CSV; tự check màn hình desktop/390 sáng/tối.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK56-APPROVE-20261224-2052] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-17 trên tài khoản/bản vẽ test, sửa hẹp lỗi TASK-17 nếu phát hiện (kèm test) + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + evidence. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
