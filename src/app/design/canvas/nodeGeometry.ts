// 模块的最小尺寸包含标题、注释、端口和正文预览，空项不留位置。
import type {
    Module,
    Port,
} from "../../share/document";
import { geometry } from "../geometry";

import type { Position } from "./subgraphView";

// 原点用于坐标往返，左上限位防止子节点盖住父框标题和输入接口。
export interface ContentArea {
    origin: Position;
    inset: Position;
}

const node = geometry.node;

// 按中英文字宽估算占用空间，超长预览在画布内截断。
function textWidth(
    text: string,
    limit = Infinity,
) {
    let width = 0;
    for (const char of text) {
        if (char === "\t") width += 4 * node.narrowChar;
        else if (char.charCodeAt(0) > 255) width += node.wideChar;
        else width += node.narrowChar;
        if (width >= limit) return limit;
    }
    return width;
}

// 先为有注释的端口预留第一行，其余行由浏览器按实际列宽排版。
function portColumn(ports: Port[]) {
    let width = 0;
    let height = 0;
    for (const port of ports) {
        width = Math.max(
            width,
            textWidth(port.name),
        );
        height += node.rowHeight;
        if (port.comment.trim()) {
            height += node.commentLineHeight;
            width = Math.max(
                width,
                textWidth(
                    port.comment,
                    node.portCommentWidth,
                ),
            );
        }
    }
    return {
        width,
        height,
    };
}

// 保留每行的缩进，省略号只属于预览，不写入模块正文。
function previewLines(content: string) {
    if (!content.trim()) return [];
    const lines = content.trimEnd().split(
        /\r\n?|\n/,
        node.contentLines + 1,
    );
    if (lines.length > node.contentLines) {
        lines.pop();
        lines[node.contentLines - 1] += " …";
    }
    return lines;
}

// 父框和普通节点共用标题区及正文区的尺寸，内部模块只占用两者之间的空间。
export function nodeGeometry(module: Module) {
    const inputs = portColumn(module.inputs);
    const outputs = portColumn(module.outputs);
    let title = textWidth(module.name);
    if (module.subgraph) title += node.enterWidth;
    let columns = inputs.width + outputs.width;
    if (module.inputs.length && module.outputs.length) columns += node.columnGap;

    const comment = module.comment.trim();
    const commentWidth = textWidth(
        comment,
        node.previewWidth + 1,
    );
    const preview = previewLines(module.content);
    let width = Math.max(
        node.minWidth,
        Math.max(
            title,
            columns,
            Math.min(
                commentWidth,
                node.previewWidth,
            ),
        ) + node.inset * 2,
    );
    for (const line of preview) {
        width = Math.max(
            width,
            textWidth(
                line,
                node.previewWidth,
            ) + node.inset * 2,
        );
    }

    // 长注释在名称下方最多显示两行，完整说明仍可在属性中编辑。
    let commentLines = 0;
    let headingHeight = node.titleHeight;
    if (comment) {
        commentLines = 1;
        if (commentWidth > node.previewWidth || /[\r\n]/.test(comment)) commentLines = 2;
        headingHeight += commentLines * node.commentLineHeight + node.textPadding;
    }
    let previewHeight = 0;
    if (preview.length) previewHeight = preview.length * node.contentLineHeight + 2 * node.textPadding;
    const portsHeight = Math.max(
        inputs.height,
        outputs.height,
    );
    let height = headingHeight + previewHeight + 2 * node.borderWidth;
    if (portsHeight) height += 2 * node.portPadding + portsHeight;
    return {
        width,
        height,
        commentLines,
        headingHeight,
        previewHeight,
        preview,
        columnOffset: (inputs.width - outputs.width) / 2,
        inputWidth: inputs.width + 2 * node.inset,
        outputWidth: outputs.width + 2 * node.inset,
    };
}
