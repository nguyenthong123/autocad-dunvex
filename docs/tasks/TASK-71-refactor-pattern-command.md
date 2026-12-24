# TASK-71 — Refactor lát 2: tách patternCommand.ts 1.110 dòng thành module <1000 dòng

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-71.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026: file nguồn viết tay quá 1000 dòng phải tách module theo lát hẹp giữ nguyên hành vi. TASK-70 (commandGuide 2792→Types33/Create534/Modify663/Sketch603/Parametric886/facade111, 97 card) đã audit độc lập đạt và đóng DONE.
- Lát 2 chọn `packages/parametric/src/commands/patternCommand.ts` **1.110 dòng** vì cấu trúc rõ, ít rủi ro: 3 class lệnh độc lập — `LinearPatternFeatureCommand` (dòng ~368–748), `CircularPatternFeatureCommand` (~749–842), `CurvePatternFeatureCommand` (~858–1102) — cộng helper dùng chung ở đầu file (~1–367: worldLineOf/extentAlong/session-step dùng chung) và helper cuối file (roundLength/pathOverruns). Đã có `packages/parametric/test/commands/patternCommand.test.ts` + `pattern.test.ts`/`patternPath.test.ts`.
- Rủi ro chính đã xác định: 3 class đăng ký lệnh bằng decorator `@command({key:"feature.patternLinear"})`, `feature.patternCircular`, `feature.patternCurve`; `packages/parametric/src/commands/index.ts` import `"./patternCommand"` lấy side-effect đăng ký. Facade sau tách BẮT BUỘC import đủ 3 module con để đăng ký không mất lệnh; test phải khóa 3 key đăng ký còn tồn tại.

## Việc làm
1. Push commit đóng/giao TASK-70/TASK-71 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tách đúng một file này, giữ nguyên hành vi/API/dữ liệu/thứ tự đăng ký. Module đích trong `packages/parametric/src/commands/` (tên có thể chỉnh nhẹ theo convention repo, ghi rõ trong BÀN GIAO):
   - `patternCommandShared.ts`: helper/type dùng chung cho ≥2 class (không export công khai mới ra ngoài package nếu không cần).
   - `patternLinearCommand.ts`: LinearPatternFeatureCommand.
   - `patternCircularCommand.ts`: CircularPatternFeatureCommand.
   - `patternCurveCommand.ts`: CurvePatternFeatureCommand + helper riêng của nó.
   - `patternCommand.ts` còn facade: import 3 module con (giữ side-effect đăng ký decorator) + re-export 3 class để import cũ (`test/commands/patternCommand.test.ts`, `commands/index.ts`) không đổi.
   Không sửa logic pattern/session/preview, không đổi key/icon/i18n, không refactor file khác (patternSession.ts 1226 dòng để lát sau).
3. Tiêu chí dòng: mỗi file đích + facade **<1000 dòng** (facade mục tiêu <100), ghi `wc -l` từng file trong BÀN GIAO. Không dồn sang một file mới >1000.
4. Test hồi quy: patternCommand + pattern + patternPath + test parametric liên quan; khóa thêm nếu chưa có: 3 command key `feature.patternLinear/Circular/Curve` đăng ký đúng 1 lần sau khi import facade. `npx tsc --noEmit`, Biome các file chạm, `git diff --check`; báo số PASS/exit code thật.
5. Commit/push dev, deploy frontend CAD, kiểm health/version/rollback. Kiểm live bản test (không bản vẽ/link thật): mở app/bản test desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command/Cây không chồng; nếu mở được bản test thì kiểm 3 lệnh pattern còn hiện trong UI/command line (không cần vẽ thật sâu), ghi rõ nếu Chrome live bị chặn như TASK-70 và phân biệt dist local vs live. Thu hồi link test nếu tạo, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic pattern, không tách file >1000 khác trong phiếu này, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK71-APPROVE-20261225-0655] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `patternCommand.ts` 1110 dòng thành shared+linear/circular/curve+facade <1000 dòng giữ nguyên hành vi/API/đăng ký 3 lệnh pattern, thêm/khóa test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối trên bản test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
