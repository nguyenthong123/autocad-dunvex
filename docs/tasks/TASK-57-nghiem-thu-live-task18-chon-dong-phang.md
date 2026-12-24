# TASK-57 — Nghiệm thu live TASK-18 trên bản vẽ test (chọn chi tiết nhỏ đồng phẳng / z-fighting / cây không nhảy / hover)

Trạng thái: ĐÃ GIAO, chờ ai thợ xác nhận nhận thi công. TASK-56 DONE sau kiểm chéo muse quản lý 24/12 đêm. Phiếu này khép nợ nghiệm thu browser thật của TASK-18 (WAITING_REVIEW, P0 chọn lam nhỏ trên mặt tường) bằng tài khoản/bản vẽ test, không cần key/bản vẽ thật của anh Thong. Chọn TASK-18 trước TASK-45 large/phiếu cũ vì lỗi chọn chi tiết trên mặt tường là việc vẽ hằng ngày, dựng lại đúng cảnh bằng bản test được, không cần key AI như 24/29/31/33.

## Bối cảnh
- TASK-18 sửa: sortCoplanarHits ưu tiên chi tiết nhỏ/2D khi đồng phẳng, polygonOffset chống sọc caro z-fighting, cây không scroll nhảy khi click, highlight hover chỉ update khi đối tượng dưới chuột đổi. Test tự động đã kiểm lại 281/281 phần liên quan 24/12.
- CHƯA KIỂM: click chi tiết nhỏ trên mặt tường thật, sọc z-fighting bằng mắt, cây nhảy và cảm giác lag rê chuột trên bản vẽ nhiều đối tượng.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Kiểm live bản đang deploy bằng tài khoản test riêng + bản vẽ test dựng đúng cảnh: tường lớn xám, ít nhất 5 thanh lam/chi tiết nhỏ mỏng nằm đồng phẳng trên mặt tường (mặt trước trùng mặt tường), thêm đủ đối tượng (≥60 node, chi tiết đích nằm cuối danh sách cây) để kiểm cây cuộn. Không đụng bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu.
3. Nghiệm thu hành động thật trên trình duyệt, ghi số/evidence từng mục:
   - Click chuột thật (tọa độ viewport) vào giữa thanh lam nhỏ trên mặt tường: chọn đúng thanh lam (tên node khớp), không dính tường; lặp ít nhất 3 thanh khác nhau + 1 điểm tường trống chọn đúng tường. Ghi node chọn được từng lần.
   - Z-fighting: chụp viewport gần mặt tường sáng/tối, tự xem ảnh: mặt lam không sọc caro lẫn màu tường; ghi nhận xét bằng mắt + ảnh crop nếu được.
   - Cây không nhảy: ghi scrollTop cây trước/sau khi click chọn trong viewport và click dòng trong cây (dòng đã thấy thì scrollTop không đổi/đổi tối thiểu, không cuộn trượt dài); chọn node cuối danh sách từ viewport thì cây cuộn tới đúng dòng một lần.
   - Hover: rê chuột qua lại trên tường/lam nhiều bước, đo thời gian/khung hình hoặc số lần highlight đổi nếu đo được; không giật đứng hình, highlight bám đúng đối tượng. Không đo được số thì ghi rõ cách đo + CHƯA KIỂM phần cảm giác.
   - Tự check màn hình desktop 1280 + phone 390 sáng/tối: không tràn ngang, badge/Command không chồng, chữ rõ. Phone không có chuột thì ghi rõ phần click/hover chỉ desktop.
4. Lỗi thật phát hiện: sửa hẹp đúng phạm vi TASK-18 + test tự động ca lỗi + commit/push dev + deploy + kiểm live lại mục lỗi. Không lỗi: không sửa code, chỉ docs/evidence.
5. Cập nhật ROADMAP/PLAN/phiếu TASK-18/57 khi bàn giao: mục đạt ghi số thật, chưa kiểm ghi CHƯA KIỂM + lý do (không tự đóng TASK-18 DONE). TASK-17/46/47 vẫn WAITING_REVIEW như cũ.

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, key AI thật, TASK-45 large, tính năng 2D mới, đổi giao diện ngoài lỗi TASK-18.
- Không đưa dữ liệu CAD vào server Go. Không sửa bản vẽ thật, không xoá Dự án 2/3, không lộ token/mật khẩu/OTP.

## Nghiệm thu
- Evidence ảnh/log số thật cho click chọn đúng lam, z-fighting, scrollTop cây, hover; tự check màn hình desktop/390 sáng/tối.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK57-APPROVE-20261224-2215] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-18 trên tài khoản/bản vẽ test, sửa hẹp lỗi TASK-18 nếu phát hiện (kèm test) + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + evidence. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
