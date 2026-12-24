# TASK-56 — Nghiệm thu TASK-47 toolbar màn nhỏ trong bản vẽ test live 390px

Trạng thái: XẾP HÀNG sau TASK-55 (nghiệm thu live TASK-17) — chưa giao, muse quản lý giao khi TASK-55 bàn giao/kiểm chéo xong. (Đổi số từ TASK-55 trùng với phiếu TASK-17, 24/12/2026 đêm.)
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh
- TASK-53 + TASK-54 đóng DONE sau kiểm chéo muse quản lý 24/12/2026 ~20:47 ICT (chống trùng agent-op profile mới + khép khe crash/baseline, live cbad4407).
- TASK-47 toolbar dưới trượt ngang màn nhỏ đã deploy 5b86d633, fixture CSS live viewport 500 đạt, nhưng còn nợ: trong bản vẽ thật màn nhỏ 390px sáng/tối chưa kiểm (headless trước chỉ tới Loading/fixture), điện thoại/Safari thật CHƯA KIỂM. Phiếu này khép phần kiểm được bằng trình duyệt thật trên bản vẽ test live; điện thoại/Safari thật vẫn ghi CHƯA KIỂM, không tuyên bố đạt.

## Phạm vi
1. Bước đầu: push commit đóng TASK-53/54 + giao TASK-55 (muse quản lý ghi trên Mac, push từ SSH có thể lỗi credential) lên origin/dev, báo kết quả.
2. Kiểm live thật trên bản vẽ test (tài khoản test TASK51-agent-op-test hoặc bản test riêng, không đụng bản vẽ/link thật, không xoá Dự án 2/3), viewport 390px, cả sáng và tối:
   - Mở bản vẽ test, chụp màn hình thật; thanh công cụ dưới/statusbar + acts cuộn ngang được: ghi scrollWidth/clientWidth/scrollLeft trước-sau, nút cuối cuộn tới được và bấm được (ghi nút nào, kết quả bấm), cuộn lại đầu bấm được nút đầu.
   - Trang không tràn ngang (overflowX=false), badge đồng bộ agent không chồng dòng Command/toolbar, chữ đọc rõ cả sáng/tối.
   - Desktop 1280 sáng/tối mở cùng bản test: toolbar giữ nguyên, không tràn, badge gap/overlap như cũ.
3. Nếu phát hiện lỗi thật (nút không tới được/không bấm được, tràn ngang, chồng badge/Command, chữ khó đọc): sửa hẹp đúng lỗi đó, test liên quan + tsc + Biome file sửa + diff-check, commit/push, deploy frontend, kiểm lại live 390 sáng/tối + desktop, ghi health/version/rollback. Không lỗi thì không sửa code, chỉ evidence + bàn giao.
4. Evidence ảnh desktop1280/390 sáng/tối + log số đo vào docs/tasks/TASK-56-evidence/, tự check màn hình. Cập nhật ROADMAP/PLAN + phiếu TASK-47/56 khi bàn giao; TASK-47 chỉ đóng DONE sau muse quản lý kiểm chéo (điện thoại/Safari thật vẫn CHƯA KIỂM ghi rõ).

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, TASK-45 large, tính năng 2D mới, đổi giao diện ngoài lỗi toolbar màn nhỏ.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu/OTP. Không đưa dữ liệu CAD vào server Go.

## Nghiệm thu
- 390px sáng/tối trong bản vẽ test live: toolbar cuộn tới nút cuối, bấm được nút cuối + nút đầu, số đo scroll thật, không tràn ngang, badge/Command không chồng.
- Desktop 1280 sáng/tối không đổi xấu đi. Evidence tự xem được.
- Tự check màn hình live, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: push/file/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK56-APPROVE-20261224-2055] Muse quản lý duyệt ai thợ push commit đóng/giao, kiểm live TASK-47 trên bản vẽ test 390/desktop sáng/tối, nếu lỗi thật thì sửa hẹp toolbar màn nhỏ + test + commit/push dev + deploy frontend + kiểm health/version/rollback + kiểm lại live. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
