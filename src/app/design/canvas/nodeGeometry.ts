// 节点初始尺寸由左右端口行数与文字长度估算，手动调整以此作为内容下限。
import type { Module } from "../../share/document";
import { geometry } from "../geometry";

export function nodeGeometry(module: Module) {
    function textWidth(text: string) {
        let width = 0;
        for (const char of text) {
            if (char.charCodeAt(0) > 255) width += geometry.node.wideChar;
            else width += geometry.node.narrowChar;
        }
        return width;
    }
    const sideWidth = (ports: Module["inputs"]) => {
        return Math.max(
            0,
            ...ports.map((port) => {
                return textWidth(port.name);
            }),
        );
    };
    const node = geometry.node;
    const inputs = sideWidth(module.inputs);
    const outputs = sideWidth(module.outputs);
    let title = textWidth(module.name);
    if (module.subgraph) title += node.enterWidth;
    let columns = inputs + outputs;
    if (module.inputs.length && module.outputs.length) columns += node.columnGap;
    const width = Math.max(
        node.minWidth,
        Math.max(
            title,
            columns,
        ) + node.inset * 2,
    );
    const rows = Math.max(
        module.inputs.length,
        module.outputs.length,
    );
    let height = node.titleHeight + 2 * node.borderWidth;
    if (rows) height += 2 * node.portPadding + rows * node.rowHeight;
    // 两侧平分多出的空间，保留较长一列需要的额外宽度。
    return {
        width,
        height,
        columnOffset: (inputs - outputs) / 2,
        // 展开的封装模块在两侧各留一列，供内外端口共用名称。
        inputWidth: inputs + 2 * node.inset,
        outputWidth: outputs + 2 * node.inset,
    };
}
