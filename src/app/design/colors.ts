// 未指定端口颜色时，先使用类型颜色，仍为空时显示灰色。
import type {
    DataType,
    Port,
} from "../share/document";

// 画布和属性栏的取色器共用同一个默认色。
export const DEFAULT_PORT_COLOR = "#9ca3af";

// 按端口、类型和默认色的顺序确定端口的显示颜色。
export function portColor(
    port: Port,
    type?: DataType,
): string {
    if (port.color.trim()) return port.color.trim();
    if (type?.color.trim()) return type.color.trim();
    return DEFAULT_PORT_COLOR;
}
