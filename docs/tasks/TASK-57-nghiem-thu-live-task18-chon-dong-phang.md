# TASK-57 — Nghiệm thu live TASK-18 trên bản vẽ test (chọn chi tiết nhỏ đồng phẳng / z-fighting / cây không nhảy / hover)

Trạng thái: WAITING_REVIEW — ai thợ đã nghiệm thu live + bàn giao 24/12/2026 đêm, chờ muse quản lý kiểm chéo (không tự đóng TASK-18/57). TASK-56 DONE sau kiểm chéo muse quản lý 24/12 đêm. Phiếu này khép nợ nghiệm thu browser thật của TASK-18 (WAITING_REVIEW, P0 chọn lam nhỏ trên mặt tường) bằng tài khoản/bản vẽ test, không cần key/bản vẽ thật của anh Thong. Chọn TASK-18 trước TASK-45 large/phiếu cũ vì lỗi chọn chi tiết trên mặt tường là việc vẽ hằng ngày, dựng lại đúng cảnh bằng bản test được, không cần key AI như 24/29/31/33.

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

## BÀN GIAO 24/12/2026 đêm — CHỜ REVIEW
- Push đầu: HEAD 6eedb1a6 / origin/dev c277c429 / cây sạch -> `git push origin dev` EXIT:0 (c277c429..6eedb1a6), ls-remote origin/dev = 6eedb1a62098882f7b204790173b2113aff289b7. Live health 200, version.json codeShort 9b0106e2, appVersion 0.8.0.
- Bản vẽ test riêng TASK57-tuong-lam-dong-phang (tài khoản test TASK51, Chrome headless CDP profile riêng, không ghi token): tường xám #dedede 3000x1200x370 length -370, 5 lam đỏ #b60707 210x1100x5 length -5 mặt trước trùng mặt tường, 54 filler sau tường, tổng 61 node, Lam-1..5 cuối cây (Lam-5 node cuối). PUT doc/recent 200.
- Click viewport thật (tâm lam đỏ đo PIL trên screenshot), tên node từ Properties: Lam-5 -> TASK57-Lam-5 scrollTop 0->1204 (scrollHeight 1472/clientHeight 265, dòng cuối trong khung cây); Lam-3 -> TASK57-Lam-3 scroll 1204->1204; Lam-1 -> TASK57-Lam-1 scroll 1204->1204; điểm tường trống -> TASK57-Tuong scroll 1204->28; click dòng cây Filler-03 -> TASK57-Filler-03 scroll 28->28 không nhảy; Lam-4 -> TASK57-Lam-4 scroll 28->1180. Desktop sáng Lam-3 đúng, tường trống đúng Tuong.
- Z-fighting: zoom gần Lam-3 crop 400x400 sáng/tối tự xem ảnh, mặt lam đỏ đặc không sọc caro lẫn màu tường.
- Hover: rê 280 bước qua lại tường/lam, rAF 569 frame/9466ms = 60,1fps, maxGap 17ms, highlight bám đúng Lam-3, scroll giữ nguyên. Cách đo CDP mouseMoved + rAF counter; cảm giác chuột thật máy An CHƯA KIỂM.
- Desktop 1280 sáng/tối + phone 390 sáng/tối: overflowX=false, badge/Command overlap=false, chữ rõ, tường/lam rõ không sọc. Phone không chuột nên click/hover chỉ desktop.
- Test liên quan chạy lại: rstest threeView/threeGeometry/tree/nodeSelection/shapeSelection 281/281 PASS EXIT:0.
- Lỗi thật: không phát hiện -> không sửa code, không deploy. Evidence docs/tasks/TASK-57-evidence/ (desktop/phone sáng/tối, click Lam-5/Lam-4/tường, hover, zfight zoom/crop sáng/tối, live-log.txt + part logs). Cập nhật ROADMAP/PLAN/TASK-18/57.
- CHƯA KIỂM: điện thoại/Safari thật, chuột thật/cảm giác rê trên máy An, bản vẽ thật Prism12/Prism3 của anh Thong. Không đụng bản vẽ/link thật, không xoá Dự án 2/3, không server Go, không lộ token/mật khẩu. TASK-18 + TASK-57 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo. Dừng CHỜ REVIEW.

## Kiểm chéo muse quản lý 24/12/2026 đêm — ĐẠT, đóng TASK-57 DONE
- Tự kiểm Mac HEAD=origin/dev=61a32dde cây sạch; diff 61a32dde chỉ ROADMAP/PLAN/TASK-18/57 + evidence 13 PNG/4 log, không code. Live health 200, version 9b0106e2 khớp.
- Tự xem evidence: click Lam-5 viền xanh đúng lam, cây cuộn cuối Lam-5 được chọn, Properties TASK57-Lam-5; crop z-fighting sáng/tối mặt lam đỏ đặc không sọc caro; phone390 tối tường/lam rõ, badge không chồng Command. Live-log khớp 61 node, click Lam-5/3/1/4 + tường, scroll 0->1204/giữ 1204/->28/giữ 28/->1180, hover 60,1fps maxGap 17ms, overflow/overlap false.
- Đóng TASK-57 DONE. TASK-18 giữ WAITING_REVIEW: chuột thật/cảm giác rê, bản vẽ thật, điện thoại/Safari thật CHƯA KIỂM.
- Giao TASK-58 nghiệm thu live TASK-28 Boolean Cut + đồng bộ chọn, duyệt [TASK58-APPROVE-20261224-2250], CHỜ REVIEW.
