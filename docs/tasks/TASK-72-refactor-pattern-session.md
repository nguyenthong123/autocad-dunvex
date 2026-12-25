# TASK-72 — Refactor lát 3: tách patternSession.ts 1.226 dòng thành module <1000 dòng

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-72.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026: file nguồn viết tay quá 1000 dòng phải tách module theo lát hẹp giữ nguyên hành vi. TASK-70 commandGuide và TASK-71 patternCommand đã audit độc lập đạt, đóng DONE.
- Lát 3 chọn `packages/parametric/src/commands/patternSession.ts` **1.226 dòng** vì cấu trúc class rõ, cùng miền pattern vừa tách, đã có test pattern: type/helper + `PatternSessionStep` đầu file (~49–127), `PatternPreviewHandler` (~176–655), `PatternDragHandler` (~703–1064), `CallbackStep`/`pathFramesFromPicks`/`CurvePatternPathPreview` cuối file (~1065–1226).
- Import cũ phải giữ nguyên qua facade `patternSession.ts`: patternLinear/Circular/Curve/patternCommandShared và test patternCommand đang import từ `./patternSession` / `../../src/commands/patternSession`. Không đổi tên export công khai, hành vi preview/drag/badge/cursor, key/i18n.

## Việc làm
1. Push commit đóng/giao TASK-71/TASK-72 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tách đúng một file này, giữ nguyên hành vi/API/dữ liệu. Module đích trong `packages/parametric/src/commands/` (tên chỉnh nhẹ theo convention repo được, ghi rõ BÀN GIAO):
   - `patternSessionShared.ts`: type/interface/helper dùng chung (PatternLine, cursor, sink/step handler, session data, badge/helper dùng ≥2 module).
   - `patternPreviewHandler.ts`: PatternPreviewHandler.
   - `patternDragHandler.ts`: PatternDragHandler.
   - `patternCurvePathPreview.ts`: CallbackStep/pathFramesFromPicks/CurvePatternPathPreview nếu gom hợp lý, hoặc module step riêng nếu sạch hơn.
   - `patternSession.ts` còn facade re-export toàn bộ export cũ để import cũ không đổi; facade mục tiêu <150 dòng.
   Không sửa logic pattern/session/preview/drag, không refactor file khác.
3. Tiêu chí dòng: mỗi file đích + facade **<1000 dòng**, ghi `wc -l` từng file trong BÀN GIAO. Không dồn sang file mới >1000.
4. Test hồi quy: patternCommand + patternCommandRegistration + pattern + patternPath + patternSources + test parametric liên quan; khóa export/API facade nếu chưa có (import từ patternSession vẫn đủ export cũ, 3 command key pattern còn đăng ký). `npx tsc --noEmit`, Biome file chạm, `git diff --check`; báo số PASS/exit code thật.
5. Commit/push dev, deploy frontend CAD, kiểm health/version/rollback. Kiểm live desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, dist local vs live, có mở được bản test/kiểm pattern UI hay không. Thu hồi link test nếu tạo, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic pattern, không tách file >1000 khác trong phiếu này, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK72-APPROVE-20261225-0715] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `patternSession.ts` 1226 dòng thành shared/preview/drag/curve-path+facade <1000 dòng giữ nguyên hành vi/API import cũ, thêm/khóa test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
