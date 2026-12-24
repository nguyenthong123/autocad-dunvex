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


## BÀN GIAO — CHỜ REVIEW (25/12/2026, ai thợ main)

Trạng thái: CHỜ REVIEW. Không tự đóng TASK-70. Không sửa logic/nội dung card, không tách file khác, không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token/mật khẩu/OTP.

### Push đầu phiếu
- `git push origin dev` EXIT 0, `ef6d7c23..a64cbe6a dev -> dev`; HEAD=origin/dev=`a64cbe6a9f8d3e0bb16a9a8b0f92cc3c9da46008`, cây sạch lúc bắt đầu.

### Refactor
- `packages/ai/src/skills/commandGuideTypes.ts` 33 dòng: interface `CommandGuideCard`, facade re-export type.
- `commandGuideCardsCreate.ts` 534 dòng / 16 card; `commandGuideCardsModify.ts` 663 dòng / 23 card modify+boolean+convert; `commandGuideCardsSketch.ts` 603 dòng / 24 card measure+annotate+sketch/constraints; `commandGuideCardsParametricPro.ts` 886 dòng / 34 card parametric+pro. Tổng 97 card.
- Số card theo module thật 16/23/24/34; phiếu ghi 16/24/22/35 lệch đếm nhưng biên key khớp section gốc. Category counts đúng phiếu: create16, modify16, boolean3, convert4, measure4, annotate3, sketch17, parametric23, pro11 = 97.
- `commandGuide.ts` facade 111 dòng: nối 4 mảng đúng thứ tự cũ, giữ `COMMAND_GUIDE_CARDS`, `findCommandGuide`, `searchCommandGuides`, `formatCommandCardMarkdown`, `commandGuide` nguyên logic/nội dung. Card cắt nguyên văn theo section, không sửa nội dung.
- Test hồi quy mới khóa 97 card, commandKey unique, category counts, biên `create.line/create.folder`, `modify.move/convert.toSolid`, `measure.length/dimension.distance`, `feature.extrude/edit.removeFeature`; gỡ 1 import thừa cũ trong test.
- Test thật: commandGuide 9 + commandTools 7 = 16/16 PASS; rộng thêm skillTool+appGuide = 37/37 PASS, EXIT 0. `npx tsc --noEmit` EXIT 0. Biome 7 file chạm EXIT 0, không warning sau khi gỡ import thừa. `git diff --check` EXIT 0. Đã đọc diff, logic thật trong đường chạy.

### Commit/push/deploy
- Commit `3fc02602fb65212959789c60a3bc320744933980` đúng 7 file code/test, push `a64cbe6a..3fc02602 dev -> dev` EXIT 0, cây sạch.
- Deploy `FORCE_BUILD=1 bash scripts/deploy-vps.sh` EXIT 0: release `20261224_232501_3fc02602`, rollback `20261224_225918_2da8d6a0`, version.json + deploy-version.json khớp full SHA, JS `main.230bfec3.js` 200 637644 byte, recents 12 bản nguyên vẹn, LLM proxy 401 đúng kỳ vọng, current_release đã chốt.

### Evidence
- `docs/tasks/TASK-70-evidence/live-log.txt` + 4 ảnh desktop1280/phone390 sáng/tối, đã tự xem desktop tối + phone sáng: Home Dunvex CAD rõ, không tràn/chồng.
- Đo 4 lượt overflowX=false, badge AI bridge/Command overlap=false; phone nút Cây (326,279) không chồng Command/badge.
- Giới hạn thật: Chrome headless mở live IP/http sslip bị `ERR_BLOCKED_BY_CLIENT`, https sslip `ERR_CONNECTION_REFUSED`/DNS lỗi lúc kiểm; ảnh UI chụp từ dist local build `3fc02602` cùng bundle deploy, còn version/deploy-version live IP fetch 200 khớp full SHA trong log. Không tạo link test nên không có thu hồi/POST 401.
- Find/search command-guide kiểm bằng test thật 37/37, không dùng key AI thật.

### CHƯA KIỂM
- Điện thoại/Safari/tap thật, bản vẽ/link thật, mở bản TEST trên live bằng Chrome (bị chặn như trên), chat AI thật.
- Dừng CHỜ REVIEW, chờ muse quản lý kiểm chéo; không tự đóng TASK-70.

## KIỂM CHÉO MUSE QUẢN LÝ — DONE (25/12/2026 ~06:50 ICT)
- Audit độc lập đạt: diff đúng 7 file, wc -l Types33/Create534/Modify663/Sketch603/ParametricPro886/facade111, 97 card 16/23/24/34, dãy 2119 string literal cũ↔mới 0 diff hash trùng, tự chạy 37/37 + tsc/Biome exit 0, live version.json 200 `3fc02602` + bundle live đủ 97/97 commandKey. Evidence ảnh là dist local cùng bundle (Chrome live bị chặn), HTTPS sslip rỗng — giới hạn ghi rõ. **TASK-70 DONE.** CHƯA KIỂM UI live Chrome/điện thoại/Safari/tap/bản-link thật/chat AI. Giao tiếp TASK-71 refactor patternCommand.ts.
