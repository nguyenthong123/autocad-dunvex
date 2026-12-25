# TASK-73 — Refactor lát 4: tách annotation.ts 1.031 dòng thành module <1000 dòng

Trạng thái: ĐÃ GIAO — chờ ai thợ main xác nhận nhận thi công. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-73.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026: file nguồn viết tay quá 1000 dòng phải tách module theo lát hẹp giữ nguyên hành vi. TASK-70 commandGuide, TASK-71 patternCommand, TASK-72 patternSession đã audit độc lập đạt, đóng DONE.
- Lát 4 chọn `packages/core/src/model/annotation.ts` **1.031 dòng** vì cấu trúc rõ và đã có test core/association: type/options đầu file (~41–117), abstract `Annotation` (~119–444), `DimensionAnnotation` (~446–750), `TextAnnotation` (~752–829), `RefInfiniteLineAnnotation`/`RefSegmentAnnotation` (~831–903), helper parse/resolve association cuối file (~905–1031).
- API cũ phải giữ nguyên qua facade `annotation.ts` và `packages/core/src/model/index.ts` (`export * from "./annotation"`): `AnnotationTypes`, `AnnotationType`, `DimensionType`, `DimensionAnnotationOptions`, `TextAnnotationOptions`, `RefInfiniteLineAnnotationOptions`, `RefSegmentAnnotationOptions`, `AnnotationOptions`, `Annotation`, `DimensionAnnotation`, `TextAnnotation`, `RefInfiniteLineAnnotation`, `RefSegmentAnnotation` (13 export). Import hiện có ở component/instanceNodeContract/test phải không đổi.
- Lưu ý vòng import: `dimensionLayout.ts` đang import type `DimensionType` từ `./annotation`; nếu tách types, được sửa đúng dòng import type đó sang module types để tránh vòng facade↔dimension, không sửa logic layout.

## Việc làm
1. Push commit đóng/giao TASK-72/TASK-73 của muse quản lý lên origin/dev trước, báo kết quả/exit code.
2. Tách đúng một file này, giữ nguyên hành vi/API/dữ liệu/serialize/association. Module đích trong `packages/core/src/model/` (tên chỉnh nhẹ theo convention repo được, ghi rõ BÀN GIAO):
   - `annotationTypes.ts`: `AnnotationTypes` + type/options dùng chung.
   - `annotationBase.ts`: abstract `Annotation` + helper parse/resolve association mà base dùng, hoặc module association-helper riêng nếu sạch hơn và không vòng import.
   - `dimensionAnnotation.ts`: `DimensionAnnotation`.
   - `textAnnotation.ts`: `TextAnnotation`.
   - `referenceAnnotations.ts`: `RefInfiniteLineAnnotation` + `RefSegmentAnnotation`.
   - `annotation.ts` còn facade re-export đủ 13 export cũ; facade mục tiêu <150 dòng.
   Không sửa logic dimension/text/reference/association/serialize, không đổi tên class/internal serializable, key/i18n, không refactor file khác ngoài dòng import type `DimensionType` nêu trên nếu cần.
3. Tiêu chí dòng: mỗi file đích + facade **<1000 dòng**, ghi `wc -l` từng file trong BÀN GIAO. Không dồn sang file mới >1000.
4. Test hồi quy: `packages/core/test/annotation.test.ts`, `packages/core/test/annotationAssociation.test.ts`, test annotation liên quan ở three/app/parametric còn chạy được; khóa facade đủ 13 export + `AnnotationTypes` đúng 4 giá trị/thứ tự + 4 class serializable roundtrip/instanceof nếu chưa có. `npx tsc --noEmit`, Biome file chạm, `git diff --check`; báo số PASS/exit code thật.
5. Commit/push dev, deploy frontend CAD, kiểm health/version/rollback. Kiểm live desktop1280 + phone390 sáng/tối tự xem evidence, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, dist local vs live, có mở được bản test/kiểm annotation UI hay không. Thu hồi link test nếu tạo, POST sau thu hồi 401.
6. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic annotation, không tách file >1000 khác trong phiếu này, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK73-APPROVE-20261225-0745] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `annotation.ts` 1031 dòng thành types/base/dimension/text/reference+facade <1000 dòng giữ nguyên hành vi/API import cũ/serialize/association, thêm/khóa test hồi quy, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
