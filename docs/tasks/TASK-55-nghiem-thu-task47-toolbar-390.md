# TASK-55 — Nghiệm thu TASK-47 toolbar màn nhỏ trong bản vẽ test live 390px

Trạng thái: DONE — muse quản lý kiểm chéo đạt 24/12/2026 đêm, đóng TASK-55, giao TASK-56. TASK-47 giữ WAITING_REVIEW (điện thoại/Safari thật + acts có dữ liệu live CHƯA KIỂM).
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
4. Evidence ảnh desktop1280/390 sáng/tối + log số đo vào docs/tasks/TASK-55-evidence/, tự check màn hình. Cập nhật ROADMAP/PLAN + phiếu TASK-47/55 khi bàn giao; TASK-47 chỉ đóng DONE sau muse quản lý kiểm chéo (điện thoại/Safari thật vẫn CHƯA KIỂM ghi rõ).

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, TASK-45 large, tính năng 2D mới, đổi giao diện ngoài lỗi toolbar màn nhỏ.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu/OTP. Không đưa dữ liệu CAD vào server Go.

## Nghiệm thu
- 390px sáng/tối trong bản vẽ test live: toolbar cuộn tới nút cuối, bấm được nút cuối + nút đầu, số đo scroll thật, không tràn ngang, badge/Command không chồng.
- Desktop 1280 sáng/tối không đổi xấu đi. Evidence tự xem được.
- Tự check màn hình live, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: push/file/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK55-APPROVE-20261224-2050] Muse quản lý duyệt ai thợ push commit đóng/giao, kiểm live TASK-47 trên bản vẽ test 390/desktop sáng/tối, nếu lỗi thật thì sửa hẹp toolbar màn nhỏ + test + commit/push dev + deploy frontend + kiểm health/version/rollback + kiểm lại live. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO DEPLOY 24/12/2026 đêm — CHỜ REVIEW
- Push đầu: HEAD 5af07557 -> origin/dev EXIT 0 (d7ae1573..5af07557), cây sạch trước evidence.
- Live bản vẽ test TASK51-agent-op-test (Chrome headless CDP profile riêng, không ghi token): phone390 sáng/tối statusbar scrollWidth/clientWidth 1440/390 overflow-x auto, scrollLeft 0→1050→0, overflowX=false, badge "Đồng bộ agent: đã cập nhật" gap12 overlap=false, sáng bg rgb(255,255,255)/chữ rgb(51,51,51), tối bg rgb(31,31,31)/chữ rgb(255,255,255). Cuộn cuối nút lỗi cuối 274-311 + AI bridge 323-382 trong viewport; bấm snap-tracking true→false rồi khôi phục true; cuộn đầu bấm Command input focus active=true. Acts bản test rỗng [] nên acts ẩn — CHƯA KIỂM acts có dữ liệu live.
- Lỗi thật desktop1280 sáng/tối trước sửa: statusbar 1432/1280 overflow visible, nút lỗi 1324-1361 + AI bridge 1373-1432 ngoài viewport bị cắt. Nguyên nhân .left flex:1 thiếu min-width:0 nên tip nowrap ép bề ngang tối thiểu.
- Sửa hẹp 1 file packages/ui/src/statusbar/statusbar.module.css: thêm min-width:0 cho .left và .left.tip. Test thật rstest statusbar/snapConfig/viewport/themeSelector 37/37 PASS, tsc --noEmit exit0, Biome file sửa exit0, git diff --check exit0, diff đọc lại chỉ 2 dòng. Commit code 804a620b5def013f96041b9a5574c9ad656d5002 push origin/dev.
- Deploy frontend release 20261224_140002_804a620b DEPLOY_EXIT:0, rollback 20261224_133243_cbad4407 bằng `bash scripts/deploy-vps.sh --rollback` rồi `bash scripts/deploy-mcp.sh`; version.json/deploy-version.json khớp 804a620b..., main JS 200, recents 12 bản nguyên, health https://136.66.95.155.sslip.io/health 200 {"status":"ok","version":"1.0.0"}. deploy-mcp MCP_EXIT:1 do Caddy 443 health race, kiểm lại health/version 200/khớp.
- Kiểm lại live sau deploy: phone390 sáng/tối giữ số đo/bấm như trên; desktop1280 sáng/tối statusbar 1280/1280 overflowX=false, nút lỗi 1163-1201 + AI bridge 1213-1272 trong viewport, badge gap12 overlap=false chữ rõ. Evidence docs/tasks/TASK-55-evidence/ (phone/desktop sáng/tối + phone end + live-log.txt), tự xem phone-light/desktop-light khớp số đo.
- Cập nhật ROADMAP/PLAN/TASK-47/TASK-55. TASK-47 giữ WAITING_REVIEW, chỉ đóng DONE sau muse quản lý kiểm chéo.
- CHƯA KIỂM: điện thoại/Safari thật; acts có dữ liệu live. Không đụng bản vẽ/link thật, không xoá Dự án 2/3, không server Go, không làm TASK-56. Dừng CHỜ REVIEW.

## KIỂM CHÉO muse quản lý (24/12/2026 đêm) — ĐẠT, đóng TASK-55 DONE
- Tự kiểm Mac HEAD=origin/dev eeaa8375 cây sạch; diff code 804a620b đúng 1 file statusbar.module.css 2 dòng min-width:0 (.left/.tip, tip đã có nowrap/ellipsis sẵn), docs eeaa8375 chỉ ROADMAP/PLAN/TASK-47/55/evidence.
- Chạy lại rstest statusbar/snapConfig/viewport/themeSelector 37/37 PASS; live health HTTP 200, version.json live codeShort 804a620b khớp deploy.
- Tự xem evidence phone-light (Command/badge rõ, không chồng), phone-dark-end (cuộn cuối Lỗi: 0 + AI bridge hiện đủ), desktop-light/dark (statusbar đủ nút, Lỗi/AI bridge trong khung, tip ellipsis, badge rõ). Live-log khớp số phone 1440/390 cuộn 0→1050→0, desktop sau sửa 1280/1280.
- TASK-47 giữ WAITING_REVIEW: điện thoại/Safari thật + acts có dữ liệu live CHƯA KIỂM. Giao TASK-56 nghiệm thu live TASK-17, duyệt [TASK56-APPROVE-20261224-2052].
