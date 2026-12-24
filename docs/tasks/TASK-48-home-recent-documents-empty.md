# TASK-48 — Home danh sách bản vẽ trống sau khi lưu

Trạng thái: DONE — đóng phạm vi đã giao tại TASK-50 (24/12/2026), còn nợ kiểm thiết bị/nút xoá ghi cuối phiếu.

## Báo lỗi (24/12/2026)
Lưu bản vẽ rồi bấm Home thì danh sách trống, không thấy bản vẽ để mở lại, dù trạng thái báo Đã đồng bộ VPS và quay lại bản vẽ vẫn còn khoảng 192 đối tượng.

## Nguyên nhân kiểm trên cây thật
- `Document.executeSavePass` (`packages/app/src/document.ts`) vẫn ghi document vào `documents` và entry vào `recents` (`Constants.RecentTable`) kèm thumbnail.
- `Home.rightSection` (`packages/ui/src/home/home.ts`) chỉ còn header welcome: cột Tài liệu & Hướng dẫn video chili3d bị xoá ở TASK-45 đã cuốn luôn cột Bản vẽ gần đây. CSS `.recentColumn/.documents/.document` trong `home.module.css` vẫn còn nhưng không còn code render, và `handleDocumentClick` mà `packages/ui/test/home.test.ts` kiểm cũng đã mất.

## Việc làm
1. Khôi phục cột Bản vẽ gần đây ở Home (không khôi phục cột/video chili3d): nạp `recents` qua `app.storage.page(Constants.DBName, Constants.RecentTable, page)` hết các trang, gộp trùng theo id giữ bản mới nhất, sắp xếp mới nhất trước, hiện thumbnail/tên/ngày; trống thì hiện `home.recent.empty`.
2. Bản vẽ đang mở mà chưa có entry recents vẫn phải hiện trong danh sách.
3. Bấm bản vẽ: đang mở thì chuyển activeView + ẩn Home; chưa mở thì `openDocument(id)` qua showPermanent rồi ẩn Home. Nút xoá trên thẻ xoá entry recents + document qua storage, có xác nhận, không xoá dữ liệu thật khi test.
4. Đổi tài khoản (authChanged) khi Home đang mở thì nạp lại danh sách theo tài khoản mới.
5. Test: home.test.ts (click chuyển/mở), test nạp recents sắp xếp/gộp trùng/trống; build; kiểm màn thật desktop/điện thoại sáng/tối lưu → Home thấy bản vẽ → mở lại sau reload bằng tài khoản/bản vẽ test.

## BÀN GIAO (24/12/2026) — CHỜ REVIEW, CHƯA DEPLOY
- Đã khôi phục cột Bản vẽ gần đây trong `packages/ui/src/home/home.ts` (không khôi phục cột/video chili3d): nạp hết trang `recents`, gộp trùng id giữ mới nhất, gộp bản vẽ đang mở chưa có recents, sắp xếp mới nhất trước, thẻ thumbnail/tên/ngày dd/mm/yyyy, nút xoá có xác nhận xoá recents + document qua storage, bấm thẻ chuyển/mở bản vẽ, authChanged nạp lại danh sách.
- Test thật: `npx rstest packages/ui/test/home.test.ts` 5/5 PASS (click chuyển activeView, click mở mới, nạp recents mới nhất trước + gộp trùng + bản đang mở, nạp hết trang 20+1, trạng thái trống). `npx biome check` 2 file exit 0 (15 warning `any` cũ trong test). `SKIP_TYPECHECK=true npm run build` exit 0. `git diff --check` exit 0. Typecheck dev còn 27 lỗi cũ ngoài TASK-48 (agentOpsApply/test/three/authDialog), không lỗi ở home.ts.
- Màn thật Chrome Mac, dev localhost:8080, khách chưa đăng nhập, bản vẽ test tự tạo: Home trống hiện đúng trạng thái trống → Tạo bản vẽ mới "Dự án 1" → Lưu (Đã lưu trên máy) → reload trang → Home hiện thẻ Dự án 1 ngày 24/12/2026 kèm thumbnail → bấm thẻ mở lại Dự án 1 → bấm nút Home quay lại vẫn thấy thẻ. Không cột video chili3d, desktop sáng không tràn/chồng.
- CHƯA KIỂM: điện thoại thật/Safari, giao diện tối, tài khoản thật trên live sau deploy (bản vẽ 192 đối tượng của An), nút xoá trên màn thật (chỉ code + chưa bấm xoá bản test).
- Commit/push: ghi SHA ở báo cáo muse quản lý. Deploy chờ muse quản lý kiểm chéo duyệt.

## BÀN GIAO DEPLOY (24/12/2026) — CHỜ REVIEW
- Commit `fdb7166f03e378b2cf7a43cae779e42a180d6a3c`, branch `dev`, cây sạch trước deploy, remote khớp.
- Test lại `npx rstest packages/ui/test/home.test.ts` 5/5 PASS.
- Deploy `FORCE_BUILD=1 bash scripts/deploy-vps.sh` exit 0, release `20261224_093431_fdb7166f`, version/deploy-version khớp full SHA, storage recents nguyên vẹn 12 bản vẽ. Rollback `20261224_090008_5b86d633` bằng `bash scripts/deploy-vps.sh --rollback` rồi `bash scripts/deploy-mcp.sh`.
- Relay/Caddy chạy lại; health race lần đầu, kiểm lại `https://136.66.95.155.sslip.io/health` 200 `{"status":"ok"}`, version live `fdb7166f`.
- Test live Chrome Mac desktop sáng, tài khoản Thong Nguyen: Home hiện BẢN VẼ GẦN ĐÂY gồm Phối cảnh 3D/mặt bằng dự án/Dự án 1 → Tạo bản vẽ mới Dự án 1 → Lưu, trạng thái Đã đồng bộ VPS → Home thấy thẻ Dự án 1 mới nhất đầu danh sách → bấm thẻ mở lại → reload trang → Home vẫn hiện Dự án 1/Phối cảnh 3D/mặt bằng dự án. Không xoá bản test để tránh nhầm bản thật.
- CHƯA KIỂM: điện thoại/Safari thật, giao diện tối, nút xoá trên màn thật.

## RÀ ĐÓNG TASK-50 (24/12/2026) — DONE phạm vi đã giao
- Bằng chứng: commit `fdb7166f03e378b2cf7a43cae779e42a180d6a3c`, release `20261224_093431_fdb7166f`, home test 5/5 PASS; live tài khoản thật Home hiện recents, lưu Dự án 1 đồng bộ VPS, Home thấy thẻ, mở lại, reload vẫn hiện. TASK-50 tab mới cũng thấy Bản vẽ gần đây và mở Dự án 1.
- Tồn đọng không xoá: điện thoại/Safari thật, giao diện tối, nút xoá trên màn thật.
