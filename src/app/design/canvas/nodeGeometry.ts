// 模块的最小尺寸包含标题、注释、端口和完整正文，空项不留位置。
import type {
    Module,
    DataType,
    Port,
} from "../../share/document";
import { geometry } from "../geometry";

import type { Position } from "./moduleView";

// 原点用于坐标往返，左上限位防止子节点盖住父框标题和输入接口。
export interface ContentArea {
    height: number;
    origin: Position;
    inset: Position;
}

const node = geometry.node;

// 父模块注释折行时，子模块应从标题区的实际下沿开始排布。
export const headingHeights = new WeakMap<Module, number>();

// 按中英文字宽估算初始宽度，实际折行由浏览器排版。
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

// 端口名称、类型和注释依次纵排，列宽由最宽的一行决定。
function portColumn(ports: Port[], types?: ReadonlyMap<string, DataType>) {
    let width = 0;
    let height = 0;
    for (const port of ports) {
        const typeName = types?.get(port.typeId)?.name;
        const typeWidth = typeName ? textWidth(typeName) : node.minPortWidth;
        width = Math.max(width, node.minPortWidth, textWidth(port.name), typeWidth + node.typePadding);
        height += node.rowHeight;
        if (port.comment.trim()) {
            height += node.portLineGap + node.commentLineHeight;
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

// 按原始行数给文字预留高度。长行折行后的额外高度由 React Flow 测量。
function textBlock(text: string) {
    if (!text.trim()) return {
        width: 0,
        lines: 0,
    };
    const lines = text.split(/\r\n?|\n/);
    let width = 0;
    for (const line of lines) {
        width = Math.max(
            width,
            textWidth(
                line,
                node.contentWidth,
            ),
        );
        if (width === node.contentWidth) break;
    }
    return {
        width,
        lines: lines.length,
    };
}

// 父框和普通节点共用标题区及正文区的尺寸，内部模块只占用两者之间的空间。
export function nodeGeometry(module: Module, types?: ReadonlyMap<string, DataType>) {
    const inputs = portColumn(module.inputs, types);
    const outputs = portColumn(module.outputs, types);
    const title = textWidth(module.name);
    let columns = inputs.width + outputs.width;
    if (module.inputs.length && module.outputs.length) columns += node.columnGap;

    const comment = textBlock(module.comment.trim());
    const content = textBlock(module.content);
    const width = Math.max(
        node.minWidth,
        Math.max(
            title,
            columns,
            comment.width,
            content.width,
        ) + node.inset * 2,
    );

    let headingHeight = node.titleHeight;
    if (comment.lines) headingHeight += comment.lines * node.commentLineHeight + node.textPadding;
    let contentHeight = 0;
    if (content.lines) contentHeight = content.lines * node.contentLineHeight + 2 * node.textPadding;
    const portsHeight = Math.max(
        inputs.height,
        outputs.height,
    );
    let height = headingHeight + contentHeight + 2 * node.borderWidth;
    if (portsHeight) height += 2 * node.portPadding + portsHeight;
    return {
        width,
        height,
        headingHeight,
        contentHeight,
        columnOffset: (inputs.width - outputs.width) / 2,
        inputWidth: inputs.width + 2 * node.inset,
        outputWidth: outputs.width + 2 * node.inset,
    };
}
