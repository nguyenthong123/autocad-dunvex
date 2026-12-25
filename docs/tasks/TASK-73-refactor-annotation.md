# TASK-73 — Refactor lát 4: tách annotation.ts 1.031 dòng thành module <1000 dòng

Trạng thái: DONE — muse quản lý kiểm chéo độc lập đạt 25/12/2026 ~08:00 ICT. Một đầu mối thi công duy nhất: ai thợ main; muse quản lý/watch chỉ quan sát/audit sau bàn giao, không chạy live script song song. Không tự đóng TASK-73.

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

## BÀN GIAO — CHỜ REVIEW (25/12/2026)
- Push đầu: e3faef60 lên origin/dev EXIT 0 (7182dde3..e3faef60), cây sạch trước khi tách, không trùng worker.
- Tách annotation.ts 1031 dòng: annotationTypes.ts 68, annotationBase.ts 492 (abstract Annotation + helper parse/resolve association, export nội bộ plain/rotateLeader cho dimension), dimensionAnnotation.ts 329, textAnnotation.ts 96, referenceAnnotations.ts 83, facade annotation.ts 17 dòng re-export đủ 13 export cũ (6 runtime + 7 type). AnnotationOptionsBase export trong annotationTypes nhưng facade không re-export nên API cũ không thêm export. dimensionLayout.ts chỉ đổi import type DimensionType sang ./annotationTypes (Biome organize imports dời dòng, diff 2 dòng import). Thân code cũ/mới bỏ import/license/dòng trống: 886↔886 dòng, 0 dòng chỉ cũ/chỉ mới (chỉ thêm export ở AnnotationOptionsBase/plain/rotateLeader) — hành vi/API/serialize/association bảo toàn, không sửa logic/key/i18n/file khác.
- Test thật: annotationFacade mới 5 + annotation 38 + annotationAssociation 21 + annotationBatch 10 + threeAnnotation 52 + threeComponentAnnotation 5 + annotationAssociation.kernel 12 + pdfLayout 8 + modelManager 43 = 194/194 PASS EXIT 0. Test mới khóa facade đúng 6 runtime export, AnnotationTypes đúng 4 giá trị/thứ tự, 7 type compile-time, 4 class serializable roundtrip instanceof Annotation + class gốc + InternalClassName/annotationType/name. tsc --noEmit EXIT 0, Biome 8 file chạm EXIT 0 (2 warning: unused imports có sẵn dimensionLayout + noExplicitAny test mới như test cũ; 5 info noNonNullAssertion có sẵn dimensionLayout), git diff --check EXIT 0.
- Commit/push code 80182e38 EXIT 0. Deploy frontend FORCE_BUILD=1 EXIT 0 release 20261225_004843_80182e38, rollback 20261225_002532_46ce67bf, main.70e9b75e.js 638878 bytes, version/deploy-version khớp full SHA 80182e3859934e332a6d3c0c90ab5a1300d4ece4. deploy-mcp EXIT 1 health race 443 ngay khi Caddy vừa start (như TASK-71/72); kiểm lại sau đó HTTPS /version.json + /deploy-version.json 200 codeShort 80182e38, /health 200 {"status":"ok","version":"1.0.0"}.
- Evidence docs/tasks/TASK-73-evidence/: live-log.txt + desktop1280/phone390 sáng/tối. Home live sẵn sàng sau 20s, tự xem desktop1280-dark + phone390-light: Home Dunvex CAD rõ, sáng/tối khác thật (bg rgb(24,24,24)/rgb(238,238,238)), overflowX=false cả 4, badge AI bridge không chồng nút Cây phone (overlapBtnBadge=false), phần tử Command không hiện trên Home nên overlap badge/Command không đo được (null). Profile headless chưa đăng nhập, chỉ Home, không mở bản vẽ/link thật, chưa mở bản test/kiểm annotation UI live; serializable/association chứng minh bằng test thật. Không tạo link test nên không thu hồi.
- CHƯA KIỂM: điện thoại/Safari/tap thật, bản vẽ/link thật, annotation UI trong bản test live, đăng nhập thật.
- Dừng CHỜ REVIEW, không tự đóng TASK-73.

## KIỂM CHÉO MUSE QUẢN LÝ — DONE
- Tự kiểm HEAD=origin/dev=`bd39c809` cây sạch, diff code/docs đúng phạm vi, wc Types68/Base492/Dimension329/Text96/Reference83/facade17.
- Facade đủ 13 export, import/index cũ giữ nguyên; thân code 746↔746 multiset hash `14f14913c320388e`, 0 diff.
- Tự chạy test liên quan 194/194 PASS, tsc/Biome/diff-check exit 0; live health/version/bundle `80182e38` khớp.
- Tự xem desktop1280-dark + phone390-light Home live chưa đăng nhập rõ không tràn/chồng; không tính là annotation UI live.
- CHƯA KIỂM annotation UI bản test live, điện thoại/Safari/tap thật, bản vẽ/link thật, đăng nhập thật.
