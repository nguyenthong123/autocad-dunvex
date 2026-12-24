# TASK-70 — Refactor lát 1: tách commandGuide.ts 2.792 dòng thành module <1000 dòng

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-70.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026: thường xuyên check/tối ưu code, file nguồn viết tay quá 1000 dòng phải tách module theo lát hẹp giữ nguyên hành vi, vì để lâu khó chỉnh sửa. CAD hiện 28 file source >1000 dòng; generated miễn tách, file test >1000 tách sau source.
- Lát đầu chọn `packages/ai/src/skills/commandGuide.ts` **2.792 dòng** vì ít rủi ro nhưng giá trị thật: phần lớn là 97 card dữ liệu thuần theo 6 section rõ ràng, API công khai nhỏ (`CommandGuideCard`, `COMMAND_GUIDE_CARDS`, `findCommandGuide`, `searchCommandGuides`, `commandGuide`), đã có `packages/ai/test/commandGuide.test.ts`. Chưa đụng `solver.ts` 3.604/`chatPanel.ts` 3.026 ở lát đầu vì logic/UI rủi ro cao hơn.
- Section hiện tại: create dòng 38–565 (16 card `create.line`→`create.folder`); direct modify/boolean/convert 566–1222 (24 card `modify.move`→`convert.toSolid`); measure/annotate 1223–1407 (7 card) + sketch/constraints 1408–1819 (15 card, `measure.length`→`dimension.distance`); parametric 1820–2416 (23 card) + pro 2417–2703 (12 card, `feature.extrude`→`edit.removeFeature`). Category counts: create16, modify16, boolean3, convert4, measure4, annotate3, sketch17, parametric23, pro11 = 97.

## Việc làm
1. Push commit đóng/giao TASK-69/TASK-70 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tách đúng một file này, giữ nguyên hành vi/API/dữ liệu/thứ tự card/nội dung từng card. Module đích trong `packages/ai/src/skills/`:
   - `commandGuideTypes.ts`: interface `CommandGuideCard` (facade re-export type để import cũ không đổi).
   - `commandGuideCardsCreate.ts`: 16 card create.
   - `commandGuideCardsModify.ts`: 24 card modify/boolean/convert.
   - `commandGuideCardsSketch.ts`: 22 card measure/annotate/sketch/constraints.
   - `commandGuideCardsParametricPro.ts`: 35 card parametric/pro.
   - `commandGuide.ts` còn facade: import 4 mảng, `COMMAND_GUIDE_CARDS` nối đúng thứ tự cũ, `findCommandGuide`/`searchCommandGuides`/`formatCommandCardMarkdown`/`commandGuide` giữ nguyên logic/nội dung.
   Tên module có thể chỉnh nhẹ nếu convention repo đòi, nhưng phải ghi rõ trong BÀN GIAO; không đổi tên/API công khai, không sửa nội dung card tiện tay, không refactor file khác.
3. Tiêu chí dòng: mỗi file đích + facade **<1000 dòng** (facade mục tiêu <250), ghi `wc -l` từng file trong BÀN GIAO. Không dồn sang một file mới >1000.
4. Thêm/khóa test hồi quy trong `commandGuide.test.ts`: tổng đúng 97 card, commandKey unique, category counts đúng số trên, thứ tự biên 4 module (`create.line/create.folder`, `modify.move/convert.toSolid`, `measure.length/dimension.distance`, `feature.extrude/edit.removeFeature`), find/search/skill content vẫn đạt. Chạy commandGuide + commandTools + test ai liên quan, `tsc --noEmit`, Biome các file chạm; báo số PASS/exit code thật.
5. Commit/push dev, deploy frontend CAD, kiểm health/version/rollback. Kiểm live bản test (không bản vẽ/link thật): mở app/bản test desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command/Cây không chồng; nếu có đường gọi command-guide an toàn trên bản test thì kiểm find/search một lệnh, không dùng key AI thật. Thu hồi link test nếu tạo, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic/nội dung card, không tách file >1000 khác trong phiếu này, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK70-APPROVE-20261225-0620] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `commandGuide.ts` thành module <1000 dòng giữ nguyên hành vi/API/thứ tự/nội dung 97 card, thêm test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối trên bản test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
