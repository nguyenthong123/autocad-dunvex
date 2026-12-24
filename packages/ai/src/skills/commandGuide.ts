// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

import { COMMAND_GUIDE_CARDS_CREATE } from "./commandGuideCardsCreate";
import { COMMAND_GUIDE_CARDS_MODIFY } from "./commandGuideCardsModify";
import { COMMAND_GUIDE_CARDS_PARAMETRIC_PRO } from "./commandGuideCardsParametricPro";
import { COMMAND_GUIDE_CARDS_SKETCH } from "./commandGuideCardsSketch";
import type { CommandGuideCard } from "./commandGuideTypes";
import type { Skill } from "./types";

export type { CommandGuideCard } from "./commandGuideTypes";

export const COMMAND_GUIDE_CARDS: readonly CommandGuideCard[] = [
    ...COMMAND_GUIDE_CARDS_CREATE,
    ...COMMAND_GUIDE_CARDS_MODIFY,
    ...COMMAND_GUIDE_CARDS_SKETCH,
    ...COMMAND_GUIDE_CARDS_PARAMETRIC_PRO,
];

/**
 * Searches for a command guide card by exact commandKey, alias, or Vietnamese/English keyword.
 */
export function findCommandGuide(query: string): CommandGuideCard | undefined {
    if (!query) return undefined;
    const q = query.trim().toLowerCase();

    // 1. Exact match on commandKey
    const exact = COMMAND_GUIDE_CARDS.find((c) => c.commandKey.toLowerCase() === q);
    if (exact) return exact;

    // 2. Exact match on aliases
    const aliasMatch = COMMAND_GUIDE_CARDS.find((c) => c.aliases.some((a) => a.toLowerCase() === q));
    if (aliasMatch) return aliasMatch;

    // 3. Substring match on commandKey, aliases, or purpose
    return COMMAND_GUIDE_CARDS.find(
        (c) =>
            c.commandKey.toLowerCase().includes(q) ||
            c.aliases.some((a) => a.toLowerCase().includes(q)) ||
            c.purpose.toLowerCase().includes(q),
    );
}

/**
 * Searches and returns all matching command guide cards.
 */
export function searchCommandGuides(query: string): CommandGuideCard[] {
    if (!query?.trim()) return [...COMMAND_GUIDE_CARDS];
    const q = query.trim().toLowerCase();
    return COMMAND_GUIDE_CARDS.filter(
        (c) =>
            c.commandKey.toLowerCase().includes(q) ||
            c.aliases.some((a) => a.toLowerCase().includes(q)) ||
            c.category.toLowerCase().includes(q) ||
            c.purpose.toLowerCase().includes(q) ||
            c.geometryConstraints.some((g) => g.toLowerCase().includes(q)),
    );
}

function formatCommandCardMarkdown(card: CommandGuideCard): string {
    return `### \`${card.commandKey}\` (${card.aliases[1] || card.aliases[0] || card.commandKey})
- **Category / Mode:** \`${card.category}\` | Mode: \`${card.modelingMode}\`
- **Purpose:** ${card.purpose}
- **When to use:** ${card.whenToUse.join("; ")}
- **When NOT to use:** ${card.whenNotToUse.join("; ")}
- **Required Preconditions:** ${card.requiredPreconditions.join("; ")}
- **Accepted Selection Types:** ${card.acceptedSelectionTypes.join(", ")} | **Forbidden:** ${card.forbiddenInputs.join(", ")}
- **Input Sequence:**
${card.inputSequence.map((s) => `  1. ${s}`).join("\n")}
- **Geometric Constraints:**
${card.geometryConstraints.map((g) => `  - ${g}`).join("\n")}
- **Consumes Inputs:** ${card.consumesInputs ? "YES (removed from document)" : "NO"} | **Replaces:** ${card.replacesInputs} | **Affects History:** ${card.affectsFeatureHistory}
- **Common Failures & Recovery:**
  - *Failures:* ${card.commonFailures.join("; ")}
  - *Recovery:* ${card.recoverySteps.join("; ")}
  - *Verification:* ${card.verificationSteps.join("; ")}
- **User Step-by-Step Guide:**
${card.userStepByStepGuide.map((step) => `  ${step}`).join("\n")}
`;
}

export const commandGuide: Skill = {
    name: "command-guide",
    description:
        "Comprehensive knowledge base of Chili3D commands, geometric preconditions, coordinates, input sequences, and user guidance steps.",
    get content() {
        const sections = [
            "# Chili3D Command Knowledge Base & Geometry Preconditions",
            "",
            "> Tra cứu toàn bộ các lệnh Chili3D (Direct, Parametric, Sketch, Pro), ràng buộc hình học, điều kiện đầu vào và các bước thao tác.",
            "",
            "## 1. Quy tắc cốt lõi về tọa độ & hình học (Core Geometric Rules)",
            "- **Hệ tọa độ & Điểm đặt gốc:**",
            "  - `box`, `rect`, `pyramid`: Gốc tọa độ nhận ở GÓC đáy (corner-based), KHÔNG PHẢI TÂM. `plane.origin` là góc thứ nhất.",
            "  - `cylinder`, `cone`: Gốc tọa độ nhận ở TÂM MẶT ĐÁY (base center), mở rộng dọc theo +Z (pháp tuyến).",
            "  - `sphere`: Gốc tọa độ nhận TÂM THẬT (true center) của khối cầu.",
            "- **Điều kiện biên dạng (Profile Preconditions):**",
            "  - Đùn (`extrude`) và xoay (`revol`) muốn tạo ra khối Solid đặc bắt buộc biên dạng phải KHÉP KÍN (closed) và ĐỒNG PHẲNG (coplanar). Nếu hở sẽ chỉ tạo mặt Face/Shell rỗng.",
            "- **Phép trừ khối (`boolean.cut`):**",
            "  - Khi khoét lỗ hoặc đục rãnh xuyên tường, khối dao cắt PHẢI VƯỢT QUA CẢ 2 MẶT TƯỜNG (overshoot cả 2 phía).",
            "  - Khối dao cắt sẽ bị TIÊU THỤ VÀ XÓA (nằm trong danh sách `removed`), không được tái sử dụng hay tham chiếu lại.",
            "- **Bo góc & Vát mép (`fillet`, `chamfer`):**",
            "  - Bắt buộc phải query cạnh trước (`shape.findSubShapes`).",
            "  - Bán kính R hoặc khoảng cách vát d PHẢI NHỎ HƠN chiều rộng/chiều dài của các mặt lân cận để tránh làm sập tô-pô khối.",
            "",
            "## 2. Chi tiết từng lệnh (Command Cards)",
            ...COMMAND_GUIDE_CARDS.map(formatCommandCardMarkdown),
        ];
        return sections.join("\n");
    },
};
