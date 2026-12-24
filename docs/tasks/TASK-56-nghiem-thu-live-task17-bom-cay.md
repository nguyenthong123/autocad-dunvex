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

## BÀN GIAO 24/12/2026 đêm — CHỜ REVIEW (không tự đóng TASK-17)
- Push đầu: commit đóng/giao `085a7e5c` lên `origin/dev` EXIT 0. Live lúc nghiệm thu là `804a620b` (TASK-55 deploy sau `cbad4407` ghi trong phiếu; không rollback), health 200. Chỉ tài khoản/bản vẽ test riêng: A `TASK56-home-A-bom-cay` (`6Ua3EiSnW-uq3piglpiID`), B `TASK56-home-B` (`ohjaJEDWEmS7n9mrKmRCT`); không đụng bản vẽ thật/Dự án 2/3/link MCP thật, không lộ token.
- Home ĐẠT: click A mở đúng A; Home click B mở đúng B; Home click A lần 2 khi đã mở mở lại đúng A, không nhảy nhầm.
- Cây ĐẠT desktop1280: Cha/Con indent đúng thứ tự (root x50, Cha x66, Con x82, Lam x78, Tuong/Nano x62, Array x46). Chọn Lam-1 + Ctrl+click Lam-2/3, 1 click mắt ẩn cả 3 (5 khối còn lại hiện), click lại hiện cả 3. `ISOLATE` chọn Tuong ẩn 7 còn Tuong; `SHOWALL` hiện lại 8. Auto-organize gom `*_copy` tạo `Mảng TASK56-Array (3)` chứa 3 node Array.
- BOM ĐẠT: lệnh `BOM` scope Đang chọn folder Con 1 dòng SL3 3.00m 1.50m²; Toàn bộ 3 dòng (Lam 1000×500 SL6 6.00m 3.00m²; Lam 1000×250 SL1 1.00m 0.25m²; Tấm nano 2000×500 SL1 2.00m 1.00m²), tổng 8 chi tiết/9.00m/4.25m² khớp tay. Đơn giá 200000 (m²×3.00) thành tiền/tổng 600.000đ. CSV 368 bytes, đầu file `efbbbf` UTF-8 BOM, tiếng Việt không mojibake. Copy báo giá clipboard đúng tổng 8/4.25m²/600.000đ. Alias `TK` chọn Nano 1 dòng SL1 1.00m 0.25m²; ribbon BOM mở đúng.
- Lỗi thật phone390: dialog BOM `min-width:760px` cắt scope/tổng/nút. Sửa hẹp `bom.module.css` (`min-width:0`, `max-width:min(950px,calc(100vw - 32px))`, media 640px flex-wrap scope/summary/actions; bảng cuộn trong tableWrap) + test ca 390px trong `bom.test.ts`, rstest 6/6 PASS. Commit `9b0106e2` push `origin/dev`; deploy `FORCE_BUILD=1 scripts/deploy-vps.sh` EXIT 0 release `20261224_145244_9b0106e2`, rollback `20261224_140002_804a620b`, version/deploy-version khớp full SHA `9b0106e200e824972d8799ac578bb0884bd4e5e3`; deploy-mcp health race lần đầu, kiểm lại health 200 version `9b0106e2`.
- Viewport sau sửa: desktop1280 sáng/tối overflowX=false, badge/Command overlap=false; phone390 sáng/tối BOM đúng số 8/9.00m/4.25m², wrap 322px bảng cuộn trong tableWrap, overflowX=false, badge top775-808 Command top820-844 overlap=false, tự xem ảnh dialog/scope/tổng/nút trong màn chữ rõ.
- Evidence: `docs/tasks/TASK-56-evidence/` (ảnh Home/cây/ẩn/isolate/BOM/organize/TK/desktop/phone sáng-tối, CSV, `live-log.txt`, `viewport-log.txt`).
- CHƯA KIỂM: lệnh Array tạo mảng thật (chỉ kiểm gom `*_copy`); kéo-thả cây; cây panel phone390 `display:none` (ghi nhận, chưa kết luận lỗi TASK-17); điện thoại/Safari thật. TASK-17 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo mới đóng; TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật).

## KIỂM CHÉO muse quản lý 24/12/2026 đêm — ĐẠT, đóng TASK-56 DONE
- Muse tự kiểm: HEAD=origin/dev=c277c429 cây sạch; diff code 9b0106e2 đúng 2 file bom.module.css + bom.test.ts (min-width:0, max-width theo viewport, media 640px flex-wrap), docs c277c429 chỉ ROADMAP/PLAN/TASK-17/56/evidence; chạy lại rstest bom.test.ts 6/6 PASS; dist/version.json codeShort 9b0106e2 khớp deploy.
- Tự xem evidence: Home desktop có A/B/TASK51, cây Cha/Con indent + mắt từng node, BOM desktop Đang chọn Con SL3 3.00m 1.50m², BOM phone390 sáng/tối hộp trong màn scope/tổng 8/9.00m/4.25m²/nút CSV-copy-In-Hủy thấy đủ, bảng cuộn trong wrap, badge rõ không chồng Command. Live-log/viewport-log khớp số Home A/B/A, ẩn/hiện 3, ISOLATE/SHOWALL, BOM Toàn bộ 3 dòng 8/9.00m/4.25m², giá 200000→600.000đ, CSV efbbbf, phone overflowX=false overlap=false. Health live 200 là số ai thợ báo sau deploy (muse không fetch lại được health endpoint trong lượt này), evidence phone sau deploy 22:03 chứng minh bản mới chạy.
- Đóng TASK-56 DONE. TASK-17 giữ WAITING_REVIEW: còn nợ Array tạo mảng thật, kéo-thả cây, cây panel phone390 display:none chưa kết luận, điện thoại/Safari thật. TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật).
- Giao TASK-57 nghiệm thu live TASK-18 (chọn chi tiết nhỏ đồng phẳng trên mặt tường/z-fighting/cây không nhảy/hover) trên bản vẽ test, duyệt [TASK57-APPROVE-20261224-2215], dừng CHỜ REVIEW.
